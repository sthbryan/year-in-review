package server

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"yearinreview/internal/github"
)

// The log follows the API only. Statics are noise — one page load asks for a
// dozen files — and the API is where the reading happens. Two kinds of line:
// one per request, one per read that finished.
const apiPrefix = "/api/"

// logged prints method, path, status and time for every API request. With no
// Logf (the tests) it is a passthrough.
func (a *App) logged(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if a.Logf == nil || !strings.HasPrefix(r.URL.Path, apiPrefix) {
			h.ServeHTTP(w, r)
			return
		}
		start := time.Now()
		lw := &loggedWriter{ResponseWriter: w, code: http.StatusOK}
		h.ServeHTTP(lw, r)
		a.logf("%-4s %-12s %3d  %s", r.Method, r.URL.Path, lw.code, since(start))
	})
}

// loggedWriter remembers the status. The stream sets its own headers and then
// flushes for minutes, so Flush and Unwrap have to survive the wrapper.
type loggedWriter struct {
	http.ResponseWriter
	code int
}

var _ http.Flusher = (*loggedWriter)(nil)

func (w *loggedWriter) WriteHeader(code int) {
	w.code = code
	w.ResponseWriter.WriteHeader(code)
}

func (w *loggedWriter) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (w *loggedWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// since is a duration a person reads: milliseconds under a second, then 1.4s.
// A sub-millisecond request says so instead of claiming zero.
func since(start time.Time) string {
	d := time.Since(start)
	if d < time.Millisecond {
		return "<1ms"
	}
	if d >= time.Second {
		// 5.4s, not 5.422s: the extra digits say nothing a reader wants.
		return d.Round(100 * time.Millisecond).String()
	}
	return d.Round(time.Millisecond).String()
}

// read says what a read produced, and whether it came from disk.
func (a *App) logRead(org string, year int, rv *github.Review, how string) {
	if a.Logf == nil {
		return
	}
	// The same total the page prints: the month buckets, not the PR list, which
	// is only deep enough for the tables.
	total := 0
	for _, m := range rv.Contrib {
		total += m.Commits + m.Issues + m.PRs + m.Reviews
	}
	a.logf("%s/%d · %s contributions · %s", org, year, counts(total), how)
}

// logf is the one place that checks for a logger.
func (a *App) logf(format string, args ...any) {
	if a.Logf != nil {
		a.Logf(format, args...)
	}
}

// counts writes 8421 as 8,421: a read of eight thousand of anything is unreadable
// as digits in a row.
func counts(n int) string {
	s := strconv.Itoa(n)
	neg := strings.HasPrefix(s, "-")
	if neg {
		s = s[1:]
	}
	var b strings.Builder
	for i, c := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			b.WriteByte(',')
		}
		b.WriteRune(c)
	}
	if neg {
		return "-" + b.String()
	}
	return b.String()
}
