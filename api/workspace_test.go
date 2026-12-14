package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type roundTrip func(*http.Request) (*http.Response, error)

func (fn roundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }

type pilot struct {
	t      *testing.T
	svc    service
	tenant string
}

func (p pilot) call(who, endpoint string, fields obj, status int) obj {
	p.t.Helper()
	body, _ := json.Marshal(fields)
	method := "POST"
	if fields == nil {
		method = "GET"
	} else if endpoint == "list" {
		method = "PUT"
	}
	r := httptest.NewRequest(method, "/api/v1/"+endpoint, bytes.NewReader(body))
	r.Header.Set("Authorization", "Bearer "+who)
	r.Header.Set("X-Loops-Tenant", p.tenant)
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	p.svc.ServeHTTP(w, r)
	if w.Code != status {
		p.t.Fatalf("%s %s %v got %d want %d", who, endpoint, fields["action"], w.Code, status)
	}
	if strings.Contains(w.Body.String(), "sample-test-credential") {
		p.t.Fatal("leaked secret")
	}
	var out obj
	if status == 200 && json.Unmarshal(w.Body.Bytes(), &out) != nil {
		p.t.Fatal("invalid JSON")
	}
	return out
}
func (p pilot) join(name string) {
	x := p.call("owner", "tenants", obj{"action": "invite", "email": name + "@example.test", "tenant": p.tenant}, 200)
	p.call(name, "tenants", obj{"action": "join", "code": x["code"]}, 200)
}
func newPilot(t *testing.T) pilot {
	k := bytes.Repeat([]byte("1"), 32)
	db, e := openDisk(filepath.Join(t.TempDir(), "db"), k)
	if e != nil {
		t.Fatal(e)
	}
	p := pilot{t, service{db: db, ai: newAssistant(k, true), identity: func(_ context.Context, token string) (principal, error) {
		return principal{token, token + "@example.test"}, nil
	}}, "personal"}
	p.tenant = p.call("owner", "tenants", obj{"action": "create", "name": "Pilot"}, 200)["id"].(string)
	p.join("bob")
	return p
}
func TestDiscoverModelsIsOwnerOnlyAndDoesNotSaveKeys(t *testing.T) {
	p := newPilot(t)
	key := "sample-test-credential"
	ask := obj{"action": "models", "provider": "openai", "key": key}
	p.call("bob", "ai", ask, 403)
	p.call("outsider", "ai", ask, 403)
	p.call("owner", "ai", obj{"action": "models", "provider": "local"}, 400)
	p.call("owner", "ai", obj{"action": "models", "provider": "unknown", "key": key}, 400)
	p.call("owner", "ai", obj{"action": "models", "provider": "claude"}, 400)
	for _, name := range []string{"openai", "claude", "gemini", "grok", "local", "llama"} {
		if localModel(name) {
			p.tenant = "personal"
			ask["key"] = ""
		}
		ask["provider"] = name
		p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != catalogs[name] || r.Body != nil || r.Method != "GET" {
				t.Fatal("unexpected request")
			}
			if localModel(name) {
				if r.Header.Get("Authorization") != "" || r.Header.Get("X-Api-Key") != "" {
					t.Fatal("credentials in local request")
				}
			} else {
				header, want := "Authorization", "Bearer "+key
				if name == "claude" {
					header, want = "x-api-key", key
				}
				if name == "gemini" {
					header, want = "x-goog-api-key", key
				}
				if r.Header.Get(header) != want {
					t.Fatal("wrong provider auth")
				}
			}
			if name == "gemini" || name == "local" {
				return jsonReply(obj{"models": []obj{{"name": "models/choice", "supportedGenerationMethods": []string{"generateContent"}}, {"name": "embedding-only"}}}), nil
			}
			return jsonReply(obj{"data": []obj{{"id": "choice"}, {"id": "choice"}, {"id": "<html>"}, {"id": "image-gen"}}}), nil
		})
		out := p.call("owner", "ai", ask, 200)
		ids := out["items"].([]any)
		if len(ids) != 1 || ids[0] != "choice" {
			t.Fatal("unexpected catalogue")
		}
		info := p.call("owner", "ai", nil, 200)
		if info["version"] != "" || info["used"] != float64(0) || info["active"] != "" {
			t.Fatal("discovery mutated settings")
		}
	}
	p.tenant = "personal"
	p.call("owner", "ai", obj{"action": "models", "provider": "local", "key": key}, 400)
	p.svc.ai.local = false
	p.call("owner", "ai", obj{"action": "models", "provider": "llama"}, 400)
	saved := p.call("owner", "ai", obj{"action": "configure", "provider": "openai", "key": key, "model": "choice", "limit": 5}, 200)
	p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		if r.Header.Get("Authorization") != "Bearer "+key {
			t.Fatal("did not use saved key")
		}
		return &http.Response{StatusCode: 401, Body: io.NopCloser(strings.NewReader(key))}, nil
	})
	if p.call("owner", "ai", obj{"action": "models", "provider": "openai", "version": saved["version"]}, 200)["problem"] != "credentials" {
		t.Fatal("did not handle key refusal")
	}
}
func TestTeamProjectionsAndConsent(t *testing.T) {
	p := newPilot(t)
	p.join("eve")
	p.call("outsider", "team", nil, 403)
	bob := p.call("bob", "team", nil, 200)
	req := obj{"action": "send", "to": bob["me"], "kind": "request", "version": bob["version"], "title": "Ask for a quote", "id": newID()}
	p.call("owner", "team", req, 403)
	ver := p.call("bob", "team", obj{"action": "intake", "version": bob["version"], "enabled": true}, 200)["version"]
	req["version"] = ver
	next := p.call("owner", "team", req, 200)["version"]
	p.call("owner", "team", req, 409)
	if len(p.call("eve", "team", nil, 200)["items"].([]any)) != 0 {
		t.Fatal("third party saw a request")
	}
	p.call("owner", "team", obj{"action": "dismiss", "id": req["id"], "version": next}, 403)
	p.call("bob", "team", obj{"action": "dismiss", "id": req["id"], "version": next}, 200)
	req["kind"] = "share"
	req["to"] = "all"
	req["version"] = p.call("owner", "team", nil, 200)["version"]
	next = p.call("owner", "team", req, 200)["version"]
	if len(p.call("bob", "team", nil, 200)["items"].([]any)) != 1 {
		t.Fatal("missing projection")
	}
	p.join("later")
	if len(p.call("later", "team", nil, 200)["items"].([]any)) != 0 {
		t.Fatal("audience expanded")
	}
	p.call("owner", "tenants", obj{"action": "remove", "member": "bob", "tenant": p.tenant}, 200)
	p.call("bob", "team", nil, 403)
	p.join("bob")
	fresh := p.call("bob", "team", nil, 200)
	if len(fresh["items"].([]any)) != 0 || fresh["enabled"].(bool) || fresh["me"] == bob["me"] {
		t.Fatal("old access revived")
	}
	p.call("owner", "team", obj{"action": "withdraw", "id": req["id"], "version": next}, 409)
	p.call("owner", "team", obj{"action": "withdraw", "id": req["id"], "version": p.call("owner", "team", nil, 200)["version"]}, 200)
}
func TestDelegation(t *testing.T) {
	p := newPilot(t)
	bob := p.call("bob", "team", nil, 200)
	v := p.call("bob", "team", obj{"action": "intake", "version": bob["version"], "enabled": true}, 200)["version"]
	id := newID()
	v = p.call("owner", "team", obj{"action": "send", "id": id, "to": bob["me"], "kind": "delegate", "title": "Order parts", "version": v}, 200)["version"]
	p.call("owner", "team", obj{"action": "accept", "id": id, "version": v}, 403)
	p.call("bob", "team", obj{"action": "finish", "id": id, "version": v}, 400)
	for _, step := range [][2]string{{"bob", "counter"}, {"owner", "agree"}, {"bob", "start"}, {"bob", "finish"}} {
		v = p.call(step[0], "team", obj{"action": step[1], "date": "2027-02-06", "id": id, "version": v}, 200)["version"]
	}
	for _, u := range []string{"owner", "bob"} {
		item := p.call(u, "team", nil, 200)["items"].([]any)[0].(map[string]any)
		if item["state"] != "Done" || item["date"] != "2027-02-06" {
			t.Fatal("different commitment")
		}
	}
}
func TestAISecretsScopeVersionBudget(t *testing.T) {
	p := newPilot(t)
	conf := obj{"action": "configure", "provider": "openai", "model": "model-1", "inputRate": 2, "outputRate": 10, "limit": 1, "key": "sample-test-credential"}
	p.call("bob", "ai", conf, 403)
	p.call("guest", "ai", nil, 403)
	info := p.call("owner", "ai", conf, 200)
	conf["version"] = info["version"]
	conf["provider"] = "local"
	p.call("owner", "ai", conf, 400)
	doc, _ := p.svc.db.read(context.Background(), "teamAI/"+p.tenant)
	if bytes.Contains(doc.Data, []byte("sample-test-credential")) {
		t.Fatal("credential not encrypted")
	}
	var settings aiSettings
	json.Unmarshal(doc.Data, &settings)
	if _, e := p.svc.ai.open("personalAI/owner/openai", settings.Profiles["openai"].Box); e == nil {
		t.Fatal("key replayed in another scope")
	}
	list := p.call("bob", "list", obj{"data": obj{"version": 1, "spaces": []string{}, "projects": []string{}, "items": []obj{
		{"id": "a", "list": "ready", "title": "Choose me", "input": "private original", "minutes": 5, "energy": "Low", "context": "Home", "priority": 2, "space": "blue"},
		{"id": "b", "list": "inbox", "title": "private title", "space": "green"},
	}}}, 200)
	calls := 0
	p.svc.ai.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		calls++
		body, _ := io.ReadAll(r.Body)
		if !bytes.Contains(body, []byte("Choose me")) || bytes.Contains(body, []byte("private")) || r.Header.Get("Authorization") != "Bearer sample-test-credential" || r.URL.String() != routes["openai"] {
			t.Fatal("unsafe AI request")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"usage":{"prompt_tokens":50,"completion_tokens":10},"choices":[{"message":{"content":"{\"choice\":1,\"reason\":\"quick\"}"}}]}`))}, nil
	})
	q := obj{"version": info["version"], "action": "rank", "ids": []string{"a"}, "listVersion": list["version"], "scope": "red"}
	p.call("bob", "ai", q, 400)
	q["scope"] = "blue"
	p.call("owner", "ai", q, 409)
	if p.call("bob", "ai", q, 200)["id"] != "a" {
		t.Fatal("wrong action")
	}
	p.call("bob", "ai", q, 409)
	fresh := p.call("bob", "ai", nil, 200)
	cost := p.call("owner", "ai", nil, 200)["usage"].(obj)["openai / model-1"].(obj)
	if cost["estimate"] != 0.0002 || cost["input"] != float64(50) {
		t.Fatal("incorrect token costs")
	}
	if fresh["usage"] != nil || fresh["log"] != nil || fresh["admin"].(bool) {
		t.Fatal("member got admin metadata")
	}
	q["version"] = fresh["version"]
	p.call("bob", "ai", q, 429)
	if calls != 1 {
		t.Fatal("double billed")
	}
	p.tenant = "personal"
	if p.call("owner", "ai", nil, 200)["active"] != "" {
		t.Fatal("cross tenant AI")
	}
}
func TestProviderBoundaries(t *testing.T) {
	a := newAssistant(bytes.Repeat([]byte("x"), 32), true)
	for _, provider := range []string{"openai", "claude", "grok", "gemini", "local", "llama"} {
		a.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
			if r.URL.String() != routes[provider] {
				t.Fatal("wrong endpoint")
			}
			if localModel(provider) {
				info, hasDeadline := r.Context().Deadline()
				if !hasDeadline || time.Until(info) < time.Minute {
					t.Fatal("no local cold-start allowance")
				}
				var payload obj
				if json.NewDecoder(r.Body).Decode(&payload) != nil || payload["temperature"] != float64(0) || payload["response_format"] == nil {
					t.Fatal("missing local response constraints")
				}
			}
			if localModel(provider) && r.Header.Get("Authorization") != "" {
				t.Fatal("credential passed to local endpoint")
			}
			if provider == "claude" && r.Header.Get("x-api-key") == "" {
				t.Fatal("missing header")
			}
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"content":[{"text":"{\"suggestion\":\"Call Pat\"}"}],"choices":[{"message":{"content":"{\"suggestion\":\"Call Pat\"}"}}]}`))}, nil
		})
		out, e := a.ask(context.Background(), provider, "sample", "synthetic", "clarify", []candidate{{Title: "Pat"}})
		if e != nil || out["suggestion"] != "Call Pat" {
			t.Fatal(provider, e)
		}
	}
	a.http.Transport = roundTrip(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"choices":[{"message":{"content":"{\"choice\":99}"}}]}`))}, nil
	})
	if _, e := a.ask(context.Background(), "openai", "sample", "synthetic", "rank", []candidate{{Title: "Test"}}); !errors.Is(e, unavailable) {
		t.Fatal("accepted unknown action")
	}
}
func TestVoiceNote(t *testing.T) {
	p := newPilot(t)
	id := "a1234567-abcd-1234-8abc-123456789abc"
	list := obj{"data": obj{"version": 1, "items": []obj{{"id": id}}, "projects": []string{}, "spaces": []string{}}}
	p.call("owner", "list", list, 200)
	p.call("bob", "list", list, 200)
	audio := base64.StdEncoding.EncodeToString([]byte("OggS synthetic audio bytes"))
	body := obj{"action": "record", "format": "audio/ogg", "audio": audio, "id": id}
	p.call("bob", "memo", body, 200)
	p.call("bob", "memo", body, 409)
	req := obj{"action": "load", "id": id}
	if p.call("owner", "memo", req, 200)["audio"] != nil {
		t.Fatal("owner can hear private audio")
	}
	x := p.call("bob", "memo", req, 200)
	if x["audio"] != audio {
		t.Fatal("audio round trip failed")
	}
	body["version"] = x["version"]
	body["format"] = "audio/mp4"
	p.call("bob", "memo", body, 400)
	p.call("bob", "memo", obj{"action": "erase", "id": id, "version": x["version"]}, 200)
	if p.call("bob", "memo", req, 200)["audio"] != nil {
		t.Fatal("audio remains")
	}
}
func TestSharedSpaceGrantHistory(t *testing.T) {
	p := newPilot(t)
	p.join("eve")
	board := func(who string) obj { return p.call(who, "team", nil, 200) }
	owner := board("owner")
	bob := board("bob")
	eve := board("eve")
	change := obj{"action": "room", "people": []any{bob["me"]}, "title": "Studio", "version": owner["version"]}
	p.call("bob", "team", change, 403)
	p.call("owner", "team", change, 200)
	if len(board("eve")["rooms"].([]any)) != 0 {
		t.Fatal("private space leaked")
	}
	room := board("bob")["rooms"].([]any)[0].(map[string]any)["id"].(string)
	post := obj{"action": "send", "kind": "share", "to": "space:" + room, "title": "Update", "id": newID(), "version": board("eve")["version"]}
	p.call("eve", "team", post, 403)
	p.call("owner", "team", post, 200)
	if len(board("bob")["items"].([]any)) != 1 {
		t.Fatal("post missing")
	}
	change["id"] = room
	change["people"] = []any{eve["me"]}
	change["version"] = board("owner")["version"]
	p.call("owner", "team", change, 200)
	for _, u := range []string{"bob", "eve"} {
		if len(board(u)["items"].([]any)) != 0 {
			t.Fatal("space grant escaped")
		}
	}
}
func TestCategoryProjectionIsAtomic(t *testing.T) {
	p := newPilot(t)
	p.join("eve")
	board := func(who string) obj { return p.call(who, "team", nil, 200) }
	id := newID()
	q := obj{"action": "send", "to": board("bob")["me"], "kind": "share", "label": "Design", "title": "First reviewed title", "status": "Done", "date": "2027-01-11", "id": id, "version": board("owner")["version"], "extras": []obj{{"id": id, "title": "Collision"}}}
	p.call("owner", "team", q, 409)
	if len(board("bob")["items"].([]any)) != 0 {
		t.Fatal("partial share")
	}
	q["extras"] = []obj{{"id": newID(), "title": "Second reviewed title"}}
	p.call("owner", "team", q, 200)
	rows := board("bob")["items"].([]any)
	if len(rows) != 2 || len(board("eve")["items"].([]any)) != 0 {
		t.Fatal("unexpected audience")
	}
	for _, r := range rows {
		x := r.(map[string]any)
		if x["label"] != "Design" || x["id"] != id && (x["date"] != nil || x["status"] != nil) {
			t.Fatal("unapproved fields")
		}
	}
	p.call("owner", "team", q, 409)
}
func TestOrganisationLifecycle(t *testing.T) {
	p := newPilot(t)
	action := func(who, op string, fields obj, status int) obj {
		fields["action"] = op
		fields["tenant"] = p.tenant
		return p.call(who, "tenants", fields, status)
	}
	action("owner", "leave", obj{}, 403)
	action("stranger", "leave", obj{}, 403)
	action("bob", "rename", obj{"name": "Other"}, 403)
	action("owner", "rename", obj{"name": "Other"}, 200)
	invitation := action("owner", "invite", obj{"email": "eve@example.test"}, 200)["code"]
	pending := action("owner", "members", obj{}, 200)["invitations"].([]any)
	handle := pending[0].(map[string]any)["id"]
	if handle == invitation {
		t.Fatal("exposed invitation code")
	}
	action("bob", "cancelInvite", obj{"code": handle}, 403)
	action("owner", "cancelInvite", obj{"code": handle}, 200)
	action("eve", "join", obj{"code": invitation}, 403)
	action("bob", "offerOwner", obj{"member": "bob"}, 403)
	action("owner", "offerOwner", obj{"member": "bob"}, 200)
	action("bob", "declineOwner", obj{}, 200)
	action("bob", "acceptOwner", obj{}, 403)
	action("owner", "offerOwner", obj{"member": "bob"}, 200)
	action("stranger", "acceptOwner", obj{}, 403)
	action("bob", "acceptOwner", obj{}, 200)
	action("owner", "members", obj{}, 403)
	action("bob", "members", obj{}, 200)
	action("owner", "leave", obj{}, 200)
	p.call("owner", "list", nil, 403)
	p.call("owner", "team", nil, 403)
}
func TestPrivateSupportFile(t *testing.T) {
	p := newPilot(t)
	id := "a1234567-abcd-1234-8abc-123456789abc"
	list := obj{"data": obj{"version": 1, "items": []obj{{"id": id}}, "projects": []string{}, "spaces": []string{}}}
	p.call("owner", "list", list, 200)
	p.call("bob", "list", list, 200)
	body := obj{"action": "record", "attachment": true, "filename": "notes.md", "id": id, "format": "text/plain", "content": base64.StdEncoding.EncodeToString([]byte("private notes"))}
	saved := p.call("bob", "memo", body, 200)
	p.call("bob", "memo", body, 409)
	req := obj{"action": "load", "id": id, "attachment": true}
	if p.call("bob", "memo", req, 200)["content"] != body["content"] {
		t.Fatal("private file did not persist")
	}
	if p.call("owner", "memo", req, 200)["content"] != nil {
		t.Fatal("owner read private file")
	}
	if p.call("bob", "memo", obj{"action": "load", "id": id}, 200)["audio"] != nil {
		t.Fatal("file exposed as audio")
	}
	body["version"] = saved["version"]
	for _, bad := range []string{"../notes.md", "danger.exe", "index.html", "photo.jpg"} {
		body["filename"] = bad
		p.call("bob", "memo", body, 400)
	}
	p.call("bob", "memo", obj{"action": "erase", "id": id, "attachment": true, "version": saved["version"]}, 200)
	if p.call("bob", "memo", req, 200)["content"] != nil {
		t.Fatal("file remains")
	}
}
func TestRoutingAndCoordinatorBoundary(t *testing.T) {
	p := newPilot(t)
	p.join("eve")
	tenants := func(who, action string, code int) {
		p.call(who, "tenants", obj{"action": action, "tenant": p.tenant, "member": "bob", "email": "guest@example.test"}, code)
	}
	tenants("bob", "promote", 403)
	tenants("owner", "promote", 200)
	tenants("bob", "invite", 200)
	tenants("bob", "members", 200)
	tenants("bob", "remove", 403)
	tenants("bob", "offerOwner", 403)
	board := func(who string) obj { return p.call(who, "team", nil, 200) }
	owner, bob := board("owner"), board("bob")
	change := obj{"action": "room", "title": "Work", "template": "Issue {title}", "category": "Help", "people": []any{bob["me"]}, "version": owner["version"]}
	p.call("bob", "team", change, 403)
	p.call("owner", "team", change, 200)
	room := board("bob")["rooms"].([]any)[0].(map[string]any)["id"].(string)
	post := obj{"action": "intakePost", "title": "Billing", "to": "space:" + room, "label": "Ignore", "status": "Done", "id": newID(), "version": board("owner")["version"]}
	p.call("eve", "team", post, 403)
	p.call("bob", "team", post, 200)
	got := board("owner")["items"].([]any)[0].(map[string]any)
	if got["title"] != "Issue Billing" || got["label"] != "Help" || got["status"] != nil || len(board("eve")["items"].([]any)) > 0 {
		t.Fatal("intake projection")
	}
	tenants("owner", "demote", 200)
	tenants("bob", "members", 403)
}
