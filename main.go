// Year in Review: tu año en GitHub (PRs, commits, revisiones) por mes y proyecto.
// Un solo binario: el front va embebido y los datos salen de la CLI `gh`, así que
// usa tu sesión de GitHub (`gh auth login`) y no maneja tokens.
package main

import (
	_ "embed"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed web/index.html
var indexHTML []byte

const (
	cacheTTL     = 10 * time.Minute // el año en curso se vuelve a consultar tras este tiempo
	cacheVersion = "v2"             // subir si cambia el formato de los datos
)

// progress es lo que la página muestra mientras se leen los datos.
type progress struct {
	Phase  string `json:"phase"`  // prs | counts | commits | done
	Done   int    `json:"done"`   // pasos terminados en la fase
	Total  int    `json:"total"`  // pasos de la fase
	Detail string `json:"detail"` // mes o repo que se está leyendo
}

// job es una lectura de un año. Solo corre una a la vez por año.
type job struct {
	mu     sync.Mutex
	prog   progress
	data   *Review
	cached bool
	done   bool
	err    string
}

func (j *job) report(phase string, done, total int, detail string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	j.prog = progress{Phase: phase, Done: done, Total: total, Detail: detail}
}

func (j *job) finish(rv *Review, cached bool) {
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

func (j *job) state() (progress, *Review, bool, bool, string) {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.prog, j.data, j.cached, j.done, j.err
}

type app struct {
	login string
	org   string
	mu    sync.Mutex
	jobs  map[int]*job
}

// getJob devuelve la lectura en curso o terminada del año; si no hay ninguna
// válida, arranca una nueva en segundo plano.
func (a *app) getJob(year int, refresh bool) *job {
	a.mu.Lock()
	defer a.mu.Unlock()
	if j, ok := a.jobs[year]; ok {
		prog, _, _, done, errMsg := j.state()
		_ = prog
		running := !done
		fresh := done && errMsg == "" && !refresh && !(year >= time.Now().Year() && j.stale())
		if running || fresh {
			return j
		}
	}
	j := &job{prog: progress{Phase: "prs"}}
	a.jobs[year] = j
	go a.run(year, j, refresh)
	return j
}

func (a *app) run(year int, j *job, refresh bool) {
	path := cachePath(a.login, a.org, year)
	if !refresh {
		if rv, ok := readCache(path, year); ok {
			j.finish(rv, true)
			return
		}
	}
	rv, err := fetchReview(a.login, a.org, year, j.report)
	if err != nil {
		j.fail(err)
		return
	}
	writeCache(path, rv)
	j.finish(rv, false)
}

func (j *job) stale() bool {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.data != nil && j.cached && time.Since(j.data.loadedAt) > cacheTTL
}

func main() {
	port := flag.Int("port", 8765, "puerto local")
	org := flag.String("org", "Abaco-Tech", "organización de GitHub a revisar")
	noOpen := flag.Bool("no-open", false, "no abrir el navegador")
	flag.Parse()

	out, err := gh("api", "user", "--jq", ".login")
	if err != nil {
		log.Fatalf("No pude leer tu usuario con gh (¿ya corriste `gh auth login`?): %v", err)
	}
	a := &app{login: trim(out), org: *org, jobs: map[int]*job{}}

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write(indexHTML)
	})
	mux.HandleFunc("/api/meta", a.meta)
	mux.HandleFunc("/api/review", a.review)

	url := fmt.Sprintf("http://127.0.0.1:%d/", *port)
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil {
		if alreadyRunning(url) {
			fmt.Printf("Year in Review ya está corriendo → %s\n", url)
			if !*noOpen {
				openBrowser(url)
			}
			return
		}
		log.Fatal(err)
	}

	fmt.Printf("Year in Review → %s  (%s · %s)   Ctrl+C para salir\n", url, a.login, a.org)
	if !*noOpen {
		go func() { time.Sleep(400 * time.Millisecond); openBrowser(url) }()
	}
	go a.prefetch()
	log.Fatal(http.Serve(ln, mux))
}

// prefetch lee en segundo plano el año en curso y el anterior, para que al
// cambiar de año no haya que esperar.
func (a *app) prefetch() {
	now := time.Now().Year()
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
}

func alreadyRunning(url string) bool {
	c := &http.Client{Timeout: time.Second}
	resp, err := c.Get(url + "api/meta")
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode == 200
}

func (a *app) meta(w http.ResponseWriter, r *http.Request) {
	years := []int{}
	for y := time.Now().Year(); y >= 2020; y-- {
		years = append(years, y)
	}
	writeJSON(w, 200, map[string]any{"login": a.login, "org": a.org, "years": years})
}

// review: 200 con los datos del año, o 202 con el progreso mientras se leen.
func (a *app) review(w http.ResponseWriter, r *http.Request) {
	year, err := strconv.Atoi(r.URL.Query().Get("year"))
	if err != nil || year < 2000 || year > time.Now().Year() {
		writeJSON(w, 400, map[string]string{"error": "año inválido"})
		return
	}
	refresh := r.URL.Query().Get("refresh") == "1"
	j := a.getJob(year, refresh)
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

func cachePath(login, org string, year int) string {
	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	return filepath.Join(dir, "year-in-review", fmt.Sprintf("%s-%s-%s-%d.json", cacheVersion, login, org, year))
}

func readCache(path string, year int) (*Review, bool) {
	info, err := os.Stat(path)
	if err != nil {
		return nil, false
	}
	if year >= time.Now().Year() && time.Since(info.ModTime()) > cacheTTL {
		return nil, false
	}
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, false
	}
	var rv Review
	if json.Unmarshal(b, &rv) != nil {
		return nil, false
	}
	rv.loadedAt = info.ModTime()
	return &rv, true
}

func writeCache(path string, rv *Review) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return
	}
	if b, err := json.Marshal(rv); err == nil {
		_ = os.WriteFile(path, b, 0o644)
	}
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func trim(s string) string { return strings.TrimSpace(s) }

func openBrowser(url string) {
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
