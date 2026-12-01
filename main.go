// Year in Review: tu año en GitHub (PRs, código, aportaciones) por mes y proyecto.
// Un solo binario: el front va embebido; los datos salen de la CLI `gh`, así que
// usa tu sesión de GitHub (`gh auth login`) y no maneja tokens.
package main

import (
	"embed"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"sync"
	"time"
)

//go:embed web/index.html
var indexHTML []byte

var _ embed.FS // embed is used via the directive above

const cacheTTL = 10 * time.Minute // el año en curso se vuelve a consultar tras este tiempo

type app struct {
	login string
	org   string
	mu    sync.Mutex // una consulta a la vez por proceso
}

func main() {
	port := flag.Int("port", 8765, "puerto local")
	org := flag.String("org", "Abaco-Tech", "organización de GitHub a revisar")
	noOpen := flag.Bool("no-open", false, "no abrir el navegador")
	flag.Parse()

	login, err := gh("api", "user", "--jq", ".login")
	if err != nil {
		log.Fatalf("No pude leer tu usuario con gh (¿ya corriste `gh auth login`?): %v", err)
	}
	a := &app{login: trim(login), org: *org}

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
	fmt.Printf("Year in Review → %s  (%s · %s)   Ctrl+C para salir\n", url, a.login, a.org)
	if !*noOpen {
		go func() { time.Sleep(400 * time.Millisecond); openBrowser(url) }()
	}
	log.Fatal(http.ListenAndServe(fmt.Sprintf("127.0.0.1:%d", *port), mux))
}

func (a *app) meta(w http.ResponseWriter, r *http.Request) {
	years := []int{}
	for y := time.Now().Year(); y >= 2020; y-- {
		years = append(years, y)
	}
	writeJSON(w, 200, map[string]any{"login": a.login, "org": a.org, "years": years})
}

func (a *app) review(w http.ResponseWriter, r *http.Request) {
	year, err := strconv.Atoi(r.URL.Query().Get("year"))
	if err != nil || year < 2000 || year > time.Now().Year() {
		writeJSON(w, 400, map[string]string{"error": "año inválido"})
		return
	}
	refresh := r.URL.Query().Get("refresh") == "1"
	rv, cached, err := a.load(year, refresh)
	if err != nil {
		writeJSON(w, 500, map[string]string{"error": err.Error()})
		return
	}
	rv.Cached = cached
	writeJSON(w, 200, rv)
}

func (a *app) load(year int, refresh bool) (*Review, bool, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	path := cachePath(a.login, a.org, year)
	if !refresh {
		if rv, ok := readCache(path, year); ok {
			return rv, true, nil
		}
	}
	rv, err := fetchReview(a.login, a.org, year)
	if err != nil {
		return nil, false, err
	}
	writeCache(path, rv)
	return rv, false, nil
}

func cachePath(login, org string, year int) string {
	dir, err := os.UserCacheDir()
	if err != nil {
		dir = os.TempDir()
	}
	return filepath.Join(dir, "year-in-review", fmt.Sprintf("%s-%s-%d.json", login, org, year))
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
