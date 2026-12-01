package github

import (
	"fmt"
	"sort"
	"time"
)

func monthRange(year, m int) (string, string) {
	from := time.Date(year, time.Month(m+1), 1, 0, 0, 0, 0, time.UTC)
	to := from.AddDate(0, 1, -1)
	return from.Format("2006-01-02"), to.Format("2006-01-02")
}

func monthName(year, m int) string {
	return time.Date(year, time.Month(m+1), 1, 0, 0, 0, 0, time.UTC).Format("January")
}

// assemble combines the three phases into a Review. Pure function: testable without gh.
func assemble(login, org string, year int, fetchedAt string, prsByMonth [][]PR, reviews, issues []int, repos []string, perRepo []map[string]int) *Review {
	rv := &Review{Login: login, Org: org, Year: year, FetchedAt: fetchedAt, PRs: []PR{}, DayCommits: map[string]int{}}
	commitsM := make([]int, 12)
	repoM := make([]map[string]int, 12)
	for m := range repoM {
		repoM[m] = map[string]int{}
	}
	for i, days := range perRepo {
		for day, n := range days {
			rv.DayCommits[day] += n
			if len(day) < 7 {
				continue
			}
			m := int(day[5]-'0')*10 + int(day[6]-'0') - 1
			if m >= 0 && m < 12 {
				commitsM[m] += n
				repoM[m][repos[i]] += n
			}
		}
	}
	for m := 0; m < 12; m++ {
		rv.PRs = append(rv.PRs, prsByMonth[m]...)
		rv.Contrib[m] = MonthContrib{Commits: commitsM[m], Issues: issues[m], PRs: len(prsByMonth[m]), Reviews: reviews[m]}
		for r, n := range repoM[m] {
			rv.CommitRepos[m] = append(rv.CommitRepos[m], RepoCount{Repo: r, Count: n})
		}
		sort.Slice(rv.CommitRepos[m], func(i, j int) bool { return rv.CommitRepos[m][i].Count > rv.CommitRepos[m][j].Count })
	}
	return rv
}

// FetchReview reads the year in three phases: PRs (by month), review and
// issue counts (by month) and commits (per org repo). Reports progress to rep.
func FetchReview(login, org string, year int, rep Reporter) (*Review, error) {
	// A person and an organization are searched differently on GitHub, and a
	// wrong qualifier silently matches nothing, so resolve the kind first.
	kind, err := AccountKind(org)
	if err != nil {
		return nil, fmt.Errorf("account %s: %v", org, err)
	}
	scope := qualifier(kind, org)

	prsByMonth := make([][]PR, 12)
	err = parallel(12, 4, func(m int) error {
		f, t := monthRange(year, m)
		prs, err := searchPRs(login, scope, f, t)
		prsByMonth[m] = prs
		return err
	}, func(i, done int) { rep("prs", done, 12, monthName(year, i)) })
	if err != nil {
		return nil, fmt.Errorf("PRs: %v", err)
	}

	reviews := make([]int, 12)
	issues := make([]int, 12)
	err = parallel(24, 4, func(k int) error {
		m := k / 2
		f, t := monthRange(year, m)
		if k%2 == 0 {
			n, err := countGQL(fmt.Sprintf("is:pr reviewed-by:%s %s -author:%s updated:%s..%s", login, scope, login, f, t))
			reviews[m] = n
			return err
		}
		n, err := countGQL(fmt.Sprintf("is:issue author:%s %s created:%s..%s", login, scope, f, t))
		issues[m] = n
		return err
	}, func(i, done int) { rep("counts", done, 24, monthName(year, i/2)) })
	if err != nil {
		return nil, fmt.Errorf("reviews: %v", err)
	}

	rep("repos", 0, 1, org)
	repos, err := reposOf(kind, org)
	if err != nil {
		return nil, fmt.Errorf("repos of %s: %v", org, err)
	}
	rep("repos", 1, 1, org)
	perRepo := make([]map[string]int, len(repos))
	err = parallel(len(repos), 6, func(i int) error {
		d, err := commitDays(repos[i], login, year)
		perRepo[i] = d
		return err
	}, func(i, done int) { rep("commits", done, len(repos), repos[i]) })
	if err != nil {
		return nil, fmt.Errorf("commits: %v", err)
	}

	return assemble(login, org, year, time.Now().Format(time.RFC3339), prsByMonth, reviews, issues, repos, perRepo), nil
}
