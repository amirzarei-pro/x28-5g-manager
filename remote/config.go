package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"io"
	"math/big"
	"net"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"syscall"
	"time"

	"software.sslmate.com/src/go-pkcs12"
)

const (
	dir        = "/etc/x28-remote"
	runtimeDir = "/tmp/x28-remote"
	initScript = "/etc/init.d/x28-remote"
	binary     = "/usr/libexec/x28-manager/remote"
)

var cellular = regexp.MustCompile("^ccmni[0-9]+$")
var username = regexp.MustCompile("^[a-zA-Z][a-zA-Z0-9_.-]{2,31}$")

type Settings struct {
	Enabled  bool   `json:"enabled"`
	IP       string `json:"ip"`
	Port     int    `json:"port"`
	HTTPS    bool   `json:"https"`
	MTLS     bool   `json:"mtls"`
	Custom   bool   `json:"custom"`
	User     string `json:"user"`
	Attempts int    `json:"attempts"`
	Block    int    `json:"block"`
	Idle     int    `json:"idle"`
	History  int    `json:"history"`
	Radio    bool   `json:"radio"`
}
type config struct {
	Settings
	Salt, Hash                  []byte
	Cert, Key, Root, ClientRoot []byte
}
type input struct {
	Settings
	Action, Password           string
	Static, AllowHTTP, Replace bool
}
type result map[string]any

func fail(s string) result { return result{"error": s} }
func defaultSettings() Settings {
	return Settings{Port: 8443, HTTPS: true, Attempts: 5, Block: 15, Idle: 10, History: 30}
}
func public(s string) bool {
	a, err := netip.ParseAddr(s)
	if err != nil || !a.Is4() || !a.IsGlobalUnicast() || a.IsPrivate() {
		return false
	}
	for _, prefix := range []string{"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4"} {
		if netip.MustParsePrefix(prefix).Contains(a) {
			return false
		}
	}
	return true
}
func (s Settings) valid() bool {
	return public(s.IP) && s.Port >= 1024 && s.Port <= 65535 && username.MatchString(s.User) &&
		s.Attempts >= 3 && s.Attempts <= 10 && s.Block >= 1 && s.Block <= 120 && s.Idle >= 1 && s.Idle <= 60 &&
		s.History >= 1 && s.History <= 100 && (s.HTTPS || (!s.MTLS && !s.Custom))
}
func sim(want string) (string, string) {
	list, _ := net.Interfaces()
	for _, dev := range list {
		if !cellular.MatchString(dev.Name) || dev.Flags&net.FlagUp == 0 {
			continue
		}
		addresses, _ := dev.Addrs()
		for _, address := range addresses {
			ip, _, e := net.ParseCIDR(address.String())
			if e == nil && public(ip.String()) && (want == "" || ip.String() == want) {
				return dev.Name, ip.String()
			}
		}
	}
	return "", ""
}
func secret(size int) []byte { b := make([]byte, size); rand.Read(b); return b }
func digest(pass string, salt []byte) []byte {
	key, err := pbkdf2.Key(sha256.New, pass, salt, 600000, 32)
	if err != nil {
		panic(err)
	}
	return key
}
func randomID() *big.Int { return new(big.Int).SetBytes(secret(16)) }
func pemCert(raw []byte) []byte {
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: raw})
}

