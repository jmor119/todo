package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"os"
	"slices"
	"strings"
	"time"
)

// Endpoints are pinned in code. User choices are data, never an outbound host.
const goIssuer = "https://app.letsgogtm.com"
const msIssuer = "https://login.microsoftonline.com/common/oauth2/v2.0"
const googleAuth = "https://accounts.google.com/o/oauth2/v2/auth"
const googleToken = "https://oauth2.googleapis.com/token"

type oauthApp struct{ ID, Secret string }
type adapter struct{ App, Auth, Token, Scope string }

var providers = map[string]adapter{
	"gmail": {"google", googleAuth, googleToken, "openid email https://www.googleapis.com/auth/gmail.metadata"},
	"gcal":  {"google", googleAuth, googleToken, "openid email https://www.googleapis.com/auth/calendar.readonly"},
	"go":    {"go", goIssuer + "/oauth/authorize", goIssuer + "/oauth/token", "openid projects:read"},
	"jira":  {"jira", "https://auth.atlassian.com/authorize", "https://auth.atlassian.com/oauth/token", "read:jira-work read:me offline_access"},
}

type connectorHub struct {
	apps     map[string]oauthApp
	callback string
}

func newHub(project string, local bool) *connectorHub {
	raw := []byte(os.Getenv("LOOPS_OAUTH_CONFIG"))
	host := "https://" + project + ".web.app"
	if local {
		host = "http://127.0.0.1:4173"
		if len(raw) == 0 {
			file, _ := os.ReadFile("../private/" + project + ".providers.json")
			var cfg struct {
				Project string
				Sources json.RawMessage
			}
			if json.Unmarshal(file, &cfg) == nil && cfg.Project == project {
				raw = cfg.Sources
			}
		}
	}
	h := &connectorHub{map[string]oauthApp{}, host + "/return.html"}
	if len(raw) > 0 && json.Unmarshal(raw, &h.apps) != nil {
		h.apps = map[string]oauthApp{}
	}
	return h
}

type grant struct {
	Scope   string `json:"scope"`
	Access  string `json:"access_token"`
	Refresh string `json:"refresh_token"`
	Expires int64  `json:"expires_in"`
	Until   int64
}
type account struct {
	Auto                          map[string]bool
	Writable                      bool
	Provider, Label, Subject, Box string
	RefreshUntil                  int64
	Routes                        map[string][]string
}
type pending struct {
	Writable                       bool
	Provider, Sealed, State, Label string
	Until                          int64
}
type book struct {
	Links   map[string]account
	Pending pending
}
type linkAction struct {
	Auto, Writable, Confirm                                       bool
	Cursor, Item, Revision, RemoteID, ETag, Start, Title          string
	Minutes                                                       int
	Action, Provider, Label, State, Code, ID, Collection, Version string
	Spaces                                                        []string
}

func safeLabel(s string) bool { return validText(s, 60) && strings.TrimSpace(s) == s }
func challenge(verifier string) string {
	sum := sha256.Sum256([]byte(verifier))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}
