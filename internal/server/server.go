// Package server exposes the API and the embedded front assets.
package server

import (
	"embed"
	"encoding/json"
	"io/fs"
	"mime"
	"net/http"
	"os/exec"
	"path"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"yearinreview/internal/cache"
	"yearinreview/internal/github"
)

type progress struct {
	Phase  string `json:"phase"`
	Done   int    `json:"done"`
	Total  int    `json:"total"`
	Detail string `json:"detail"`
}

type job struct {
	mu      sync.Mutex
	prog    progress
	data    *github.Review
	partial *github.Review // the aggregate, before the PR list arrives
	cached  bool
	done    bool
	err     string
}

// setPartial is called by the reader as soon as the aggregate is available.
func (j *job) setPartial(rv *github.Review) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.partial = rv
}

func (j *job) partialNow() *github.Review {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.partial
}

func (j *job) report(phase string, done, total int, detail string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.prog = progress{Phase: phase, Done: done, Total: total, Detail: detail}
}

func (j *job) finish(rv *github.Review, cached bool) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.data, j.cached, j.done = rv, cached, true
	j.prog = progress{Phase: "done", Done: 1, Total: 1}
}

func (j *job) fail(err error) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.done, j.err = true, err.Error()
}

func (j *job) state() (progress, *github.Review, bool, bool, string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.prog, j.data, j.cached, j.done, j.err
}

func (j *job) stale(now time.Time) bool {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.data != nil && j.cached && !cache.Fresh(j.data.Year, j.data.LoadedAt, now)
}

// App is the server: one read job per org+year, disk cache and assets. There is
// no default organization: the front asks for one and the org travels in the
// request, so one binary can serve any user and any org.
type App struct {
	Login string
	Now   func() time.Time
	// LoadOrgs lists the orgs the gh session can see (injectable for tests).
	LoadOrgs func() ([]string, error)
	// LoadYears lists the years the account contributed in (injectable for tests).
	LoadYears func() ([]int, error)
	// Logf, when set, receives one line per API request and one per finished
	// read. Nil keeps the tests quiet.
	Logf func(format string, args ...any)

	mu   sync.Mutex
	jobs map[string]*job

	orgsMu sync.Mutex
	orgs   []string
	orgsAt time.Time

	yearsMu sync.Mutex
	years   []int
	yearsAt time.Time

	dist fs.FS
}

const orgsTTL = 10 * time.Minute

// New creates the server with the embedded assets (web/dist).
func New(login string, dist embed.FS) (*App, error) {
	sub, err := fs.Sub(dist, "web/dist")
	if err != nil {
		return nil, err
	}
	return &App{
		Login:    login,
		Now:      time.Now,
		LoadOrgs: github.Orgs,
		jobs:     map[string]*job{},
		dist:     sub,
	}, nil
}

// Handler returns the full mux (API + statics with SPA fallback).
func (a *App) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/meta", a.meta)
	mux.HandleFunc("/api/review", a.review)
	mux.HandleFunc("/api/stream", a.stream)
	mux.HandleFunc("/", a.static)
	return a.logged(mux)
}

func jobKey(org string, year int) string {
	return org + "|" + strconv.Itoa(year)
}

func (a *App) getJob(org string, year int, refresh bool) *job {
	key := jobKey(org, year)
	a.mu.Lock()
	defer a.mu.Unlock()
	if j, ok := a.jobs[key]; ok {
		_, _, _, done, errMsg := j.state()
		running := !done
		fresh := done && errMsg == "" && !refresh && !j.stale(a.Now())
		if running || fresh {
			return j
		}
	}
	// Start with a real phase and total: a 0/0 progress rendered as 0% and
	// looked like a stuck job until the first query finished.
	j := &job{prog: progress{Phase: "totals", Done: 0, Total: 1}}
	a.jobs[key] = j
	go a.run(org, year, j, refresh)
	return j
}

func (a *App) run(org string, year int, j *job, refresh bool) {
	start := time.Now()
	p := cache.Path(a.Login, org, year)
	if !refresh {
		if rv, ok := cache.Read(p, year, a.Now()); ok {
			j.finish(rv, true)
			a.logRead(org, year, rv, "from cache")
			return
		}
	}
	rv, err := github.FetchReview(a.Login, org, year, j.report, j.setPartial)
	if err != nil {
		j.fail(err)
		a.logf("%s/%d · failed in %s: %v", org, year, since(start), err)
		return
	}
	cache.Write(p, rv)
	j.finish(rv, false)
	a.logRead(org, year, rv, "read in "+since(start))
}

