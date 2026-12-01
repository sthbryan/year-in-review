// Package github reads a user's year in an organization via the gh CLI.
package github

import "time"

// PR is a pull request created by the user in the org.
type PR struct {
	Number       int     `json:"number"`
	Title        string  `json:"title"`
	State        string  `json:"state"`
	IsDraft      bool    `json:"isDraft"`
	CreatedAt    string  `json:"createdAt"`
	MergedAt     *string `json:"mergedAt"`
	ClosedAt     *string `json:"closedAt"`
	Additions    int     `json:"additions"`
	Deletions    int     `json:"deletions"`
	ChangedFiles int     `json:"changedFiles"`
	URL          string  `json:"url"`
	Repository   struct {
		NameWithOwner string `json:"nameWithOwner"`
		IsPrivate     bool   `json:"isPrivate"`
	} `json:"repository"`
}

// MonthContrib aggregates a month: commits, issues, PRs opened and reviews.
type MonthContrib struct {
	Commits int `json:"commits"`
	Issues  int `json:"issues"`
	PRs     int `json:"prs"`
	Reviews int `json:"reviews"`
}

// RepoCount counts contributions per repo within a month. Private is carried
// so the front can mark the repo (and hide its name on a shared card).
type RepoCount struct {
	Repo    string `json:"repo"`
	Count   int    `json:"count"`
	Private bool   `json:"private,omitempty"`
}

// Review is the full year consumed by the front.
type Review struct {
	Login       string           `json:"login"`
	Org         string           `json:"org"`
	Year        int              `json:"year"`
	FetchedAt   string           `json:"fetchedAt"`
	Cached      bool             `json:"cached"`
	PRs         []PR             `json:"prs"`
	Contrib     [12]MonthContrib `json:"contrib"`
	CommitRepos [12][]RepoCount  `json:"commitRepos"`
	DayCommits  map[string]int   `json:"dayCommits"` // "YYYY-MM-DD" -> commits that day
	LoadedAt    time.Time        `json:"-"`
}

// Reporter reports progress: phase, steps done, total and detail.
type Reporter func(phase string, done, total int, detail string)
