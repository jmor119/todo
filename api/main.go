package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"
)

const maxList = 700 * 1024

var uidPattern = regexp.MustCompile("^[a-zA-Z0-9_-]{1,128}$")
var teamID = regexp.MustCompile("^[a-f0-9]{32}$")
var conflict = errors.New("stale version")
var forbidden = errors.New("not a member")
var invalid = errors.New("invalid input")
var missingConsent = errors.New("requested permissions were not granted")

type list struct {
	Data    json.RawMessage `json:"data"`
	Version string          `json:"version"`
}
type principal struct {
	UID   string
	Email string
}
type member struct {
	Email string `json:"email"`
	Key   string `json:"key"`
}
type invitation struct {
	Email string
	Until int64
}
type group struct {
	ID           string
	Name         string
	Owner        string
	Successor    string `json:",omitempty"`
	Members      map[string]member
	Invitations  map[string]invitation
	Coordinators map[string]bool `json:",omitempty"`
}
type summary struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Role  string `json:"role"`
	Offer bool   `json:"offer,omitempty"`
}
type guard struct {
	Next    *guard
	Path    string
	Version string
}
type repository interface {
	read(context.Context, string) (list, error)
	save(context.Context, string, list, *guard) (list, error)
	groups(context.Context, string) ([]summary, error)
}
type service struct {
	remote   *remoteConfig
	hub      *connectorHub
	ai       *assistant
	client   map[string]string
	identity func(context.Context, string) (principal, error)
	db       repository
}

