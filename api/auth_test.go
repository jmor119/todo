package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strconv"
	"testing"
	"time"
)

func TestVerifiedSession(t *testing.T) {
	const project = "todo-test-3e90b"
	now := time.Now().Unix()
	for _, tc := range []struct {
		name                  string
		claims, account       obj
		beforeLookup, allowed bool
	}{
		{"verified", nil, nil, false, true},
		{"wrong environment", obj{"aud": "todo-c739d"}, nil, true, false},
		{"wrong issuer", obj{"iss": "https://example.test"}, nil, true, false},
		{"expired", obj{"exp": now - 1}, nil, true, false},
		{"old session", obj{"auth_time": now - 3700}, nil, true, false},
		{"unverified token", obj{"email_verified": false}, nil, true, false},
		{"anonymous", obj{"firebase": obj{"sign_in_provider": "anonymous"}}, nil, true, false},
		{"wrong identity namespace", obj{"firebase": obj{"tenant": "external"}}, nil, true, false},
		{"different account", nil, obj{"localId": "bob"}, false, false},
		{"email changed", nil, obj{"email": "alice2@example.test"}, false, false},
		{"verification revoked", nil, obj{"emailVerified": false}, false, false},
		{"disabled", nil, obj{"disabled": true}, false, false},
		{"revoked", nil, obj{"validSince": strconv.FormatInt(now, 10)}, false, false},
		{"identity service unavailable", nil, nil, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			claims := obj{"aud": project, "iss": "https://securetoken.google.com/" + project, "sub": "alice", "email": "alice@example.test", "exp": now + 600, "email_verified": true, "auth_time": now - 10, "firebase": obj{"sign_in_provider": "password"}}
			user := obj{"localId": "alice", "email": "alice@example.test", "emailVerified": true, "validSince": strconv.FormatInt(now-15, 10)}
			for k, v := range tc.claims {
				claims[k] = v
			}
			for k, v := range tc.account {
				user[k] = v
			}
			raw, _ := json.Marshal(claims)
			token := "fixture." + base64.RawURLEncoding.EncodeToString(raw) + ".fixture"
			contacted := false
			c := cloud{project: project, webKey: "test-client", lookup: func(ctx context.Context, key, supplied string, reply any) error {
				contacted = true
				if key != "test-client" || token != supplied {
					t.Fatal("wrong lookup inputs")
				}
				if tc.name == "identity service unavailable" {
					return errors.New("unreachable")
				}
				body, _ := json.Marshal(obj{"users": []obj{user}})
				return json.Unmarshal(body, reply)
			}}
			actor, err := c.identity(context.Background(), token)
			if contacted == tc.beforeLookup || (err == nil) != tc.allowed || (tc.allowed && actor.UID != "alice") {
				t.Fatalf("lookup=%v allowed=%v", contacted, err == nil)
			}
		})
	}
}
