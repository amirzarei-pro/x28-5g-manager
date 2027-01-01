package main

import (
	"crypto/subtle"
	"crypto/tls"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"sync"
	"time"
)

//go:embed login.html
var loginHTML []byte

//go:embed login.js
var loginJS []byte

//go:embed panel.html
var panelHTML []byte

//go:embed panel.js
var panelJS []byte

var assetRoot = "/www/luci-static/resources/"

type event struct {
	Time int64  `json:"time"`
	IP   string `json:"ip"`
	OK   bool   `json:"ok"`
}
type attempt struct {
	count int
	until time.Time
}
type session struct {
	ip   string
	last time.Time
}
type gateway struct {
	config
	now      func() time.Time
	call     func(request) json.RawMessage
	mu       sync.Mutex
	hashing  chan struct{}
	sessions map[string]session
	failures map[string]attempt
	budget   int
	refill   time.Time
}

func newGateway(c config, call func(request) json.RawMessage) *gateway {
	return &gateway{config: c, call: call, now: time.Now, hashing: make(chan struct{}, 1), sessions: map[string]session{}, failures: map[string]attempt{}}
}
func (g *gateway) cookieName() string {
	if g.HTTPS {
		return "__Host-X28"
	}
	return "X28-HTTP"
}
func (g *gateway) cookie(w http.ResponseWriter, value string, age int) {
	http.SetCookie(w, &http.Cookie{Name: g.cookieName(), Value: value, Path: "/", HttpOnly: true, Secure: g.HTTPS, SameSite: http.SameSiteStrictMode, MaxAge: age})
}
func (g *gateway) login(w http.ResponseWriter, r *http.Request, ip string) {
	var credentials struct{ User, Password string }
	if json.NewDecoder(r.Body).Decode(&credentials) != nil || len(credentials.Password) > 128 || len(credentials.User) > 64 {
		w.WriteHeader(400)
		return
	}
	select {
	case g.hashing <- struct{}{}:
		defer func() { <-g.hashing }()
	default:
		w.WriteHeader(429)
		return
	}
	now := g.now()
	g.mu.Lock()
	for k, a := range g.failures {
		if !now.Before(a.until) {
			delete(g.failures, k)
		}
	}
	a := g.failures[ip]
	full := a.count == 0 && len(g.failures) >= 128
	// Bound CPU use even for requests arriving from many different addresses.
	if g.refill.IsZero() {
		g.budget, g.refill = 12, now
	} else if n := int(now.Sub(g.refill) / (2 * time.Second)); n > 0 {
		g.budget = min(12, g.budget+n)
		g.refill = now
	}
	limited := full || a.count >= g.Attempts || g.budget == 0
	if !limited {
		g.budget--
	}
	g.mu.Unlock()
	if limited {
		w.WriteHeader(429)
		return
	}
	ok := subtle.ConstantTimeCompare(digest(credentials.Password, g.Salt), g.Hash) == 1 && credentials.User == g.User
	g.mu.Lock()
	if !ok {
		g.failures[ip] = attempt{a.count + 1, now.Add(time.Duration(g.Block) * time.Minute)}
	} else {
		delete(g.failures, ip)
		if len(g.sessions) >= 8 {
			var oldest string
			for k, v := range g.sessions {
				if oldest == "" || v.last.Before(g.sessions[oldest].last) {
					oldest = k
				}
			}
			delete(g.sessions, oldest)
		}
		token := hex.EncodeToString(secret(32))
		g.sessions[token] = session{ip, g.now()}
		g.cookie(w, token, 0)
	}
	g.mu.Unlock()
	g.call(request{Method: "audit", IP: ip, OK: ok})
	if !ok {
		w.WriteHeader(401)
		return
	}
	w.WriteHeader(204)
}
func (g *gateway) authorized(r *http.Request, ip string) bool {
	cookie, e := r.Cookie(g.cookieName())
	if e != nil {
		return false
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	s, ok := g.sessions[cookie.Value]
	if !ok || s.ip != ip {
		return false
	}
	now := g.now()
	if now.Sub(s.last) >= time.Duration(g.Idle)*time.Minute || (r.URL.Path == "/logout" && r.Method == "POST") {
		delete(g.sessions, cookie.Value)
		return false
	}
	// Polling, cached assets and status requests are never evidence of interaction.
	if r.URL.Path == "/activity" && r.Method == "POST" {
		g.sessions[cookie.Value] = session{ip, now}
	}
	return true
}
func send(w http.ResponseWriter, mime string, data []byte) {
	w.Header().Set("Content-Type", mime)
	w.Write(data)
}
func (g *gateway) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("X-Frame-Options", "DENY")
	h.Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil || r.Host != g.address() || r.URL.RawQuery != "" || r.URL.IsAbs() || r.URL.RawPath != "" {
		w.WriteHeader(400)
		return
	}
	if r.Method == "POST" {
		scheme := "http://"
		if g.HTTPS {
			scheme = "https://"
		}
		if r.Header.Get("Origin") != scheme+g.address() || r.Header.Get("X-X28") != "1" || r.Header.Get("Content-Type") != "application/json" {
			w.WriteHeader(403)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 8192)
		if r.URL.Path == "/login" {
			g.login(w, r, ip)
			return
		}
	} else if r.Method != "GET" {
		w.WriteHeader(405)
		return
	}
	if r.Method == "GET" && r.URL.Path == "/login.js" {
		send(w, "text/javascript; charset=utf-8", loginJS)
		return
	}
	authorized := g.authorized(r, ip)
	if r.Method == "POST" && r.URL.Path == "/logout" {
		g.cookie(w, "", -1)
		w.WriteHeader(204)
		return
	}
	if !authorized {
		if r.Method == "GET" && r.URL.Path == "/" {
			send(w, "text/html; charset=utf-8", loginHTML)
			return
		}
		w.WriteHeader(401)
		return
	}
	if r.Method == "GET" {
		switch r.URL.Path {
		case "/":
			send(w, "text/html; charset=utf-8", panelHTML)
		case "/panel.js":
			send(w, "text/javascript; charset=utf-8", panelJS)
		case "/dashboard.js":
			// Bundle only the installed dashboard and resource view. No file path
			// or module name comes from the client.
			h.Set("Content-Type", "text/javascript; charset=utf-8")
			for _, pair := range [][2]string{{"diagnostics", "x28-manager/diagnostics.js"}, {"resourcesView", "x28-manager/resources.js"}, {"app", "view/x28-manager.js"}} {
				f, e := os.Open(assetRoot + pair[1])
				if e != nil {
					w.WriteHeader(503)
					return
				}
				io.WriteString(w, "const "+pair[0]+"=(function(){\n")
				io.Copy(w, f)
				f.Close()
				io.WriteString(w, "\n})();\n")
			}
			io.WriteString(w, "mount(app);")
		case "/font":
			f, e := os.Open(assetRoot + "x28-manager/x28-persian.woff2")
			if e != nil {
				w.WriteHeader(404)
				return
			}
			defer f.Close()
			h.Set("Content-Type", "font/woff2")
			io.Copy(w, f)
		default:
			w.WriteHeader(404)
		}
		return
	}
	switch r.URL.Path {
	case "/activity":
		w.WriteHeader(204)
	case "/session":
		json.NewEncoder(w).Encode(result{"radio": g.Radio, "idle": g.Idle})
	case "/rpc":
		var q request
		if json.NewDecoder(r.Body).Decode(&q) != nil || !permitted(q.Method, g.Radio) {
			w.WriteHeader(403)
			return
		}
		send(w, "application/json", g.call(q))
	default:
		w.WriteHeader(404)
	}
}

