package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"yearinreview/internal/github"
)

func finishedJob(a *App, org string, year int) *job {
	// LoadedAt inside the freshness window keeps getJob from relaunching the
	// read — these tests must never touch the network.
	j := &job{data: &github.Review{Login: "sthbryan", Org: org, Year: year, LoadedAt: a.Now()}, cached: true, done: true}
	j.prog = progress{Phase: "done", Done: 1, Total: 1}
	return j
}

// A finished read must arrive as SSE: progress frame, then the review, and the
// response must end on its own.
func TestStreamSendsReview(t *testing.T) {
	a := testApp(t)
	a.jobs[jobKey("acme", 2026)] = finishedJob(a, "acme", 2026)

	rec := httptest.NewRecorder()
	a.stream(rec, httptest.NewRequest(http.MethodGet, "/api/stream?org=acme&year=2026", nil))

	if ct := rec.Header().Get("Content-Type"); !strings.HasPrefix(ct, "text/event-stream") {
		t.Fatalf("content-type = %q", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("cache-control = %q, want no-store", cc)
	}
	body := rec.Body.String()
	if !strings.Contains(body, "event: progress") {
		t.Errorf("missing progress frame:\n%s", body)
	}
	if !strings.Contains(body, "event: review") {
		t.Fatalf("missing review frame:\n%s", body)
	}

	var got github.Review
	for _, line := range strings.Split(body, "\n") {
		if strings.HasPrefix(line, "data: ") && strings.Contains(line, `"prs"`) {
			if err := json.Unmarshal([]byte(strings.TrimPrefix(line, "data: ")), &got); err != nil {
				t.Fatalf("review frame is not JSON: %v", err)
			}
		}
	}
	if got.Org != "acme" || got.Year != 2026 {
		t.Fatalf("review frame = %+v", got)
	}
}

func TestStreamRequiresOrg(t *testing.T) {
	a := testApp(t)
	rec := httptest.NewRecorder()
	a.stream(rec, httptest.NewRequest(http.MethodGet, "/api/stream?year=2026", nil))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", rec.Code)
	}
}

// A failed read is reported as an event, not as a broken connection.
func TestStreamSendsFailure(t *testing.T) {
	a := testApp(t)
	j := &job{done: true, err: "gh: rate limited"}
	j.prog = progress{Phase: "commits", Done: 3, Total: 80}
	a.jobs[jobKey("acme", 2026)] = j

	rec := httptest.NewRecorder()
	a.pump(rec, rec, 2026, j, context.Background())

	body := rec.Body.String()
	if !strings.Contains(body, "event: failed") || !strings.Contains(body, "rate limited") {
		t.Fatalf("want a failed frame, got:\n%s", body)
	}
	if strings.Contains(body, "event: review") {
		t.Fatal("a failed read must not send review")
	}
}

// The stream must stop when the client disconnects instead of holding the
// handle forever.
func TestStreamStopsOnCancel(t *testing.T) {
	a := testApp(t)
	j := &job{prog: progress{Phase: "prs", Done: 1, Total: 12}}
	a.jobs[jobKey("acme", 2026)] = j

	req := httptest.NewRequest(http.MethodGet, "/api/stream?org=acme&year=2026", nil)
	ctx, cancel := context.WithCancel(req.Context())
	rec := httptest.NewRecorder()

	done := make(chan struct{})
	go func() {
		a.stream(rec, req.WithContext(ctx))
		close(done)
	}()
	time.Sleep(50 * time.Millisecond)
	cancel()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("stream did not return after the client disconnected")
	}
	if !strings.Contains(rec.Body.String(), "event: progress") {
		t.Error("expected at least the current progress before disconnecting")
	}
}

// The aggregate is pushed before the final review, so the client can paint.
func TestStreamSendsPartialBeforeReview(t *testing.T) {
	a := testApp(t)
	j := finishedJob(a, "acme", 2026)
	j.partial = &github.Review{Login: "sthbryan", Org: "acme", Year: 2026}

	rec := httptest.NewRecorder()
	a.pump(rec, rec, 2026, j, context.Background())

	body := rec.Body.String()
	pi, ri := strings.Index(body, "event: partial"), strings.Index(body, "event: review")
	if pi < 0 || ri < 0 {
		t.Fatalf("want both frames, got:\n%s", body)
	}
	if pi > ri {
		t.Fatal("the partial must arrive before the review")
	}
}
