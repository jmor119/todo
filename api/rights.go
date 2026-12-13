package main

import (
	"slices"
	"strings"
)

// Grants are snapshots. A removal narrows a snapshot permanently, even if that
// person later rejoins a room. Two routes never produce duplicate cards.
type routeGrant struct {
	Target string   `json:"target"`
	People []string `json:"people"`
}

func grantPeople(target, sender string, members map[string]member, spaces map[string]room) []string {
	var people []string
	if target == "all" {
		for k := range members {
			if k != sender {
				people = append(people, k)
			}
		}
	} else if r, ok := spaces[target]; ok && slices.Contains(r.People, sender) {
		for _, k := range r.People {
			if k != sender {
				people = append(people, k)
			}
		}
	} else if _, ok := members[target]; ok && target != sender {
		people = []string{target}
	}
	slices.Sort(people)
	return people
}
func (p *publication) narrow(members map[string]member, spaces map[string]room) bool {
	if p.Kind != "share" {
		_, ok := members[p.To]
		return ok
	}
	if p.Grants == nil {
		people := p.Audience
		if p.To != "all" && !strings.HasPrefix(p.To, "space:") {
			people = []string{p.To}
		}
		p.Grants = []routeGrant{{p.To, people}}
	}
	remaining := []routeGrant{}
	union := []string{}
	for _, g := range p.Grants {
		live := grantPeople(g.Target, p.From, members, spaces)
		kept := []string{}
		for _, k := range g.People {
			if slices.Contains(live, k) {
				kept = append(kept, k)
				if !slices.Contains(union, k) {
					union = append(union, k)
				}
			}
		}
		if len(kept) > 0 {
			remaining = append(remaining, routeGrant{g.Target, kept})
		}
	}
	if len(remaining) == 0 {
		return false
	}
	p.Grants = remaining
	p.To = remaining[0].Target
	p.Audience = union
	return true
}
func (p *publication) changeGrant(op, target string, members map[string]member, spaces map[string]room) error {
	if p.Kind != "share" || !p.narrow(members, spaces) {
		return forbidden
	}
	pos := slices.IndexFunc(p.Grants, func(g routeGrant) bool { return g.Target == target })
	if op == "unshare" {
		if pos < 0 || len(p.Grants) < 2 {
			return invalid
		}
		p.Grants = slices.Delete(p.Grants, pos, pos+1)
	} else {
		people := grantPeople(target, p.From, members, spaces)
		if len(people) == 0 || pos >= 0 || len(p.Grants) >= 20 {
			return invalid
		}
		p.Grants = append(p.Grants, routeGrant{target, people})
	}
	if !p.narrow(members, spaces) {
		return invalid
	}
	return nil
}
