// Package github lee el año de un usuario en una organización vía la CLI gh.
package github

import "time"

// PR es un pull request creado por el usuario en la org.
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
	} `json:"repository"`
}

// MonthContrib agrega un mes: commits, issues, PRs creados y revisiones.
type MonthContrib struct {
	Commits int `json:"commits"`
	Issues  int `json:"issues"`
	PRs     int `json:"prs"`
	Reviews int `json:"reviews"`
}

// RepoCount cuenta contribuciones por repo dentro de un mes.
type RepoCount struct {
	Repo  string `json:"repo"`
	Count int    `json:"count"`
}

// Review es el año completo que consume el front.
type Review struct {
	Login       string           `json:"login"`
	Org         string           `json:"org"`
	Year        int              `json:"year"`
	FetchedAt   string           `json:"fetchedAt"`
	Cached      bool             `json:"cached"`
	PRs         []PR             `json:"prs"`
	Contrib     [12]MonthContrib `json:"contrib"`
	CommitRepos [12][]RepoCount  `json:"commitRepos"`
	DayCommits  map[string]int   `json:"dayCommits"` // "YYYY-MM-DD" -> commits del día
	LoadedAt    time.Time        `json:"-"`
}

// Reporter avisa del avance: fase, pasos terminados, total y detalle.
type Reporter func(phase string, done, total int, detail string)
