package github

import (
	"fmt"
	"sort"
	"strings"
	"time"
)

func monthRange(year, m int) (string, string) {
	from := time.Date(year, time.Month(m+1), 1, 0, 0, 0, 0, time.UTC)
	to := from.AddDate(0, 1, -1)
	return from.Format("2006-01-02"), to.Format("2006-01-02")
}

// monthOf turns an ISO timestamp into a 0-based month, or -1 when unreadable.
func monthOf(ts string) int {
	if len(ts) < 7 || ts[5] < '0' || ts[5] > '9' || ts[6] < '0' || ts[6] > '9' {
		return -1
	}
	m := int(ts[5]-'0')*10 + int(ts[6]-'0') - 1
	if m < 0 || m > 11 {
		return -1
	}
	return m
}

// assemble combines the monthly aggregate with the PR list. Pure function:
// testable without gh.
func assemble(login, org string, year int, fetchedAt string, prs []PR, months []monthStats) *Review {
	rv := &Review{Login: login, Org: org, Year: year, FetchedAt: fetchedAt, PRs: []PR{}, DayCommits: map[string]int{}}
	for m := 0; m < 12; m++ {
		if m >= len(months) {
			break
		}
		st := months[m]
		for day, n := range st.Days {
			rv.DayCommits[day] += n
		}
		rv.Contrib[m] = MonthContrib{Commits: st.Commits, Issues: st.Issues, Reviews: st.Reviews}
		for repo, n := range st.Repos {
			if n > 0 {
				rv.CommitRepos[m] = append(rv.CommitRepos[m], RepoCount{Repo: repo, Count: n, Private: st.Private[repo]})
			}
		}
		sort.Slice(rv.CommitRepos[m], func(i, j int) bool {
			return rv.CommitRepos[m][i].Count > rv.CommitRepos[m][j].Count
		})
	}
	for _, p := range prs {
		rv.PRs = append(rv.PRs, p)
		if m := monthOf(p.CreatedAt); m >= 0 {
			rv.Contrib[m].PRs++
		}
	}
	sort.SliceStable(rv.PRs, func(i, j int) bool { return rv.PRs[i].CreatedAt < rv.PRs[j].CreatedAt })
	return rv
}

// FetchReview reads a year in two requests: one aggregate of contributions
// (commits, issues, reviews, per month, per day, per repo) and one paged search
// for the pull requests. partial, when set, receives the aggregate as soon as
// it lands so the charts can render before the PR list finishes.
func FetchReview(login, org string, year int, rep Reporter, partial func(*Review)) (*Review, error) {
	kind, err := AccountKind(org)
	if err != nil {
		return nil, fmt.Errorf("account %s: %v", org, err)
	}

	// An organization narrows the year to its own repositories; a person's year
	// is everything they worked on, which is what their contribution graph says.
	scope, orgID := "", ""
	if !strings.EqualFold(kind, "User") {
		scope = "org:" + org
		if orgID, err = orgNodeID(org); err != nil {
			return nil, fmt.Errorf("organization %s: %v", org, err)
		}
	}

	rep("totals", 0, 1, org)
	months, err := fetchContributions(login, orgID, year)
	if err != nil {
		return nil, fmt.Errorf("contributions: %v", err)
	}
	rep("totals", 1, 1, org)

	fetchedAt := time.Now().Format(time.RFC3339)
	if partial != nil {
		partial(assemble(login, org, year, fetchedAt, nil, months))
	}

	want := 0
	for _, m := range months {
		want += m.PRs
	}
	prs, err := fetchPRs(login, scope, year, want, rep)
	if err != nil {
		return nil, fmt.Errorf("PRs: %v", err)
	}
	return assemble(login, org, year, fetchedAt, prs, months), nil
}
