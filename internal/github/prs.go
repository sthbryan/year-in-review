package github

import (
	"encoding/json"
	"fmt"
)

const prQuery = `query($q:String!,$after:String){search(query:$q,type:ISSUE,first:100,after:$after){issueCount pageInfo{hasNextPage endCursor} nodes{... on PullRequest{number title state isDraft createdAt closedAt mergedAt additions deletions changedFiles url repository{nameWithOwner}}}}}`

const countQuery = `query($q:String!){search(query:$q,type:ISSUE,first:1){issueCount}}`

type gqlErr struct {
	Message string `json:"message"`
}

type prPage struct {
	Data struct {
		Search struct {
			PageInfo struct {
				HasNextPage bool    `json:"hasNextPage"`
				EndCursor   *string `json:"endCursor"`
			} `json:"pageInfo"`
			Nodes []PR `json:"nodes"`
		} `json:"search"`
	} `json:"data"`
	Errors []gqlErr `json:"errors"`
}

// searchPRs lists the login's PRs inside scope ("org:acme" or "user:me")
// between from and to (YYYY-MM-DD dates).
func searchPRs(login, scope, from, to string) ([]PR, error) {
	q := fmt.Sprintf("is:pr author:%s %s created:%s..%s", login, scope, from, to)
	var all []PR
	after := "null"
	for {
		s, err := graphql(prQuery, map[string]string{"q": q, "after": after})
		if err != nil {
			return nil, err
		}
		var p prPage
		if err := json.Unmarshal([]byte(s), &p); err != nil {
			return nil, err
		}
		if len(p.Errors) > 0 {
			return nil, fmt.Errorf("%s", p.Errors[0].Message)
		}
		for _, n := range p.Data.Search.Nodes {
			if n.Number > 0 {
				all = append(all, n)
			}
		}
		if !p.Data.Search.PageInfo.HasNextPage || p.Data.Search.PageInfo.EndCursor == nil {
			break
		}
		after = *p.Data.Search.PageInfo.EndCursor
	}
	return all, nil
}

// countGQL returns the total of a search (GraphQL, separate quota from REST).
func countGQL(q string) (int, error) {
	s, err := graphql(countQuery, map[string]string{"q": q})
	if err != nil {
		return 0, err
	}
	var p struct {
		Data struct {
			Search struct {
				IssueCount int `json:"issueCount"`
			} `json:"search"`
		} `json:"data"`
		Errors []gqlErr `json:"errors"`
	}
	if err := json.Unmarshal([]byte(s), &p); err != nil {
		return 0, err
	}
	if len(p.Errors) > 0 {
		return 0, fmt.Errorf("%s", p.Errors[0].Message)
	}
	return p.Data.Search.IssueCount, nil
}
