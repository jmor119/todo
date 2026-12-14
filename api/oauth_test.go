package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"testing"
)

func jsonReply(x any) *http.Response {
	v, _ := json.Marshal(x)
	return &http.Response{Body: io.NopCloser(strings.NewReader(string(v))), StatusCode: 200}
}
func TestGoogleAccessIsServiceSpecific(t *testing.T) {
	const read = "openid https://www.googleapis.com/auth/calendar.readonly"
	const write = read + " https://www.googleapis.com/auth/calendar.events.owned"
	if googleAccess("gmail", false, read) || googleAccess("gcal", true, read) || googleAccess("gcal", false, "openid email") || !googleAccess("gcal", false, read) || !googleAccess("gcal", true, write) {
		t.Fatal("incorrect scope check")
	}
}
func TestConnectionScopeAndRedaction(t *testing.T) {
	p := newPilot(t)
	p.svc.hub = &connectorHub{map[string]oauthApp{"google": {"app-id", "secret-fixture"}}, "http://127.0.0.1:4173/return.html"}
	start := p.call("bob", "connections", obj{"action": "begin", "label": "Private", "provider": "gmail"}, 200)
	u, _ := url.Parse(start["url"].(string))
	v := u.Query()
	if u.Host != "accounts.google.com" || v.Get("code_challenge_method") != "S256" || strings.Contains(u.String(), "secret-fixture") || v.Get("state") == "" {
		t.Fatal("unsafe redirect")
	}
	if v.Get("include_granted_scopes") != "false" || strings.Contains(v.Get("scope"), "calendar") || !strings.Contains(v.Get("scope"), "gmail.metadata") {
		t.Fatal("Gmail must request only this connection's permissions")
	}
	finish := obj{"action": "finish", "code": "single-use", "version": start["version"], "state": "wrong"}
	p.call("bob", "connections", finish, 403)
	finish["state"] = v.Get("state")
	p.call("owner", "connections", finish, 409)
	calls := 0
	p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.String() == googleToken {
			if r.ParseForm() != nil || challenge(r.Form.Get("code_verifier")) != v.Get("code_challenge") || r.Form.Get("client_secret") != "secret-fixture" {
				t.Fatal("incorrect verifier or application")
			}
			return jsonReply(obj{"scope": "openid email https://www.googleapis.com/auth/gmail.metadata", "access_token": "sensitive-token", "refresh_token": "rotating-token", "expires_in": 3600}), nil
		}
		if r.Header.Get("Authorization") != "Bearer sensitive-token" {
			t.Fatal("missing token")
		}
		switch r.URL.Path {
		case "/v1/userinfo":
			return jsonReply(obj{"sub": "subject"}), nil
		case "/gmail/v1/users/me/labels":
			return jsonReply(obj{"labels": []obj{{"id": "INBOX", "name": "Inbox"}}}), nil
		case "/gmail/v1/users/me/messages":
			if r.URL.Query().Get("labelIds") != "INBOX" {
				t.Fatal("unscoped request")
			}
			return jsonReply(obj{"messages": []obj{{"id": "abc"}}}), nil
		case "/gmail/v1/users/me/messages/abc":
			if r.URL.Query().Get("format") != "metadata" {
				t.Fatal("not a metadata request")
			}
			return jsonReply(obj{"payload": obj{"headers": []obj{{"name": "Subject", "value": "Private subject"}, {"name": "To", "value": "hidden"}}}}), nil
		}
		t.Fatal("unexpected upstream")
		return nil, nil
	})
	data := p.call("bob", "connections", finish, 200)
	p.call("bob", "connections", finish, 409)
	if calls != 2 {
		t.Fatal("replayed code")
	}
	raw, _ := json.Marshal(data)
	if strings.Contains(string(raw), "token") || strings.Contains(string(raw), "subject") {
		t.Fatal("secret in account response")
	}
	path, _, _ := p.svc.scope(context.Background(), principal{UID: "bob"}, p.tenant)
	stored, _ := p.svc.db.read(context.Background(), "connections/"+hash(path))
	if strings.Contains(string(stored.Data), "sensitive-token") || strings.Contains(string(stored.Data), "rotating-token") {
		t.Fatal("plaintext credentials in database")
	}
	links := data["links"].([]any)
	id := links[0].(map[string]any)["id"]
	if data["linked"] != id {
		t.Fatal("missing approved account")
	}
	if len(p.call("owner", "connections", nil, 200)["links"].([]any)) > 0 {
		t.Fatal("organisation owner sees private connections")
	}
	req := obj{"id": id, "version": data["version"], "action": "preview", "collection": "other"}
	p.call("bob", "connections", req, 403)
	req["collection"] = "INBOX"
	result := p.call("bob", "connections", req, 200)
	raw, _ = json.Marshal(result)
	if !strings.Contains(string(raw), "Private subject") || strings.Contains(string(raw), "hidden") {
		t.Fatal("incorrect mail projection")
	}
	req["action"] = "disconnect"
	p.call("bob", "connections", req, 200)
	req["action"] = "preview"
	p.call("bob", "connections", req, 409)
}
func TestCalendarIdentityAndWorkspaceChecks(t *testing.T) {
	p := newPilot(t)
	p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host == "www.googleapis.com" {
			return jsonReply(obj{"items": []obj{{"id": "1", "iCalUID": "same", "summary": "Meet", "start": obj{"dateTime": "2027-01-22T12:00:00+13:00"}, "end": obj{"dateTime": "2027-01-22T12:30:00+13:00"}}}}), nil
		}
		if r.URL.Host == "graph.microsoft.com" {
			return jsonReply(obj{"value": []obj{{"id": "2", "iCalUId": "same", "subject": "Meeting", "start": obj{"dateTime": "2027-01-21T23:00:00.0000000", "timeZone": "UTC"}, "end": obj{"dateTime": "2027-01-21T23:30:00.0000000", "timeZone": "UTC"}}}}), nil
		}
		if r.URL.Host == "app.letsgogtm.com" {
			return jsonReply(obj{"result": obj{"items": []obj{{"workspaceId": "outside", "assigneeUid": "u", "id": "item", "title": "Forbidden"}}}}), nil
		}
		if r.URL.Host == "api.atlassian.com" && r.Method == "POST" {
			raw, _ := io.ReadAll(r.Body)
			if !strings.Contains(string(raw), "assignee = currentUser()") {
				t.Fatal("unscoped Jira")
			}
			return jsonReply(obj{"issues": []obj{{"id": "100", "key": "ABC-1", "fields": obj{"summary": "Fix report"}}}}), nil
		}
		t.Fatal("unknown source")
		return nil, nil
	})
	load := func(name string) ([]intake, error) {
		items, _, e := p.svc.preview(context.Background(), account{Subject: "u", Provider: name}, "fake", "sample")
		return items, e
	}
	one, e := load("gcal")
	two, e2 := load("mscal")
	if e != nil || e2 != nil || len(one) != 1 || len(two) != 1 || one[0].Key != two[0].Key || one[0].Minutes != 30 || two[0].Minutes != 30 {
		t.Fatal("duplicate or invalid calendar event")
	}
	if _, e = load("go"); e != forbidden {
		t.Fatal("cross-workspace item")
	}
	if issues, e := load("jira"); e != nil || len(issues) != 1 || !strings.Contains(issues[0].Title, "ABC-1") {
		t.Fatal("Jira preview")
	}
}
