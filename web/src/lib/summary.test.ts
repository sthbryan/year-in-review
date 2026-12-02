import { describe, expect, it } from 'vitest';
import type { Review } from '../api';
import { DICT } from '../i18n';
import { summary, summaryFilename } from './summary';

const t = (k: string, v?: Record<string, string>) => {
  let s = (DICT.en as Record<string, string>)[k] ?? k;
  if (v) for (const key in v) s = s.split(`{${key}}`).join(v[key]);
  return s;
};

const zero = { commits: 0, issues: 0, prs: 0, reviews: 0 };

const rv: Review = {
  login: 'octocat', org: 'acme', year: 2025, fetchedAt: '2025-12-31T18:00:00Z', cached: false,
  prs: [
    {
      number: 12, title: 'Fix | the thing', state: 'MERGED', isDraft: false,
      createdAt: '2025-01-05T10:00:00Z', mergedAt: '2025-01-09T10:00:00Z', closedAt: null,
      additions: 100, deletions: 10, changedFiles: 4, url: 'https://github.com/acme/api/pull/12',
      repository: { nameWithOwner: 'acme/api' },
    },
    {
      number: 40, title: 'Docs', state: 'CLOSED', isDraft: false,
      createdAt: '2025-03-01T10:00:00Z', mergedAt: null, closedAt: '2025-03-02T10:00:00Z',
      additions: 5, deletions: 1, changedFiles: 1, url: 'https://github.com/acme/web/pull/40',
      repository: { nameWithOwner: 'acme/web' },
    },
  ],
  contrib: [zero, ...Array(11).fill(zero)].map((_, m) =>
    m === 0 ? { commits: 40, issues: 0, prs: 1, reviews: 2 } : m === 2 ? { commits: 3, issues: 1, prs: 1, reviews: 0 } : zero),
  commitRepos: [zero, ...Array(11).fill(zero)].map((_, m) =>
    m === 0 ? [{ repo: 'acme/api', count: 40 }] : m === 2 ? [{ repo: 'acme/web', count: 3 }] : []),
  dayCommits: { '2025-01-05': 4 },
};

