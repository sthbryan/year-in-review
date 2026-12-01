package server

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLogsAPIRequestsOnly(t *testing.T) {
	a := testApp(t)
	var lines []string
	a.Logf = func(f string, args ...any) { lines = append(lines, fmt.Sprintf(f, args...)) }

	h := a.Handler()
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/api/meta", nil))
	if len(lines) != 1 || !strings.Contains(lines[0], "GET") || !strings.Contains(lines[0], "/api/meta") || !strings.Contains(lines[0], "200") {
		t.Fatalf("want one line for the API request, got %q", lines)
	}

	// A static request is not the log's business.
	rec := httptest.NewRecorder()
	a.logged(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(404) })).
		ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/index.html", nil))
	if len(lines) != 1 {
		t.Fatalf("static request should not log, got %q", lines)
	}
}

func TestLogsTheStatusAndCounts(t *testing.T) {
	a := testApp(t)
	var line string
	a.Logf = func(f string, args ...any) { line = fmt.Sprintf(f, args...) }
	a.logged(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(202) })).
		ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/api/review?org=acme&year=2026", nil))
	if !strings.Contains(line, "202") {
		t.Fatalf("want the status in %q", line)
	}
	if got := counts(1234567); got != "1,234,567" {
		t.Fatalf("counts = %q", got)
	}
}

func TestNilLoggerStaysQuiet(t *testing.T) {
	a := testApp(t)
	h := a.Handler()
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/api/meta", nil))
}
