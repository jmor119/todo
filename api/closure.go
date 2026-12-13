package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"
)

var handover = errors.New("transfer team ownership first")
var reauthenticate = errors.New("sign in again first")

type mediaScope struct{}
type cleanup struct {
	rows  map[string]list
	media map[string]bool
}

func planCleanup() cleanup { return cleanup{map[string]list{}, map[string]bool{}} }

func (p cleanup) private(ctx context.Context, db repository, scope string) error {
	row, e := db.read(ctx, scope)
	if e != nil {
		return e
	}
	p.rows[scope] = list{Version: row.Version}
	for _, collection := range []string{"connections/", "mcpGrants/", "webPush/"} {
		p.rows[collection+hash(scope)] = list{}
	}
	var data struct{ Items []struct{ ID string } }
	if row.Version != "" && json.Unmarshal(row.Data, &data) != nil {
		return invalid
	}
	for _, i := range data.Items {
		if itemID.MatchString(i.ID) {
			for _, k := range []string{"voiceNotes/", "supportFiles/"} {
				p.media[k+hash(scope+"/"+i.ID)] = true
			}
		}
	}
	// Include detached media no longer referenced after a restore.
	if c, ok := db.(cloud); ok {
		for _, collection := range []string{"voiceNotes", "supportFiles"} {
			query := obj{"select": obj{"fields": []obj{{"fieldPath": "__name__"}}}, "from": []obj{{"collectionId": collection}}, "where": obj{"fieldFilter": obj{"field": obj{"fieldPath": "scope"}, "op": "EQUAL", "value": obj{"stringValue": hash(scope)}}}}
			var results []struct{ Document *document }
			if _, e := c.firestore(ctx, "POST", ":runQuery", obj{"structuredQuery": query}, &results); e != nil {
				return e
			}
			for _, hit := range results {
				if hit.Document == nil {
					continue
				}
				key, ok := strings.CutPrefix(hit.Document.Name, c.prefix()+"/"+collection+"/")
				if !ok || len(key) != 64 || strings.Contains(key, "/") {
					return invalid
				}
				p.media[collection+"/"+key] = true
			}
		}
	}
	return nil
}
func (p cleanup) membership(ctx context.Context, db repository, g group, version, uid string, closeTeam bool) error {
	m, ok := g.Members[uid]
	if !ok || !teamID.MatchString(m.Key) || !teamID.MatchString(g.ID) {
		return forbidden
	}
	org := "organisations/" + g.ID
	board := "teamBoards/" + g.ID
	if closeTeam {
		if g.Owner != uid || len(g.Members) != 1 {
			return handover
		}
		p.rows[org] = list{Version: version}
		p.rows[board] = list{}
		p.rows["teamAI/"+g.ID] = list{}
	} else {
		if g.Owner == uid {
			return forbidden
		}
		delete(g.Members, uid)
		delete(g.Coordinators, uid)
		if g.Successor == uid {
			g.Successor = ""
		}
		for id, v := range g.Invitations {
			if strings.EqualFold(v.Email, m.Email) {
				delete(g.Invitations, id)
			}
		}
		raw, _ := json.Marshal(g)
		p.rows[org] = list{raw, version}
		row, e := db.read(ctx, board)
		if e != nil {
			return e
		}
		if row.Version != "" {
			var b teamBoard
			if json.Unmarshal(row.Data, &b) != nil {
				return invalid
			}
			delete(b.Intake, m.Key)
			members := map[string]member{}
			for _, v := range g.Members {
				members[v.Key] = v
			}
			rooms := map[string]room{}
			for i, r := range b.Spaces {
				r.People = slices.DeleteFunc(r.People, func(k string) bool { return k == m.Key })
				b.Spaces[i] = r
				rooms["space:"+r.ID] = r
			}
			kept := []publication{}
			for _, post := range b.Records {
				if post.From != m.Key && post.narrow(members, rooms) {
					kept = append(kept, post)
				}
			}
			b.Records = kept
			raw, _ = json.Marshal(b)
			p.rows[board] = list{raw, row.Version}
		}
	}
	return p.private(ctx, db, org+"/lists/"+m.Key)
}

// Recheck every changed team and list in the same commit. Delete media first
// in bounded chunks. Retrying remains possible until identity deletion succeeds.
func (p cleanup) apply(ctx context.Context, db repository) error {
	if d, ok := db.(*disk); ok {
		d.mu.Lock()
		defer d.mu.Unlock()
		out := map[string]list{}
		for k, row := range d.rows {
			if !p.media[k] {
				out[k] = row
			}
		}
		for k, row := range p.rows {
			if row.Version != "" && d.rows[k].Version != row.Version {
				return conflict
			}
			if row.Data == nil {
				delete(out, k)
			} else {
				row.Version = time.Now().UTC().Format(time.RFC3339Nano)
				out[k] = row
			}
		}
		return d.persist(out)
	}
	c, ok := db.(cloud)
	if !ok {
		return unavailable
	}
	writes := []obj{}
	flush := func() error {
		if len(writes) == 0 {
			return nil
		}
		var result obj
		status, e := c.firestore(ctx, "POST", ":commit", obj{"writes": writes}, &result)
		if status == 409 || status == 412 || status == 404 {
			return conflict
		}
		writes = nil
		return e
	}
	if len(p.rows) > 480 {
		return overLimit
	}
	for key := range p.media {
		writes = append(writes, obj{"delete": c.prefix() + "/" + key})
		if len(writes)+len(p.rows) >= 490 {
			if e := flush(); e != nil {
				return e
			}
		}
	}
	for key, row := range p.rows {
		name := c.prefix() + "/" + key
		op := obj{"delete": name}
		if row.Data != nil {
			fields, e := documentFields(key, row)
			if e != nil {
				return e
			}
			op = obj{"update": obj{"name": name, "fields": fields}}
		}
		if row.Version != "" {
			op["currentDocument"] = obj{"updateTime": row.Version}
		}
		writes = append(writes, op)
	}
	return flush()
}
func (s service) deleteAccount(ctx context.Context, actor principal, r *http.Request) (any, error) {
	c, ok := s.db.(cloud)
	if !ok {
		return nil, forbidden
	}
	token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, reauthenticate
	}
	// The middleware has already verified this ID token with this project's Firebase Auth.
	payload, e := base64.RawURLEncoding.DecodeString(parts[1])
	var claims struct {
		Sub      string
		AuthTime int64 `json:"auth_time"`
	}
	if e != nil || json.Unmarshal(payload, &claims) != nil || claims.Sub != actor.UID || time.Now().Unix()-claims.AuthTime > 300 {
		return nil, reauthenticate
	}
	groups, e := c.groups(ctx, actor.UID)
	if e != nil {
		return nil, e
	}
	p := planCleanup()
	for _, t := range groups {
		g, guard, e := s.group(ctx, t.ID)
		if e != nil {
			return nil, e
		}
		if e = p.membership(ctx, c, g, guard.Version, actor.UID, g.Owner == actor.UID); e != nil {
			return nil, e
		}
	}
	if e = p.private(ctx, c, "privateLists/"+actor.UID); e != nil {
		return nil, e
	}
	p.rows["personalAI/"+actor.UID] = list{}
	p.rows["sessionCutoffs/"+actor.UID] = list{}
	if e = p.apply(ctx, c); e != nil {
		return nil, e
	}
	var result obj
	if _, e = call(ctx, "POST", "https://identitytoolkit.googleapis.com/v1/accounts:delete?key="+url.QueryEscape(c.webKey), "", obj{"idToken": token}, &result); e != nil {
		return nil, reauthenticate
	}
	return obj{"deleted": true}, nil
}
