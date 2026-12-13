package main

import (
	"context"
	"encoding/json"
	"net/http"
	"slices"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

// A separate document contains only explicit projections and requests. Membership
// keys change on rejoining, so a new invitation cannot revive an earlier grant.
type room struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	People   []string `json:"people"`
	Template string   `json:"template,omitempty"`
	Category string   `json:"category,omitempty"`
}
type teamBoard struct {
	Spaces  []room
	Intake  map[string]bool
	Records []publication
}
type publication struct {
	Grants   []routeGrant `json:"grants,omitempty"`
	ID       string       `json:"id"`
	Kind     string       `json:"kind"`
	Title    string       `json:"title"`
	From     string       `json:"from"`
	To       string       `json:"to"`
	Label    string       `json:"label,omitempty"`
	Status   string       `json:"status,omitempty"`
	Date     string       `json:"date,omitempty"`
	State    string       `json:"state"`
	Updated  string       `json:"updated"`
	Audience []string     `json:"audience,omitempty"`
}
type teamChange struct {
	Endpoint                                                  string
	Template, Category                                        string
	Extras                                                    []struct{ ID, Title string }
	People                                                    []string
	Action, Version, ID, Title, To, Label, Date, Status, Kind string
	Enabled                                                   bool
}

func validText(v string, n int) bool {
	return strings.TrimSpace(v) != "" && utf8.RuneCountInString(v) <= n && !strings.ContainsAny(v, "\x00\r\n")
}
func validDate(d string) bool {
	if d == "" {
		return true
	}
	_, e := time.Parse("2006-01-02", d)
	return e == nil
}
func (s service) team(ctx context.Context, actor principal, r *http.Request) (any, error) {
	tenant := r.Header.Get("X-Loops-Tenant")
	g, gc, e := s.group(ctx, tenant)
	if e != nil {
		return nil, e
	}
	me, ok := g.Members[actor.UID]
	if !ok {
		return nil, forbidden
	}
	members := map[string]member{}
	for _, m := range g.Members {
		members[m.Key] = m
	}
	ref := "teamBoards/" + tenant
	row, e := s.db.read(ctx, ref)
	if e != nil {
		return nil, e
	}
	b := teamBoard{Intake: map[string]bool{}}
	if row.Version != "" && (json.Unmarshal(row.Data, &b) != nil || b.Intake == nil) {
		return nil, unavailable
	}
	for k := range b.Intake {
		if _, ok := members[k]; !ok {
			delete(b.Intake, k)
		}
	}
	spaces := map[string]room{}
	allowed := []room{}
	for n, space := range b.Spaces {
		people := []string{}
		for _, k := range space.People {
			if _, ok := members[k]; ok {
				people = append(people, k)
			}
		}
		space.People = people
		b.Spaces[n] = space
		spaces["space:"+space.ID] = space
		if slices.Contains(people, me.Key) || actor.UID == g.Owner {
			allowed = append(allowed, space)
		}
	}
	// No orphaned requests, stale recipient IDs or automatic grants to new members.
	live := []publication{}
	for _, p := range b.Records {
		if _, ok := members[p.From]; !ok {
			continue
		}
		if !p.narrow(members, spaces) {
			continue
		}
		if p.Kind == "request" && !b.Intake[p.To] {
			continue
		}
		live = append(live, p)
	}
	b.Records = live
	// Bind confirmations to exactly the roster seen at preview, even if the board did not change.
	keys := []string{}
	for k := range members {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	version := func(rev string) string {
		if rev == "" {
			return hash("new:" + strings.Join(keys, ","))
		}
		return hash(rev + ":" + strings.Join(keys, ","))
	}
	if r.Method == "GET" {
		roster := []obj{}
		items := []publication{}
		for k, m := range members {
			if k != me.Key {
				roster = append(roster, obj{"id": k, "email": m.Email, "intake": b.Intake[k]})
			}
		}
		for _, p := range b.Records {
			visible := p.From == me.Key || p.To == me.Key
			for _, k := range p.Audience {
				if k == me.Key {
					visible = true
				}
			}
			if !visible {
				continue
			}
			if p.From != me.Key {
				p.Grants = nil
				if p.Kind == "share" && p.To != me.Key && p.To != "all" && !slices.Contains(spaces[p.To].People, me.Key) {
					p.To = me.Key
				}
			}
			p.Audience = nil
			items = append(items, p)
		}
		pub := ""
		if s.ai != nil {
			_, pub = s.ai.pushKey()
		}
		return obj{"pushKey": pub, "rooms": allowed, "owner": actor.UID == g.Owner, "me": me.Key, "enabled": b.Intake[me.Key], "members": roster, "items": items, "version": version(row.Version)}, nil
	}
	var q teamChange
	if r.Method != "POST" || decode(r, &q) != nil {
		return nil, invalid
	}
	if q.Version != version(row.Version) {
		return nil, conflict
	}
	if q.Action == "push" {
		return s.registerPush(ctx, gc.Path+"/lists/"+me.Key, gc, q)
	}
	notify := ""
	now := time.Now().UTC().Format(time.RFC3339Nano)
	if q.Action == "intakePost" {
		space := spaces[q.To]
		if space.ID == "" || space.Template == "" || !slices.Contains(space.People, me.Key) {
			return nil, forbidden
		}
		if !validText(q.Title, 240) || len(q.Extras) > 0 {
			return nil, invalid
		}
		q.Title = strings.Replace(space.Template, "{title}", strings.TrimSpace(q.Title), 1)
		q.Action, q.Kind, q.Label, q.Date, q.Status = "send", "share", space.Category, "", ""
	}
	switch q.Action {
	case "room", "closeRoom":
		if q.Template != "" && (!validText(q.Template, 60) || strings.Count(q.Template, "{title}") != 1 || !validText(q.Category, 60)) {
			return nil, invalid
		}
		if q.Template == "" {
			q.Category = ""
		}
		if actor.UID != g.Owner {
			return nil, forbidden
		}
		if q.Action == "room" && (!validText(q.Title, 60) || len(q.People) > 99) {
			return nil, invalid
		}
		people := []string{me.Key}
		for _, k := range q.People {
			if _, ok := members[k]; !ok || slices.Contains(people, k) {
				return nil, invalid
			}
			people = append(people, k)
		}
		if q.ID == "" {
			if q.Action != "room" || len(b.Spaces) >= 50 {
				return nil, invalid
			}
			b.Spaces = append(b.Spaces, room{newID(), strings.TrimSpace(q.Title), people, q.Template, q.Category})
		} else {
			pos := slices.IndexFunc(b.Spaces, func(x room) bool { return x.ID == q.ID })
			if pos < 0 {
				return nil, forbidden
			}
			if q.Action == "closeRoom" {
				b.Spaces = append(b.Spaces[:pos], b.Spaces[pos+1:]...)
				people = nil
			} else {
				b.Spaces[pos] = room{q.ID, strings.TrimSpace(q.Title), people, q.Template, q.Category}
			}
			rkey := "space:" + q.ID
			spaces[rkey] = room{ID: q.ID, People: people}
			kept := []publication{}
			for _, p := range b.Records {
				if p.narrow(members, spaces) {
					kept = append(kept, p)
				}
			}
			b.Records = kept
		}
	case "intake":
		b.Intake[me.Key] = q.Enabled
		if !q.Enabled {
			kept := []publication{}
			for _, p := range b.Records {
				if p.Kind != "request" || p.To != me.Key {
					kept = append(kept, p)
				}
			}
			b.Records = kept
		}
	case "send":
		if !validText(q.Title, 300) || !validDate(q.Date) || q.Label != "" && !validText(q.Label, 60) || !teamID.MatchString(q.ID) {
			return nil, invalid
		}
		if q.To == me.Key {
			return nil, invalid
		}
		if _, ok := members[q.To]; !ok && q.To != "all" && !(q.Kind == "share" && slices.Contains(spaces[q.To].People, me.Key)) {
			return nil, forbidden
		}
		if len(b.Records) >= 500 {
			return nil, overLimit
		}
		for _, p := range b.Records {
			if p.ID == q.ID {
				return nil, conflict
			}
		}
		p := publication{ID: q.ID, Title: strings.TrimSpace(q.Title), Kind: q.Kind, From: me.Key, To: q.To, Updated: now, Date: q.Date, Label: q.Label, State: "Pending"}
		switch q.Kind {
		case "share":
			if q.Status != "" && q.Status != "Open" && q.Status != "In progress" && q.Status != "Done" {
				return nil, invalid
			}
			p.Status = q.Status
			p.State = "Shared"
			if room := spaces[q.To]; room.ID != "" {
				for _, k := range room.People {
					if k != me.Key {
						p.Audience = append(p.Audience, k)
					}
				}
				if len(p.Audience) == 0 {
					return nil, invalid
				}
			}
			if q.To == "all" {
				for k := range members {
					if k != me.Key {
						p.Audience = append(p.Audience, k)
					}
				}
				if len(p.Audience) == 0 {
					return nil, invalid
				}
			}
		case "request", "delegate":
			notify = q.To
			if !b.Intake[q.To] || q.To == "all" {
				return nil, forbidden
			}
		default:
			return nil, invalid
		}
		if len(q.Extras) > 0 && (q.Kind != "share" || q.Label == "" || len(q.Extras) > 11 || len(b.Records)+len(q.Extras) >= 500) {
			return nil, invalid
		}
		b.Records = append([]publication{p}, b.Records...)
		for _, x := range q.Extras {
			if !validText(x.Title, 300) || !teamID.MatchString(x.ID) {
				return nil, invalid
			}
			for _, prior := range b.Records {
				if prior.ID == x.ID {
					return nil, conflict
				}
			}
			sibling := p
			sibling.ID = x.ID
			sibling.Title = strings.TrimSpace(x.Title)
			sibling.Status = ""
			sibling.Date = ""
			b.Records = append([]publication{sibling}, b.Records...)
		}
	default:
		index := -1
		for i, p := range b.Records {
			if p.ID == q.ID {
				index = i
				break
			}
		}
		if index < 0 {
			return nil, forbidden
		}
		p := &b.Records[index]
		sender, recipient := p.From == me.Key, p.To == me.Key
		if !sender && !recipient {
			return nil, forbidden
		}
		p.Updated = now
		switch q.Action {
		case "shareAlso", "unshare":
			if !sender {
				return nil, forbidden
			}
			if e := p.changeGrant(q.Action, q.To, members, spaces); e != nil {
				return nil, e
			}
		case "withdraw":
			if !sender {
				return nil, forbidden
			}
			b.Records = append(b.Records[:index], b.Records[index+1:]...)
		case "dismiss", "filed":
			if !recipient || p.Kind != "request" {
				return nil, forbidden
			}
			b.Records = append(b.Records[:index], b.Records[index+1:]...)
		case "accept", "decline", "counter":
			if !recipient || p.Kind != "delegate" || p.State != "Pending" {
				return nil, forbidden
			}
			p.State = map[string]string{"accept": "Accepted", "decline": "Declined", "counter": "New date proposed"}[q.Action]
			if q.Action == "counter" {
				if q.Date == "" || !validDate(q.Date) {
					return nil, invalid
				}
				p.Date = q.Date
			}
		case "agree", "reassign":
			if !sender || p.Kind != "delegate" || p.State == "Done" {
				return nil, forbidden
			}
			if q.Action == "agree" {
				if p.State != "New date proposed" {
					return nil, invalid
				}
				p.State = "Accepted"
			} else {
				if !b.Intake[q.To] || q.To == me.Key || q.To == p.To || !validDate(q.Date) {
					return nil, invalid
				}
				p.To = q.To
				notify = q.To
				p.State = "Pending"
				p.Date = q.Date
			}
		case "start", "finish", "reopen":
			if !recipient || p.Kind != "delegate" {
				return nil, forbidden
			}
			if q.Action == "start" && p.State == "Accepted" {
				p.State = "In progress"
			} else if q.Action == "finish" && (p.State == "Accepted" || p.State == "In progress") {
				p.State = "Done"
			} else if q.Action == "reopen" && p.State == "Done" {
				p.State = "Accepted"
			} else {
				return nil, invalid
			}
		default:
			return nil, invalid
		}
	}
	raw, e := json.Marshal(b)
	if e != nil || len(raw) > maxList {
		return nil, invalid
	}
	saved, e := s.db.save(ctx, ref, list{raw, row.Version}, gc)
	if e != nil {
		return nil, e
	}
	if notify != "" {
		s.notify(ctx, tenant, notify)
	}
	return obj{"version": version(saved.Version)}, nil
}
