package main

import (
	"bytes"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"

	"software.sslmate.com/src/go-pkcs12"
)

func example() input {
	s := defaultSettings()
	s.User = "tester"
	s.IP = "1.1.1.1"
	return input{Settings: s, Static: true, Password: "demonstration-only-password"}
}
func TestConfig(t *testing.T) {
	if defaultSettings().Enabled {
		t.Fatal("must start closed")
	}
	for _, ip := range []string{"", "0.0.0.0", "10.0.0.1", "192.168.2.1", "::1", "100.64.1.2", "172.31.1.1", "192.0.2.22", "169.254.0.1", "224.0.0.1", "255.255.255.255"} {
		if public(ip) {
			t.Fatal(ip)
		}
	}
	for _, mutate := range []func(*input){
		func(i *input) { i.Port = 22 }, func(i *input) { i.Static = false }, func(i *input) { i.Attempts = 0 },
		func(i *input) { i.Idle = 0 }, func(i *input) { i.History = 101 }, func(i *input) { i.User = "../foo" },
		func(i *input) { i.Password = "short" }, func(i *input) { i.HTTPS = false }, func(i *input) { i.HTTPS = false; i.MTLS = true; i.AllowHTTP = true },
	} {
		i := example()
		mutate(&i)
		if _, _, err := prepare(config{}, i); err == "" {
			t.Fatal("invalid settings accepted")
		}
	}
	i := example()
	i.HTTPS = false
	i.AllowHTTP = true
	c, _, err := prepare(config{}, i)
	if err != "" || !c.Enabled || len(c.Cert) > 0 {
		t.Fatal(err)
	}
	i.HTTPS = true
	i.Password = ""
	if _, _, err = prepare(c, i); err != "password" {
		t.Fatal("password reuse on protocol change")
	}
	j, _ := json.Marshal(c)
	if bytes.Contains(j, []byte(example().Password)) {
		t.Fatal("password persisted")
	}
}
func TestAuthentication(t *testing.T) {
	c, _, err := prepare(config{}, example())
	if err != "" {
		t.Fatal(err)
	}
	now := time.Now()
	logs := []bool{}
	g := newGateway(c, func(q request) json.RawMessage {
		if q.Method == "audit" {
			logs = append(logs, q.OK)
		}
		return json.RawMessage(`{}`)
	})
	g.now = func() time.Time { return now }
	var cookie *http.Cookie
	send := func(path, body string, expected int) {
		t.Helper()
		r := httptest.NewRequest("POST", path, strings.NewReader(body))
		r.Host = c.address()
		r.Header.Set("Origin", "https://"+c.address())
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-X28", "1")
		if cookie != nil {
			r.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		g.ServeHTTP(w, r)
		if w.Code != expected {
			t.Fatalf("%s got %d wanted %d", path, w.Code, expected)
		}
		if cookies := w.Result().Cookies(); len(cookies) > 0 {
			cookie = cookies[0]
		}
	}
	const valid = `{"user":"tester","password":"demonstration-only-password"}`
	const status = `{"method":"status"}`
	send("/rpc", status, 401)
	for range 5 {
		send("/login", `{"user":"tester","password":"incorrect"}`, 401)
	}
	send("/login", valid, 429)
	if len(logs) != 5 {
		t.Fatal(logs)
	}
	now = now.Add(15 * time.Minute)
	send("/login", valid, 204)
	if len(logs) != 6 || !logs[5] || !cookie.HttpOnly || !cookie.Secure || cookie.SameSite != http.SameSiteStrictMode {
		t.Fatal("session properties")
	}
	for _, name := range []string{"install_update", "remote", "vpn", "system", "trial", "file", "install_remote", "remove_engine", "remove_remote", "devices_status", "devices", "hours_status", "hours"} {
		send("/rpc", `{"method":"`+name+`"}`, 403)
	}
	send("/cgi-bin/luci", "{}", 404)
	send("/ubus", "{}", 404)
	now = now.Add(9 * time.Minute)
	send("/rpc", status, 200)
	now = now.Add(time.Minute)
	send("/rpc", status, 401)
	send("/login", valid, 204)
	now = now.Add(9 * time.Minute)
	send("/activity", "{}", 204)
	now = now.Add(9 * time.Minute)
	send("/rpc", status, 200)
	old := cookie
	send("/logout", "{}", 204)
	cookie = old
	send("/rpc", status, 401)
	if !permitted("trial", true) || permitted("remote", true) || permitted("exec", true) || permitted("remove_engine", true) || permitted("remove_remote", true) {
		t.Fatal("permissions")
	}
	r := httptest.NewRequest("POST", "/login", strings.NewReader(valid))
	r.Host = c.address()
	r.Header.Set("Origin", "https://other.invalid")
	r.Header.Set("X-X28", "1")
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	g.ServeHTTP(w, r)
	if w.Code != 403 {
		t.Fatal("origin")
	}
}
func TestDeviceTLS(t *testing.T) {
	i := example()
	i.MTLS = true
	c, extra, msg := prepare(config{}, i)
	if msg != "" {
		t.Fatal(msg)
	}
	private, leaf, chain, e := pkcs12.DecodeChain(extra["device"].([]byte), extra["passcode"].(string))
	if e != nil {
		t.Fatal(e)
	}
	client := tls.Certificate{Certificate: [][]byte{leaf.Raw, chain[0].Raw}, PrivateKey: private}
	check := func(c config, addr string, auth, want bool) {
		t.Helper()
		srv := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) }))
		srv.Config.ErrorLog = log.New(io.Discard, "", 0)
		srv.TLS, e = c.tlsConfig()
		if e != nil {
			t.Fatal(e)
		}
		srv.StartTLS()
		defer srv.Close()
		roots := x509.NewCertPool()
		roots.AppendCertsFromPEM(c.Root)
		cfg := &tls.Config{ServerName: addr, RootCAs: roots}
		if auth {
			cfg.Certificates = []tls.Certificate{client}
		}
		cl := http.Client{Transport: &http.Transport{TLSClientConfig: cfg}, Timeout: 3 * time.Second}
		r, e := cl.Get(srv.URL)
		if (e == nil) != want {
			t.Fatalf("auth=%t want=%t err=%v", auth, want, e)
		}
		if r != nil {
			r.Body.Close()
		}
	}
	check(c, c.IP, false, false)
	check(c, c.IP, true, true)
	check(c, "8.8.8.8", true, false)
	i.Password = ""
	i.Replace = true
	rotated, _, msg := prepare(c, i)
	if msg != "" {
		t.Fatal(msg)
	}
	check(rotated, c.IP, true, false)
}
func TestPanelBrowser(t *testing.T) {
	if os.Getenv("CHROME_PATH") == "" {
		t.Skip("set CHROME_PATH for the browser test")
	}
	i := example()
	i.HTTPS = false
	i.AllowHTTP = true
	c, _, msg := prepare(config{}, i)
	if msg != "" {
		t.Fatal(msg)
	}
	assetRoot = "../root/www/luci-static/resources/"
	g := newGateway(c, func(q request) json.RawMessage {
		switch q.Method {
		case "status":
			return json.RawMessage(`{"config":{"netmode":"auto"},"source":"sim","policy":{},"up":true,"clock":50,"tune":"idle"}`)
		case "signal":
			return json.RawMessage(`{"rat":"endc","operator":"43235","cells":[]}`)
		default:
			return json.RawMessage(`{}`)
		}
	})
	srv := httptest.NewUnstartedServer(g)
	g.IP = "127.0.0.1"
	g.Port = srv.Listener.Addr().(*net.TCPAddr).Port
	srv.Start()
	defer srv.Close()
	cmd := exec.Command("node", "../tests/remote-login.cjs", srv.URL)
	if data, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, data)
	}
}
