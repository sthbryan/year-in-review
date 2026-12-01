// Year in Review: tu año en GitHub (PRs, commits, revisiones) por mes y proyecto.
// Un solo binario: el front va embebido y los datos salen de la CLI `gh`, así que
// usa tu sesión de GitHub (`gh auth login`) y no maneja tokens.
package main

import (
	"embed"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"time"

	"yearinreview/internal/github"
	"yearinreview/internal/server"
)

//go:embed web/dist
var dist embed.FS

func main() {
	port := flag.Int("port", 8765, "puerto local")
	org := flag.String("org", "Abaco-Tech", "organización de GitHub a revisar")
	noOpen := flag.Bool("no-open", false, "no abrir el navegador")
	flag.Parse()

	login, err := github.CurrentUser()
	if err != nil {
		log.Fatalf("No pude leer tu usuario con gh (¿ya corriste `gh auth login`?): %v", err)
	}
	app, err := server.New(login, *org, dist)
	if err != nil {
		log.Fatal(err)
	}

	url := fmt.Sprintf("http://127.0.0.1:%d/", *port)
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil {
		if alreadyRunning(url) {
			fmt.Printf("Year in Review ya está corriendo → %s\n", url)
			if !*noOpen {
				server.OpenBrowser(url)
			}
			return
		}
		log.Fatal(err)
	}

	fmt.Printf("Year in Review → %s  (%s · %s)   Ctrl+C para salir\n", url, app.Login, app.Org)
	if !*noOpen {
		go func() { time.Sleep(400 * time.Millisecond); server.OpenBrowser(url) }()
	}
	app.Prefetch()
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
