import { describe, expect, it } from 'vitest';
import type { Review } from '../api';
import { DICT } from '../i18n';
import { CARD_H, CARD_W, cardFilename, cardModel } from './card';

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
      number: 12, title: 'Fix the thing', state: 'MERGED', isDraft: false,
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
  contrib: Array(12).fill(zero).map((_, m) => (m === 0 ? { commits: 40, issues: 0, prs: 1, reviews: 2 } : zero)),
  commitRepos: Array(12).fill([]).map((_, m) => (m === 0 ? [{ repo: 'acme/api', count: 40 }] : [])),
  dayCommits: { '2025-01-05': 4 },
};

describe('cardModel', () => {
  const m = cardModel(rv, 2025, 'en', t);

  it('is an OG-sized card', () => {
    expect([CARD_W, CARD_H]).toEqual([1200, 630]);
  });

  it('names the year and where it came from', () => {
    expect(m.eyebrow).toBe('YEAR IN REVIEW · ACME');
    expect(m.year).toBe('2025');
    expect(m.footer).toBe('@octocat · Dec 31');
  });

  it('carries the six headline numbers', () => {
    expect(m.stats.map((s) => s.value)).toEqual(['44', '2', '1', '+105', '−11', '40']);
    expect(m.stats[3].tone).toBe('pos');
    expect(m.stats[4].tone).toBe('neg');
  });

  it('writes the story as plain text, without markup', () => {
    expect(m.story).not.toContain('<');
    expect(m.story).toContain('2 pull requests');
  });

  it('draws 53 weeks of 7 levels', () => {
    expect(m.weeks).toHaveLength(53);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
    expect(m.weeks.flat().every((l) => l >= -1 && l <= 4)).toBe(true);
  });

  it('keeps the three notes of the page', () => {
    expect(m.notes).toEqual([
      { label: 'Busiest month', value: 'January' },
      { label: 'Main project', value: 'api' },
      { label: 'Biggest PR', value: '#12' },
    ]);
  });
});

describe('cardModel privacy', () => {
  it('does not name a private main project on a card that gets posted', () => {
    const secret: Review = {
      ...rv,
      prs: [{ ...rv.prs[0], repository: { nameWithOwner: 'acme/secret', isPrivate: true } }],
      commitRepos: Array(12).fill([]),
    };
    const m = cardModel(secret, 2025, 'en', t);
    expect(m.notes[1]).toEqual({ label: 'Main project', value: 'a private project' });
    expect(JSON.stringify(m.notes)).not.toContain('secret');
  });

  it('still names a public one', () => {
    expect(cardModel(rv, 2025, 'en', t).notes[1].value).toBe('api');
  });
});

describe('cardFilename', () => {
  it('names one file per year and account', () => {
    expect(cardFilename(rv, 2025)).toBe('yir-2025-octocat-acme.png');
    expect(cardFilename({ ...rv, org: 'octocat' }, 2025)).toBe('yir-2025-octocat.png');
  });
});
