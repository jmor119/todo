package main

import (
	"context"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

// Pre-registered public clients only. No client-controlled discovery URL is fetched.
type remoteConfig struct {
	Origin  string
	Clients map[string]string
}

func newRemote(project string) *remoteConfig {
	return &remoteConfig{"https://" + project + ".web.app", map[string]string{
		"loops-claude":  "https://claude.ai/api/mcp/auth_callback",
		"loops-desktop": "http://127.0.0.1:4174/finish",
		"https://vscode.dev/oauth/client-metadata.json": "http://127.0.0.1:33418/",
	}}
}

func localRemote() *remoteConfig {
	m := newRemote("todo-test-3e90b")
	m.Origin = "http://127.0.0.1:4173"
	delete(m.Clients, "loops-claude")
	return m
}

type consentRequest struct {
	Client, Redirect, Resource, Challenge, State, Scope, Method, Response string
}

func (m *remoteConfig) allowed(c consentRequest) bool {
	if c.Client == "" || c.Redirect == "" || m.Clients[c.Client] != c.Redirect || c.Resource != m.Origin+"/mcp" || c.Method != "S256" || c.Response != "code" {
		return false
	}
	if !pkce.MatchString(c.Challenge) || len(c.Challenge) != 43 || !validText(c.State, 1024) {
		return false
	}
	return c.Scope == "tasks.read" || c.Scope == "tasks.read tasks.write"
}

var pkce = regexp.MustCompile("^[a-zA-Z0-9._~-]{43,128}$")

func fromURL(q url.Values) consentRequest {
	scope := q.Get("scope")
	if scope == "" {
		scope = "tasks.read"
	}
	return consentRequest{q.Get("client_id"), q.Get("redirect_uri"), q.Get("resource"), q.Get("code_challenge"), q.Get("state"), scope, q.Get("code_challenge_method"), q.Get("response_type")}
}

type accessGrant struct {
	Token, UID, Tenant, Membership, Space, Client, Redirect, Challenge, Scope, ID string
	Expires                                                                       int64
}
type permission struct {
	ID     string `json:"id"`
	Client string `json:"client"`
	Space  string `json:"space"`
	Scope  string `json:"scope"`
	Until  int64  `json:"until"`
	Active bool   `json:"active"`
}

func (s service) grants(ctx context.Context, path string) ([]permission, string, error) {
	row, e := s.db.read(ctx, path)
	if e != nil {
		return nil, "", e
	}
	records := []permission{}
	if row.Version != "" && json.Unmarshal(row.Data, &records) != nil {
		return nil, "", unavailable
	}
	current := []permission{}
	for _, p := range records {
		if p.Until > time.Now().Unix() {
			current = append(current, p)
		}
	}
	return current, row.Version, nil
}
func (s service) writeGrants(ctx context.Context, key, version string, perms []permission, guard *guard) error {
	raw, _ := json.Marshal(perms)
	_, e := s.db.save(ctx, key, list{raw, version}, guard)
	return e
}

// Codes and access tokens have different audience-bound encryption contexts.
// The database contains revocation records, never the original login bearer.
func (s service) encodeGrant(kind string, grant accessGrant) (string, error) {
	raw, _ := json.Marshal(grant)
	blob, e := s.ai.seal(s.remote.Origin+"/mcp/"+kind, string(raw))
	if e != nil {
		return "", e
	}
	b, _ := base64.StdEncoding.DecodeString(blob)
	return base64.RawURLEncoding.EncodeToString(b), nil
}
func (s service) decodeGrant(kind, token string) (accessGrant, error) {
	var g accessGrant
	if len(token) > 24000 {
		return g, forbidden
	}
	b, e := base64.RawURLEncoding.DecodeString(token)
	if e != nil {
		return g, forbidden
	}
	raw, e := s.ai.open(s.remote.Origin+"/mcp/"+kind, base64.StdEncoding.EncodeToString(b))
	if e != nil || json.Unmarshal([]byte(raw), &g) != nil || g.Expires <= time.Now().Unix() || !uidPattern.MatchString(g.UID) || s.remote.Clients[g.Client] != g.Redirect {
		return g, forbidden
	}
	return g, nil
}
func (s service) consent(ctx context.Context, actor principal, r *http.Request) (any, error) {
	if s.remote == nil || s.ai == nil {
		return nil, forbidden
	}
	tenant := r.Header.Get("X-Loops-Tenant")
	path, check, e := s.scope(ctx, actor, tenant)
	if e != nil {
		return nil, e
	}
	key := "mcpGrants/" + hash(path)
	perms, version, e := s.grants(ctx, key)
	if e != nil {
		return nil, e
	}
	if r.Method == "GET" {
		return obj{"permissions": perms, "endpoint": s.remote.Origin + "/mcp"}, nil
	}
	var req struct {
		Action, Space, ID string
		Request           consentRequest
	}
	if r.Method != "POST" || decode(r, &req) != nil {
		return nil, invalid
	}
	if req.Action == "revoke" {
		for i, p := range perms {
			if p.ID == req.ID {
				perms = append(perms[:i], perms[i+1:]...)
				return obj{"permissions": perms}, s.writeGrants(ctx, key, version, perms, check)
			}
		}
		return nil, forbidden
	}
	c := req.Request
	if !s.remote.allowed(c) {
		return nil, forbidden
	}
	if req.Action == "preview" {
		return obj{"client": c.Client, "scope": c.Scope, "redirect": c.Redirect}, nil
	}
	if req.Action != "allow" && req.Action != "deny" {
		return nil, invalid
	}
	location, _ := url.Parse(c.Redirect)
	params := location.Query()
	params.Set("state", c.State)
	if req.Action == "deny" {
		params.Set("error", "access_denied")
	} else {
		if req.Space != "unfiled" {
			if !itemID.MatchString(req.Space) {
				return nil, invalid
			}
			snapshot, e := s.db.read(ctx, path)
			if e != nil {
				return nil, e
			}
			var data struct{ Spaces []struct{ ID string } }
			if json.Unmarshal(snapshot.Data, &data) != nil {
				return nil, forbidden
			}
			found := false
			for _, v := range data.Spaces {
				if v.ID == req.Space {
					found = true
				}
			}
			if !found {
				return nil, forbidden
			}
		}
		if len(perms) >= 30 {
			return nil, overLimit
		}
		until := time.Now().Unix() + 90
		id := newID()
		code, e := s.encodeGrant("code", accessGrant{strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "), actor.UID, tenant, hash(path), req.Space, c.Client, c.Redirect, c.Challenge, c.Scope, id, until})
		if e != nil {
			return nil, e
		}
		perms = append(perms, permission{id, c.Client, req.Space, c.Scope, until, false})
		if e := s.writeGrants(ctx, key, version, perms, check); e != nil {
			return nil, e
		}
		params.Set("code", code)
	}
	location.RawQuery = params.Encode()
	return obj{"redirect": location.String()}, nil
}
func (s service) validateRemote(ctx context.Context, g accessGrant, activate, revoke bool) (string, *guard, error) {
	a, e := s.identity(ctx, g.Token)
	if e != nil || a.UID != g.UID {
		return "", nil, forbidden
	}
	path, gc, e := s.scope(ctx, a, g.Tenant)
	if e != nil || hash(path) != g.Membership {
		return "", nil, forbidden
	}
	key := "mcpGrants/" + g.Membership
	perms, v, e := s.grants(ctx, key)
	if e != nil {
		return "", nil, e
	}
	for i, p := range perms {
		if p.ID != g.ID || p.Active == activate || p.Client != g.Client || p.Space != g.Space || p.Scope != g.Scope {
			continue
		}
		if revoke {
			perms = append(perms[:i], perms[i+1:]...)
		} else if activate {
			perms[i].Active = true
			perms[i].Until = g.Expires
		} else {
			return path, &guard{Next: gc, Path: key, Version: v}, nil
		}
		return path, gc, s.writeGrants(ctx, key, v, perms, gc)
	}
	return "", nil, forbidden
}
func respond(w http.ResponseWriter, status int, data any) {
	w.WriteHeader(status)
	if data != nil {
		json.NewEncoder(w).Encode(data)
	}
}
func (s service) remoteHTTP(w http.ResponseWriter, r *http.Request) {
	if s.remote == nil || s.ai == nil {
		w.WriteHeader(404)
		return
	}
	m := s.remote
	ctx, cancel := context.WithTimeout(r.Context(), 18*time.Second)
	defer cancel()
	r.Body = http.MaxBytesReader(w, r.Body, 32768)
	origin := r.Header.Get("Origin")
	if len(r.Header.Values("Origin")) > 1 || origin != "" && origin != m.Origin {
		w.WriteHeader(403)
		return
	}
	w.Header().Set("Referrer-Policy", "no-referrer")
	scopes := []string{"tasks.read", "tasks.write"}
	switch r.URL.Path {
	case "/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp":
		if r.Method != "GET" {
			w.WriteHeader(405)
			return
		}
		respond(w, 200, obj{"resource": m.Origin + "/mcp", "authorization_servers": []string{m.Origin}, "scopes_supported": scopes, "bearer_methods_supported": []string{"header"}})
	case "/.well-known/oauth-authorization-server":
		if r.Method != "GET" {
			w.WriteHeader(405)
			return
		}
		respond(w, 200, obj{"issuer": m.Origin, "authorization_endpoint": m.Origin + "/oauth/authorize", "token_endpoint": m.Origin + "/oauth/token", "revocation_endpoint": m.Origin + "/oauth/revoke", "scopes_supported": scopes, "grant_types_supported": []string{"authorization_code"}, "token_endpoint_auth_methods_supported": []string{"none"}, "response_types_supported": []string{"code"}, "code_challenge_methods_supported": []string{"S256"}})
	case "/oauth/authorize":
		q := fromURL(r.URL.Query())
		if r.Method != "GET" || !m.allowed(q) {
			respond(w, 400, obj{"error": "invalid_request"})
			return
		}
		raw, _ := json.Marshal(q)
		w.Header().Set("Location", m.Origin+"/#authorize="+base64.RawURLEncoding.EncodeToString(raw))
		w.WriteHeader(303)
	case "/oauth/token", "/oauth/revoke":
		if r.Method != "POST" || r.URL.RawQuery != "" || strings.Split(r.Header.Get("Content-Type"), ";")[0] != "application/x-www-form-urlencoded" || r.ParseForm() != nil {
			respond(w, 400, obj{"error": "invalid_request"})
			return
		}
		form := r.PostForm
		if r.URL.Path == "/oauth/revoke" {
			grant, e := s.decodeGrant("access", form.Get("token"))
			if e == nil && grant.Client == form.Get("client_id") {
				_, _, e = s.validateRemote(ctx, grant, false, true)
				if e == conflict || e == unavailable {
					w.WriteHeader(503)
					return
				}
			}
			respond(w, 200, obj{})
			return
		}
		g, e := s.decodeGrant("code", form.Get("code"))
		verifier := form.Get("code_verifier")
		if e != nil || form.Get("grant_type") != "authorization_code" || form.Get("resource") != m.Origin+"/mcp" || form.Get("redirect_uri") != g.Redirect || form.Get("client_id") != g.Client || !pkce.MatchString(verifier) || subtle.ConstantTimeCompare([]byte(challenge(verifier)), []byte(g.Challenge)) != 1 {
			respond(w, 400, obj{"error": "invalid_grant"})
			return
		}
		g.Expires = time.Now().Unix() + 900
		if _, _, e := s.validateRemote(ctx, g, true, false); e != nil {
			respond(w, 400, obj{"error": "invalid_grant"})
			return
		}
		bearer, e := s.encodeGrant("access", g)
		if e != nil {
			w.WriteHeader(503)
			return
		}
		respond(w, 200, obj{"access_token": bearer, "token_type": "Bearer", "expires_in": 900, "scope": g.Scope})
	case "/mcp":
		if r.URL.RawQuery != "" {
			w.WriteHeader(400)
			return
		}
		if r.Method != "POST" {
			w.Header().Set("Allow", "POST")
			w.WriteHeader(405)
			return
		}
		token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		g, e := s.decodeGrant("access", token)
		var path string
		var gc *guard
		if ok && e == nil && len(r.Header.Values("Authorization")) == 1 {
			path, gc, e = s.validateRemote(ctx, g, false, false)
		}
		if e != nil || path == "" {
			w.Header().Set("WWW-Authenticate", `Bearer resource_metadata="`+m.Origin+`/.well-known/oauth-protected-resource/mcp"`)
			w.WriteHeader(401)
			return
		}
		s.rpc(ctx, w, r, g, path, gc)
	default:
		w.WriteHeader(404)
	}
}
