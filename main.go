// DCS Dynamic Campaign Engine, the Windows program.
//
// It is a very small web server that only this PC can reach. It opens the app (folder app/) in its own window and
// does the few things a web page cannot do: write the mission into Saved Games\DCS\Missions, read the results from
// Saved Games\DCS\Logs\dcs.log, start DCS, and keep the wars as files.
//
// Nothing is sent to the internet. No file of DCS itself is changed.
//
// Build:  GOOS=windows GOARCH=amd64 go build -ldflags "-H windowsgui -s -w" -o "DCS Dynamic Campaign Engine.exe" .
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed all:app
var embedded embed.FS

const (
	title     = "DCS Dynamic Campaign Engine"
	oldTitle  = "DCS Dynamic Campaign Generator" // the name before, saved wars are moved over
	version   = "1.0"
	firstPort = 48620 // the browser keeps its saves per port, so it should stay the same
)

var (
	base     string       // http://127.0.0.1:48620
	lastSeen atomic.Int64 // time of the last request from the page
	leaving  atomic.Int64 // the page said good bye at this time
	saveLock sync.Mutex
)

func main() {
	mime.AddExtensionType(".js", "text/javascript; charset=utf-8") // some PCs have a wrong entry for .js in the registry
	mime.AddExtensionType(".css", "text/css; charset=utf-8")
	mime.AddExtensionType(".svg", "image/svg+xml")
	mime.AddExtensionType(".woff2", "font/woff2")

	var ln net.Listener
	var err error
	for p := firstPort; p < firstPort+12; p++ {
		if alreadyRunning(p) {
			openWindow(fmt.Sprintf("http://127.0.0.1:%d/", p))
			return
		}
		if ln, err = net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p)); err == nil {
			base = fmt.Sprintf("http://127.0.0.1:%d", p)
			break
		}
	}
	if ln == nil {
		message("The program could not start: " + fmt.Sprint(err))
		os.Exit(1)
	}

	mux := http.NewServeMux()
	mux.Handle("/", pages())
	mux.HandleFunc("/api/ping", ping)
	mux.HandleFunc("/api/bye", bye)
	mux.HandleFunc("/api/mission", mission)
	mux.HandleFunc("/api/log", dcsLog)
	mux.HandleFunc("/api/start", startDCS)
	mux.HandleFunc("/api/show", show)
	mux.HandleFunc("/api/folder", setFolder)
	mux.HandleFunc("/api/save", save)
	mux.HandleFunc("/api/saves", saves)

	lastSeen.Store(time.Now().Unix())
	srv := &http.Server{Handler: guard(mux), ReadHeaderTimeout: 10 * time.Second}
	go watch(srv)
	if os.Getenv("DCG_NO_WINDOW") == "" {
		go func() { time.Sleep(150 * time.Millisecond); openWindow(base + "/") }()
	}
	if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
		message("The program stopped: " + err.Error())
	}
}

// The program ends when its window is closed.
func watch(srv *http.Server) {
	for {
		time.Sleep(2 * time.Second)
		now, seen, gone := time.Now().Unix(), lastSeen.Load(), leaving.Load()
		if (gone > 0 && seen <= gone && now-gone > 12) || now-seen > 8*3600 {
			srv.Close()
			return
		}
	}
}

// Only pages of this program may talk to it: right host name, right origin, and a header other web sites cannot send.
func guard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host := strings.TrimPrefix(base, "http://")
		if r.Host != host && r.Host != strings.Replace(host, "127.0.0.1", "localhost", 1) {
			http.Error(w, "wrong host", http.StatusForbidden)
			return
		}
		if o := r.Header.Get("Origin"); o != "" && o != "http://"+r.Host {
			http.Error(w, "wrong origin", http.StatusForbidden)
			return
		}
		if r.Method == http.MethodPost && r.URL.Path != "/api/bye" && r.Header.Get("X-DCG") != "1" {
			http.Error(w, "not allowed", http.StatusForbidden)
			return
		}
		if r.URL.Path != "/api/bye" {
			lastSeen.Store(time.Now().Unix())
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-cache")
		next.ServeHTTP(w, r)
	})
}

