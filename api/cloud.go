package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

var client = &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

type cloud struct {
	project, webKey string
	sessions        repository
	lookup          func(context.Context, string, string, any) error
}

func call(ctx context.Context, method, address, bearer string, input, output any) (int, error) {
	var payload io.Reader
	if input != nil {
		encoded, err := json.Marshal(input)
		if err != nil {
			return 0, err
		}
		payload = bytes.NewReader(encoded)
	}
	req, err := http.NewRequestWithContext(ctx, method, address, payload)
	if err != nil {
		return 0, err
	}
	if input != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if bearer != "" {
		req.Header.Set("Authorization", "Bearer "+bearer)
	}
	if req.URL.Host == "metadata.google.internal" {
		req.Header.Set("Metadata-Flavor", "Google")
	}
	resp, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return resp.StatusCode, fmt.Errorf("upstream status %d", resp.StatusCode)
	}
	return 200, json.NewDecoder(io.LimitReader(resp.Body, 5<<20)).Decode(output)
}

// Firebase accounts:lookup validates the full bearer token. Decoding claims
// locally only narrows what we forward and binds the returned account to it.
func (c cloud) identity(ctx context.Context, token string) (principal, error) {
	invalid := errors.New("invalid session")
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return principal{}, invalid
	}
	raw, e := base64.RawURLEncoding.DecodeString(parts[1])
	if e != nil {
		return principal{}, invalid
	}
	var claims struct {
		Aud, Iss, Sub string
		Exp           int64
		EmailVerified bool `json:"email_verified"`
		Email         string
		Firebase      struct {
			Tenant   string
			Provider string `json:"sign_in_provider"`
		}
		AuthTime int64 `json:"auth_time"`
	}
	if json.Unmarshal(raw, &claims) != nil || claims.Aud != c.project || claims.Iss != "https://securetoken.google.com/"+c.project ||
		claims.Exp <= time.Now().Unix() || !claims.EmailVerified || claims.Email == "" || claims.Firebase.Tenant != "" || claims.Firebase.Provider == "anonymous" || claims.AuthTime <= 0 || claims.AuthTime > time.Now().Unix()+60 || time.Now().Unix()-claims.AuthTime > 3600 || !uidPattern.MatchString(claims.Sub) {
		return principal{}, invalid
	}
	var reply struct {
		Users []struct {
			LocalID       string
			Disabled      bool
			EmailVerified bool
			Email         string
			ValidSince    string
		}
	}
	if c.lookup != nil {
		e = c.lookup(ctx, c.webKey, token, &reply)
	} else {
		_, e = call(ctx, "POST", "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+url.QueryEscape(c.webKey), "", map[string]string{"idToken": token}, &reply)
	}
	if e != nil || len(reply.Users) != 1 {
		return principal{}, invalid
	}
	u := reply.Users[0]
	if !u.EmailVerified || !strings.EqualFold(u.Email, claims.Email) || u.Disabled || u.LocalID != claims.Sub {
		return principal{}, invalid
	}
	if u.ValidSince != "" {
		since, e := strconv.ParseInt(u.ValidSince, 10, 64)
		if e != nil || claims.AuthTime < since {
			return principal{}, invalid
		}
	}
	if c.sessions != nil {
		row, err := c.sessions.read(ctx, "sessionCutoffs/"+u.LocalID)
		var cutoff int64
		if err != nil || (row.Version != "" && (json.Unmarshal(row.Data, &cutoff) != nil || cutoff <= 0 || claims.AuthTime <= cutoff)) {
			return principal{}, invalid
		}
	}
	return principal{u.LocalID, strings.ToLower(u.Email)}, nil
}

type document struct {
	Fields struct {
		Payload struct {
			StringValue string `json:"stringValue"`
		} `json:"payload"`
	} `json:"fields"`
	Name    string `json:"name"`
	Updated string `json:"updateTime"`
}

