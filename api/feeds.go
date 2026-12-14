package main

import (
	"context"
	"encoding/json"
	"net/url"
	"slices"
	"strings"
	"time"
)

const graph = "https://graph.microsoft.com/v1.0/me"
const gmail = "https://gmail.googleapis.com/gmail/v1/users/me"
const calendarAPI = "https://www.googleapis.com/calendar/v3"
const jiraAPI = "https://api.atlassian.com"

type collection struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
type intake struct {
	RemoteID  string `json:"remoteId,omitempty"`
	ETag      string `json:"etag,omitempty"`
	SeriesKey string `json:"seriesKey,omitempty"`
	Key       string `json:"key"`
	Title     string `json:"title"`
	Start     string `json:"start,omitempty"`
	Minutes   int    `json:"minutes,omitempty"`
	Day       string `json:"day,omitempty"`
}

func (s service) discover(ctx context.Context, provider, access string) ([]collection, error) {
	rows := []collection{}
	add := func(id, name string) {
		if id != "" && len(id) <= 512 && id != "." && id != ".." && !strings.ContainsAny(id, "/\\\r\n") && validText(name, 300) {
			rows = append(rows, collection{id, name})
		}
	}
	var e error
	switch provider {
	case "gmail":
		var v struct{ Labels []struct{ ID, Name string } }
		e = s.fetchJSON(ctx, gmail+"/labels", access, nil, &v)
		for _, c := range v.Labels {
			add(c.ID, c.Name)
		}
	case "gcal":
		var v struct {
			Items []struct{ ID, Summary string }
		}
		e = s.fetchJSON(ctx, calendarAPI+"/users/me/calendarList?maxResults=250", access, nil, &v)
		for _, c := range v.Items {
			add(c.ID, c.Summary)
		}
	case "mscal", "outlook":
		var v struct {
			Value []struct{ ID, Name, DisplayName string }
		}
		endpoint := "/mailFolders?$top=100&$select=id,displayName"
		if provider == "mscal" {
			endpoint = "/calendars?$top=100&$select=id,name"
		}
		e = s.fetchJSON(ctx, graph+endpoint, access, nil, &v)
		for _, c := range v.Value {
			if c.Name == "" {
				c.Name = c.DisplayName
			}
			add(c.ID, c.Name)
		}
	case "jira":
		var v []struct {
			ID, Name string
			Scopes   []string
		}
		e = s.fetchJSON(ctx, jiraAPI+"/oauth/token/accessible-resources", access, nil, &v)
		for _, c := range v {
			if slices.Contains(c.Scopes, "read:jira-work") {
				add(c.ID, c.Name)
			}
		}
	case "go":
		var v struct {
			Workspaces []struct{ ID, Name, Mode string }
			Tools      []struct {
				Name        string
				Mutation    *bool
				InputSchema struct{ Properties map[string]json.RawMessage }
			}
		}
		e = s.fetchJSON(ctx, goIssuer+"/api/v1/tools?schemas=true", access, nil, &v)
		if e != nil {
			return nil, e
		}
		ok := false
		for _, t := range v.Tools {
			if t.Name == "project_tasks_list" && t.Mutation != nil && !*t.Mutation {
				ok = true
				for _, k := range []string{"workspaces", "mine", "includeContentTasks", "cursor", "pageSize"} {
					if t.InputSchema.Properties[k] == nil {
						ok = false
					}
				}
			}
		}
		if !ok {
			return nil, forbidden
		}
		for _, w := range v.Workspaces {
			if w.Mode == "read" || w.Mode == "write" {
				if w.Name == "" {
					w.Name = w.ID
				}
				add(w.ID, w.Name)
			}
		}
	default:
		return nil, invalid
	}
	if e != nil {
		return nil, e
	}
	return rows, nil
}

type eventTime struct{ DateTime, Date, TimeZone string }