// A fresh, single-use CA signs one leaf. Neither CA signing key is retained.
func issue(ip string, device bool) (root, cert, key []byte, pass string, err error) {
	signer, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if e != nil {
		err = e
		return
	}
	now := time.Now()
	ca := &x509.Certificate{SerialNumber: randomID(), Subject: pkix.Name{CommonName: "X28 " + ip + " " + hex.EncodeToString(secret(4))}, NotBefore: now.Add(-time.Hour), NotAfter: now.AddDate(3, 0, 0), IsCA: true, BasicConstraintsValid: true, MaxPathLenZero: true, KeyUsage: x509.KeyUsageCertSign}
	raw, e := x509.CreateCertificate(rand.Reader, ca, ca, &signer.PublicKey, signer)
	if e != nil {
		err = e
		return
	}
	ca, e = x509.ParseCertificate(raw)
	if e != nil {
		err = e
		return
	}
	root = pemCert(raw)
	priv, e := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if e != nil {
		err = e
		return
	}
	leaf := &x509.Certificate{SerialNumber: randomID(), Subject: pkix.Name{CommonName: ip}, NotBefore: ca.NotBefore, NotAfter: now.AddDate(1, 0, 0), KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, IPAddresses: []net.IP{net.ParseIP(ip)}}
	if device {
		leaf.IPAddresses = nil
		leaf.Subject.CommonName = "X28 device"
		leaf.ExtKeyUsage = []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}
	}
	der, e := x509.CreateCertificate(rand.Reader, leaf, ca, &priv.PublicKey, signer)
	if e != nil {
		err = e
		return
	}
	if device {
		certificate, e := x509.ParseCertificate(der)
		if e != nil {
			err = e
			return
		}
		pass = base64.RawURLEncoding.EncodeToString(secret(18))
		cert, err = pkcs12.Modern.Encode(priv, certificate, []*x509.Certificate{ca}, pass)
		return
	}
	raw, e = x509.MarshalPKCS8PrivateKey(priv)
	if e != nil {
		err = e
		return
	}
	cert = pemCert(der)
	key = pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: raw})
	return
}
func (c config) tlsConfig() (*tls.Config, error) {
	pair, err := tls.X509KeyPair(c.Cert, c.Key)
	if err != nil {
		return nil, err
	}
	options := x509.VerifyOptions{DNSName: c.IP, Intermediates: x509.NewCertPool()}
	if !c.Custom {
		options.Roots = x509.NewCertPool()
		if !options.Roots.AppendCertsFromPEM(c.Root) {
			return nil, errors.New("CA")
		}
	}
	for _, der := range pair.Certificate[1:] {
		i, err := x509.ParseCertificate(der)
		if err != nil {
			return nil, err
		}
		options.Intermediates.AddCert(i)
	}
	leaf, err := x509.ParseCertificate(pair.Certificate[0])
	if err != nil {
		return nil, err
	}
	if _, err = leaf.Verify(options); err != nil {
		return nil, err
	}
	t := &tls.Config{Certificates: []tls.Certificate{pair}, MinVersion: tls.VersionTLS12, SessionTicketsDisabled: true}
	if c.MTLS {
		t.ClientAuth = tls.RequireAndVerifyClientCert
		t.ClientCAs = x509.NewCertPool()
		if !t.ClientCAs.AppendCertsFromPEM(c.ClientRoot) {
			return nil, errors.New("device")
		}
	}
	return t, nil
}
func load() (config, error) {
	var c config
	b, err := os.ReadFile(dir + "/settings")
	if os.IsNotExist(err) {
		c.Settings = defaultSettings()
		return c, nil
	}
	if err != nil {
		return c, err
	}
	err = json.Unmarshal(b, &c)
	return c, err
}
func atomic(path string, v any) error {
	data, err := json.Marshal(v)
	if err != nil {
		return err
	}
	file, err := os.CreateTemp(filepath.Dir(path), ".new-")
	if err != nil {
		return err
	}
	defer os.Remove(file.Name())
	_, err = file.Write(data)
	closeErr := file.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(file.Name(), path)
}
func readLog(limit int) []event {
	var log []event
	data, _ := os.ReadFile(runtimeDir + "/log")
	if json.Unmarshal(data, &log) != nil {
		return nil
	}
	if len(log) > limit {
		log = log[:limit]
	}
	return log
}
func status(c config) result {
	_, ip := sim("")
	_, err := os.Stat(runtimeDir + "/ready")
	r := result{"installed": true, "settings": c.Settings, "address": ip, "paired": len(c.ClientRoot) > 0, "hasPassword": len(c.Hash) > 0,
		"active": c.Enabled && err == nil, "events": readLog(c.History)}
	if c.HTTPS && !c.Custom {
		r["ca"] = string(c.Root)
	}
	if c.HTTPS {
		b, _ := pem.Decode(c.Cert)
		if b != nil {
			if leaf, e := x509.ParseCertificate(b.Bytes); e == nil {
				r["expires"] = leaf.NotAfter.Unix()
			}
		}
	}
	return r
}
func prepare(old config, in input) (config, result, string) {
	c := old
	c.Settings = in.Settings
	c.Enabled = true
	if !c.valid() || !in.Static || !c.HTTPS && !in.AllowHTTP {
		return old, nil, "input"
	}
	if in.Password != "" {
		if len(in.Password) < 14 || len(in.Password) > 128 {
			return old, nil, "password"
		}
		if old.HTTPS != c.HTTPS && len(old.Hash) == 32 && subtle.ConstantTimeCompare(old.Hash, digest(in.Password, old.Salt)) == 1 {
			return old, nil, "password"
		}
		c.Salt = secret(16)
		c.Hash = digest(in.Password, c.Salt)
	} else if len(c.Hash) != 32 || old.HTTPS != c.HTTPS {
		return old, nil, "password"
	}
	extra := result{}
	if c.HTTPS {
		if c.Custom {
			c.Cert, _ = os.ReadFile(dir + "/fullchain.pem")
			c.Key, _ = os.ReadFile(dir + "/privkey.pem")
			c.Root = nil
		} else if old.IP != c.IP || old.Custom || len(old.Cert) == 0 || in.Replace {
			var err error
			c.Root, c.Cert, c.Key, _, err = issue(c.IP, false)
			if err != nil {
				return old, nil, "certificate"
			}
		}
		if c.MTLS && (len(c.ClientRoot) == 0 || in.Replace) {
			root, p12, _, password, e := issue(c.IP, true)
			if e != nil {
				return old, nil, "certificate"
			}
			c.ClientRoot = root
			extra["device"] = p12
			extra["passcode"] = password
		}
		if _, err := c.tlsConfig(); err != nil {
			return old, nil, "certificate"
		}
	} else {
		c.Root = nil
		c.Cert = nil
		c.Key = nil
	}
	if !c.MTLS {
		c.ClientRoot = nil
	}
	return c, extra, ""
}
func service(action string) error {
	return exec.Command(initScript, action).Run()
}
func configure(reader io.Reader) result {
	var req struct{ Payload string }
	var in input
	if json.NewDecoder(io.LimitReader(reader, 4096)).Decode(&req) != nil || json.Unmarshal([]byte(req.Payload), &in) != nil {
		return fail("input")
	}
	lock, err := os.OpenFile("/var/lock/x28-remote.lock", os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return fail("storage")
	}
	defer lock.Close()
	if syscall.Flock(int(lock.Fd()), syscall.LOCK_EX|syscall.LOCK_NB) != nil {
		return fail("busy")
	}
	old, err := load()
	if err != nil && in.Action != "disable" {
		return fail("config")
	}
	if in.Action == "status" {
		return status(old)
	}
	if os.MkdirAll(dir, 0700) != nil || os.Chmod(dir, 0700) != nil {
		return fail("storage")
	}
	if in.Action == "disable" {
		old.Enabled = false
		if service("stop") != nil {
			return fail("stop")
		}
		if atomic(dir+"/settings", old) != nil {
			return fail("storage")
		}
		return status(old)
	}
	if in.Action != "save" {
		return fail("input")
	}
	if dev, _ := sim(in.IP); dev == "" {
		return fail("address")
	}
	c, extra, code := prepare(old, in)
	if code != "" {
		return fail(code)
	}
	if service("stop") != nil {
		return fail("stop")
	}
	if old.History > c.History {
		if entries := readLog(c.History); len(entries) > 0 {
			if atomic(runtimeDir+"/log", entries) != nil {
				return fail("storage")
			}
		}
	}
	if atomic(dir+"/settings", c) != nil {
		return fail("storage")
	}
	if service("start") == nil {
		for range 25 {
			time.Sleep(100 * time.Millisecond)
			if _, err := os.Stat(runtimeDir + "/ready"); err == nil {
				r := status(c)
				for k, v := range extra {
					r[k] = v
				}
				return r
			}
		}
	}
	// Never leave a failed activation enabled for a later hotplug or reboot.
	service("stop")
	old.Enabled = false
	if atomic(dir+"/settings", old) != nil {
		return fail("storage")
	}
	return fail("start")
}

func (s Settings) address() string { return net.JoinHostPort(s.IP, strconv.Itoa(s.Port)) }
func main() {
	syscall.Umask(0077)
	if len(os.Args) != 2 {
		os.Exit(1)
	}
	switch os.Args[1] {
	case "configure":
		json.NewEncoder(os.Stdout).Encode(configure(os.Stdin))
	case "enabled":
		c, e := load()
		if e != nil || !c.Enabled || !c.valid() {
			os.Exit(1)
		}
	case "stopped":
		f, err := os.Open(runtimeDir + "/lock")
		if os.IsNotExist(err) {
			return
		}
		if err != nil {
			os.Exit(1)
		}
		defer f.Close()
		for range 45 {
			if syscall.Flock(int(f.Fd()), syscall.LOCK_EX|syscall.LOCK_NB) == nil {
				return
			}
			time.Sleep(100 * time.Millisecond)
		}
		os.Exit(1)
	case "run":
		if run() != nil {
			os.Exit(1)
		}
	case "web":
		if web() != nil {
			os.Exit(1)
		}
	default:
		os.Exit(1)
	}
}
