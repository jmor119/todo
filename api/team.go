package main

import (
	"context"
	"encoding/json"
	"net/http"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

// A separate document contains only explicit projections and requests. Membership
// keys change on rejoining, so a new invitation cannot revive an earlier grant.
type teamBoard struct {
	Intake  map[string]bool
	Records []publication
}
type publication struct {
	ID       string   `json:"id"`
	Kind     string   `json:"kind"`
	Title    string   `json:"title"`
	From     string   `json:"from"`
	To       string   `json:"to"`
	Label    string   `json:"label,omitempty"`
	Status   string   `json:"status,omitempty"`
	Date     string   `json:"date,omitempty"`
	State    string   `json:"state"`
	Updated  string   `json:"updated"`
	Audience []string `json:"audience,omitempty"`
}
type teamChange struct {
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
	// No orphaned requests, stale recipient IDs or automatic grants to new members.
	live := []publication{}
	for _, p := range b.Records {
		if _, ok := members[p.From]; !ok {
			continue
		}
		if _, ok := members[p.To]; !ok && p.To != "all" {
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
			p.Audience = nil
			items = append(items, p)
		}
		return obj{"me": me.Key, "enabled": b.Intake[me.Key], "members": roster, "items": items, "version": version(row.Version)}, nil
	}
	var q teamChange
	if r.Method != "POST" || decode(r, &q) != nil {
		return nil, invalid
	}
	if q.Version != version(row.Version) {
		return nil, conflict
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)
	switch q.Action {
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
		if _, ok := members[q.To]; !ok && q.To != "all" {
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
			if !b.Intake[q.To] || q.To == "all" {
				return nil, forbidden
			}
		default:
			return nil, invalid
		}
		b.Records = append([]publication{p}, b.Records...)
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
	return obj{"version": version(saved.Version)}, nil
}
