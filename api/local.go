package main

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// The explicit development server is a single process bound to loopback.
// Authentication is the same test Firebase project used by the web client.
type disk struct {
	mu   sync.Mutex
	file string
	box  cipher.AEAD
	rows map[string]list
}

func openDisk(file string, key []byte) (*disk, error) {
	block, e := aes.NewCipher(key)
	if e != nil {
		return nil, e
	}
	box, e := cipher.NewGCM(block)
	if e != nil {
		return nil, e
	}
	d := &disk{file: file, box: box, rows: map[string]list{}}
	raw, e := os.ReadFile(file)
	if errors.Is(e, os.ErrNotExist) {
		return d, nil
	}
	if e != nil || len(raw) < box.NonceSize() {
		return nil, errors.New("cannot open data")
	}
	payload, e := box.Open(nil, raw[:box.NonceSize()], raw[box.NonceSize():], nil)
	if e != nil || json.Unmarshal(payload, &d.rows) != nil || d.rows == nil {
		return nil, errors.New("cannot decrypt data")
	}
	return d, nil
}
func (d *disk) read(ctx context.Context, path string) (list, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.rows[path], nil
}
func (d *disk) save(ctx context.Context, path string, next list, check *guard) (list, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	for ; check != nil; check = check.Next {
		if d.rows[check.Path].Version != check.Version {
			return list{}, conflict
		}
	}
	if d.rows[path].Version != next.Version {
		return list{}, conflict
	}
	updated := map[string]list{}
	for k, v := range d.rows {
		updated[k] = v
	}
	next.Version = time.Now().UTC().Format(time.RFC3339Nano)
	updated[path] = next
	return list{Version: next.Version}, d.persist(updated)
}
func (d *disk) persist(updated map[string]list) error {
	data, e := json.Marshal(updated)
	if e != nil {
		return e
	}
	nonce := make([]byte, d.box.NonceSize())
	if _, e = rand.Read(nonce); e != nil {
		return e
	}
	blob := d.box.Seal(nonce, nonce, data, nil)
	tmp, e := os.CreateTemp(filepath.Dir(d.file), "*.save")
	if e != nil {
		return e
	}
	defer os.Remove(tmp.Name())
	_, e = tmp.Write(blob)
	if e == nil {
		e = tmp.Sync()
	}
	end := tmp.Close()
	if e != nil {
		return e
	}
	if end != nil {
		return end
	}
	if e = os.Rename(tmp.Name(), d.file); e != nil {
		return e
	}
	d.rows = updated
	return nil
}
func (d *disk) groups(ctx context.Context, uid string) ([]summary, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	var out []summary
	for path, row := range d.rows {
		if !strings.HasPrefix(path, "organisations/") || strings.Count(path, "/") != 1 {
			continue
		}
		var g group
		if json.Unmarshal(row.Data, &g) != nil {
			return nil, invalid
		}
		if _, ok := g.Members[uid]; ok {
			out = append(out, g.describe(uid))
		}
	}
	return out, nil
}

// Local development already requires Node. Use its HTTPS client for the test
// project's live lookup, keeping credentials off the command line and disk.
func localLookup(ctx context.Context, key, token string, reply any) error {
	payload, e := json.Marshal(map[string]string{"apiKey": key, "idToken": token})
	if e != nil {
		return e
	}
	cmd := exec.CommandContext(ctx, "node", "../tools/local-lookup.mjs")
	cmd.Stdin = bytes.NewReader(payload)
	result, e := cmd.Output()
	if e != nil {
		return e
	}
	return json.Unmarshal(result, reply)
}
func startLocal() {
	const testID = "todo-test-3e90b"
	const folder = "../private"
	raw, e := os.ReadFile(folder + "/" + testID + ".json")
	var cfg struct {
		APIKey    string
		ProjectID string
	}
	if e != nil || json.Unmarshal(raw, &cfg) != nil || cfg.ProjectID != testID || cfg.APIKey == "" {
		log.Fatal("Missing Firebase test client configuration in private/")
	}
	keyfile := folder + "/local.key"
	key, e := os.ReadFile(keyfile)
	if errors.Is(e, os.ErrNotExist) {
		if _, err := os.Stat(folder + "/lists.enc"); !errors.Is(err, os.ErrNotExist) {
			log.Fatal("Missing original local storage key")
		}
		key = make([]byte, 32)
		if _, e = rand.Read(key); e != nil {
			log.Fatal(e)
		}
		f, err := os.OpenFile(keyfile, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			log.Fatal(err)
		}
		_, e = f.Write(key)
		f.Close()
	}
	if e != nil || len(key) != 32 {
		log.Fatal("Missing storage key")
	}
	db, e := openDisk(folder+"/lists.enc", key)
	if e != nil {
		log.Fatal(e)
	}
	c := cloud{project: testID, webKey: cfg.APIKey, lookup: localLookup, sessions: db}
	s := service{remote: localRemote(), hub: newHub(testID, true), ai: newAssistant(key, true), identity: c.identity, db: db, client: map[string]string{"projectId": testID, "apiKey": c.webKey, "appId": os.Getenv("FIREBASE_WEB_APP_ID"), "social": os.Getenv("LOOPS_SOCIAL")}}
	allowed := regexp.MustCompile("^[a-z0-9-]+[.](js|css|html|svg|webmanifest)$")
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != "127.0.0.1:4173" && r.Host != "localhost:4173" {
			w.WriteHeader(403)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; media-src 'self' blob:; script-src 'self' https://www.gstatic.com/firebasejs/13.4.0/ https://apis.google.com; frame-src https://todo-test-3e90b.firebaseapp.com; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com https://todo-test-3e90b.firebaseapp.com")
		if strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/mcp" || strings.HasPrefix(r.URL.Path, "/.well-known/oauth-") || strings.HasPrefix(r.URL.Path, "/oauth/") {
			s.ServeHTTP(w, r)
			return
		}
		file := strings.TrimPrefix(r.URL.Path, "/")
		if file == "" {
			file = "index.html"
		}
		if !allowed.MatchString(file) {
			http.NotFound(w, r)
			return
		}
		http.ServeFile(w, r, filepath.Join("../dist", file))
	})
	server := http.Server{Addr: "127.0.0.1:4173", Handler: handler, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 25 * time.Second, WriteTimeout: 140 * time.Second}
	log.Println("Closing the Loops · Firebase test accounts · http://127.0.0.1:4173/")
	log.Fatal(server.ListenAndServe())
}
