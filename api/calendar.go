package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"time"
)

var remoteEventID = regexp.MustCompile("^[a-zA-Z0-9_-]{1,512}$")

// Only send the stored, individually confirmed appointment. Do not send
// categories, text notes, attendees, local task IDs or other provider fields.
func (s service) publishCalendar(ctx context.Context, path string, q linkAction, token string) (intake, error) {
	var event intake
	if !q.Confirm || !itemID.MatchString(q.Item) || q.Revision == "" || !validText(q.Title, 300) || q.Minutes < 1 || q.Minutes > 1440 {
		return event, invalid
	}
	row, err := s.db.read(ctx, path)
	if err != nil {
		return event, err
	}
	if row.Version != q.Revision {
		return event, conflict
	}
	var data struct {
		Items []struct {
			ID, Title, List, Date, Time string
			Minutes                     int
			Detached                    bool
			CalendarLink                struct{ Account, Collection, RemoteID, ETag string }
		}
	}
	if json.Unmarshal(row.Data, &data) != nil {
		return event, invalid
	}
	start, err := time.Parse(time.RFC3339, q.Start)
	if err != nil || start.Second() != 0 || start.Nanosecond() != 0 {
		return event, invalid
	}
	matched := 0
	for _, item := range data.Items {
		if item.ID != q.Item {
			continue
		}
		if item.List != "event" || item.Detached || item.Title != q.Title || item.Minutes != q.Minutes || start.Format("2006-01-02") != item.Date || start.Format("15:04") != item.Time {
			return event, conflict
		}
		link := item.CalendarLink
		if link.RemoteID != q.RemoteID || link.ETag != q.ETag || (link.RemoteID != "" && (link.Account != q.ID || link.Collection != q.Collection)) {
			return event, forbidden
		}
		matched++
	}
	if matched != 1 {
		return event, invalid
	}
	base := calendarAPI + "/calendars/" + url.PathEscape(q.Collection) + "/events"
	payload := obj{"summary": q.Title, "start": obj{"dateTime": start.UTC().Format(time.RFC3339)}, "end": obj{"dateTime": start.Add(time.Duration(q.Minutes) * time.Minute).UTC().Format(time.RFC3339)}}
	method := "POST"
	if q.RemoteID != "" {
		if !remoteEventID.MatchString(q.RemoteID) || !validText(q.ETag, 256) || q.ETag == "*" {
			return event, invalid
		}
		base += "/" + url.PathEscape(q.RemoteID)
		method = "PATCH"
		// Never use the lightweight editor to move someone else's meeting or notify guests.
		var prior struct {
			ETag, Status     string
			Organizer        struct{ Self bool }
			Attendees        []json.RawMessage
			AttendeesOmitted bool
		}
		if s.fetchJSON(ctx, base, token, nil, &prior) != nil {
			return event, unavailable
		}
		if prior.ETag != q.ETag || prior.Status == "cancelled" {
			return event, conflict
		}
		if !prior.Organizer.Self || len(prior.Attendees) > 0 || prior.AttendeesOmitted {
			return event, forbidden
		}
	} else {
		payload["id"] = hash("appointment/" + path + "/" + q.ID + "/" + q.Collection + "/" + q.Item)
		payload["visibility"] = "private"
	}
	body, _ := json.Marshal(payload)
	req, err := http.NewRequestWithContext(ctx, method, base+"?sendUpdates=none&fields=id,etag,iCalUID", bytes.NewReader(body))
	if err != nil {
		return event, invalid
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	if method == "PATCH" {
		req.Header.Set("If-Match", q.ETag)
	}
	reply, err := s.ai.http.Do(req)
	if err != nil {
		return event, unavailable
	}
	defer reply.Body.Close()
	switch reply.StatusCode {
	case 409, 412:
		return event, conflict
	case 401, 403:
		return event, forbidden
	}
	var saved struct{ ID, ETag, ICalUID string }
	if reply.StatusCode/100 != 2 || json.NewDecoder(io.LimitReader(reply.Body, 32768)).Decode(&saved) != nil || !remoteEventID.MatchString(saved.ID) || saved.ETag == "" {
		return event, unavailable
	}
	event = intake{RemoteID: saved.ID, ETag: saved.ETag, Title: q.Title, Start: start.UTC().Format(time.RFC3339), Minutes: q.Minutes}
	if saved.ICalUID != "" {
		event.Key = hash("event|" + saved.ICalUID + "|" + event.Start)
		event.SeriesKey = hash("occurrence|" + saved.ICalUID + "|")
	}
	return event, nil
}
