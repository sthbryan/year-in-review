package github

import (
	"encoding/json"
	"fmt"
	"strings"
)

type commitItem struct {
	Commit struct {
		Author struct {
			Date string `json:"date"`
		} `json:"author"`
	} `json:"commit"`
}

// reposOf lists an account's repos (full name). A person's repos live under
// /users/<login>/repos; /orgs/<login>/repos answers 404 for them.
func reposOf(kind, name string) ([]string, error) {
	q := reposPath(kind, name) + "?per_page=100"
	// A person's /repos also lists repos they only collaborate on; keep it to
	// the ones they own, which is what `user:<login>` searches anyway.
	if strings.EqualFold(kind, "User") {
		q += "&type=owner"
	}
	s, err := retryAPI(func() (string, error) {
		return GH("api", "--paginate", q, "--jq", ".[].full_name")
	})
	if err != nil {
		return nil, err
	}
	var repos []string
	for _, line := range strings.Split(strings.TrimSpace(s), "\n") {
		if line = strings.TrimSpace(line); line != "" {
			repos = append(repos, line)
		}
	}
	return repos, nil
}

// commitDays counts the login's commits per day in repo during the year.
// Empty or inaccessible repos yield zero instead of an error.
func commitDays(repo, login string, year int) (map[string]int, error) {
	days := map[string]int{}
	since := fmt.Sprintf("%d-01-01T00:00:00Z", year)
	until := fmt.Sprintf("%d-01-01T00:00:00Z", year+1)
	for page := 1; page <= 200; page++ {
		pg := page
		s, err := retryAPI(func() (string, error) {
			return GH("api", "-X", "GET", fmt.Sprintf("repos/%s/commits", repo),
				"-f", "author="+login, "-f", "since="+since, "-f", "until="+until,
				"-f", "per_page=100", "-f", fmt.Sprintf("page=%d", pg))
		})
		if err != nil {
			if strings.Contains(err.Error(), "HTTP 409") || strings.Contains(err.Error(), "HTTP 404") || strings.Contains(err.Error(), "HTTP 403") {
				return days, nil
			}
			return nil, err
		}
		var items []commitItem
		if err := json.Unmarshal([]byte(s), &items); err != nil {
			return nil, err
		}
		for _, it := range items {
			if len(it.Commit.Author.Date) >= 10 {
				days[it.Commit.Author.Date[:10]]++
			}
		}
		if len(items) < 100 {
			break
		}
	}
	return days, nil
}
