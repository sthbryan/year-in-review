package github

import (
	"encoding/json"
	"fmt"
	"sort"
	"sync"
	"time"
)

const prQuery = `query($q:String!,$after:String){search(query:$q,type:ISSUE,first:100,after:$after){issueCount pageInfo{hasNextPage endCursor} nodes{... on PullRequest{number title state isDraft createdAt closedAt mergedAt additions deletions changedFiles url repository{nameWithOwner isPrivate}}}}}`

type gqlErr struct {
	Message string `json:"message"`
}

type prPage struct {
	Data struct {
		Search struct {
			IssueCount int `json:"issueCount"`
			PageInfo   struct {
				HasNextPage bool    `json:"hasNextPage"`
				EndCursor   *string `json:"endCursor"`
			} `json:"pageInfo"`
			Nodes []PR `json:"nodes"`
		} `json:"search"`
	} `json:"data"`
	Errors []gqlErr `json:"errors"`
}

// A pull-request search answers ~100 results per request and costs ~2s, so the
// year is cut into months fetched side by side. A month holding more than 100
// PRs is cut again into weeks instead of paged one request at a time, which
// keeps a heavy month (400+ PRs) from serialising the whole read.
const (
	prWorkers = 6
	prDepth   = 2 // month -> week -> page
)

type prRange struct {
	from, to string
	depth    int
}

func searchPRRange(login, scope, from, to, after string) (*prPage, error) {
	q := fmt.Sprintf("is:pr author:%s %s created:%s..%s", login, scope, from, to)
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
	return &p, nil
}

// splitRange divides an inclusive date range into n chunks of whole days.
func splitRange(from, to string, n int) [][2]string {
	f, err1 := time.Parse("2006-01-02", from)
	t, err2 := time.Parse("2006-01-02", to)
	if err1 != nil || err2 != nil || n < 1 || t.Before(f) {
		return [][2]string{{from, to}}
	}
	days := int(t.Sub(f).Hours()/24) + 1
	if n > days {
		n = days
	}
	out := make([][2]string, 0, n)
	size := (days + n - 1) / n
	for start := 0; start < days; start += size {
		end := start + size - 1
		if end >= days {
			end = days - 1
		}
		out = append(out, [2]string{
			f.AddDate(0, 0, start).Format("2006-01-02"),
			f.AddDate(0, 0, end).Format("2006-01-02"),
		})
	}
	return out
}

// fetchPRs reads every PR the login created in the year. want is how many the
// contribution aggregate reported; it only drives progress, never the result.
func fetchPRs(login, scope string, year, want int, rep Reporter) ([]PR, error) {
	var mu sync.Mutex
	var all []PR
	seen := map[string]bool{}
	var firstErr error

	report := func() {
		mu.Lock()
		done, total := len(all), want
		if done > total {
			total = done
		}
		mu.Unlock()
		rep("prs", done, total, "")
	}

	// Fetches one range; a range that holds more than a page is split, and only
	// the deepest level pages through a cursor.
	var run func(r prRange) error
	var queue chan prRange
	var tasks sync.WaitGroup // pending ranges, including ones split from them
	var workers sync.WaitGroup

	run = func(r prRange) error {
		after := "null"
		pages := 0
		for {
			p, err := searchPRRange(login, scope, r.from, r.to, after)
			if err != nil {
				return err
			}
			nodes := p.Data.Search.Nodes
			mu.Lock()
			for _, n := range nodes {
				if n.Number == 0 {
					continue
				}
				key := n.Repository.NameWithOwner + "#" + fmt.Sprint(n.Number)
				if !seen[key] {
					seen[key] = true
					all = append(all, n)
				}
			}
			over := p.Data.Search.IssueCount > len(nodes)
			mu.Unlock()
			report()

			if !over || !p.Data.Search.PageInfo.HasNextPage || p.Data.Search.PageInfo.EndCursor == nil {
				return nil
			}
			// More than a page in this range: split a wide range into weeks
			// rather than paging it request after request.
			if r.depth < prDepth {
				chunks := splitRange(r.from, r.to, 5)
				if len(chunks) > 1 {
					tasks.Add(len(chunks))
					for _, c := range chunks {
						queue <- prRange{from: c[0], to: c[1], depth: r.depth + 1}
					}
					return nil
				}
			}
			if pages++; pages > 50 {
				return nil
			}
			after = *p.Data.Search.PageInfo.EndCursor
		}
	}

	queue = make(chan prRange, 256)
	for w := 0; w < prWorkers; w++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for r := range queue {
				if err := run(r); err != nil {
					mu.Lock()
					if firstErr == nil {
						firstErr = err
					}
					mu.Unlock()
				}
				tasks.Done()
			}
		}()
	}

	tasks.Add(12)
	for m := 0; m < 12; m++ {
		from, to := monthRange(year, m)
		queue <- prRange{from: from, to: to}
	}
	// Ranges split while running add to tasks, so the channel only closes once
	// the last of them is done.
	go func() {
		tasks.Wait()
		close(queue)
	}()
	workers.Wait()

	if firstErr != nil {
		return nil, firstErr
	}
	sort.SliceStable(all, func(i, j int) bool { return all[i].CreatedAt < all[j].CreatedAt })
	return all, nil
}
