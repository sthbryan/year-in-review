package github

import (
	"sort"
	"strings"
)

// Orgs lists the organizations the current gh session belongs to. Nothing is
// hardcoded: the list comes from `gh api user/orgs`, so it follows whatever the
// user is signed into.
func Orgs() ([]string, error) {
	out, err := retryAPI(func() (string, error) {
		return GH("api", "user/orgs", "--paginate", "--jq", ".[].login")
	})
	if err != nil {
		return nil, err
	}
	seen := make(map[string]bool)
	list := make([]string, 0, 8)
	for _, line := range strings.Split(out, "\n") {
		login := strings.TrimSpace(line)
		if login == "" || seen[login] {
			continue
		}
		seen[login] = true
		list = append(list, login)
	}
	sort.Slice(list, func(i, j int) bool {
		return strings.ToLower(list[i]) < strings.ToLower(list[j])
	})
	return list, nil
}
