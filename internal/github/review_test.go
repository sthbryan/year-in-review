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

func TestAssemble(t *testing.T) {
	prsByMonth := make([][]PR, 12)
	prsByMonth[0] = []PR{{Number: 1, Title: "uno"}}
	reviews := make([]int, 12)
	issues := make([]int, 12)
	reviews[0], issues[0] = 2, 1
	repos := []string{"org/a", "org/b"}
	perRepo := []map[string]int{
		{"2026-01-05": 3, "2026-01-06": 2},
		{"2026-01-05": 1},
	}
	rv := assemble("login", "org", 2026, "2026-12-01T00:00:00Z", prsByMonth, reviews, issues, repos, perRepo)
	if len(rv.PRs) != 1 {
		t.Fatalf("PRs = %d, quiero 1", len(rv.PRs))
	}
	if rv.Contrib[0].Commits != 6 || rv.Contrib[0].PRs != 1 || rv.Contrib[0].Reviews != 2 || rv.Contrib[0].Issues != 1 {
		t.Fatalf("contrib enero = %+v", rv.Contrib[0])
	}
	if rv.DayCommits["2026-01-05"] != 4 {
		t.Fatalf("day 2026-01-05 = %d, want 4", rv.DayCommits["2026-01-05"])
	}
	if len(rv.CommitRepos[0]) != 2 || rv.CommitRepos[0][0].Repo != "org/a" || rv.CommitRepos[0][0].Count != 5 {
		t.Fatalf("commitRepos enero = %+v", rv.CommitRepos[0])
	}
}
