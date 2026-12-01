package github

import "testing"

func TestMonthRange(t *testing.T) {
	from, to := monthRange(2026, 1) // February 2026: 28 days (not a leap year)
	if from != "2026-02-01" || to != "2026-02-28" {
		t.Fatalf("febrero: %s..%s", from, to)
	}
	from, to = monthRange(2024, 1) // February 2024: 29 days (leap year)
	if from != "2024-02-01" || to != "2024-02-29" {
		t.Fatalf("febrero bisiesto: %s..%s", from, to)
	}
	from, to = monthRange(2026, 11) // December
	if from != "2026-12-01" || to != "2026-12-31" {
		t.Fatalf("diciembre: %s..%s", from, to)
	}
}

func TestMonthOf(t *testing.T) {
	if got := monthOf("2026-01-13T04:06:00Z"); got != 0 {
		t.Errorf("enero = %d", got)
	}
	if got := monthOf("2026-12-01T00:00:00Z"); got != 11 {
		t.Errorf("diciembre = %d", got)
	}
	for _, bad := range []string{"", "2026", "2026-XX-01", "2026-13-01"} {
		if got := monthOf(bad); got != -1 {
			t.Errorf("monthOf(%q) = %d, want -1", bad, got)
		}
	}
}

// The batched contributions answer: monthly totals, per-day and per-repo
// commits, and a zero month when the alias is missing.
func TestParseContributions(t *testing.T) {
	s := `{"data":{"user":{
		"m0":{"totalCommitContributions":5,"totalPullRequestContributions":2,
			"totalIssueContributions":1,"totalPullRequestReviewContributions":3,
			"commitContributionsByRepository":[
				{"repository":{"nameWithOwner":"org/a"},"contributions":{"nodes":[
					{"occurredAt":"2026-01-05T10:00:00Z","commitCount":3},
					{"occurredAt":"2026-01-06T10:00:00Z","commitCount":2}]}},
				{"repository":{"nameWithOwner":"org/b"},"contributions":{"nodes":[
					{"occurredAt":"2026-01-05T12:00:00Z","commitCount":0}]}}]},
		"m11":{"totalCommitContributions":1,"commitContributionsByRepository":[
			{"repository":{"nameWithOwner":"org/a"},"contributions":{"nodes":[
				{"occurredAt":"2026-12-02T10:00:00Z","commitCount":1}]}}]}}}}`
	months, err := parseContributions(s)
	if err != nil {
		t.Fatal(err)
	}
	if len(months) != 12 {
		t.Fatalf("months = %d", len(months))
	}
	jan := months[0]
	if jan.Commits != 5 || jan.PRs != 2 || jan.Issues != 1 || jan.Reviews != 3 {
		t.Fatalf("enero = %+v", jan)
	}
	if jan.Days["2026-01-05"] != 3 || jan.Days["2026-01-06"] != 2 {
		t.Fatalf("días de enero = %v", jan.Days)
	}
	// A zero commitCount must not invent a repo entry.
	if jan.Repos["org/a"] != 5 || len(jan.Repos) != 1 {
		t.Fatalf("repos de enero = %v", jan.Repos)
	}
	if months[6].Commits != 0 || len(months[6].Days) != 0 {
		t.Fatalf("julio debería estar vacío, no %+v", months[6])
	}
}

func TestParseContributionsError(t *testing.T) {
	if _, err := parseContributions(`{"errors":[{"message":"Could not resolve to a User"}]}`); err == nil {
		t.Fatal("want an error")
	}
}

func TestAssemble(t *testing.T) {
	months := make([]monthStats, 12)
	months[0] = monthStats{
		Commits: 6, Issues: 1, Reviews: 2,
		Days:    map[string]int{"2026-01-05": 4, "2026-01-06": 2},
		Repos:   map[string]int{"org/a": 5, "org/b": 1},
		Private: map[string]bool{"org/b": true},
	}
	prs := []PR{
		{Number: 2, Title: "segundo", CreatedAt: "2026-01-20T10:00:00Z"},
		{Number: 1, Title: "primero", CreatedAt: "2026-01-13T10:00:00Z"},
	}
	rv := assemble("login", "org", 2026, "2026-12-01T00:00:00Z", prs, months)
	if len(rv.PRs) != 2 || rv.PRs[0].Number != 1 {
		t.Fatalf("los PRs deberían quedar por fecha: %+v", rv.PRs)
	}
	if rv.Contrib[0].Commits != 6 || rv.Contrib[0].PRs != 2 || rv.Contrib[0].Reviews != 2 || rv.Contrib[0].Issues != 1 {
		t.Fatalf("contrib enero = %+v", rv.Contrib[0])
	}
	if rv.DayCommits["2026-01-05"] != 4 {
		t.Fatalf("day 2026-01-05 = %d, want 4", rv.DayCommits["2026-01-05"])
	}
	if len(rv.CommitRepos[0]) != 2 || rv.CommitRepos[0][0].Repo != "org/a" || rv.CommitRepos[0][0].Count != 5 {
		t.Fatalf("commitRepos enero = %+v", rv.CommitRepos[0])
	}
	if rv.CommitRepos[0][0].Private || !rv.CommitRepos[0][1].Private {
		t.Fatalf("privacidad de commitRepos = %+v", rv.CommitRepos[0])
	}
}

// The aggregate arrives before the PR list, so it must stand on its own.
func TestAssembleWithoutPRs(t *testing.T) {
	months := make([]monthStats, 12)
	months[2] = monthStats{Commits: 9, Days: map[string]int{"2026-03-02": 9}, Repos: map[string]int{"org/x": 9}}
	rv := assemble("login", "org", 2026, "2026-12-01T00:00:00Z", nil, months)
	if rv.PRs == nil || len(rv.PRs) != 0 {
		t.Fatalf("PRs = %v, want an empty list", rv.PRs)
	}
	if rv.Contrib[2].Commits != 9 || rv.Contrib[2].PRs != 0 {
		t.Fatalf("marzo = %+v", rv.Contrib[2])
	}
}

func TestSplitRange(t *testing.T) {
	got := splitRange("2026-11-01", "2026-11-30", 5)
	if len(got) != 5 {
		t.Fatalf("chunks = %d, want 5: %v", len(got), got)
	}
	if got[0][0] != "2026-11-01" || got[4][1] != "2026-11-30" {
		t.Fatalf("bounds = %v", got)
	}
	// Every day must be covered exactly once, in order.
	prev := ""
	for _, c := range got {
		if c[0] <= prev {
			t.Fatalf("chunks not ordered: %v", got)
		}
		prev = c[1]
	}
	// A single day cannot be split further.
	if one := splitRange("2026-11-05", "2026-11-05", 5); len(one) != 1 {
		t.Fatalf("one day = %v", one)
	}
}