func (c cloud) prefix() string { return "projects/" + c.project + "/databases/(default)/documents" }
func (c cloud) firestore(ctx context.Context, method, path string, input, output any) (int, error) {
	var credentials struct {
		AccessToken string `json:"access_token"`
	}
	_, e := call(ctx, "GET", "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", "", nil, &credentials)
	if e != nil || credentials.AccessToken == "" {
		return 0, errors.New("no runtime credentials")
	}
	return call(ctx, method, "https://firestore.googleapis.com/v1/"+c.prefix()+path, credentials.AccessToken, input, output)
}
func (c cloud) read(ctx context.Context, path string) (list, error) {
	var doc document
	status, e := c.firestore(ctx, "GET", "/"+path, nil, &doc)
	if status == 404 {
		return list{}, nil
	}
	if e != nil || doc.Updated == "" || !json.Valid([]byte(doc.Fields.Payload.StringValue)) {
		return list{}, errors.New("read failed")
	}
	return list{json.RawMessage(doc.Fields.Payload.StringValue), doc.Updated}, nil
}

type obj = map[string]any

func documentFields(path string, input list) (obj, error) {
	fields := obj{"payload": obj{"stringValue": string(input.Data)}}
	if strings.HasPrefix(path, "organisations/") && strings.Count(path, "/") == 1 {
		var g group
		if json.Unmarshal(input.Data, &g) != nil {
			return nil, invalid
		}
		ids := []obj{}
		for id := range g.Members {
			ids = append(ids, obj{"stringValue": id})
		}
		fields["memberIDs"] = obj{"arrayValue": obj{"values": ids}}
	}
	return fields, nil
}
func (c cloud) save(ctx context.Context, path string, input list, check *guard) (list, error) {
	fields, err := documentFields(path, input)
	if err != nil {
		return list{}, err
	}
	if scope, ok := ctx.Value(mediaScope{}).(string); ok {
		fields["scope"] = obj{"stringValue": hash(scope)}
	}
	condition := obj{"exists": false}
	if input.Version != "" {
		condition = obj{"updateTime": input.Version}
	}
	writes := []obj{{"update": obj{"name": c.prefix() + "/" + path, "fields": fields}, "currentDocument": condition}}
	for ; check != nil; check = check.Next {
		// Commit the membership precondition and the list update atomically.
		writes = append(writes, obj{
			"update":          obj{"name": c.prefix() + "/" + check.Path, "fields": obj{"lastWrite": obj{"stringValue": newID()}}},
			"updateMask":      obj{"fieldPaths": []string{"lastWrite"}},
			"currentDocument": obj{"updateTime": check.Version},
		})
	}
	var result struct{ WriteResults []struct{ UpdateTime string } }
	status, e := c.firestore(ctx, "POST", ":commit", obj{"writes": writes}, &result)
	if status == 400 || status == 404 || status == 409 || status == 412 {
		return list{}, conflict
	}
	if e != nil || len(result.WriteResults) != len(writes) || result.WriteResults[0].UpdateTime == "" {
		return list{}, errors.New("write failed")
	}
	return list{Version: result.WriteResults[0].UpdateTime}, nil
}
func (c cloud) groups(ctx context.Context, uid string) ([]summary, error) {
	query := obj{"from": []obj{{"collectionId": "organisations"}}, "where": obj{"fieldFilter": obj{
		"field": obj{"fieldPath": "memberIDs"}, "op": "ARRAY_CONTAINS", "value": obj{"stringValue": uid}}}}
	var rows []struct{ Document *document }
	_, e := c.firestore(ctx, "POST", ":runQuery", obj{"structuredQuery": query}, &rows)
	if e != nil {
		return nil, e
	}
	var result []summary
	for _, r := range rows {
		if r.Document == nil {
			continue
		}
		var g group
		if json.Unmarshal([]byte(r.Document.Fields.Payload.StringValue), &g) != nil || !teamID.MatchString(g.ID) || r.Document.Name != c.prefix()+"/organisations/"+g.ID {
			continue
		}
		if _, ok := g.Members[uid]; ok {
			result = append(result, g.describe(uid))
		}
	}
	return result, nil
}
