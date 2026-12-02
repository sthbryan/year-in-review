import { describe, expect, it } from 'vitest';
import { agg, busiestMonth, monthTotals, projects, status, weekIdx, yearTotals } from './aggregate';
import type { PR, Review } from '../api';

const pr = (over: Partial<PR>): PR => ({
  number: 1, title: 't', state: 'OPEN', isDraft: false,
  createdAt: '2026-01-05T10:00:00Z', mergedAt: null, closedAt: null,
  additions: 10, deletions: 2, changedFiles: 3, url: 'https://x',
  repository: { nameWithOwner: 'org/a' }, ...over,
});

describe('status', () => {
  it('merged wins over OPEN', () => expect(status(pr({ mergedAt: '2026-01-06T00:00:00Z' }))).toBe('merged'));
  it('draft when OPEN + isDraft', () => expect(status(pr({ isDraft: true }))).toBe('draft'));
  it('open when OPEN', () => expect(status(pr({}))).toBe('open'));
  it('closed when CLOSED without merge', () => expect(status(pr({ state: 'CLOSED' }))).toBe('closed'));
});

describe('agg', () => {
  it('sums totals, lines and unique repos', () => {
    const a = agg([
      pr({}), pr({ number: 2, additions: 5, deletions: 1, repository: { nameWithOwner: 'org/b' } }),
    ]);
    expect(a.total).toBe(2);
    expect(a.add).toBe(15);
    expect(a.del).toBe(3);
    expect(a.repos).toBe(2);
  });
  it('median hours to merge', () => {
    const a = agg([
      pr({ createdAt: '2026-01-01T00:00:00Z', mergedAt: '2026-01-01T10:00:00Z' }),
      pr({ number: 2, createdAt: '2026-01-01T00:00:00Z', mergedAt: '2026-01-02T00:00:00Z' }),
    ]);
    expect(a.medianH).toBe(17);
  });
});

describe('weekIdx', () => {
  it('days 1-7 -> 0, 8-14 -> 1, 29+ -> 4', () => {
    expect(weekIdx(1)).toBe(0);
    expect(weekIdx(7)).toBe(0);
    expect(weekIdx(8)).toBe(1);
    expect(weekIdx(31)).toBe(4);
  });
});

const review = (prs: PR[]): Review => ({
  login: 'u', org: 'org', year: 2026, fetchedAt: '', cached: false, prs,
  contrib: Array.from({ length: 12 }, () => ({ commits: 0, issues: 0, prs: 0, reviews: 0 })),
  commitRepos: Array.from({ length: 12 }, () => []), dayCommits: {},
});

describe('monthTotals / projects', () => {
  it('total = PRs + commits + reviews + issues', () => {
    const r = review([pr({})]);
    r.contrib[0] = { commits: 4, issues: 1, prs: 99, reviews: 2 };
    const mt = monthTotals(r, 2026, 0);
    expect(mt.prs).toBe(1); // Real PRs, not the API counter
    expect(mt.total).toBe(1 + 4 + 2 + 1);
    expect(yearTotals(r, 2026).total).toBe(8);
  });
  it('projects sorts by PRs+commits desc', () => {
    const list = projects([pr({}), pr({ number: 2 })], [[{ repo: 'org/b', count: 10 }]]);
    expect(list[0].repo).toBe('org/b');
    expect(list).toHaveLength(2);
  });

  it('busiestMonth picks the month with the most PRs for that repo', () => {
    const r = review([
      pr({ createdAt: '2026-03-02T10:00:00Z' }),
      pr({ number: 2, createdAt: '2026-03-09T10:00:00Z' }),
      pr({ number: 3, createdAt: '2026-07-01T10:00:00Z' }),
    ]);
    expect(busiestMonth(r, 2026, 'org/a')).toBe(2);
  });

  it('busiestMonth prefers the PR month over a taller commit month', () => {
    const r = review([pr({ createdAt: '2026-11-02T10:00:00Z' })]);
    r.commitRepos[7] = [{ repo: 'org/a', count: 900 }];
    expect(busiestMonth(r, 2026, 'org/a')).toBe(10);
  });

  it('busiestMonth falls back to commits for a repo with no PRs', () => {
    const r = review([]);
    r.commitRepos[4] = [{ repo: 'org/a', count: 3 }];
    r.commitRepos[8] = [{ repo: 'org/a', count: 9 }];
    expect(busiestMonth(r, 2026, 'org/a')).toBe(8);
  });

  it('busiestMonth is null when nothing for that repo can be dated', () => {
    expect(busiestMonth(review([]), 2026, 'org/a')).toBe(null);
  });

  it('a repo is private when either source says so', () => {
    const list = projects(
      [pr({ repository: { nameWithOwner: 'org/secret', isPrivate: true } }), pr({ number: 2 })],
      [[{ repo: 'org/b', count: 300, private: true }]],
    );
    expect(list.find((x) => x.repo === 'org/secret')?.private).toBe(true);
    expect(list.find((x) => x.repo === 'org/b')?.private).toBe(true); // commits only
    expect(list.find((x) => x.repo === 'org/a')?.private).toBe(false);
  });
});