// The app. If there is a folder "app" next to the program it is used instead of the built in one:
// change a file there, press F5 in the window, done.
func pages() http.Handler {
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Join(filepath.Dir(exe), "app")
		if _, err := os.Stat(filepath.Join(dir, "index.html")); err == nil {
			return http.FileServer(http.Dir(dir))
		}
	}
	sub, err := fs.Sub(embedded, "app")
	if err != nil {
		panic(err)
	}
	return http.FileServer(http.FS(sub))
}

func alreadyRunning(port int) bool {
	c := http.Client{Timeout: 400 * time.Millisecond}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/ping", port))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	var v struct{ App string }
	return json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&v) == nil && v.App == "dcg-live"
}

func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func post(w http.ResponseWriter, r *http.Request) bool {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return false
	}
	return true
}

func ping(w http.ResponseWriter, r *http.Request) {
	reply(w, map[string]any{"app": "dcg-live", "version": version, "dcs": dcsFolder(), "exe": dcsExe() != "", "os": runtime.GOOS})
}

func bye(w http.ResponseWriter, r *http.Request) {
	if post(w, r) {
		leaving.Store(time.Now().Unix())
	}
}

// ---------- DCS folders

func savedGames() string {
	if d := os.Getenv("DCG_SAVED_GAMES"); d != "" { // for tests
		return d
	}
	if d := knownSavedGames(); d != "" {
		return d
	}
	h, _ := os.UserHomeDir()
	return filepath.Join(h, "Saved Games")
}

func ownFolder() string {
	d, old := filepath.Join(savedGames(), title), filepath.Join(savedGames(), oldTitle)
	if !isDir(d) && isDir(old) {
		if os.Rename(old, d) != nil {
			return old
		}
	}
	return d
}

func isDir(p string) bool { s, err := os.Stat(p); return err == nil && s.IsDir() }

// The DCS folder in Saved Games that was used last (there can be several, for example DCS and DCS.openbeta).
func dcsFolder() string {
	if b, err := os.ReadFile(filepath.Join(ownFolder(), "dcs folder.txt")); err == nil {
		if d := strings.TrimSpace(string(b)); isDir(d) {
			return d
		}
	}
	list, err := os.ReadDir(savedGames())
	if err != nil {
		return ""
	}
	type hit struct {
		dir string
		t   time.Time
	}
	var hits []hit
	for _, e := range list {
		n := strings.ToUpper(e.Name())
		if !e.IsDir() || !strings.HasPrefix(n, "DCS") || e.Name() == title || e.Name() == oldTitle || strings.Contains(n, "SERVER") {
			continue
		}
		d := filepath.Join(savedGames(), e.Name())
		if !isDir(filepath.Join(d, "Config")) && !isDir(filepath.Join(d, "Logs")) && !isDir(filepath.Join(d, "Missions")) {
			continue
		}
		var t time.Time
		for _, f := range []string{`Logs/dcs.log`, `Config/options.lua`} {
			if s, err := os.Stat(filepath.Join(d, filepath.FromSlash(f))); err == nil && s.ModTime().After(t) {
				t = s.ModTime()
			}
		}
		hits = append(hits, hit{d, t})
	}
	if len(hits) == 0 {
		return ""
	}
	sort.Slice(hits, func(i, j int) bool { return hits[i].t.After(hits[j].t) })
	return hits[0].dir
}

func setFolder(w http.ResponseWriter, r *http.Request) {
	if !post(w, r) {
		return
	}
	b, _ := io.ReadAll(io.LimitReader(r.Body, 4096))
	d := strings.Trim(strings.TrimSpace(string(b)), `"`)
	if d != "" && !isDir(d) {
		http.Error(w, "There is no such folder.", http.StatusBadRequest)
		return
	}
	os.MkdirAll(ownFolder(), 0o755)
	f := filepath.Join(ownFolder(), "dcs folder.txt")
	if d == "" {
		os.Remove(f)
	} else if err := os.WriteFile(f, []byte(d), 0o644); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	reply(w, map[string]string{"dcs": dcsFolder()})
}

var badName = regexp.MustCompile(`[^\p{L}\p{N} _.()-]+`)

