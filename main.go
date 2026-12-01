// yir: your year on GitHub (PRs, commits, reviews) by month and project.
// A single binary: the front is embedded and data comes from the `gh` CLI, so it
// uses your GitHub session (`gh auth login`) and manages no tokens. Nothing is
// hardcoded — the user comes from gh and the organization is picked in the UI.
package main

import (
	"embed"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"time"

	"yearinreview/internal/cache"
	"yearinreview/internal/github"
	"yearinreview/internal/server"
	"yearinreview/internal/update"
)

// all: so the committed web/dist/.gitkeep placeholder counts as embeddable; a
// fresh clone then builds and serves the "front not built" hint instead of
// failing to compile.
//
//go:embed all:web/dist
var dist embed.FS

var version = "dev"

func main() {
	// Subcommand before flags: `yir update` replaces this binary with the latest
	// release and exits.
	if len(os.Args) > 1 && os.Args[1] == "update" {
		if err := update.Run(version, os.Stdout); err != nil {
			log.Fatalf("update failed: %v", err)
		}
		return
	}

	port := flag.Int("port", 8765, "local port")
	org := flag.String("org", "", "organization to preselect (default: ask in the UI)")
	noOpen := flag.Bool("no-open", false, "don't open the browser")
	showVersion := flag.Bool("version", false, "print version and exit")
	flag.Parse()

	if *showVersion {
		fmt.Printf("yir %s\n", version)
		return
	}

	// A payload from an older format is dead weight: drop it once, at startup.
	if removed := cache.Prune(cache.Dir(), cache.Version); len(removed) > 0 {
		fmt.Printf("cache: dropped %d file(s) from an older format\n", len(removed))
	}

	login, err := github.CurrentUser()
	if err != nil {
		log.Fatalf("Could not read your user with gh (did you run `gh auth login`?): %v", err)
	}
	app, err := server.New(login, dist)
	if err != nil {
		log.Fatal(err)
	}
	// One timestamped line per API request and per finished read, on stderr so
	// a redirected stdout still gets a clean banner.
	app.Logf = func(format string, args ...any) {
		fmt.Fprintf(os.Stderr, "%s  %s\n", time.Now().Format("15:04:05"), fmt.Sprintf(format, args...))
	}

	url := fmt.Sprintf("http://127.0.0.1:%d/", *port)
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil {
		if alreadyRunning(url) {
			fmt.Printf("yir is already running → %s\n", url)
			if !*noOpen {
				server.OpenBrowser(url)
			}
			return
		}
		log.Fatal(err)
	}

	fmt.Printf("yir → %s  (%s)   Ctrl+C to quit\n", url, app.Login)
	if !*noOpen {
		go func() { time.Sleep(400 * time.Millisecond); server.OpenBrowser(url) }()
	}
	app.Prefetch(*org)
	log.Fatal(http.Serve(ln, app.Handler()))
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