func newID() string {
	var buf [16]byte
	if _, err := rand.Read(buf[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(buf[:])
}
func hash(s string) string { v := sha256.Sum256([]byte(s)); return hex.EncodeToString(v[:]) }
func (g group) describe(uid string) summary {
	role := "member"
	if g.Coordinators[uid] {
		role = "coordinator"
	}
	if uid == g.Owner {
		role = "owner"
	}
	return summary{g.ID, g.Name, role, g.Successor == uid}
}
func (s service) group(ctx context.Context, id string) (group, *guard, error) {
	var g group
	if !teamID.MatchString(id) {
		return g, nil, forbidden
	}
	path := "organisations/" + id
	row, e := s.db.read(ctx, path)
	if e != nil {
		return g, nil, e
	}
	if row.Version == "" || json.Unmarshal(row.Data, &g) != nil || g.ID != id || g.Members == nil || g.Invitations == nil {
		return g, nil, forbidden
	}
	return g, &guard{Path: path, Version: row.Version}, nil
}
func (s service) scope(ctx context.Context, actor principal, id string) (string, *guard, error) {
	if id == "personal" {
		return "privateLists/" + actor.UID, nil, nil
	}
	g, check, e := s.group(ctx, id)
	if e != nil {
		return "", nil, e
	}
	m, ok := g.Members[actor.UID]
	if !ok || !teamID.MatchString(m.Key) {
		return "", nil, forbidden
	}
	return check.Path + "/lists/" + m.Key, check, nil
}
func decode(r *http.Request, v any) error {
	if strings.Split(r.Header.Get("Content-Type"), ";")[0] != "application/json" {
		return invalid
	}
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if d.Decode(v) != nil || d.Decode(new(any)) != io.EOF {
		return invalid
	}
	return nil
}
func (s service) manage(ctx context.Context, actor principal, r *http.Request) (any, error) {
	var req struct {
		Action string `json:"action"`
		Name   string `json:"name"`
		Tenant string `json:"tenant"`
		Email  string `json:"email"`
		Code   string `json:"code"`
		Member string `json:"member"`
	}
	if decode(r, &req) != nil {
		return nil, invalid
	}
	if req.Action == "deleteAccount" {
		if req.Code != "DELETE" || req.Email != actor.Email || req.Member != "" || req.Tenant != "" || req.Name != "" {
			return nil, invalid
		}
		return s.deleteAccount(ctx, actor, r)
	}
	if req.Action == "endSessions" {
		if req.Tenant != "" || req.Member != "" || req.Code != "" || req.Email != "" || req.Name != "" {
			return nil, invalid
		}
		path := "sessionCutoffs/" + actor.UID
		old, err := s.db.read(ctx, path)
		if err != nil {
			return nil, err
		}
		data, _ := json.Marshal(time.Now().Unix())
		_, err = s.db.save(ctx, path, list{Data: data, Version: old.Version}, nil)
		return obj{"signedOut": err == nil}, err
	}
	var g group
	var version string
	var result any
	if req.Action == "create" {
		name := strings.TrimSpace(req.Name)
		if name == "" || len(name) > 100 {
			return nil, invalid
		}
		g = group{ID: newID(), Name: name, Owner: actor.UID, Members: map[string]member{actor.UID: {actor.Email, newID()}}, Invitations: map[string]invitation{}}
	} else {
		if req.Action == "join" {
			id, secret, ok := strings.Cut(req.Code, ".")
			if !ok || !teamID.MatchString(secret) {
				return nil, forbidden
			}
			req.Tenant = id
		}
		existing, check, e := s.group(ctx, req.Tenant)
		if e != nil {
			return nil, e
		}
		g = existing
		version = check.Version
		_, memberOfGroup := g.Members[actor.UID]
		switch req.Action {
		case "join":
		case "invite", "members", "cancelInvite":
			if !memberOfGroup || g.Owner != actor.UID && !g.Coordinators[actor.UID] {
				return nil, forbidden
			}
		case "leave":
			if !memberOfGroup || g.Owner == actor.UID {
				return nil, forbidden
			}
		case "acceptOwner", "declineOwner":
			if !memberOfGroup || g.Successor != actor.UID {
				return nil, forbidden
			}
		default:
			if g.Owner != actor.UID {
				return nil, forbidden
			}
		}
		switch req.Action {
		case "promote", "demote":
			if _, ok := g.Members[req.Member]; !ok || req.Member == g.Owner {
				return nil, forbidden
			}
			if g.Coordinators == nil {
				g.Coordinators = map[string]bool{}
			}
			if req.Action == "promote" {
				g.Coordinators[req.Member] = true
			} else {
				delete(g.Coordinators, req.Member)
			}
		case "rename":
			if !validText(req.Name, 100) {
				return nil, invalid
			}
			g.Name = strings.TrimSpace(req.Name)
		case "cancelInvite":
			if _, ok := g.Invitations[req.Code]; !ok {
				return nil, conflict
			}
			delete(g.Invitations, req.Code)
		case "offerOwner":
			if _, ok := g.Members[req.Member]; !ok || req.Member == g.Owner {
				return nil, forbidden
			}
			if g.Successor != "" {
				return nil, conflict
			}
			g.Successor = req.Member
		case "declineOwner", "cancelOwner":
			g.Successor = ""
		case "acceptOwner":
			g.Owner, g.Successor = actor.UID, ""
			delete(g.Coordinators, actor.UID)
			g.Invitations = map[string]invitation{}
		case "leave", "remove":
			uid := actor.UID
			if req.Action == "remove" {
				uid = req.Member
			}
			plan := planCleanup()
			if err := plan.membership(ctx, s.db, g, version, uid, false); err != nil {
				return nil, err
			}
			if err := plan.apply(ctx, s.db); err != nil {
				return nil, err
			}
			if req.Action == "leave" {
				return summary{ID: "personal", Name: "Personal", Role: "private"}, nil
			}
			return g.describe(actor.UID), nil
		case "invite":
			email := strings.ToLower(strings.TrimSpace(req.Email))
			if !strings.Contains(email, "@") || len(email) > 254 {
				return nil, invalid
			}
			for _, m := range g.Members {
				if m.Email == email {
					return nil, invalid
				}
			}
			for k, v := range g.Invitations {
				if v.Until <= time.Now().Unix() || v.Email == email {
					delete(g.Invitations, k)
				}
			}
			if len(g.Invitations) >= 100 {
				return nil, invalid
			}
			code := g.ID + "." + newID()
			g.Invitations[hash(code)] = invitation{email, time.Now().Add(24 * time.Hour).Unix()}
			result = map[string]string{"code": code}
		case "join":
			invite, ok := g.Invitations[hash(req.Code)]
			if !ok || invite.Email != actor.Email || invite.Until <= time.Now().Unix() || len(g.Members) >= 100 {
				return nil, forbidden
			}
			if _, already := g.Members[actor.UID]; already {
				return nil, forbidden
			}
			delete(g.Invitations, hash(req.Code))
			g.Members[actor.UID] = member{actor.Email, newID()}
		case "members":
			members := []map[string]string{}
			for uid, m := range g.Members {
				members = append(members, map[string]string{"id": uid, "email": m.Email, "role": g.describe(uid).Role})
			}
			invites := []obj{}
			for id, pending := range g.Invitations {
				if pending.Until > time.Now().Unix() {
					invites = append(invites, obj{"id": id, "email": pending.Email, "until": pending.Until})
				}
			}
			return obj{"members": members, "invitations": invites, "successor": g.Successor, "owner": actor.UID == g.Owner}, nil
		default:
			return nil, invalid
		}
	}
	payload, e := json.Marshal(g)
	if e != nil {
		return nil, e
	}
	if _, e = s.db.save(ctx, "organisations/"+g.ID, list{payload, version}, nil); e != nil {
		return nil, e
	}
	if result != nil {
		return result, nil
	}
	return g.describe(actor.UID), nil
}
func (s service) operate(ctx context.Context, actor principal, r *http.Request) (any, error) {
	if r.URL.Path == "/api/v1/tenants" {
		if r.Method == "POST" {
			return s.manage(ctx, actor, r)
		}
		if r.Method != "GET" {
			return nil, invalid
		}
		groups, e := s.db.groups(ctx, actor.UID)
		if e != nil {
			return nil, e
		}
		return map[string]any{"email": actor.Email, "tenants": append([]summary{{"personal", "Personal", "private", false}}, groups...)}, nil
	}
	if len(r.Header.Values("X-Loops-Tenant")) != 1 {
		return nil, invalid
	}
	if r.URL.Path == "/api/v1/consent" {
		return s.consent(ctx, actor, r)
	}
	if r.URL.Path == "/api/v1/memo" {
		return s.memo(ctx, actor, r)
	}
	if r.URL.Path == "/api/v1/connections" {
		return s.connections(ctx, actor, r)
	}
	if r.URL.Path == "/api/v1/ai" {
		return s.assist(ctx, actor, r)
	}
	if r.URL.Path == "/api/v1/team" {
		return s.team(ctx, actor, r)
	}
	if r.URL.Path != "/api/v1/list" {
		return nil, invalid
	}
	tenant := r.Header.Get("X-Loops-Tenant")
	if tenant == "" || len(r.Header.Values("X-Loops-Tenant")) != 1 {
		return nil, invalid
	}
	path, check, e := s.scope(ctx, actor, tenant)
	if e != nil {
		return nil, e
	}
	if r.Method == "GET" {
		row, e := s.db.read(ctx, path)
		if e != nil {
			return nil, e
		}
		if check != nil {
			current, _, err := s.scope(ctx, actor, tenant)
			if err != nil || current != path {
				return nil, forbidden
			}
		}
		return row, nil
	}
	if r.Method != "PUT" {
		return nil, invalid
	}
	var input list
	if decode(r, &input) != nil || len(input.Data) > maxList {
		return nil, invalid
	}
	var data struct {
		Version  int               `json:"version"`
		Items    []json.RawMessage `json:"items"`
		Spaces   []json.RawMessage `json:"spaces"`
		Projects []json.RawMessage `json:"projects"`
	}
	if json.Unmarshal(input.Data, &data) != nil || data.Version != 1 || data.Items == nil || data.Spaces == nil || data.Projects == nil {
		return nil, invalid
	}
	if input.Version != "" {
		if _, e := time.Parse(time.RFC3339Nano, input.Version); e != nil {
			return nil, invalid
		}
	}
	return s.db.save(ctx, path, input, check)
}
func (s service) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.URL.Path == "/mcp" || strings.HasPrefix(r.URL.Path, "/.well-known/oauth-") || strings.HasPrefix(r.URL.Path, "/oauth/") {
		s.remoteHTTP(w, r)
		return
	}
	switch origin := r.Header.Get("Origin"); origin {
	case "https://appassets.androidplatform.net", "https://loops.local":
		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Headers", "Authorization,Content-Type,X-Loops-Tenant")
		w.Header().Set("Access-Control-Allow-Methods", "GET,PUT,POST")
		if r.Method == "OPTIONS" {
			w.WriteHeader(204)
			return
		}
	}
	if r.Method == "GET" && r.URL.Path == "/api/v1/client" && s.client != nil {
		json.NewEncoder(w).Encode(s.client)
		return
	}
	if r.Method == "GET" && r.URL.Path == "/api/health" {
		io.WriteString(w, `{"ok":true}`)
		return
	}
	if r.URL.Path != "/api/v1/list" && r.URL.Path != "/api/v1/tenants" && r.URL.Path != "/api/v1/ai" && r.URL.Path != "/api/v1/team" && r.URL.Path != "/api/v1/connections" && r.URL.Path != "/api/v1/memo" && r.URL.Path != "/api/v1/consent" {
		w.WriteHeader(404)
		return
	}
	if r.URL.RawQuery != "" {
		w.WriteHeader(400)
		return
	}
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || len(r.Header.Values("Authorization")) != 1 || token == "" || len(token) > 16384 {
		w.WriteHeader(401)
		return
	}
	timeout := 20 * time.Second
	if r.URL.Path == "/api/v1/ai" && s.ai != nil && s.ai.local {
		timeout = 130 * time.Second
	}
	ctx, cancel := context.WithTimeout(r.Context(), timeout)
	defer cancel()
	actor, e := s.identity(ctx, token)
	if e != nil || !uidPattern.MatchString(actor.UID) || actor.Email == "" {
		w.WriteHeader(401)
		return
	}
	limit := int64(maxList + 1024)
	if r.URL.Path != "/api/v1/list" {
		limit = 16384
		if r.URL.Path == "/api/v1/memo" {
			limit = 270000
		}
	}
	r.Body = http.MaxBytesReader(w, r.Body, limit)
	result, e := s.operate(ctx, actor, r)
	switch e {
	case nil:
		json.NewEncoder(w).Encode(result)
	case handover:
		w.WriteHeader(423)
	case reauthenticate:
		w.WriteHeader(428)
	case forbidden:
		w.WriteHeader(403)
	case conflict:
		w.WriteHeader(409)
	case invalid:
		w.WriteHeader(400)
	case overLimit:
		w.WriteHeader(429)
	case noModel, missingConsent:
		w.WriteHeader(422)
	case unavailable:
		w.WriteHeader(502)
	default:
		w.WriteHeader(503)
	}
}
func main() {
	if len(os.Args) == 2 && os.Args[1] == "-local" {
		startLocal()
		return
	}
	c := cloud{project: os.Getenv("FIREBASE_PROJECT"), webKey: os.Getenv("FIREBASE_WEB_API_KEY")}
	if c.webKey == "" || (c.project != "todo-test-3e90b" && c.project != "todo-c739d") {
		log.Fatal("invalid environment")
	}
	c.sessions = c
	s := service{remote: newRemote(c.project), hub: newHub(c.project, false), ai: deployedAssistant(), identity: c.identity, db: c, client: map[string]string{"projectId": c.project, "apiKey": c.webKey, "appId": os.Getenv("FIREBASE_WEB_APP_ID"), "social": os.Getenv("LOOPS_SOCIAL")}}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	server := http.Server{Addr: ":" + port, Handler: s, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 25 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 32768}
	log.Fatal(server.ListenAndServe())
}
