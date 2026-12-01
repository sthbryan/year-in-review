package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"yearinreview/internal/github"
)

func testApp(t *testing.T) *App {
	t.Helper()
	// No embedded assets: only the API handlers are tested.
	return &App{
		Login:    "sthbryan",
		Now:      func() time.Time { return time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC) },
		LoadOrgs: func() ([]string, error) { return []string{"Abaco-Tech", "other-org"}, nil },
		// Unsorted on purpose: the handler owns the order it serves.
		LoadYears: func() ([]int, error) { return []int{2024, 2025, 2025}, nil },
		jobs:      map[string]*job{},
	}
}

func TestReviewInvalidYear(t *testing.T) {
	a := testApp(t)
	for _, q := range []string{"", "abc", "1999", "2027"} {
		rec := httptest.NewRecorder()
		a.review(rec, httptest.NewRequest(http.MethodGet, "/api/review?org=acme&year="+q, nil))
		if rec.Code != http.StatusBadRequest {
			t.Errorf("year=%q: status = %d, want 400", q, rec.Code)
		}
	}
}

// The org is required: there is no server-side default to fall back to.
func TestReviewRequiresOrg(t *testing.T) {
	a := testApp(t)
	for _, q := range []string{"", "?year=2026", "?org=%20&year=2026"} {
		rec := httptest.NewRecorder()
		a.review(rec, httptest.NewRequest(http.MethodGet, "/api/review"+q, nil))
		if rec.Code != http.StatusBadRequest {
			t.Errorf("query=%q: status = %d, want 400", q, rec.Code)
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
		Login string   `json:"login"`
		Orgs  []string `json:"orgs"`
		Years []int    `json:"years"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Login != "sthbryan" || len(body.Orgs) != 2 || body.Orgs[0] != "Abaco-Tech" {
		t.Fatalf("meta = %+v", body)
	}
	if want := []int{2026, 2025, 2024}; !reflect.DeepEqual(body.Years, want) {
		t.Fatalf("years = %v, want %v", body.Years, want)
	}
}

// The years come from the account, and the year in progress is always offered
// even when the calendar has nothing for it yet.
func TestMetaYearsFromAccount(t *testing.T) {
	a := testApp(t)
	a.LoadYears = func() ([]int, error) { return []int{2023, 1999}, nil }
	rec := httptest.NewRecorder()
	a.meta(rec, httptest.NewRequest(http.MethodGet, "/api/meta", nil))
	var body struct {
		Years []int `json:"years"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if want := []int{2026, 2023}; !reflect.DeepEqual(body.Years, want) {
		t.Fatalf("years = %v, want %v", body.Years, want)
	}
}

// A failed lookup must not invent a range: this year, and the reason.
func TestMetaYearsError(t *testing.T) {
	a := testApp(t)
	a.LoadYears = func() ([]int, error) { return nil, errOrgs }
	rec := httptest.NewRecorder()
	a.meta(rec, httptest.NewRequest(http.MethodGet, "/api/meta", nil))
	var body struct {
		Years []int  `json:"years"`
		Err   string `json:"yearsError"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(body.Years, []int{2026}) || body.Err == "" {
		t.Fatalf("years = %v, err = %q", body.Years, body.Err)
	}
}

// A failed org lookup keeps the response usable and reports the reason.
func TestMetaOrgsError(t *testing.T) {
	a := testApp(t)
	a.LoadOrgs = func() ([]string, error) { return nil, errOrgs }
	rec := httptest.NewRecorder()
	a.meta(rec, httptest.NewRequest(http.MethodGet, "/api/meta", nil))
	var body struct {
		Orgs []string `json:"orgs"`
		Err  string   `json:"orgsError"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Orgs == nil || body.Err == "" {
		t.Fatalf("want an empty list and an error, got %+v", body)
	}
}

func TestJobFreshFromCache(t *testing.T) {
	// A finished, fresh job is returned without relaunching the read.
	a := testApp(t)
	j := &job{data: &github.Review{Year: 2025, LoadedAt: time.Date(2026, 11, 20, 12, 0, 0, 0, time.UTC)}, cached: true, done: true}
	j.prog = progress{Phase: "done", Done: 1, Total: 1}
	a.jobs[jobKey("acme", 2025)] = j
	if got := a.getJob("acme", 2025, false); got != j {
		t.Fatal("expected the same fresh 2025 job")
	}
}

// The same year in two orgs is two independent jobs.
func TestJobsAreScopedByOrg(t *testing.T) {
	a := testApp(t)
	j := &job{data: &github.Review{Year: 2025, LoadedAt: a.Now()}, cached: true, done: true}
	j.prog = progress{Phase: "done", Done: 1, Total: 1}
	a.jobs[jobKey("acme", 2025)] = j
	if got := a.getJob("acme", 2025, false); got != j {
		t.Fatal("expected the cached acme job")
	}
	a.LoadOrgs = nil
	// A different org must not reuse it; the new job starts empty (and its read
	// fails fast in this fake app, which is fine — we only compare identity).
	if got := a.getJob("other-org", 2025, false); got == j {
		t.Fatal("other-org must not share acme's job")
	}
}

type orgsErr struct{}

func (orgsErr) Error() string { return "gh: not logged in" }

var errOrgs = orgsErr{}
