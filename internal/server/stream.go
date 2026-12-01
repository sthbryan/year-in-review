package server

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"yearinreview/internal/github"
)

// The read is a one-way stream of progress, so it travels over SSE: the browser
// opens one connection and the server pushes every change. Polling sent a
// request every 700ms for the whole read and still missed steps between them.

const (
	streamPoll = 120 * time.Millisecond
	streamPing = 15 * time.Second
)

func sendEvent(w http.ResponseWriter, f http.Flusher, name string, data any) {
	b, err := json.Marshal(data)
	if err != nil {
		return
	}
	fmt.Fprintf(w, "event: %s\ndata: %s\n\n", name, b)
	f.Flush()
}

// target validates the org and year every read endpoint shares. It writes the
// error response itself and reports whether the request is usable.
func (a *App) target(w http.ResponseWriter, r *http.Request) (string, int, bool) {
	org := strings.TrimSpace(r.URL.Query().Get("org"))
	if org == "" {
		writeJSON(w, 400, map[string]string{"error": "missing org"})
		return "", 0, false
	}
	year, err := strconv.Atoi(r.URL.Query().Get("year"))
	if err != nil || year < 2000 || year > a.Now().Year() {
		writeJSON(w, 400, map[string]string{"error": "invalid year"})
		return "", 0, false
	}
	return org, year, true
}

// stream reads a year and pushes: `progress` frames while it runs, then one
// `review` frame with the data, or `failed` with the error. The connection
// closes on its own after that, so the client never polls for the result and
// never reconnects to ask again.
func (a *App) stream(w http.ResponseWriter, r *http.Request) {
	org, year, ok := a.target(w, r)
	if !ok {
		return
	}
	f, ok := w.(http.Flusher)
	if !ok {
		writeJSON(w, 500, map[string]string{"error": "streaming unsupported"})
		return
	}
	h := w.Header()
	h.Set("Content-Type", "text/event-stream; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("Connection", "keep-alive")
	// Tell buffering proxies not to hold the frames back.
	h.Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	// Open the stream right away so the client knows it is live.
	fmt.Fprint(w, ": open\n\n")
	f.Flush()

	a.pump(w, f, year, a.getJob(org, year, r.URL.Query().Get("refresh") == "1"), r.Context())
}

// pump pushes frames until the job ends or ctx is cancelled.
func (a *App) pump(w http.ResponseWriter, f http.Flusher, year int, j *job, ctx context.Context) {
	poll := time.NewTicker(streamPoll)
	defer poll.Stop()
	ping := time.NewTicker(streamPing)
	defer ping.Stop()

	last := progress{Phase: "-"} // never a real phase: forces the first frame
	var lastPartial *github.Review
	for {
		p, rv, cached, done, errMsg := j.state()
		if p != last {
			sendEvent(w, f, "progress", map[string]any{"year": year, "progress": p})
			last = p
		}
		// The aggregate is pushed the moment it exists: the charts can paint
		// while the pull requests are still being read.
		if pt := j.partialNow(); pt != lastPartial {
			lastPartial = pt
			sendEvent(w, f, "partial", pt)
		}
		if done {
			if errMsg != "" {
				sendEvent(w, f, "failed", map[string]string{"error": errMsg})
				return
			}
			out := *rv
			out.Cached = cached
			sendEvent(w, f, "review", &out)
			return
		}
		select {
		case <-ctx.Done():
			// The browser went away. The job keeps running: its result lands
			// in the cache and the next visit opens from there.
			return
		case <-poll.C:
		case <-ping.C:
			fmt.Fprint(w, ": ping\n\n")
			f.Flush()
		}
	}
}
