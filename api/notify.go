package main

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"math/big"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
)

// Send a zero-length Web Push message. No member, title, team or tenant data
// is sent to the push service. The worker always shows the same generic notice.
func (a *assistant) pushKey() (*ecdsa.PrivateKey, string) {
	secret := a.vapid
	curve := elliptic.P256()
	d := new(big.Int).SetBytes(secret[:])
	if d.Sign() == 0 || d.Cmp(curve.Params().N) >= 0 {
		return nil, ""
	}
	x, y := curve.ScalarBaseMult(secret[:])
	key := &ecdsa.PrivateKey{PublicKey: ecdsa.PublicKey{Curve: curve, X: x, Y: y}, D: d}
	pub, _ := key.PublicKey.ECDH()
	return key, base64.RawURLEncoding.EncodeToString(pub.Bytes())
}
func pushHost(endpoint string) string {
	u, e := url.Parse(endpoint)
	if e != nil || len(endpoint) > 2048 || u.Scheme != "https" || u.User != nil || u.Fragment != "" || u.Port() != "" || len(u.Path) < 5 || u.Host != u.Hostname() {
		return ""
	}
	switch u.Host {
	case "fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com":
	default:
		if !strings.HasSuffix(u.Host, ".notify.windows.com") {
			return ""
		}
	}
	return "https://" + u.Host
}
func (s service) endpoints(ctx context.Context, scope string) ([]string, string, error) {
	path := "webPush/" + hash(scope)
	row, e := s.db.read(ctx, path)
	var urls []string
	if e != nil || row.Version == "" {
		return urls, "", e
	}
	var box string
	if json.Unmarshal(row.Data, &box) != nil {
		return nil, "", invalid
	}
	raw, e := s.ai.open(path, box)
	if e != nil || json.Unmarshal([]byte(raw), &urls) != nil {
		return nil, "", invalid
	}
	return urls, row.Version, nil
}
func (s service) updatePush(ctx context.Context, scope string, urls []string, version string, g *guard) error {
	path := "webPush/" + hash(scope)
	raw, _ := json.Marshal(urls)
	box, e := s.ai.seal(path, string(raw))
	if e != nil {
		return e
	}
	data, _ := json.Marshal(box)
	_, e = s.db.save(ctx, path, list{data, version}, g)
	return e
}

var androidToken = regexp.MustCompile("^android:[A-Za-z0-9_:-]{60,1000}$")

func (s service) androidDevice(endpoint string) bool {
	c, ok := s.db.(cloud)
	return ok && c.project == "todo-c739d" && androidToken.MatchString(endpoint)
}
func (s service) androidAlert(ctx context.Context, endpoint string) int {
	if !s.androidDevice(endpoint) {
		return 0
	}
	var auth struct {
		AccessToken string `json:"access_token"`
	}
	_, e := call(ctx, "GET", "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", "", nil, &auth)
	if e != nil || auth.AccessToken == "" {
		return 0
	}
	input := obj{"message": obj{"token": strings.TrimPrefix(endpoint, "android:"), "data": obj{"type": "request"}, "android": obj{"ttl": "3600s", "collapse_key": "team-requests", "restricted_package_name": "com.fiercespeed.closingtheloops"}}}
	var reply obj
	code, _ := call(ctx, "POST", "https://fcm.googleapis.com/v1/projects/todo-c739d/messages:send", auth.AccessToken, input, &reply)
	return code
}
func (s service) registerPush(ctx context.Context, scope string, check *guard, q teamChange) (any, error) {
	if s.ai == nil || (pushHost(q.Endpoint) == "" && !s.androidDevice(q.Endpoint)) {
		return nil, invalid
	}
	urls, v, e := s.endpoints(ctx, scope)
	if e != nil {
		return nil, e
	}
	urls = slices.DeleteFunc(urls, func(x string) bool { return x == q.Endpoint })
	if q.Enabled {
		if len(urls) >= 6 {
			return nil, overLimit
		}
		urls = append(urls, q.Endpoint)
	}
	if e = s.updatePush(ctx, scope, urls, v, check); e != nil {
		return nil, e
	}
	return obj{"enabled": q.Enabled}, nil
}
func (s service) deliver(ctx context.Context, endpoint string) int {
	if strings.HasPrefix(endpoint, "android:") {
		return s.androidAlert(ctx, endpoint)
	}
	origin := pushHost(endpoint)
	if origin == "" {
		return 0
	}
	key, pub := s.ai.pushKey()
	if key == nil {
		return 0
	}
	claims, _ := json.Marshal(obj{"aud": origin, "exp": time.Now().Add(time.Hour).Unix(), "sub": "mailto:putthebigrocksfirst@gmail.com"})
	enc := base64.RawURLEncoding.EncodeToString
	header := enc([]byte(`{"typ":"JWT","alg":"ES256"}`)) + "." + enc(claims)
	digest := sha256.Sum256([]byte(header))
	a, b, e := ecdsa.Sign(rand.Reader, key, digest[:])
	if e != nil {
		return 0
	}
	sig := make([]byte, 64)
	a.FillBytes(sig[:32])
	b.FillBytes(sig[32:])
	req, e := http.NewRequestWithContext(ctx, "POST", endpoint, nil)
	if e != nil {
		return 0
	}
	req.Header.Set("Authorization", "vapid t="+header+"."+enc(sig)+", k="+pub)
	req.Header.Set("TTL", "3600")
	req.Header.Set("Topic", "loops-requests")
	h := *s.ai.http
	h.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, e := h.Do(req)
	if e != nil {
		return 0
	}
	defer resp.Body.Close()
	return resp.StatusCode
}
func (s service) notify(ctx context.Context, tenant, recipient string) {
	if s.ai == nil || !teamID.MatchString(recipient) {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	scope := "organisations/" + tenant + "/lists/" + recipient
	urls, v, e := s.endpoints(ctx, scope)
	if e != nil || len(urls) == 0 {
		return
	}
	g, check, e := s.group(ctx, tenant)
	if e != nil {
		return
	}
	active := false
	for _, m := range g.Members {
		if m.Key == recipient {
			active = true
		}
	}
	if !active {
		return
	}
	kept := []string{}
	for _, ep := range urls {
		status := s.deliver(ctx, ep)
		if status != 404 && status != 410 {
			kept = append(kept, ep)
		}
	}
	if len(kept) != len(urls) {
		_ = s.updatePush(ctx, scope, kept, v, check)
	}
}