type limitedListener struct {
	net.Listener
	slots chan struct{}
}
type limitedConn struct {
	net.Conn
	release func()
	once    sync.Once
}

func (c *limitedConn) Close() error { err := c.Conn.Close(); c.once.Do(c.release); return err }
func (l limitedListener) Accept() (net.Conn, error) {
	l.slots <- struct{}{}
	release := func() { <-l.slots }
	c, e := l.Listener.Accept()
	if e != nil {
		release()
		return nil, e
	}
	return &limitedConn{Conn: c, release: release}, nil
}
func web() error {
	if os.Geteuid() == 0 {
		return errors.New("privilege")
	}
	in := json.NewDecoder(os.Stdin)
	out := json.NewEncoder(os.Stdout)
	var c config
	if err := in.Decode(&c); err != nil {
		return err
	}
	fd := os.NewFile(3, "listener")
	listener, err := net.FileListener(fd)
	fd.Close()
	if err != nil {
		return err
	}
	listener = limitedListener{listener, make(chan struct{}, 12)}
	if c.HTTPS {
		tc, e := c.tlsConfig()
		if e != nil {
			return e
		}
		listener = tls.NewListener(listener, tc)
	}
	var mu sync.Mutex
	call := func(q request) json.RawMessage {
		mu.Lock()
		defer mu.Unlock()
		var reply json.RawMessage
		if out.Encode(q) != nil || in.Decode(&reply) != nil {
			os.Exit(1)
		}
		return reply
	}
	if string(call(request{Method: "ready"})) != "true" {
		return errors.New("not ready")
	}
	s := http.Server{Handler: newGateway(c, call), MaxHeaderBytes: 4096, ReadHeaderTimeout: 6 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 35 * time.Second, IdleTimeout: 12 * time.Second, ErrorLog: log.New(io.Discard, "", 0)}
	return s.Serve(listener)
}
