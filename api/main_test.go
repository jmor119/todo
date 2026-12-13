package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestAccessBoundaries(t *testing.T) {
	file := filepath.Join(t.TempDir(), "db")
	key := bytes.Repeat([]byte("1"), 32)
	db, e := openDisk(file, key)
	if e != nil {
		t.Fatal(e)
	}
	s := service{
		identity: func(_ context.Context, token string) (principal, error) {
			if token == "alpha" || token == "beta" || token == "gamma" {
				return principal{token, token + "@example.test"}, nil
			}
			return principal{}, errors.New("denied")
		},
		db: db,
	}
	req := func(method, token, path, tenant, body string, want int) map[string]any {
		t.Helper()
		r := httptest.NewRequest(method, "/api/v1/"+path, strings.NewReader(body))
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		r.Header.Set("Content-Type", "application/json")
		if tenant != "" {
			r.Header.Set("X-Loops-Tenant", tenant)
		}
		w := httptest.NewRecorder()
		s.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s %s got %d want %d", method, token, path, w.Code, want)
		}
		if w.Header().Get("Cache-Control") != "private, no-store" {
			t.Fatal("private caching")
		}
		var out map[string]any
		if want == 200 && json.Unmarshal(w.Body.Bytes(), &out) != nil {
			t.Fatal("bad response")
		}
		return out
	}
	const payload = `{"data":{"version":1,"items":[{"title":"sensitive note"}],"spaces":[],"projects":[]},"version":""}`
	req("GET", "", "list", "personal", "", 401)
	req("GET", "expired", "tenants", "", "", 401)
	req("GET", "alpha", "list", "", "", 400)
	req("PUT", "alpha", "list", "personal", `{"uid":"beta"}`, 400)
	req("PUT", "alpha", "list", "personal", payload, 200)
	req("PUT", "alpha", "list", "personal", payload, 409)
	req("GET", "beta", "list/alpha", "personal", "", 404)
	req("GET", "beta", "list?uid=alpha", "personal", "", 400)
	req("PUT", "alpha", "list", "personal", strings.Repeat("x", maxList+1200), 400)
	if req("GET", "beta", "list", "personal", "", 200)["data"] != nil {
		t.Fatal("cross-user leak")
	}
	post := func(actor string, v map[string]string, want int) map[string]any {
		t.Helper()
		raw, _ := json.Marshal(v)
		return req("POST", actor, "tenants", "", string(raw), want)
	}
	newTeam := func() string {
		return post("alpha", map[string]string{"action": "create", "name": "Team"}, 200)["id"].(string)
	}
	id := newTeam()
	second := newTeam()
	if id == second {
		t.Fatal("same-name tenants collided")
	}
	req("GET", "beta", "list", id, "", 403)
	req("PUT", "beta", "list", id, payload, 403)
	if req("GET", "alpha", "list", id, "", 200)["data"] != nil {
		t.Fatal("personal list crossed into organisation")
	}
	invite := map[string]string{"action": "invite", "tenant": id, "email": "beta@example.test"}
	code := post("alpha", invite, 200)["code"].(string)
	join := map[string]string{"action": "join", "code": code}
	post("gamma", join, 403)
	post("beta", join, 200)
	post("beta", join, 403)
	post("beta", invite, 403)
	post("beta", map[string]string{"action": "members", "tenant": id}, 403)
	req("PUT", "beta", "list", id, payload, 200)
	req("GET", "beta", "list", second, "", 403)
	if req("GET", "alpha", "list", id, "", 200)["data"] != nil {
		t.Fatal("owner saw member private work")
	}
	if n := len(req("GET", "beta", "tenants", "", "", 200)["tenants"].([]any)); n != 2 {
		t.Fatalf("unexpected memberships %d", n)
	}
	prev, cond, e := s.scope(context.Background(), principal{UID: "beta"}, id)
	if e != nil {
		t.Fatal(e)
	}
	old, _ := db.read(context.Background(), prev)
	post("alpha", map[string]string{"action": "remove", "tenant": id, "member": "beta"}, 200)
	if _, e = db.save(context.Background(), prev, old, cond); e != conflict {
		t.Fatal("stale member write succeeded")
	}
	req("GET", "beta", "list", id, "", 403)
	req("PUT", "beta", "list", id, payload, 403)
	post("beta", join, 403)
	join["code"] = post("alpha", invite, 200)["code"].(string)
	post("beta", join, 200)
	if req("GET", "beta", "list", id, "", 200)["data"] != nil {
		t.Fatal("former membership leaked")
	}
	raw, _ := os.ReadFile(file)
	if bytes.Contains(raw, []byte("sensitive note")) {
		t.Fatal("plaintext storage")
	}
	if _, e := openDisk(file, make([]byte, 32)); e == nil {
		t.Fatal("wrong key")
	}
	reopened, e := openDisk(file, key)
	if e != nil {
		t.Fatal(e)
	}
	s.db = reopened
	if req("GET", "alpha", "list", "personal", "", 200)["data"] == nil {
		t.Fatal("lost record")
	}
}
