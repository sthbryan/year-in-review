package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os/exec"
	"sort"
	"strings"
	"sync"
	"time"
)

// ---- tipos que devuelve la API y que consume el front ----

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

type MonthContrib struct {
	Commits int `json:"commits"`
	Issues  int `json:"issues"`
	PRs     int `json:"prs"`
	Reviews int `json:"reviews"`
}

type RepoCount struct {
	Repo  string `json:"repo"`
	Count int    `json:"count"`
}

type Review struct {
	Login       string           `json:"login"`
	Org         string           `json:"org"`
	Year        int              `json:"year"`
	FetchedAt   string           `json:"fetchedAt"`
	Cached      bool             `json:"cached"`
	PRs         []PR             `json:"prs"`
	Contrib     [12]MonthContrib `json:"contrib"`
	CommitRepos [12][]RepoCount  `json:"commitRepos"`
}

// ---- gh ----

func gh(args ...string) (string, error) {
	cmd := exec.Command("gh", args...)
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	if err := cmd.Run(); err != nil {
		msg := strings.TrimSpace(errb.String())
		if msg == "" {
			msg = err.Error()
		}
		return "", fmt.Errorf("%s", msg)
	}
	return out.String(), nil
}

// retry reintenta errores transitorios de GitHub (5xx, timeouts).
func retry(f func() (string, error)) (string, error) {
	var err error
	for i := 0; i < 4; i++ {
		var s string
		s, err = f()
		if err == nil {
			return s, nil
		}
		msg := strings.ToLower(err.Error())
		if !strings.Contains(msg, "http 5") && !strings.Contains(msg, "timeout") {
			return "", err
		}
		time.Sleep(time.Duration(2*(i+1)) * time.Second)
	}
	return "", err
}

// graphql: vars van como campos tipados (-F); "null" se envía como null.
func graphql(query string, vars map[string]string) (string, error) {
	args := []string{"api", "graphql", "-f", "query=" + query}
	for k, v := range vars {
		args = append(args, "-F", k+"="+v)
	}
	return retry(func() (string, error) { return gh(args...) })
}

func trim(s string) string { return strings.TrimSpace(s) }

// ---- consultas ----

type gqlErr struct {
	Message string `json:"message"`
}

const prQuery = `query($q:String!,$after:String){search(query:$q,type:ISSUE,first:100,after:$after){issueCount pageInfo{hasNextPage endCursor} nodes{... on PullRequest{number title state isDraft createdAt closedAt mergedAt additions deletions changedFiles url repository{nameWithOwner}}}}}`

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