func (s service) fetchJSON(ctx context.Context, uri, token string, body any, out any) error {
	method := "GET"
	var input io.Reader
	content := "application/json"
	if body != nil {
		method = "POST"
		if form, ok := body.(url.Values); ok {
			input = strings.NewReader(form.Encode())
			content = "application/x-www-form-urlencoded"
		} else {
			raw, _ := json.Marshal(body)
			input = bytes.NewReader(raw)
		}
	}
	req, e := http.NewRequestWithContext(ctx, method, uri, input)
	if e != nil || req.URL.Scheme != "https" {
		return unavailable
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	req.Header.Set("Accept", "application/json")
	if input != nil {
		req.Header.Set("Content-Type", content)
	}
	res, e := s.ai.http.Do(req)
	if e != nil {
		return unavailable
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return unavailable
	}
	if out == nil {
		return nil
	}
	max := int64(2 << 20)
	if uri == goIssuer+"/api/v1/tools?schemas=true" {
		max = 16 << 20
	}
	raw, e := io.ReadAll(io.LimitReader(res.Body, max+1))
	if e != nil || int64(len(raw)) > max || json.Unmarshal(raw, out) != nil {
		return unavailable
	}
	return nil
}
func (s service) exchange(ctx context.Context, p adapter, form url.Values) (grant, error) {
	app := s.hub.apps[p.App]
	form.Set("client_id", app.ID)
	form.Set("client_secret", app.Secret)
	var payload any = form
	if p.App == "jira" {
		fields := obj{}
		for k := range form {
			fields[k] = form.Get(k)
		}
		payload = fields
	}
	var g grant
	if s.fetchJSON(ctx, p.Token, "", payload, &g) != nil || g.Access == "" {
		return g, unavailable
	}
	if g.Expires <= 0 || g.Expires > 86400 {
		g.Expires = 900
	}
	g.Until = time.Now().Unix() + g.Expires
	if g.Refresh == "" {
		g.Refresh = form.Get("refresh_token")
	}
	return g, nil
}

// Google can return only the subset of permissions that the account holder selected.
func googleAccess(provider string, writable bool, granted string) bool {
	scopes := strings.Fields(granted)
	read := map[string]string{"gmail": "gmail.metadata", "gcal": "calendar.readonly"}[provider]
	const prefix = "https://www.googleapis.com/auth/"
	return read != "" && slices.Contains(scopes, prefix+read) &&
		(!writable || provider == "gcal" && slices.Contains(scopes, prefix+"calendar.events.owned"))
}
func (s service) subject(ctx context.Context, provider, token string) (string, error) {
	endpoint := map[string]string{"google": "https://openidconnect.googleapis.com/v1/userinfo", "microsoft": "https://graph.microsoft.com/v1.0/me?$select=id", "jira": "https://api.atlassian.com/me", "go": goIssuer + "/oauth/userinfo"}[provider]
	var who struct {
		ID, Sub string
		Account string `json:"account_id"`
	}
	if s.fetchJSON(ctx, endpoint, token, nil, &who) != nil {
		return "", unavailable
	}
	sub := who.Sub
	if provider == "microsoft" {
		sub = who.ID
	}
	if provider == "jira" {
		sub = who.Account
	}
	if !validText(sub, 256) {
		return "", unavailable
	}
	return sub, nil
}
func (s service) connections(ctx context.Context, actor principal, r *http.Request) (any, error) {
	tenant := r.Header.Get("X-Loops-Tenant")
	path, gc, e := s.scope(ctx, actor, tenant)
	if e != nil {
		return nil, e
	}
	if s.hub == nil || s.ai == nil {
		return nil, unavailable
	}
	ref := "connections/" + hash(path)
	row, e := s.db.read(ctx, ref)
	if e != nil {
		return nil, e
	}
	b := book{Links: map[string]account{}}
	if row.Version != "" && (json.Unmarshal(row.Data, &b) != nil || b.Links == nil) {
		return nil, unavailable
	}
	save := func() error {
		raw, _ := json.Marshal(b)
		if len(raw) > maxList {
			return invalid
		}
		result, e := s.db.save(ctx, ref, list{raw, row.Version}, gc)
		if e == nil {
			row.Version = result.Version
		}
		return e
	}
	enabled := func(p adapter) bool { app := s.hub.apps[p.App]; return app.ID != "" && app.Secret != "" }
	status := func() obj {
		links := []obj{}
		available := map[string]bool{}
		for name, p := range providers {
			available[name] = enabled(p)
		}
		for id, l := range b.Links {
			links = append(links, obj{"id": id, "provider": l.Provider, "label": l.Label, "routes": l.Routes, "auto": l.Auto, "writable": l.Writable})
		}
		return obj{"links": links, "available": available, "version": row.Version, "callback": s.hub.callback}
	}
	if r.Method == "GET" {
		return status(), nil
	}
	var q linkAction
	if r.Method != "POST" || decode(r, &q) != nil {
		return nil, invalid
	}
	if q.Version != row.Version {
		return nil, conflict
	}
	now := time.Now().Unix()
	if q.Action == "begin" {
		p, ok := providers[q.Provider]
		if !ok || !enabled(p) || !safeLabel(q.Label) {
			return nil, invalid
		}
		state := newID() + newID()
		verifier := newID() + newID()
		sealed, e := s.ai.seal(ref+"/pending", verifier)
		if e != nil {
			return nil, e
		}
		if q.Writable && q.Provider != "gcal" {
			return nil, invalid
		}
		if q.Writable {
			p.Scope += " https://www.googleapis.com/auth/calendar.events.owned"
		}
		b.Pending = pending{q.Writable, q.Provider, sealed, hash(state), q.Label, now + 600}
		if e := save(); e != nil {
			return nil, e
		}
		v := url.Values{"client_id": {s.hub.apps[p.App].ID}, "response_type": {"code"}, "redirect_uri": {s.hub.callback}, "scope": {p.Scope}, "state": {state}}
		if p.App == "jira" {
			v.Set("audience", "api.atlassian.com")
			v.Set("prompt", "consent")
		} else {
			v.Set("code_challenge_method", "S256")
			v.Set("code_challenge", challenge(verifier))
		}
		if p.App == "google" {
			v.Set("access_type", "offline")
			v.Set("include_granted_scopes", "false")
			v.Set("prompt", "consent select_account")
		}
		if p.App == "microsoft" {
			v.Set("prompt", "select_account")
		}
		return obj{"url": p.Auth + "?" + v.Encode(), "version": row.Version}, nil
	}
	if q.Action == "finish" {
		a := b.Pending
		p, ok := providers[a.Provider]
		if !ok || !enabled(p) || hash(q.State) != a.State || now >= a.Until || !validText(q.Code, 8192) {
			return nil, forbidden
		}
		verifier, e := s.ai.open(ref+"/pending", a.Sealed)
		if e != nil {
			return nil, e
		}
		b.Pending = pending{}
		if e := save(); e != nil {
			return nil, e
		}
		form := url.Values{"grant_type": {"authorization_code"}, "code": {q.Code}, "redirect_uri": {s.hub.callback}}
		if p.App != "jira" {
			form.Set("code_verifier", verifier)
		}
		g, e := s.exchange(ctx, p, form)
		if e != nil {
			return nil, e
		}
		if p.App == "google" && !googleAccess(a.Provider, a.Writable, g.Scope) {
			return nil, missingConsent
		}
		sub, e := s.subject(ctx, p.App, g.Access)
		if e != nil {
			return nil, e
		}
		id := hash(a.Provider + "|" + sub)
		old := b.Links[id]
		if old.Routes == nil {
			old.Routes = map[string][]string{}
		}
		if old.Provider == "" && len(b.Links) >= 32 {
			return nil, invalid
		}
		old.Provider = a.Provider
		old.Label = a.Label
		old.Writable = a.Writable
		old.Subject = sub
		raw, _ := json.Marshal(g)
		old.Box, e = s.ai.seal(ref+"/"+id, string(raw))
		if e != nil {
			return nil, e
		}
		b.Links[id] = old
		if e := save(); e != nil {
			return nil, e
		}
		out := status()
		out["linked"] = id
		return out, nil
	}
	l, ok := b.Links[q.ID]
	if !ok {
		return nil, forbidden
	}
	p := providers[l.Provider]
	aad := ref + "/" + q.ID
	raw, e := s.ai.open(aad, l.Box)
	if e != nil {
		return nil, e
	}
	var g grant
	if json.Unmarshal([]byte(raw), &g) != nil {
		return nil, unavailable
	}
	if q.Action == "disconnect" {
		delete(b.Links, q.ID)
		if e := save(); e != nil {
			return nil, e
		}
		out := status()
		if p.App == "go" && g.Refresh != "" {
			out["revoked"] = s.fetchJSON(ctx, goIssuer+"/oauth/revoke", "", url.Values{"token": {g.Refresh}}, nil) == nil
		}
		return out, nil
	}
	if !enabled(p) {
		return nil, unavailable
	}
	if g.Until < now+60 {
		if g.Refresh == "" {
			return nil, unavailable
		}
		// Claim this grant before rotating its refresh token. A competing call must reload.
		if l.RefreshUntil > now {
			return nil, conflict
		}
		l.RefreshUntil = now + 45
		b.Links[q.ID] = l
		if e := save(); e != nil {
			return nil, e
		}
		g, e = s.exchange(ctx, p, url.Values{"grant_type": {"refresh_token"}, "refresh_token": {g.Refresh}})
		if e != nil {
			return nil, e
		}
		sub, e := s.subject(ctx, p.App, g.Access)
		if e != nil || hash(l.Provider+"|"+sub) != q.ID {
			return nil, forbidden
		}
		l.RefreshUntil = 0
		l.Subject = sub
		encoded, _ := json.Marshal(g)
		l.Box, e = s.ai.seal(aad, string(encoded))
		if e != nil {
			return nil, e
		}
		b.Links[q.ID] = l
		if e := save(); e != nil {
			return nil, e
		}
	}
	catalog, e := s.discover(ctx, l.Provider, g.Access)
	if e != nil {
		return nil, e
	}
	out := obj{"version": row.Version, "collections": catalog}
	if q.Action != "collections" {
		found := false
		for _, c := range catalog {
			if c.ID == q.Collection {
				found = true
			}
		}
		if !found {
			return nil, forbidden
		}
		if q.Action == "route" {
			if len(q.Spaces) > 20 {
				return nil, invalid
			}
			snapshot, e := s.db.read(ctx, path)
			if e != nil {
				return nil, e
			}
			var data struct{ Spaces []struct{ ID string } }
			if snapshot.Version != "" && json.Unmarshal(snapshot.Data, &data) != nil {
				return nil, invalid
			}
			for _, space := range q.Spaces {
				matched := false
				for _, v := range data.Spaces {
					if v.ID == space && space != "" {
						matched = true
					}
				}
				if !matched {
					return nil, invalid
				}
			}
			l.Routes[q.Collection] = q.Spaces
			if l.Auto == nil {
				l.Auto = map[string]bool{}
			}
			l.Auto[q.Collection] = q.Auto
			b.Links[q.ID] = l
			if e := save(); e != nil {
				return nil, e
			}
			return status(), nil
		}
		if q.Action == "publishEvent" {
			if !q.Confirm || l.Provider != "gcal" || !l.Writable {
				return nil, forbidden
			}
			refresh, _, err := s.scope(ctx, actor, tenant)
			if err != nil || refresh != path {
				return nil, forbidden
			}
			latest, err := s.db.read(ctx, ref)
			if err != nil || latest.Version != row.Version {
				return nil, conflict
			}
			event, err := s.publishCalendar(ctx, path, q, g.Access)
			if err != nil {
				return nil, err
			}
			return obj{"event": event, "version": row.Version}, nil
		}
		if q.Action != "preview" {
			return nil, invalid
		}
		var next string
		if len(q.Cursor) > 4096 || strings.ContainsAny(q.Cursor, "\r\n") {
			return nil, invalid
		}
		rows, more, e := s.previewPage(ctx, l, g.Access, q.Collection, q.Cursor, &next)
		out["cursor"] = next
		if e != nil {
			return nil, e
		}
		out["items"] = rows
		out["more"] = more
	}
	latest, e := s.db.read(ctx, ref)
	if e != nil || latest.Version != row.Version {
		return nil, conflict
	}
	fresh, _, e := s.scope(ctx, actor, tenant)
	if e != nil || fresh != path {
		return nil, forbidden
	}
	return out, nil
}