func mission(w http.ResponseWriter, r *http.Request) {
	if !post(w, r) {
		return
	}
	name := strings.Trim(badName.ReplaceAllString(filepath.Base(r.URL.Query().Get("name")), " "), " .")
	if !strings.HasSuffix(strings.ToLower(name), ".miz") || len(name) < 5 {
		http.Error(w, "The file name must end with .miz", http.StatusBadRequest)
		return
	}
	d := dcsFolder()
	if d == "" {
		http.Error(w, "No DCS folder was found in Saved Games. Start DCS once, or set the folder in the War window.", http.StatusNotFound)
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 96<<20))
	if err != nil || len(b) < 100 || string(b[:2]) != "PK" {
		http.Error(w, "That is not a mission file.", http.StatusBadRequest)
		return
	}
	dir := filepath.Join(d, "Missions")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	p := filepath.Join(dir, name)
	if err := writeSafe(p, b); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	reply(w, map[string]string{"path": p})
}

// First write a new file, then swap: a crash never leaves half a file.
func writeSafe(p string, b []byte) error {
	tmp := p + ".new"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, p); err != nil {
		os.Remove(p)
		return os.Rename(tmp, p)
	}
	return nil
}

// The lines our mission script wrote into the DCS log. The old log is read too: DCS starts a new one every time it starts.
func dcsLog(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	d := dcsFolder()
	if d == "" || id == "" {
		return
	}
	for _, n := range []string{"dcs.log.old", "dcs.log"} {
		b, err := os.ReadFile(filepath.Join(d, "Logs", n))
		if err != nil || !strings.Contains(string(b), id) {
			continue
		}
		for _, l := range strings.Split(string(b), "\n") {
			if i := strings.Index(l, "DCGLIVE|"); i >= 0 {
				io.WriteString(w, strings.TrimRight(l[i:], "\r")+"\n")
			}
		}
	}
}

func startDCS(w http.ResponseWriter, r *http.Request) {
	if post(w, r) {
		reply(w, map[string]bool{"ok": runDCS() == nil})
	}
}

// Show a file of ours in the Windows file window.
func show(w http.ResponseWriter, r *http.Request) {
	if !post(w, r) {
		return
	}
	d := filepath.Join(dcsFolder(), "Missions")
	if r.URL.Query().Get("what") == "saves" {
		d = filepath.Join(ownFolder(), "Wars")
	}
	if isDir(d) {
		openFolder(d)
	}
	reply(w, map[string]bool{"ok": isDir(d)})
}

// ---------- wars as files, so they survive a cleaned browser and can be copied to another PC

var slotName = regexp.MustCompile(`^(auto|[0-9]{1,2})$`)

func save(w http.ResponseWriter, r *http.Request) {
	if !post(w, r) {
		return
	}
	slot := r.URL.Query().Get("slot")
	if !slotName.MatchString(slot) {
		http.Error(w, "bad slot", http.StatusBadRequest)
		return
	}
	dir := filepath.Join(ownFolder(), "Wars")
	p := filepath.Join(dir, "war "+slot+".json")
	saveLock.Lock()
	defer saveLock.Unlock()
	if r.URL.Query().Get("del") == "1" {
		os.Rename(p, p+".deleted")
		reply(w, map[string]bool{"ok": true})
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 32<<20))
	if err != nil || !json.Valid(b) {
		http.Error(w, "bad data", http.StatusBadRequest)
		return
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	if err := writeSafe(p, b); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	reply(w, map[string]bool{"ok": true})
}

func saves(w http.ResponseWriter, r *http.Request) {
	out := map[string]json.RawMessage{}
	dir := filepath.Join(ownFolder(), "Wars")
	saveLock.Lock()
	defer saveLock.Unlock()
	list, _ := os.ReadDir(dir)
	for _, e := range list {
		n := strings.TrimSuffix(strings.TrimPrefix(e.Name(), "war "), ".json")
		if !strings.HasSuffix(e.Name(), ".json") || !slotName.MatchString(n) {
			continue
		}
		if b, err := os.ReadFile(filepath.Join(dir, e.Name())); err == nil && json.Valid(b) {
			out[n] = b
		}
	}
	reply(w, out)
}
