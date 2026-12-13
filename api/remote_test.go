package main

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestRemoteConsentEndToEnd(t *testing.T) {
	p := newPilot(t)
	p.svc.remote = newRemote("todo-test-3e90b")
	origin := p.svc.remote.Origin
	path, _, _ := p.svc.scope(context.Background(), principal{UID: "bob"}, p.tenant)
	read := func(method, where, payload, token, source string, want int) obj {
		t.Helper()
		r := httptest.NewRequest(method, where, strings.NewReader(payload))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		if source != "" {
			r.Header.Set("Origin", source)
		}
		if strings.HasPrefix(where, "/oauth/") {
			r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		} else {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		p.svc.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s got %d expected %d", where, w.Code, want)
		}
		if w.Code == 303 {
			if !strings.HasPrefix(w.Header().Get("Location"), origin+"/#authorize=") {
				t.Fatal("invalid return origin")
			}
			return nil
		}
		var result obj
		json.Unmarshal(w.Body.Bytes(), &result)
		return result
	}
	if read("GET", "/.well-known/oauth-protected-resource/mcp", "", "", "", 200)["resource"] != origin+"/mcp" {
		t.Fatal("resource")
	}
	read("POST", "/mcp", "{}", "", "", 401)
	read("POST", "/mcp", "{}", "", "https://untrusted.example", 403)
	verifier := strings.Repeat("v", 60)
	req := consentRequest{Client: "loops-claude", Resource: origin + "/mcp", Method: "S256", Response: "code", Challenge: challenge(verifier), State: "client-state", Redirect: "https://other.example", Scope: "tasks.read"}
	p.call("bob", "consent", obj{"action": "allow", "space": "unfiled", "request": req}, 403)
	req.Redirect = p.svc.remote.Clients[req.Client]
	p.call("bob", "consent", obj{"action": "allow", "space": "missing", "request": req}, 400)
	values := url.Values{"response_type": {"code"}, "state": {req.State}, "client_id": {req.Client}, "redirect_uri": {req.Redirect}, "resource": {req.Resource}, "code_challenge": {req.Challenge}, "code_challenge_method": {"S256"}}
	read("GET", "/oauth/authorize?"+values.Encode(), "", "", "", 303)
	issue := func(scope string) string {
		req.Scope = scope
		response := p.call("bob", "consent", obj{"action": "allow", "space": "unfiled", "request": req}, 200)
		u, e := url.Parse(response["redirect"].(string))
		if e != nil || u.Query().Get("state") != req.State {
			t.Fatal("bad redirect")
		}
		form := url.Values{"client_id": {req.Client}, "redirect_uri": {req.Redirect}, "resource": {req.Resource}, "grant_type": {"authorization_code"}, "code": {u.Query().Get("code")}, "code_verifier": {strings.Repeat("b", 60)}}
		read("POST", "/oauth/token", form.Encode(), "", "", 400)
		form.Set("code_verifier", verifier)
		token := read("POST", "/oauth/token", form.Encode(), "", "", 200)["access_token"].(string)
		read("POST", "/oauth/token", form.Encode(), "", "", 400)
		return token
	}
	const write = "tasks.read tasks.write"
	token := issue("tasks.read")
	list := `{"jsonrpc":"2.0","id":1,"method":"tools/list"}`
	capture := `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"capture","arguments":{"title":"Buy milk","id":"a1234567-1234-1234-1234-123456789abc"}}}`
	read("POST", "/mcp", `{"jsonrpc":"2.0","method":"notifications/initialized"}`, token, "", 202)
	raw, _ := json.Marshal(read("POST", "/mcp", list, token, "", 200))
	if strings.Contains(string(raw), "capture") {
		t.Fatal("read-only tool discovery")
	}
	if read("POST", "/mcp", capture, token, "", 200)["error"] == nil {
		t.Fatal("write on read only")
	}
	token = issue(write)
	for i := 0; i < 2; i++ {
		out := read("POST", "/mcp", capture, token, "", 200)
		raw, _ = json.Marshal(out)
		if !strings.Contains(string(raw), "Buy milk") {
			t.Fatal("capture failed")
		}
	}
	stored, _ := p.svc.db.read(context.Background(), path)
	var d struct{ Items []obj }
	json.Unmarshal(stored.Data, &d)
	if len(d.Items) != 1 {
		t.Fatal("duplicate capture")
	}
	grant, e := p.svc.decodeGrant("access", token)
	if e != nil {
		t.Fatal(e)
	}
	_, check, e := p.svc.validateRemote(context.Background(), grant, false, false)
	if e != nil {
		t.Fatal(e)
	}
	p.call("bob", "consent", obj{"action": "revoke", "id": grant.ID}, 200)
	read("POST", "/mcp", list, token, "", 401)
	if _, e := p.svc.db.save(context.Background(), path, stored, check); e != conflict {
		t.Fatal("write after revocation")
	}
	token = issue(write)
	p.call("owner", "tenants", obj{"action": "remove", "tenant": p.tenant, "member": "bob"}, 200)
	read("POST", "/mcp", list, token, "", 401)
	p.join("bob")
	read("POST", "/mcp", list, token, "", 401)
}
func TestRemoteSpaceFilter(t *testing.T) {
	p := newPilot(t)
	p.tenant = "personal"
	space := "a1234567-abcd-abcd-1234-123456789abc"
	p.call("owner", "list", obj{"data": obj{"version": 1, "items": []obj{{"id": "a", "space": "", "list": "inbox", "title": "Secret"}, {"id": "b", "space": space, "list": "inbox", "title": "Visible"}}, "spaces": []obj{{"id": space}}, "projects": []string{}}}, 200)
	result, e := p.svc.remoteTool(context.Background(), "privateLists/owner", nil, accessGrant{Space: space}, "list_items", obj{"list": "inbox"})
	raw, _ := json.Marshal(result)
	if e != nil || strings.Contains(string(raw), "Secret") || !strings.Contains(string(raw), "Visible") {
		t.Fatal("cross-space record")
	}
}
