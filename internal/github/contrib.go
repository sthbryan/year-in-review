package github

import (
	"encoding/json"
	"fmt"
	"strconv"
	"sync"
)

// A year of contributions is one batched GraphQL query. GitHub's
// contributionsCollection already aggregates commits, PRs, issues and reviews
// per month and names the repositories and days they happened in, so the whole
// aggregate costs one request instead of one call per repository plus 24 search
// counts — those counts are what tripped the 30/minute search limit.
//
// Restricted to an organization with organizationID (the field lives on User,
// not Organization), omitted for a person to mean "everywhere they worked".

type monthStats struct {
	Commits, PRs, Issues, Reviews int
	Days                          map[string]int  // "YYYY-MM-DD" -> commits
	Repos                         map[string]int  // "owner/name" -> commits
	Private                       map[string]bool // "owner/name" -> private
}

type ccMonth struct {
	TotalCommitContributions            int      `json:"totalCommitContributions"`
	TotalPullRequestContributions       int      `json:"totalPullRequestContributions"`
	TotalIssueContributions             int      `json:"totalIssueContributions"`
	TotalPullRequestReviewContributions int      `json:"totalPullRequestReviewContributions"`
	CommitContributionsByRepository     []ccRepo `json:"commitContributionsByRepository"`
}

type ccRepo struct {
	Repository struct {
		NameWithOwner string `json:"nameWithOwner"`
		IsPrivate     bool   `json:"isPrivate"`
	} `json:"repository"`
	Contributions struct {
		Nodes []struct {
			OccurredAt  string `json:"occurredAt"`
			CommitCount int    `json:"commitCount"`
		} `json:"nodes"`
	} `json:"contributions"`
}

// contributionsQuery asks for the twelve months as aliases of one request.
// commitCount per node adds up to totalCommitContributions, so the daily
// heatmap and the monthly totals stay consistent.
func contributionsQuery(login, orgID string, year int) string {
	q := "query{user(login:" + strconv.Quote(login) + "){"
	for m := 0; m < 12; m++ {
		from, to := monthRange(year, m)
		scope := ""
		if orgID != "" {
			scope = "organizationID:" + strconv.Quote(orgID) + ","
		}
		q += fmt.Sprintf(`m%d:contributionsCollection(%sfrom:"%sT00:00:00Z",to:"%sT23:59:59Z")`+
			`{totalCommitContributions totalPullRequestContributions totalIssueContributions `+
			`totalPullRequestReviewContributions commitContributionsByRepository(maxRepositories:100)`+
			`{repository{nameWithOwner isPrivate} contributions(first:100){nodes{occurredAt commitCount}}}}`,
			m, scope, from, to)
	}
	return q + "}}"
}

func parseContributions(s string) ([]monthStats, error) {
	var out struct {
		Data struct {
			User map[string]ccMonth `json:"user"`
		} `json:"data"`
		Errors []gqlErr `json:"errors"`
	}
	if err := json.Unmarshal([]byte(s), &out); err != nil {
		return nil, err
	}
	if len(out.Errors) > 0 {
		return nil, fmt.Errorf("%s", out.Errors[0].Message)
	}
	months := make([]monthStats, 12)
	for m := 0; m < 12; m++ {
		cm, ok := out.Data.User[fmt.Sprintf("m%d", m)]
		if !ok {
			months[m] = monthStats{Days: map[string]int{}, Repos: map[string]int{}, Private: map[string]bool{}}
			continue
		}
		st := monthStats{
			Commits: cm.TotalCommitContributions,
			PRs:     cm.TotalPullRequestContributions,
			Issues:  cm.TotalIssueContributions,
			Reviews: cm.TotalPullRequestReviewContributions,
			Days:    map[string]int{},
			Repos:   map[string]int{},
			Private: map[string]bool{},
		}
		for _, r := range cm.CommitContributionsByRepository {
			for _, n := range r.Contributions.Nodes {
				if n.CommitCount <= 0 {
					continue
				}
				if len(n.OccurredAt) >= 10 {
					st.Days[n.OccurredAt[:10]] += n.CommitCount
				}
				st.Repos[r.Repository.NameWithOwner] += n.CommitCount
				if r.Repository.IsPrivate {
					st.Private[r.Repository.NameWithOwner] = true
				}
			}
		}
		months[m] = st
	}
	return months, nil
}

func fetchContributions(login, orgID string, year int) ([]monthStats, error) {
	s, err := graphql(contributionsQuery(login, orgID, year), nil)
	if err != nil {
		return nil, err
	}
	return parseContributions(s)
}

var orgIDs = struct {
	sync.Mutex
	ids map[string]string
}{ids: map[string]string{}}

// orgNodeID resolves an organization's GraphQL id once per process; it never
// changes, and contributionsCollection needs it to stay inside the org.
func orgNodeID(org string) (string, error) {
	orgIDs.Lock()
	id, ok := orgIDs.ids[org]
	orgIDs.Unlock()
	if ok {
		return id, nil
	}
	s, err := graphql("query{organization(login:"+strconv.Quote(org)+"){id}}", nil)
	if err != nil {
		return "", err
	}
	var out struct {
		Data struct {
			Organization struct {
				ID string `json:"id"`
			} `json:"organization"`
		} `json:"data"`
		Errors []gqlErr `json:"errors"`
	}
	if err := json.Unmarshal([]byte(s), &out); err != nil {
		return "", err
	}
	if len(out.Errors) > 0 {
		return "", fmt.Errorf("%s", out.Errors[0].Message)
	}
	if out.Data.Organization.ID == "" {
		return "", fmt.Errorf("organization %s not found", org)
	}
	orgIDs.Lock()
	orgIDs.ids[org] = out.Data.Organization.ID
	orgIDs.Unlock()
	return out.Data.Organization.ID, nil
}
