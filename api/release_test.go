package main

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestOverlappingGrantRevocation(t *testing.T) {
	p := newPilot(t)
	p.join("eve")
	bob := p.call("bob", "team", nil, 200)
	id := newID()
	send := obj{"action": "send", "to": "all", "kind": "share", "version": bob["version"], "title": "One entry", "id": id}
	version := p.call("owner", "team", send, 200)["version"]
	extra := obj{"action": "shareAlso", "to": bob["me"], "id": id, "version": version}
	p.call("eve", "team", extra, 403)
	extra["version"] = p.call("owner", "team", extra, 200)["version"]
	items := func(name string) []any { return p.call(name, "team", nil, 200)["items"].([]any) }
	if len(items("bob")) != 1 || len(items("eve")) != 1 || items("bob")[0].(map[string]any)["grants"] != nil {
		t.Fatal("duplicated or leaked routing")
	}
	extra["action"] = "unshare"
	extra["to"] = "all"
	p.call("owner", "team", extra, 200)
	if len(items("bob")) != 1 || len(items("eve")) != 0 {
		t.Fatal("unexpected remaining recipients")
	}
	p.call("owner", "tenants", obj{"action": "remove", "member": "bob", "tenant": p.tenant}, 200)
	p.join("bob")
	if len(items("bob")) != 0 {
		t.Fatal("stale share survived rejoin")
	}
}
func TestOptInPushCleanupAndTransfer(t *testing.T) {
	p := newPilot(t)
	ctx := context.Background()
	info := p.call("bob", "team", nil, 200)
	ep := "https://fcm.googleapis.com/fcm/send/sample-token"
	for _, u := range []string{"https://localhost/hello", "https://fcm.googleapis.com.example.com/token", "https://fcm.googleapis.com@evil.test/abcd", "http://fcm.googleapis.com/fcm/send/fake"} {
		if pushHost(u) != "" {
			t.Fatal("unsafe destination")
		}
	}
	p.call("bob", "team", obj{"action": "push", "enabled": true, "endpoint": ep, "version": info["version"]}, 200)
	calls := 0
	p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.String() != ep || r.Body != nil || r.Method != "POST" || !strings.HasPrefix(r.Header.Get("Authorization"), "vapid t=") || !strings.HasSuffix(r.Header.Get("Authorization"), ", k="+info["pushKey"].(string)) {
			t.Fatal("invalid notification")
		}
		result := jsonReply(obj{})
		result.StatusCode = 410
		return result, nil
	})
	v := p.call("bob", "team", obj{"action": "intake", "enabled": true, "version": info["version"]}, 200)["version"]
	p.call("owner", "team", obj{"action": "send", "kind": "request", "to": info["me"], "title": "Do not disclose", "id": newID(), "version": v}, 200)
	path, _, _ := p.svc.scope(ctx, principal{"bob", "bob@example.test"}, p.tenant)
	urls, ver, e := p.svc.endpoints(ctx, path)
	if calls != 1 || len(urls) != 0 || ver == "" || e != nil {
		t.Fatal("failed to retire gone subscription")
	}
	g, guard, _ := p.svc.group(ctx, p.tenant)
	if planCleanup().membership(ctx, p.svc.db, g, guard.Version, "owner", true) != handover {
		t.Fatal("owner must transfer first")
	}
	p.call("bob", "tenants", obj{"action": "leave", "tenant": p.tenant}, 200)
	p.call("bob", "team", nil, 403)
	_, ver, e = p.svc.endpoints(ctx, path)
	if e != nil || ver != "" {
		t.Fatal("left private settings behind")
	}
}
func TestConfirmedCalendarWrites(t *testing.T) {
	p := newPilot(t)
	p.tenant = "personal"
	ctx := context.Background()
	path := "privateLists/owner"
	id := "30000000-0000-0000-0000-000000000000"
	item := obj{"id": id, "list": "event", "title": "Walk", "date": "2027-01-01", "time": "08:00", "minutes": 25, "details": "private"}
	write := func(version string) string {
		return p.call("owner", "list", obj{"version": version, "data": obj{"version": 1, "spaces": []string{}, "projects": []string{}, "items": []obj{item}}}, 200)["version"].(string)
	}
	q := linkAction{ID: "account", Collection: "home", Item: id, Title: "Walk", Minutes: 25, Start: "2027-01-01T08:00:00+13:00", Revision: write("")}
	calls := 0
	guests := false
	p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.Method == "GET" {
			return jsonReply(obj{"etag": "first", "organizer": obj{"self": true}, "attendeesOmitted": guests}), nil
		}
		body, _ := io.ReadAll(r.Body)
		if strings.Contains(string(body), "private details") || strings.Contains(string(body), "details") || !strings.Contains(string(body), "2026-12-31T19:25:00Z") || r.URL.Query().Get("sendUpdates") != "none" {
			t.Fatal("invalid projection or timezone")
		}
		if r.Method == "PATCH" && r.Header.Get("If-Match") != "first" {
			t.Fatal("missing precondition")
		}
		return jsonReply(obj{"id": "remote", "etag": "first", "iCalUID": "event"}), nil
	})
	publish := func(want error) {
		t.Helper()
		if _, e := p.svc.publishCalendar(ctx, path, q, "token"); e != want {
			t.Fatalf("unexpected calendar result %v want %v", e, want)
		}
	}
	publish(invalid)
	q.Confirm = true
	q.Title = "tamper"
	publish(conflict)
	q.Title = "Walk"
	if calls != 0 {
		t.Fatal("unapproved change")
	}
	publish(nil)
	q.RemoteID = "remote"
	q.ETag = "first"
	publish(forbidden)
	item["calendarLink"] = obj{"account": q.ID, "collection": "home", "remoteId": "remote", "etag": "first"}
	updated := write(q.Revision)
	publish(conflict)
	q.Revision = updated
	guests = true
	publish(forbidden)
	guests = false
	publish(nil)
	if calls != 4 {
		t.Fatal("unintended external write")
	}
}
func TestFCMTokenBoundToProduction(t *testing.T) {
	endpoint := "android:" + strings.Repeat("token_123:", 12)
	s := service{db: cloud{project: "todo-test-3e90b"}}
	if s.androidDevice(endpoint) {
		t.Fatal("cross-project registration")
	}
	s.db = cloud{project: "todo-c739d"}
	if !s.androidDevice(endpoint) || s.androidDevice(endpoint+"/topics/team") || s.androidDevice("android:short") {
		t.Fatal("wrong device scope")
	}
}
