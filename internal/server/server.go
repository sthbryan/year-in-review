// Package server expone la API y los assets embebidos del front.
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
	mu     sync.Mutex
	prog   progress
	data   *github.Review
	cached bool
	done   bool
	err    string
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

// App es el servidor: un job de lectura por año, caché en disco y assets.
type App struct {
	Login string
	Org   string
	Now   func() time.Time
	mu    sync.Mutex
	jobs  map[int]*job
	dist  fs.FS
}

// New crea el servidor con los assets embebidos (web/dist).
func New(login, org string, dist embed.FS) (*App, error) {
	sub, err := fs.Sub(dist, "web/dist")
	if err != nil {
		return nil, err
	}
	return &App{Login: login, Org: org, Now: time.Now, jobs: map[int]*job{}, dist: sub}, nil
}

// Handler devuelve el mux completo (API + estáticos con fallback SPA).
func (a *App) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/meta", a.meta)
	mux.HandleFunc("/api/review", a.review)
	mux.HandleFunc("/", a.static)
	return mux
}

func (a *App) getJob(year int, refresh bool) *job {
	a.mu.Lock()
	defer a.mu.Unlock()
	if j, ok := a.jobs[year]; ok {
		_, _, _, done, errMsg := j.state()
		running := !done
		fresh := done && errMsg == "" && !refresh && !j.stale(a.Now())
		if running || fresh {
			return j
		}
	}
	j := &job{prog: progress{Phase: "prs"}}
	a.jobs[year] = j
	go a.run(year, j, refresh)
	return j
}

func (a *App) run(year int, j *job, refresh bool) {
	p := cache.Path(a.Login, a.Org, year)
	if !refresh {
		if rv, ok := cache.Read(p, year, a.Now()); ok {
			j.finish(rv, true)
			return
		}
	}
	rv, err := github.FetchReview(a.Login, a.Org, year, j.report)
	if err != nil {
		j.fail(err)
		return
	}
	cache.Write(p, rv)
	j.finish(rv, false)
}

// Prefetch lee en segundo plano el año en curso y el anterior.
func (a *App) Prefetch() {
	go func() {
		now := a.Now().Year()
		for _, y := range []int{now, now - 1} {
			j := a.getJob(y, false)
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

func (a *App) meta(w http.ResponseWriter, r *http.Request) {
	years := []int{}
	for y := a.Now().Year(); y >= 2020; y-- {
		years = append(years, y)
	}
	writeJSON(w, 200, map[string]any{"login": a.Login, "org": a.Org, "years": years})
}

// review: 200 con los datos del año, o 202 con el progreso mientras se leen.
func (a *App) review(w http.ResponseWriter, r *http.Request) {
	year, err := strconv.Atoi(r.URL.Query().Get("year"))
	if err != nil || year < 2000 || year > a.Now().Year() {
		writeJSON(w, 400, map[string]string{"error": "año inválido"})
		return
	}
	j := a.getJob(year, r.URL.Query().Get("refresh") == "1")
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
		// Fallback SPA: cualquier ruta no-API sirve el index.
		b, err = fs.ReadFile(a.dist, "index.html")
		if err != nil {
			http.Error(w, "front sin compilar: corre `make web`", http.StatusServiceUnavailable)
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

// OpenBrowser abre la URL en el navegador por defecto.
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