func eventInstant(v eventTime) (time.Time, error) {
	if v.TimeZone == "UTC" && !strings.HasSuffix(v.DateTime, "Z") {
		v.DateTime += "Z"
	}
	return time.Parse(time.RFC3339Nano, v.DateTime)
}
func (s service) preview(ctx context.Context, l account, access, source string) ([]intake, bool, error) {
	return s.previewPage(ctx, l, access, source, "", new(string))
}
func (s service) previewPage(ctx context.Context, l account, access, source, cursor string, next *string) ([]intake, bool, error) {
	page := ""
	if cursor != "" {
		page = "&pageToken=" + url.QueryEscape(cursor)
	}
	items := []intake{}
	more := false
	key := func(id string) string {
		parts := []string{l.Provider, l.Subject, id}
		if l.Provider == "go" || l.Provider == "jira" {
			parts = append(parts, source)
		}
		raw, _ := json.Marshal(parts)
		return hash(string(raw))
	}
	add := func(id, title string) {
		title = strings.TrimSpace(title)
		if len([]rune(title)) > 300 {
			title = string([]rune(title)[:300])
		}
		if id != "" && title != "" {
			items = append(items, intake{Key: key(id), Title: title})
		}
	}
	group := url.PathEscape(source)
	switch l.Provider {
	case "gmail":
		var index struct {
			Messages      []struct{ ID string }
			NextPageToken string
		}
		if s.fetchJSON(ctx, gmail+"/messages?maxResults=12&labelIds="+url.QueryEscape(source)+page, access, nil, &index) != nil {
			return nil, false, unavailable
		}
		*next = index.NextPageToken
		more = index.NextPageToken != ""
		for _, msg := range index.Messages {
			if len(items) >= 12 {
				more = true
				break
			}
			var v struct {
				Payload struct {
					Headers []struct{ Name, Value string }
				}
			}
			if s.fetchJSON(ctx, gmail+"/messages/"+url.PathEscape(msg.ID)+"?format=metadata&metadataHeaders=Subject", access, nil, &v) != nil {
				return nil, false, unavailable
			}
			for _, h := range v.Payload.Headers {
				if strings.EqualFold(h.Name, "Subject") {
					add(msg.ID, h.Value)
					break
				}
			}
		}
	case "outlook":
		var v struct {
			Value []struct{ ID, Subject string }
			Next  string `json:"@odata.nextLink"`
		}
		if s.fetchJSON(ctx, graph+"/mailFolders/"+group+"/messages?$select=id,subject&$top=40&$orderby=receivedDateTime%20desc", access, nil, &v) != nil {
			return nil, false, unavailable
		}
		for _, m := range v.Value {
			add(m.ID, m.Subject)
		}
		more = v.Next != ""
	case "jira":
		var v struct {
			Issues []struct {
				ID, Key string
				Fields  struct{ Summary string }
			}
			NextPageToken string
		}
		query := obj{
			"jql": "assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC", "fields": []string{"summary"}, "maxResults": 100,
		}
		if cursor != "" {
			query["nextPageToken"] = cursor
		}
		if s.fetchJSON(ctx, jiraAPI+"/ex/jira/"+group+"/rest/api/3/search/jql", access, query, &v) != nil {
			return nil, false, unavailable
		}
		for _, i := range v.Issues {
			add(i.ID, i.Key+" · "+i.Fields.Summary)
		}
		*next = v.NextPageToken
		more = v.NextPageToken != ""
	case "go":
		var v struct {
			Result struct {
				Items []struct {
					ID, Title, WorkspaceID, Source, AssigneeUID string
					AssigneeUIDs                                []string
					DoneAt                                      any
				}
				NextCursor string
			}
		}
		query := obj{"workspaces": []string{source}, "mine": true, "includeContentTasks": false, "pageSize": 100}
		if cursor != "" {
			query["cursor"] = cursor
		}
		if s.fetchJSON(ctx, goIssuer+"/api/v1/tools/project_tasks_list", access, query, &v) != nil {
			return nil, false, unavailable
		}
		for _, i := range v.Result.Items {
			assigned := i.AssigneeUIDs
			if assigned == nil {
				assigned = []string{i.AssigneeUID}
			}
			if i.WorkspaceID != source || i.Source == "content" || !slices.Contains(assigned, l.Subject) {
				return nil, false, forbidden
			}
			if i.DoneAt == nil {
				add(i.ID, i.Title)
			}
		}
		*next = v.Result.NextCursor
		more = v.Result.NextCursor != ""
	case "mscal", "gcal":
		// Anchor pages to the same window. Include the previous month for review and two ahead for planning.
		now := time.Now().UTC()
		start := time.Date(now.Year(), now.Month()-1, 1, 0, 0, 0, 0, time.UTC)
		from, through := start.AddDate(0, 0, -1).Format(time.RFC3339), start.AddDate(0, 4, 1).Format(time.RFC3339)
		type event struct {
			ID, ICalUID, Summary, Subject, Status, ETag string
			OriginalStartTime                           eventTime
			Start, End                                  eventTime
			IsCancelled, IsAllDay                       bool
		}
		var v struct {
			Items, Value  []event
			NextPageToken string
			Next          string `json:"@odata.nextLink"`
		}
		endpoint := calendarAPI + "/calendars/" + group + "/events?" + url.Values{"singleEvents": {"true"}, "maxResults": {"250"}, "orderBy": {"startTime"}, "timeMin": {from}, "timeMax": {through}, "fields": {"nextPageToken,items(id,iCalUID,start,end,summary,status,etag,originalStartTime)"}}.Encode()
		if l.Provider == "mscal" {
			endpoint = graph + "/calendars/" + group + "/calendarView?" + url.Values{"startDateTime": {from}, "endDateTime": {through}, "$top": {"250"}, "$select": {"id,iCalUId,subject,start,end,isCancelled,isAllDay"}}.Encode()
		}
		if s.fetchJSON(ctx, endpoint+page, access, nil, &v) != nil {
			return nil, false, unavailable
		}
		*next = v.NextPageToken
		more = v.NextPageToken != "" || v.Next != ""
		for _, ev := range append(v.Items, v.Value...) {
			if ev.IsCancelled || ev.Status == "cancelled" || ev.ID == "" {
				continue
			}
			title := strings.TrimSpace(ev.Summary)
			if title == "" {
				title = strings.TrimSpace(ev.Subject)
			}
			if title == "" {
				title = "Busy"
			}
			if len([]rune(title)) > 300 {
				title = string([]rune(title)[:300])
			}
			item := intake{Key: key(ev.ID), Title: title, RemoteID: ev.ID, ETag: ev.ETag}
			if ev.Start.Date != "" || ev.IsAllDay {
				item.Day = ev.Start.Date
				if ev.IsAllDay && len(ev.Start.DateTime) >= 10 {
					item.Day = ev.Start.DateTime[:10]
				}
				if item.Day == "" || !validDate(item.Day) {
					continue
				}
			} else {
				a, e := eventInstant(ev.Start)
				if e != nil {
					continue
				}
				end, e := eventInstant(ev.End)
				if e != nil || !end.After(a) {
					continue
				}
				item.Start = a.UTC().Format(time.RFC3339)
				item.Minutes = int(end.Sub(a).Minutes())
				if item.Minutes < 1 || item.Minutes > 1440 {
					continue
				}
			}
			if ev.ICalUID != "" {
				item.Key = hash("event|" + ev.ICalUID + "|" + item.Start + item.Day)
				original := ev.OriginalStartTime.Date
				if t, e := eventInstant(ev.OriginalStartTime); e == nil {
					original = t.UTC().Format(time.RFC3339)
				}
				item.SeriesKey = hash("occurrence|" + ev.ICalUID + "|" + original)
			}
			items = append(items, item)
		}
	default:
		return nil, false, invalid
	}
	return items, more, nil
}
