package github

import (
	"sort"
	"strconv"
	"strings"
)

// Years lists the years the signed-in account has contributions in, newest
// first. The list is GitHub's own contribution calendar
// (viewer.contributionsCollection.contributionYears), so a year nobody
// contributed to is never offered and no range is assumed.
func Years() ([]int, error) {
	out, err := retryAPI(func() (string, error) {
		return GH("api", "graphql",
			"-f", "query=query{viewer{contributionsCollection{contributionYears}}}",
			"--jq", ".data.viewer.contributionsCollection.contributionYears[]")
	})
	if err != nil {
		return nil, err
	}
	return ParseYears(out), nil
}

// ParseYears reads one year per line: newest first, no duplicates, no junk.
func ParseYears(out string) []int {
	seen := make(map[int]bool)
	list := make([]int, 0, 8)
	for _, line := range strings.Split(out, "\n") {
		n, err := strconv.Atoi(strings.TrimSpace(line))
		if err != nil || n < 2000 || n > 9999 || seen[n] {
			continue
		}
		seen[n] = true
		list = append(list, n)
	}
	sort.Sort(sort.Reverse(sort.IntSlice(list)))
	return list
}
