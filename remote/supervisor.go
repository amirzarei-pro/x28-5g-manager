package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"os/exec"
	"os/signal"
	"strconv"
	"syscall"
	"time"
)

const guard = "/usr/libexec/x28-manager/remote-guard"
const dispatcher = "/usr/libexec/rpcd/x28.manager"

type request struct {
	Method string            `json:"method"`
	Params map[string]string `json:"params,omitempty"`
	IP     string            `json:"ip,omitempty"`
	OK     bool              `json:"ok,omitempty"`
}

func permitted(method string, radio bool) bool {
	switch method {
	case "status", "signal", "egress":
		return true
	case "trial", "keep", "undo":
		return radio
	}
	return false
}

// Only this supervisor has privileges. Never pass a client-chosen object,
// program, file path, environment, shell string or arbitrary ubus message.
func dispatch(ctx context.Context, r request, radio bool) json.RawMessage {
	bad := json.RawMessage(`{"error":"unavailable"}`)
	if !permitted(r.Method, radio) {
		return bad
	}
	p := map[string]string{}
	switch r.Method {
	case "status":
		if r.Params["resources"] == "yes" {
			p["resources"] = "yes"
		}
	case "trial":
		p["payload"] = r.Params["payload"]
	case "keep", "undo":
		p["id"] = r.Params["id"]
	}
	input, _ := json.Marshal(p)
	ctx, cancel := context.WithTimeout(ctx, 18*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, dispatcher, "call", r.Method)
	cmd.Stdin = bytes.NewReader(input)
	data, err := cmd.Output()
	if err != nil || len(data) > 65536 || !json.Valid(data) {
		return bad
	}
	return json.RawMessage(data)
}
func run() error {
	c, e := load()
	if e != nil || !c.Enabled || !c.valid() || len(c.Salt) != 16 || len(c.Hash) != 32 {
		return errors.New("configuration")
	}
	dev, _ := sim(c.IP)
	if !cellular.MatchString(dev) {
		return errors.New("no SIM address")
	}
	if e = os.MkdirAll(runtimeDir, 0700); e != nil {
		return e
	}
	state, e := os.Lstat(runtimeDir)
	if e != nil || !state.IsDir() || state.Mode().Perm() != 0700 || state.Sys().(*syscall.Stat_t).Uid != 0 {
		return errors.New("unsafe runtime directory")
	}
	lock, e := os.OpenFile(runtimeDir+"/lock", os.O_RDWR|os.O_CREATE, 0600)
	if e != nil {
		return e
	}
	defer lock.Close()
	if e = syscall.Flock(int(lock.Fd()), syscall.LOCK_EX|syscall.LOCK_NB); e != nil {
		return e
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()
	lc := net.ListenConfig{Control: func(_, _ string, raw syscall.RawConn) error {
		var err error
		if e := raw.Control(func(fd uintptr) { err = syscall.BindToDevice(int(fd), dev) }); e != nil {
			return e
		}
		return err
	}}
	ln, e := lc.Listen(ctx, "tcp4", c.address())
	if e != nil {
		return e
	}
	defer ln.Close()
	file, e := ln.(*net.TCPListener).File()
	if e != nil {
		return e
	}
	defer file.Close()
	// Child inherits just the bound socket and two private pipes. Credentials
	// are transferred once over stdin and are absent from the command line.
	child := exec.CommandContext(ctx, binary, "web")
	child.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: 65534, Gid: 65534}, Pdeathsig: syscall.SIGKILL}
	child.Dir = "/"
	child.ExtraFiles = []*os.File{file}
	in, e := child.StdinPipe()
	if e != nil {
		return e
	}
	out, e := child.StdoutPipe()
	if e != nil {
		return e
	}
	if e = child.Start(); e != nil {
		return e
	}
	defer func() { in.Close(); child.Process.Kill(); child.Wait() }()
	encoder := json.NewEncoder(in)
	if e = encoder.Encode(c); e != nil {
		return e
	}
	scanner := bufio.NewScanner(out)
	scanner.Buffer(nil, 16384)
	if !scanner.Scan() {
		return io.ErrUnexpectedEOF
	}
	var hello request
	if json.Unmarshal(scanner.Bytes(), &hello) != nil || hello.Method != "ready" {
		return errors.New("startup")
	}
	defer exec.Command(guard, "down").Run()
	if e = exec.Command(guard, "up", dev, c.IP, strconv.Itoa(c.Port)).Run(); e != nil {
		return e
	}
	if e = atomic(runtimeDir+"/ready", os.Getpid()); e != nil {
		return e
	}
	defer os.Remove(runtimeDir + "/ready")
	if e = encoder.Encode(true); e != nil {
		return e
	}
	for scanner.Scan() {
		var r request
		if json.Unmarshal(scanner.Bytes(), &r) != nil {
			return errors.New("protocol")
		}
		if r.Method == "audit" {
			if net.ParseIP(r.IP) == nil {
				return errors.New("address")
			}
			events := append([]event{{Time: time.Now().Unix(), IP: r.IP, OK: r.OK}}, readLog(c.History-1)...)
			if atomic(runtimeDir+"/log", events) != nil {
				return errors.New("history")
			}
			e = encoder.Encode(true)
		} else {
			e = encoder.Encode(dispatch(ctx, r, c.Radio))
		}
		if e != nil {
			return e
		}
	}
	return scanner.Err()
}
