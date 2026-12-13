package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"unicode/utf8"
)

var itemID = regexp.MustCompile("^[a-f0-9-]{36}$")

type note struct {
	Action, ID, Audio, Format, Version, Filename, Content string
	Attachment                                            bool
}

func fileOK(name, kind string, raw []byte) bool {
	if !validText(name, 100) || len(raw) == 0 || len(raw) > 192*1024 || strings.ContainsAny(name, "/\\:*?\"<>|") || strings.ContainsAny(name, "\u202a\u202b\u202c\u202d\u202e") {
		return false
	}
	lower := strings.ToLower(name)
	switch kind {
	case "text/plain":
		return (strings.HasSuffix(lower, ".txt") || strings.HasSuffix(lower, ".md")) && utf8.Valid(raw) && !bytes.Contains(raw, []byte{0})
	case "image/png":
		return strings.HasSuffix(lower, ".png") && bytes.HasPrefix(raw, []byte("\x89PNG\r\n\x1a\n"))
	case "image/jpeg":
		return (strings.HasSuffix(lower, ".jpg") || strings.HasSuffix(lower, ".jpeg")) && bytes.HasPrefix(raw, []byte{255, 216, 255})
	case "application/pdf":
		return strings.HasSuffix(lower, ".pdf") && bytes.HasPrefix(raw, []byte("%PDF-"))
	}
	return false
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
	if q.Attachment {
		key = "supportFiles/" + hash(path+"/"+q.ID)
	}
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
			if q.Attachment {
				out["content"] = result.Content
				out["filename"] = result.Filename
			} else {
				out["audio"] = result.Audio
			}
			out["format"] = result.Format
		}
		return out, nil
	}
	if q.Version != row.Version {
		return nil, conflict
	}
	switch q.Action {
	case "record":
		payload := note{Format: q.Format}
		if q.Attachment {
			raw, err := base64.StdEncoding.DecodeString(q.Content)
			if err != nil || !fileOK(q.Filename, q.Format, raw) {
				return nil, invalid
			}
			payload.Content, payload.Filename = q.Content, q.Filename
		} else {
			audio, err := base64.StdEncoding.DecodeString(q.Audio)
			if err != nil || !audioOK(q.Format, audio) {
				return nil, invalid
			}
			payload.Audio = q.Audio
		}
		raw, _ := json.Marshal(payload)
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
	saved, e := s.db.save(context.WithValue(ctx, mediaScope{}, path), key, list{raw, row.Version}, gc)
	if e != nil {
		return nil, e
	}
	return obj{"version": saved.Version}, nil
}