// Prefetch reads the current and previous year in the background for org.
func (a *App) Prefetch(org string) {
	if org == "" {
		return
	}
	go func() {
		now := a.Now().Year()
		for _, y := range []int{now, now - 1} {
			j := a.getJob(org, y, false)
			for {
				_, _, _, done, _ := j.state()
				if done {
					break
				}
				time.Sleep(time.Second)
			}
		}
	}()
}

// Organizations returns the orgs visible to the gh session, cached for orgsTTL.
// An error is reported alongside a stale list when it can still be served.
func (a *App) Organizations() ([]string, string) {
	a.orgsMu.Lock()
	if a.orgs != nil && a.Now().Sub(a.orgsAt) < orgsTTL {
		list := a.orgs
		a.orgsMu.Unlock()
		return list, ""
	}
	a.orgsMu.Unlock()

	load := a.LoadOrgs
	if load == nil {
		load = github.Orgs
	}
	list, err := load()
	msg := ""
	if err != nil {
		msg = err.Error()
	}

	a.orgsMu.Lock()
	defer a.orgsMu.Unlock()
	if err == nil {
		a.orgs, a.orgsAt = list, a.Now()
	} else if a.orgs == nil {
		a.orgs = []string{}
	}
	return a.orgs, msg
}

func (a *App) meta(w http.ResponseWriter, r *http.Request) {
	years, yearsMsg := a.Years()
	orgs, errMsg := a.Organizations()
	out := map[string]any{"login": a.Login, "orgs": orgs, "years": years}
	if errMsg != "" {
		out["orgsError"] = errMsg
	}
	if yearsMsg != "" {
		out["yearsError"] = yearsMsg
	}
	writeJSON(w, 200, out)
}

// Years lists the years the sidebar offers: the account's own contribution
// years from GitHub, plus the year in progress. Cached with the org list.
func (a *App) Years() ([]int, string) {
	a.yearsMu.Lock()
	if a.years != nil && a.Now().Sub(a.yearsAt) < orgsTTL {
		list := a.years
		a.yearsMu.Unlock()
		return list, ""
	}
	a.yearsMu.Unlock()

	load := a.LoadYears
	if load == nil {
		load = github.Years
	}
	list, err := load()
	msg := ""
	if err != nil {
		msg = err.Error()
	}

	now := a.Now().Year()
	years := []int{now}
	seen := map[int]bool{now: true}
	for _, y := range list {
		// A year in the future is not a year anyone contributed in.
		if y < now && y >= 2000 && !seen[y] {
			seen[y] = true
			years = append(years, y)
		}
	}
	sort.Sort(sort.Reverse(sort.IntSlice(years)))

	a.yearsMu.Lock()
	defer a.yearsMu.Unlock()
	if err == nil {
		a.years, a.yearsAt = years, a.Now()
	} else if a.years == nil {
		// The lookup failed: this year is still real, the rest is unknown.
		a.years = years
	}
	return a.years, msg
}

// review: 200 with the year's data, or 202 with progress while reading.
// The organization is required; there is no server-side default.
func (a *App) review(w http.ResponseWriter, r *http.Request) {
	org, year, ok := a.target(w, r)
	if !ok {
		return
	}
	j := a.getJob(org, year, r.URL.Query().Get("refresh") == "1")
	prog, rv, cached, done, errMsg := j.state()
	if errMsg != "" {
		writeJSON(w, 500, map[string]string{"error": errMsg})
		return
	}
	if !done {
		writeJSON(w, 202, map[string]any{"year": year, "progress": prog})
		return
	}
	out := *rv
	out.Cached = cached
	writeJSON(w, 200, &out)
}

func (a *App) static(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
	if name == "" {
		name = "index.html"
	}
	b, err := fs.ReadFile(a.dist, name)
	if err != nil {
		// SPA fallback: any non-API path serves index.html.
		b, err = fs.ReadFile(a.dist, "index.html")
		if err != nil {
			http.Error(w, "front not built: run `make web`", http.StatusServiceUnavailable)
			return
		}
		name = "index.html"
	}
	if ct := mime.TypeByExtension(path.Ext(name)); ct != "" {
		w.Header().Set("Content-Type", ct)
	}
	if strings.HasPrefix(name, "assets/") {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	w.WriteHeader(200)
	_, _ = w.Write(b)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

// OpenBrowser opens the URL in the default browser.
func OpenBrowser(url string) {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	_ = cmd.Start()
}