describe('summary', () => {
  const md = summary(rv, 2025, 'en', t);

  it('opens with the year, the login and the org', () => {
    expect(md.split('\n')[0]).toBe('# 2025 — @octocat · acme');
  });

  it('states the headline numbers', () => {
    expect(md).toContain('48 contributions · 2 pull requests · 1 merged · +105 / −11 lines · 43 commits');
  });

  it('writes every month as a ledger row', () => {
    expect(md).toContain('| January | 43 | 1 | 40 | 2 | 100 | 10 |');
    expect(md).toContain('| March | 5 | 1 | 3 | 0 | 5 | 1 |');
    // Rows only: the header carries the same shape as a month line.
    const table = md.split('## Months')[1].split('## What stood out')[0].split('|---|')[1];
    expect(table.match(/^\| [A-Z][a-z]+ \|/gm)).toHaveLength(12);
  });

  it('names the busiest month, the main project and the biggest PR', () => {
    expect(md).toContain('- **Busiest month** — January: 43 contributions, 1 PRs');
    expect(md).toContain('- **Main project** — acme/api: 1 PRs, 40 commits');
    expect(md).toContain('[#12 Fix \\| the thing](https://github.com/acme/api/pull/12)');
  });

  it('escapes a pipe in a title so the row survives', () => {
    expect(md).not.toContain('Fix | the thing');
  });

  it('lists projects with their commits and lines', () => {
    expect(md).toContain('| acme/api | 1 | 40 | +100 | −10 |');
    expect(md).toContain('| acme/web | 1 | 3 | +5 | −1 |');
  });

  it('states the rhythm facts the page shows', () => {
    expect(md).toContain('## Rhythm');
    expect(md).toContain('_Days with at least one commit or PR · UTC_');
    expect(md).toContain('- **Longest streak** — 1 day: Jan 5 → Jan 5');
    // The March PR is a day of its own, with no commit of its own.
    expect(md).toContain('- **Active days** — 2, 1% of the year');
    expect(md).toContain('- **Busiest weekday** — Sun, 4 commits');
  });

  it('counts a PR-only day as active, without inventing a weekday', () => {
    const prsOnly: Review = { ...rv, dayCommits: {}, prs: [rv.prs[1]] };
    const out = summary(prsOnly, 2025, 'en', t);
    expect(out).toContain('- **Longest streak** — 1 day: Mar 1 → Mar 1');
    expect(out).toContain('- **Active days** — 1, 0% of the year');
    expect(out).not.toContain('Busiest weekday');
  });

  it('counts a run of consecutive days as one streak', () => {
    const busy: Review = {
      ...rv,
      prs: [],
      dayCommits: { '2025-01-01': 3, '2025-01-02': 1, '2025-01-03': 1 },
    };
    const out = summary(busy, 2025, 'en', t);
    expect(out).toContain('- **Longest streak** — 3 days: Jan 1 → Jan 3');
    expect(out).toContain('- **Active days** — 3, 1% of the year');
    expect(out).toContain('- **Busiest weekday** — Wed, 3 commits');
  });

  it('drops the rhythm section when the year has no activity', () => {
    expect(summary({ ...rv, dayCommits: {}, prs: [] }, 2025, 'en', t)).not.toContain('## Rhythm');
  });

  it('closes with where it came from', () => {
    expect(md.trimEnd().endsWith('_Year in Review · acme · Dec 31_')).toBe(true);
  });

  it('never names a private repository, in the table or the highlights', () => {
    const secret: Review = {
      ...rv,
      prs: [{ ...rv.prs[0], repository: { nameWithOwner: 'acme/api', isPrivate: true } }, rv.prs[1]],
      commitRepos: Array(12).fill([]),
    };
    const md = summary(secret, 2025, 'en', t);
    expect(md).toContain('- **Main project** — a private project: 1 PRs, 0 commits');
    expect(md).toContain('| a private project | 1 | 0 | +100 | −10 |');
    expect(md).toContain('- **Biggest PR** — #12: +100 −10');
    expect(md).toContain('| acme/web | 1 | 0 | +5 | −1 |');
    expect(md).not.toContain('acme/api');
    expect(md).not.toContain('Fix | the thing');
  });

  it('prints a zero as a zero, not as +0', () => {
    const quiet: Review = {
      ...rv, prs: [{ ...rv.prs[0], additions: 0, deletions: 0, repository: { nameWithOwner: 'acme/quiet' } }],
      commitRepos: Array(12).fill([]),
    };
    expect(summary(quiet, 2025, 'en', t)).toContain('| acme/quiet | 1 | 0 | 0 | 0 |');
  });

  it('translates its headings', () => {
    const es = summary(rv, 2025, 'es', (k, v) => {
      let s = (DICT.es as Record<string, string>)[k] ?? k;
      if (v) for (const key in v) s = s.split(`{${key}}`).join(v[key]);
      return s;
    });
    expect(es).toContain('## Meses');
    expect(es).toContain('_Días con al menos un commit o un PR · UTC_');
  });
});

describe('summaryFilename', () => {
  it('uses the org when it is also the login', () => {
    expect(summaryFilename({ ...rv, login: 'octocat', org: 'octocat' }, 2025)).toBe('yir-2025-octocat.md');
  });

  it('names both when they differ', () => {
    expect(summaryFilename(rv, 2025)).toBe('yir-2025-octocat-acme.md');
  });

  it('slugs whatever GitHub allows in a name', () => {
    expect(summaryFilename({ ...rv, login: 'a.b_c', org: 'Acme Inc' }, 2024)).toBe('yir-2024-a-b-c-acme-inc.md');
  });
});
