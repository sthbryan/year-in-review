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
	DayCommits  map[string]int   `json:"dayCommits"` // "YYYY-MM-DD" -> commits del día
	loadedAt    time.Time
}

// reporter avisa del avance: fase, pasos terminados, total y detalle.
type reporter func(phase string, done, total int, detail string)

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

// graphql: vars van como campos tipados (-F); "null" se envía como null.
func graphql(query string, vars map[string]string) (string, error) {
	args := []string{"api", "graphql", "-f", "query=" + query}
	for k, v := range vars {
		args = append(args, "-F", k+"="+v)
	}
	return retryAPI(func() (string, error) { return gh(args...) })
}

// parallel corre fn(0..n-1) con workers a la vez y avisa cada paso terminado.
func parallel(n, workers int, fn func(i int) error, onDone func(i, done int)) error {
	sem := make(chan struct{}, workers)
	var wg sync.WaitGroup
	var mu sync.Mutex
	var firstErr error
	finished := 0
	for i := 0; i < n; i++ {
		wg.Add(1)
		sem <- struct{}{}
		go func(i int) {
			defer wg.Done()
			defer func() { <-sem }()
			err := fn(i)
			mu.Lock()
			if err != nil && firstErr == nil {
				firstErr = err
			}
			finished++
			d := finished
			mu.Unlock()
			if onDone != nil {
				onDone(i, d)
			}
		}(i)
	}
	wg.Wait()
	return firstErr
}

// ---- PRs (GraphQL, mes a mes: la búsqueda corta en 1000 resultados) ----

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

// countGQL devuelve el total de una búsqueda (GraphQL, cuota aparte de la REST de búsqueda).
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

// ---- commits (REST, por repo: exacto y sin el tope de 1000 de la búsqueda) ----

type commitItem struct {
	Commit struct {
		Author struct {
			Date string `json:"date"`
		} `json:"author"`
	} `json:"commit"`
}

// orgRepos lista los repos de la org (nombre completo).
func orgRepos(org string) ([]string, error) {
	s, err := retryAPI(func() (string, error) {
		return gh("api", "--paginate", fmt.Sprintf("orgs/%s/repos?per_page=100", org), "--jq", ".[].full_name")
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

// commitDays cuenta por día los commits de login en repo durante el año.
// Repos vacíos o sin acceso dan cero en vez de error.
func commitDays(repo, login string, year int) (map[string]int, error) {
	days := map[string]int{}
	since := fmt.Sprintf("%d-01-01T00:00:00Z", year)
	until := fmt.Sprintf("%d-01-01T00:00:00Z", year+1)
	for page := 1; page <= 200; page++ {
		pg := page
		s, err := retryAPI(func() (string, error) {
			return gh("api", "-X", "GET", fmt.Sprintf("repos/%s/commits", repo),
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

// ---- año completo ----

func monthRange(year, m int) (string, string) {
	from := time.Date(year, time.Month(m+1), 1, 0, 0, 0, 0, time.UTC)
	to := from.AddDate(0, 1, -1)
	return from.Format("2006-01-02"), to.Format("2006-01-02")
}

func monthName(year, m int) string {
	return time.Date(year, time.Month(m+1), 1, 0, 0, 0, 0, time.UTC).Format("January")
}

// fetchReview lee el año en tres fases: PRs (por mes), conteos de revisiones e
// issues (por mes) y commits (por repo de la org). Reporta el avance a rep.
func fetchReview(login, org string, year int, rep reporter) (*Review, error) {
	// 1. PRs
	prsByMonth := make([][]PR, 12)
	err := parallel(12, 4, func(m int) error {
		f, t := monthRange(year, m)
		prs, err := searchPRs(login, org, f, t)
		prsByMonth[m] = prs
		return err
	}, func(i, done int) { rep("prs", done, 12, monthName(year, i)) })
	if err != nil {
		return nil, fmt.Errorf("PRs: %v", err)
	}

	// 2. Revisiones e issues por mes
	reviews := make([]int, 12)
	issues := make([]int, 12)
	err = parallel(24, 4, func(k int) error {
		m := k / 2
		f, t := monthRange(year, m)
		if k%2 == 0 {
			n, err := countGQL(fmt.Sprintf("is:pr reviewed-by:%s org:%s -author:%s updated:%s..%s", login, org, login, f, t))
			reviews[m] = n
			return err
		}
		n, err := countGQL(fmt.Sprintf("is:issue author:%s org:%s created:%s..%s", login, org, f, t))
		issues[m] = n
		return err
	}, func(i, done int) { rep("counts", done, 24, monthName(year, i/2)) })
	if err != nil {
		return nil, fmt.Errorf("revisiones: %v", err)
	}

	// 3. Commits por repo
	repos, err := orgRepos(org)
	if err != nil {
		return nil, fmt.Errorf("repos de %s: %v", org, err)
	}
	perRepo := make([]map[string]int, len(repos))
	err = parallel(len(repos), 6, func(i int) error {
		d, err := commitDays(repos[i], login, year)
		perRepo[i] = d
		return err
	}, func(i, done int) { rep("commits", done, len(repos), repos[i]) })
	if err != nil {
		return nil, fmt.Errorf("commits: %v", err)
	}

	rv := &Review{Login: login, Org: org, Year: year, FetchedAt: time.Now().Format(time.RFC3339), PRs: []PR{}, DayCommits: map[string]int{}}
	commitsM := make([]int, 12)
	repoM := make([]map[string]int, 12)
	for m := range repoM {
		repoM[m] = map[string]int{}
	}
	for i, days := range perRepo {
		for day, n := range days {
			rv.DayCommits[day] += n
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
	return rv, nil
}
