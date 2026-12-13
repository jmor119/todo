package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"regexp"
)

var itemID = regexp.MustCompile("^[a-f0-9-]{36}$")

type note struct {
	Action, ID, Audio, Format, Version string
}

func audioOK(kind string, raw []byte) bool {
	if len(raw) < 16 || len(raw) > 192*1024 {
		return false
	}
	switch kind {
	case "audio/webm":
		return bytes.HasPrefix(raw, []byte{0x1a, 0x45, 0xdf, 0xa3})
	case "audio/ogg":
		return bytes.HasPrefix(raw, []byte("OggS"))
	case "audio/mp4":
		return string(raw[4:8]) == "ftyp"
	}
	return false
}
func (s service) memo(ctx context.Context, actor principal, r *http.Request) (any, error) {
	path, gc, e := s.scope(ctx, actor, r.Header.Get("X-Loops-Tenant"))
	if e != nil {
		return nil, e
	}
	var q note
	if r.Method != "POST" || decode(r, &q) != nil || !itemID.MatchString(q.ID) {
		return nil, invalid
	}
	if s.ai == nil {
		return nil, unavailable
	}
	tasks, e := s.db.read(ctx, path)
	if e != nil {
		return nil, e
	}
	var data struct{ Items []struct{ ID, List string } }
	if json.Unmarshal(tasks.Data, &data) != nil {
		return nil, forbidden
	}
	found := false
	for _, i := range data.Items {
		if i.ID == q.ID {
			found = true
			break
		}
	}
	if !found {
		return nil, forbidden
	}
	key := "voiceNotes/" + hash(path+"/"+q.ID)
	row, e := s.db.read(ctx, key)
	if e != nil {
		return nil, e
	}
	var box string
	if row.Version != "" && json.Unmarshal(row.Data, &box) != nil {
		return nil, unavailable
	}
	if q.Action == "load" {
		out := obj{"version": row.Version}
		if box != "" {
			raw, e := s.ai.open(key, box)
			if e != nil {
				return nil, e
			}
			var result note
			if json.Unmarshal([]byte(raw), &result) != nil {
				return nil, unavailable
			}
			out["audio"] = result.Audio
			out["format"] = result.Format
		}
		return out, nil
	}
	if q.Version != row.Version {
		return nil, conflict
	}
	switch q.Action {
	case "record":
		audio, e := base64.StdEncoding.DecodeString(q.Audio)
		if e != nil || !audioOK(q.Format, audio) {
			return nil, invalid
		}
		raw, _ := json.Marshal(note{Audio: q.Audio, Format: q.Format})
		box, e = s.ai.seal(key, string(raw))
		if e != nil {
			return nil, e
		}
	case "erase":
		box = ""
	default:
		return nil, invalid
	}
	raw, _ := json.Marshal(box)
	saved, e := s.db.save(ctx, key, list{raw, row.Version}, gc)
	if e != nil {
		return nil, e
	}
	return obj{"version": saved.Version}, nil
}
