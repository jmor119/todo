package main

import (
	"context"
	"encoding/json"

	"io"
	"net/http"
	"slices"
	"sort"
	"strings"
	"time"
	_ "time/tzdata"
)

var ctxNames = []string{"Anywhere", "Computer", "Phone", "Home", "Errands", "Office"}
var levels = []string{"Low", "Medium", "High"}

func asString(v any) string { s, _ := v.(string); return s }
func num(v any) int         { f, _ := v.(float64); return int(f) }
func toolSet(write bool) []obj {
	tools := []obj{}
	add := func(name, description string, properties obj, required []string, mutates bool) {
		if mutates && !write {
			return
		}
		if required == nil {
			required = []string{}
		}
		tools = append(tools, obj{"name": name, "description": description, "inputSchema": obj{"type": "object", "properties": properties, "additionalProperties": false, "required": required}, "annotations": obj{"readOnlyHint": !mutates, "destructiveHint": false, "openWorldHint": false}})
	}
	text := obj{"type": "string", "minLength": 1, "maxLength": 300}
	id := obj{"type": "string", "pattern": "^[a-f0-9-]{36}$"}
	date := obj{"type": "string", "format": "date"}
	offset := obj{"type": "integer", "minimum": 0, "maximum": 10000}
	add("list_items", "Read one workflow list in the approved space.", obj{"list": obj{"type": "string", "enum": []string{"inbox", "ready", "waiting", "agenda", "tickler", "active", "paused", "reference", "someday", "done", "event"}}, "offset": offset}, []string{"list"}, false)
	add("get_item", "Inspect a single task by ID.", obj{"id": id}, []string{"id"}, false)
	add("search_items", "Find titles in the approved space.", obj{"query": text, "offset": offset}, []string{"query"}, false)
	add("list_projects", "List outcomes in the approved space.", obj{"offset": offset}, nil, false)
	add("agenda", "See dated items between two inclusive local dates.", obj{"from": date, "through": date, "offset": offset}, []string{"from", "through"}, false)
	add("next_action", "Pick a ready task using context, energy and free time. Supply an IANA time zone.", obj{"zone": text}, []string{"zone"}, false)
	add("capture", "Capture privately. Supply a fresh UUID, reusing it only to retry.", obj{"id": id, "title": text}, []string{"id", "title"}, true)
	add("clarify", "Decide an Inbox item. Waiting and agenda need who. Tickler needs date.", obj{"id": id, "title": text, "list": obj{"type": "string", "enum": []string{"ready", "waiting", "agenda", "tickler", "someday", "reference"}}, "who": text, "date": date, "minutes": obj{"type": "integer", "minimum": 1, "maximum": 1440}, "context": obj{"type": "string", "enum": ctxNames}, "energy": obj{"type": "string", "enum": levels}}, []string{"id", "title", "list"}, true)
	add("change_progress", "Start, pause, resume, finish or reopen. Use the app for recurring completions.", obj{"id": id, "action": obj{"type": "string", "enum": []string{"Start", "Pause", "Resume", "Complete", "Reopen", "Revisit"}}}, []string{"id", "action"}, true)
	return tools
}
func allowedArgs(tools []obj, name string, args obj) bool {
	for _, t := range tools {
		if t["name"] != name {
			continue
		}
		schema := t["inputSchema"].(obj)
		props := schema["properties"].(obj)
		for _, key := range schema["required"].([]string) {
			if _, ok := args[key]; !ok {
				return false
			}
		}
		for k, x := range args {
			rule, ok := props[k].(obj)
			if !ok {
				return false
			}
			if rule["type"] == "integer" {
				n, ok := x.(float64)
				if !ok || n != float64(int(n)) || int(n) < rule["minimum"].(int) || int(n) > rule["maximum"].(int) {
					return false
				}
			} else {
				v := asString(x)
				if !validText(v, 300) || k == "id" && !itemID.MatchString(v) || rule["format"] == "date" && !validDate(v) {
					return false
				}
				if values, ok := rule["enum"].([]string); ok && !slices.Contains(values, v) {
					return false
				}
			}
		}
		return true
	}
	return false
}
func taskView(i obj) obj {
	out := obj{}
	for _, k := range []string{"id", "title", "list", "date", "time", "context", "energy", "priority", "minutes", "who", "completed", "category"} {
		switch i[k].(type) {
		case string, float64, int:
			out[k] = i[k]
		}
	}
	return out
}
func rankAction(visible, all []obj, settings obj, zone string) (any, error) {
	if len(zone) > 80 || zone == "Local" || strings.Contains(zone, "..") {
		return nil, invalid
	}
	loc, e := time.LoadLocation(zone)
	if e != nil {
		return nil, invalid
	}
	now := time.Now().In(loc)
	budget := num(settings["minutes"])
	buffer := num(settings["buffer"])
	for _, i := range all {
		if !slices.Contains([]string{"event", "ready", "active", "paused"}, asString(i["list"])) || asString(i["time"]) == "" {
			continue
		}
		start, e := time.ParseInLocation("2006-01-02T15:04", asString(i["date"])+"T"+asString(i["time"]), loc)
		if e == nil && start.Add(time.Duration(num(i["minutes"]))*time.Minute).After(now) {
			budget = min(budget, int(start.Sub(now).Minutes())-buffer)
		}
	}
	var best obj
	for _, i := range visible {
		if i["list"] != "ready" || num(i["minutes"]) > budget || asString(i["date"])+"T"+asString(i["time"]) > now.Format("2006-01-02T15:04") && asString(i["date"]) != "" {
			continue
		}
		if settings["context"] != "Anywhere" && i["context"] != "Anywhere" && i["context"] != settings["context"] {
			continue
		}
		if slices.Index(levels, asString(i["energy"])) > slices.Index(levels, asString(settings["energy"])) {
			continue
		}
		if best == nil || num(i["priority"]) > num(best["priority"]) || num(i["priority"]) == num(best["priority"]) && (asString(i["date"]) != "" && asString(best["date"]) == "" || (asString(i["date"]) == "") == (asString(best["date"]) == "") && num(i["minutes"]) < num(best["minutes"])) {
			best = i
		}
	}
	if best == nil {
		return nil, nil
	}
	return taskView(best), nil
}
func (s service) remoteTool(ctx context.Context, path string, gc *guard, g accessGrant, name string, args obj) (any, error) {
	row, e := s.db.read(ctx, path)
	if e != nil {
		return nil, e
	}
	var data obj
	if row.Version == "" {
		data = obj{"version": 1, "revision": 0, "spaces": []any{}, "items": []any{}, "projects": []any{}, "settings": obj{"name": "", "context": "Anywhere", "minutes": 30, "energy": "Medium", "buffer": 5}, "review": obj{"step": 0, "finished": []any{}}}
	} else if json.Unmarshal(row.Data, &data) != nil {
		return nil, invalid
	}
	space := g.Space
	if space == "unfiled" {
		space = ""
	}
	spaces, ok := data["spaces"].([]any)
	if !ok {
		return nil, invalid
	}
	found := space == ""
	for _, v := range spaces {
		if x, ok := v.(obj); ok && x["id"] == space {
			found = true
		}
	}
	if !found {
		return nil, forbidden
	}
	items, ok := data["items"].([]any)
	if !ok {
		return nil, invalid
	}
	visible, all := []obj{}, []obj{}
	var target obj
	for _, v := range items {
		i, ok := v.(obj)
		if !ok {
			return nil, invalid
		}
		all = append(all, i)
		if i["space"] == space && i["list"] != "trash" {
			visible = append(visible, i)
			if i["id"] == args["id"] {
				target = i
			}
		} else if name == "capture" && i["id"] == args["id"] {
			return nil, forbidden
		}
	}
	if args["id"] != nil && name != "capture" && target == nil {
		return nil, forbidden
	}
	if name == "get_item" {
		return taskView(target), nil
	}
	if name == "next_action" {
		settings, _ := data["settings"].(obj)
		return rankAction(visible, all, settings, asString(args["zone"]))
	}
	if name == "list_items" || name == "search_items" || name == "agenda" || name == "list_projects" {
		out := []obj{}
		if name == "list_projects" {
			projects, _ := data["projects"].([]any)
			for _, v := range projects {
				p, ok := v.(obj)
				if ok && p["space"] == space {
					out = append(out, obj{"id": asString(p["id"]), "name": asString(p["name"]), "closed": p["closed"] == true})
				}
			}
		} else {
			for _, i := range visible {
				if name == "list_items" && i["list"] != args["list"] {
					continue
				}
				if name == "search_items" && !strings.Contains(strings.ToLower(asString(i["title"])), strings.ToLower(asString(args["query"]))) {
					continue
				}
				if name == "agenda" && (asString(i["date"]) < asString(args["from"]) || asString(i["date"]) > asString(args["through"]) || i["list"] == "done") {
					continue
				}
				out = append(out, taskView(i))
			}
			if name == "agenda" {
				sort.SliceStable(out, func(i, j int) bool {
					return asString(out[i]["date"])+asString(out[i]["time"]) < asString(out[j]["date"])+asString(out[j]["time"])
				})
			}
		}
		start := min(num(args["offset"]), len(out))
		end := min(start+50, len(out))
		result := obj{"items": out[start:end]}
		if end < len(out) {
			result["nextOffset"] = end
		}
		return result, nil
	}
	if g.Scope != "tasks.read tasks.write" {
		return nil, forbidden
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)
	action := ""
	switch name {
	case "capture":
		if target != nil {
			if target["input"] == args["title"] {
				return taskView(target), nil
			}
			return nil, conflict
		}
		for _, name := range []string{"spaces", "projects"} {
			rows, _ := data[name].([]any)
			for _, v := range rows {
				x, _ := v.(obj)
				if x["id"] == args["id"] {
					return nil, invalid
				}
			}
		}
		target = obj{"id": args["id"], "title": args["title"], "input": args["title"], "list": "inbox", "space": space, "context": "Anywhere", "minutes": 15, "energy": "Medium", "priority": 2, "date": "", "time": "", "who": "", "project": "", "history": []any{}}
		data["items"] = append([]any{target}, items...)
		action = "Captured"
	case "clarify":
		if target["list"] != "inbox" || (args["list"] == "waiting" || args["list"] == "agenda") && !validText(asString(args["who"]), 120) || args["list"] == "tickler" && args["date"] == nil {
			return nil, invalid
		}
		for _, k := range []string{"title", "list", "context", "energy", "minutes"} {
			if args[k] != nil {
				target[k] = args[k]
			}
		}
		if args["list"] == "waiting" || args["list"] == "agenda" {
			target["who"] = args["who"]
		}
		if args["date"] != nil && slices.Contains([]string{"ready", "waiting", "agenda", "tickler"}, asString(args["list"])) {
			target["date"] = args["date"]
		}
		delete(target, "draft")
		action = "Clarified"
	case "change_progress":
		operation := asString(args["action"])
		changes := map[string]map[string]string{"Start": {"ready": "active"}, "Pause": {"active": "paused"}, "Resume": {"paused": "active"}, "Complete": {"ready": "done", "paused": "done", "active": "done", "waiting": "done", "agenda": "done"}, "Reopen": {"done": "ready"}, "Revisit": {"agenda": "inbox", "waiting": "inbox", "tickler": "inbox", "someday": "inbox", "reference": "inbox"}}
		next := changes[operation][asString(target["list"])]
		if next == "" || operation == "Complete" && asString(target["repeat"]) != "" {
			return nil, invalid
		}
		target["list"] = next
		if next == "done" {
			target["completed"] = now
		} else if operation == "Reopen" {
			delete(target, "completed")
		}
		action = map[string]string{"Start": "Started", "Pause": "Paused", "Resume": "Resumed", "Complete": "Completed", "Reopen": "Reopened", "Revisit": "Revisited"}[operation]
	default:
		return nil, invalid
	}
	history, _ := target["history"].([]any)
	target["history"] = append(history, obj{"action": action + " via MCP", "at": now})
	data["revision"] = num(data["revision"]) + 1
	raw, e := json.Marshal(data)
	if e != nil || len(raw) > maxList {
		return nil, invalid
	}
	if _, e := s.db.save(ctx, path, list{raw, row.Version}, gc); e != nil {
		return nil, e
	}
	return taskView(target), nil
}
func (s service) rpc(ctx context.Context, w http.ResponseWriter, r *http.Request, g accessGrant, path string, gc *guard) {
	if strings.Split(r.Header.Get("Content-Type"), ";")[0] != "application/json" {
		w.WriteHeader(415)
		return
	}
	versions := []string{"2025-11-25", "2025-06-18", "2025-03-26"}
	if v := r.Header.Get("MCP-Protocol-Version"); v != "" && !slices.Contains(versions, v) {
		w.WriteHeader(400)
		return
	}
	var msg struct {
		JSONRPC, Method string
		ID              any
		Params          struct {
			Name, ProtocolVersion string
			Arguments             obj
		}
	}
	d := json.NewDecoder(r.Body)
	if d.Decode(&msg) != nil || d.Decode(new(any)) != io.EOF || msg.JSONRPC != "2.0" || msg.Method == "" {
		w.WriteHeader(400)
		return
	}
	if msg.ID == nil {
		w.WriteHeader(202)
		return
	}
	switch msg.ID.(type) {
	case string, float64:
	default:
		w.WriteHeader(400)
		return
	}
	base := obj{"jsonrpc": "2.0", "id": msg.ID}
	tools := toolSet(g.Scope == "tasks.read tasks.write")
	switch msg.Method {
	case "initialize":
		protocol := msg.Params.ProtocolVersion
		if !slices.Contains(versions, protocol) {
			protocol = versions[0]
		}
		base["result"] = obj{"protocolVersion": protocol, "capabilities": obj{"tools": obj{}}, "serverInfo": obj{"name": "closing-the-loops", "version": "0.2.0"}}
	case "ping":
		base["result"] = obj{}
	case "tools/list":
		base["result"] = obj{"tools": tools}
	case "tools/call":
		if !allowedArgs(tools, msg.Params.Name, msg.Params.Arguments) {
			base["error"] = obj{"code": -32602, "message": "Unavailable tool or invalid arguments."}
			break
		}
		result, e := s.remoteTool(ctx, path, gc, g, msg.Params.Name, msg.Params.Arguments)
		raw, _ := json.Marshal(result)
		if e != nil {
			raw = []byte("Unable to confirm this operation. Refresh the list before retrying.")
		}
		base["result"] = obj{"isError": e != nil, "content": []obj{{"type": "text", "text": string(raw)}}}
	default:
		base["error"] = obj{"code": -32601, "message": "Unknown method."}
	}
	respond(w, 200, base)
}
