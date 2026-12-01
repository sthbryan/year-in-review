import { describe, expect, it } from 'vitest';
import { agg, monthTotals, projects, status, weekIdx, yearTotals } from './aggregate';
import type { PR, Review } from '../api';

const pr = (over: Partial<PR>): PR => ({
  number: 1, title: 't', state: 'OPEN', isDraft: false,
  createdAt: '2026-01-05T10:00:00Z', mergedAt: null, closedAt: null,
  additions: 10, deletions: 2, changedFiles: 3, url: 'https://x',
  repository: { nameWithOwner: 'org/a' }, ...over,
});

describe('status', () => {
  it('merged gana sobre OPEN', () => expect(status(pr({ mergedAt: '2026-01-06T00:00:00Z' }))).toBe('merged'));
  it('draft si OPEN + isDraft', () => expect(status(pr({ isDraft: true }))).toBe('draft'));
  it('open si OPEN', () => expect(status(pr({}))).toBe('open'));
  it('closed si CLOSED sin merge', () => expect(status(pr({ state: 'CLOSED' }))).toBe('closed'));
});

describe('agg', () => {
  it('suma totales, líneas y repos únicos', () => {
    const a = agg([
      pr({}), pr({ number: 2, additions: 5, deletions: 1, repository: { nameWithOwner: 'org/b' } }),
    ]);
    expect(a.total).toBe(2);
    expect(a.add).toBe(15);
    expect(a.del).toBe(3);
    expect(a.repos).toBe(2);
  });
  it('mediana de horas a merge', () => {
    const a = agg([
      pr({ createdAt: '2026-01-01T00:00:00Z', mergedAt: '2026-01-01T10:00:00Z' }),
      pr({ number: 2, createdAt: '2026-01-01T00:00:00Z', mergedAt: '2026-01-02T00:00:00Z' }),
    ]);
    expect(a.medianH).toBe(17);
  });
});

describe('weekIdx', () => {
  it('días 1-7 -> 0, 8-14 -> 1, 29+ -> 4', () => {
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
    expect(mt.prs).toBe(1); // PRs reales, no el contador de la API
    expect(mt.total).toBe(1 + 4 + 2 + 1);
    expect(yearTotals(r, 2026).total).toBe(8);
  });
  it('projects ordena por PRs+commits desc', () => {
    const list = projects([pr({}), pr({ number: 2 })], [[{ repo: 'org/b', count: 10 }]]);
    expect(list[0].repo).toBe('org/b');
    expect(list).toHaveLength(2);
  });
});
