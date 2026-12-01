package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"yearinreview/internal/github"
)

func testApp(t *testing.T) *App {
	t.Helper()
	// Sin assets embebidos: solo se prueban los handlers de API.
	a := &App{Login: "sthbryan", Org: "Abaco-Tech", Now: func() time.Time { return time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC) }, jobs: map[int]*job{}}
	return a
}

func TestReviewInvalidYear(t *testing.T) {
	a := testApp(t)
	for _, q := range []string{"", "abc", "1999", "2027"} {
		rec := httptest.NewRecorder()
		a.review(rec, httptest.NewRequest(http.MethodGet, "/api/review?year="+q, nil))
		if rec.Code != http.StatusBadRequest {
			t.Errorf("year=%q: status = %d, quiero 400", q, rec.Code)
		}
	}
}

func TestMeta(t *testing.T) {
	a := testApp(t)
	rec := httptest.NewRecorder()
	a.meta(rec, httptest.NewRequest(http.MethodGet, "/api/meta", nil))
	if rec.Code != 200 {
		t.Fatalf("status = %d", rec.Code)
	}
	var body struct {
		Login string `json:"login"`
		Org   string `json:"org"`
		Years []int  `json:"years"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Login != "sthbryan" || body.Org != "Abaco-Tech" || len(body.Years) == 0 || body.Years[0] != 2026 {
		t.Fatalf("meta = %+v", body)
	}
}

func TestJobFreshFromCache(t *testing.T) {
	// Un job terminado y fresco se devuelve sin relanzar la lectura.
	a := testApp(t)
	j := &job{data: &github.Review{Year: 2025, LoadedAt: time.Date(2026, 11, 20, 12, 0, 0, 0, time.UTC)}, cached: true, done: true}
	j.prog = progress{Phase: "done", Done: 1, Total: 1}
	a.jobs[2025] = j
	if got := a.getJob(2025, false); got != j {
		t.Fatal("esperaba el mismo job fresco de 2025")
	}
}