// searchPRs trae todos los PRs de login en org creados entre from y to (YYYY-MM-DD).
// La búsqueda de GitHub corta en 1000 resultados, por eso se llama mes a mes.
func searchPRs(login, org, from, to string) ([]PR, error) {
	q := fmt.Sprintf("is:pr author:%s org:%s created:%s..%s", login, org, from, to)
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

// ---- búsqueda REST (commits, revisiones, issues) ----
// Las contribuciones de GraphQL salen en 0 para esta cuenta, así que estas cifras
// vienen de la búsqueda de GitHub. Revisiones = PRs de otros revisados por ti, por fecha de actualización.

// retryAPI reintenta límites de tasa (espera ~65 s), 5xx y timeouts.
func retryAPI(f func() (string, error)) (string, error) {
	var err error
	for i := 0; i < 6; i++ {
		var s string
		s, err = f()
		if err == nil {
			return s, nil
		}
		msg := strings.ToLower(err.Error())
		switch {
		case strings.Contains(msg, "rate limit"):
			time.Sleep(65 * time.Second)
		case strings.Contains(msg, "http 5") || strings.Contains(msg, "timeout"):
			time.Sleep(time.Duration(2*(i+1)) * time.Second)
		default:
			return "", err
		}
	}
	return "", err
}

type commitSearch struct {
	TotalCount int `json:"total_count"`
	Items      []struct {
		Repository struct {
			FullName string `json:"full_name"`
		} `json:"repository"`
	} `json:"items"`
}

// commitsIn cuenta los commits de login en org con fecha de autor entre from y to.
// La búsqueda de commits de GitHub topa en 1000 resultados por consulta.
func commitsIn(login, org, from, to string) (int, map[string]int, error) {
	q := fmt.Sprintf("author:%s org:%s author-date:%s..%s", login, org, from, to)
	repos := map[string]int{}
	total := 0
	for page := 1; page <= 10; page++ {
		pg := page
		s, err := retryAPI(func() (string, error) {
			return gh("api", "-X", "GET", "search/commits", "-f", "q="+q, "-f", "per_page=100", "-f", fmt.Sprintf("page=%d", pg))
		})
		if err != nil {
			return 0, nil, err
		}
		var p commitSearch
		if err := json.Unmarshal([]byte(s), &p); err != nil {
			return 0, nil, err
		}
		total = p.TotalCount
		for _, it := range p.Items {
			repos[it.Repository.FullName]++
		}
		if len(p.Items) < 100 {
			break
		}
	}
	return total, repos, nil
}

// countIssues devuelve el total de una búsqueda de issues/PRs.
func countIssues(q string) (int, error) {
	s, err := retryAPI(func() (string, error) {
		return gh("api", "-X", "GET", "search/issues", "-f", "q="+q, "-f", "per_page=1")
	})
	if err != nil {
		return 0, err
	}
	var p struct {
		TotalCount int `json:"total_count"`
	}
	if err := json.Unmarshal([]byte(s), &p); err != nil {
		return 0, err
	}
	return p.TotalCount, nil
}

// fetchReview arma el año completo mes a mes, en paralelo (3 a la vez).
func fetchReview(login, org string, year int) (*Review, error) {
	type result struct {
		prs   []PR
		c     MonthContrib
		repos []RepoCount
		err   error
	}
	results := make([]result, 12)
	sem := make(chan struct{}, 3)
	var wg sync.WaitGroup
	for m := 0; m < 12; m++ {
		wg.Add(1)
		go func(m int) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			from := time.Date(year, time.Month(m+1), 1, 0, 0, 0, 0, time.UTC)
			to := from.AddDate(0, 1, 0).AddDate(0, 0, -1)
			f, t := from.Format("2006-01-02"), to.Format("2006-01-02")
			var res result
			res.prs, res.err = searchPRs(login, org, f, t)
			if res.err != nil {
				results[m] = res
				return
			}
			var commits int
			var repoMap map[string]int
			commits, repoMap, res.err = commitsIn(login, org, f, t)
			if res.err != nil {
				results[m] = res
				return
			}
			reviews, err := countIssues(fmt.Sprintf("is:pr reviewed-by:%s org:%s -author:%s updated:%s..%s", login, org, login, f, t))
			if err != nil {
				res.err = err
				results[m] = res
				return
			}
			issues, err := countIssues(fmt.Sprintf("is:issue author:%s org:%s created:%s..%s", login, org, f, t))
			if err != nil {
				res.err = err
				results[m] = res
				return
			}
			res.c = MonthContrib{Commits: commits, Issues: issues, PRs: len(res.prs), Reviews: reviews}
			for r, n := range repoMap {
				res.repos = append(res.repos, RepoCount{Repo: r, Count: n})
			}
			sort.Slice(res.repos, func(i, j int) bool { return res.repos[i].Count > res.repos[j].Count })
			results[m] = res
		}(m)
	}
	wg.Wait()

	rv := &Review{Login: login, Org: org, Year: year, FetchedAt: time.Now().Format(time.RFC3339), PRs: []PR{}}
	for m, res := range results {
		if res.err != nil {
			return nil, fmt.Errorf("%s: %v", time.Month(m+1), res.err)
		}
		rv.PRs = append(rv.PRs, res.prs...)
		rv.Contrib[m] = res.c
		rv.CommitRepos[m] = res.repos
	}
	return rv, nil
}
