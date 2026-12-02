import { describe, expect, it } from 'vitest';
import type { Review } from '../api';
import { activityByDay, rhythm } from './rhythm';

const days = (keys: string[], n = 1) => Object.fromEntries(keys.map((k) => [k, n]));

const zero = { commits: 0, issues: 0, prs: 0, reviews: 0 };

const rv = (dayCommits: Record<string, number> = {}, prs: Review['prs'] = []): Review => ({
  login: 'octocat', org: 'acme', year: 2025, fetchedAt: '2025-12-31T18:00:00Z', cached: false,
  prs, contrib: Array(12).fill(zero), commitRepos: Array.from({ length: 12 }, () => []), dayCommits,
});

const pr = (day: string, number = 1): Review['prs'][number] => ({
  number, title: 'x', state: 'MERGED', isDraft: false,
  createdAt: `${day}T12:00:00Z`, mergedAt: null, closedAt: null,
  additions: 1, deletions: 0, changedFiles: 1, url: 'https://example.com/o/r/pull/1',
  repository: { nameWithOwner: 'acme/api' },
});

describe('rhythm', () => {
  it('says nothing when nobody committed or opened a PR', () => {
    const r = rhythm(rv(), 2025);
    expect(r.longest).toBeNull();
    expect(r.activeDays).toBe(0);
    expect(r.byWeekday).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(r.yearDays).toBe(365);
  });

  it('follows a streak across a month boundary', () => {
    const r = rhythm(rv(days(['2025-01-30', '2025-01-31', '2025-02-01'])), 2025);
    expect(r.longest).toEqual({ days: 3, from: '2025-01-30', to: '2025-02-01' });
  });

  it('keeps the longest of several runs', () => {
    const r = rhythm(rv(days([
      '2025-03-01', '2025-03-02',
      '2025-03-10', '2025-03-11', '2025-03-12', '2025-03-13',
      '2025-03-20',
    ])), 2025);
    expect(r.longest).toEqual({ days: 4, from: '2025-03-10', to: '2025-03-13' });
    expect(r.activeDays).toBe(7);
  });

  it('does not join days that only look close', () => {
    expect(rhythm(rv(days(['2025-12-31', '2026-01-01'])), 2025).longest)
      .toEqual({ days: 1, from: '2025-12-31', to: '2025-12-31' });
  });

  it('counts commits per weekday, Monday first', () => {
    // 2025-01-06 is a Monday, 2025-01-12 a Sunday.
    const r = rhythm(rv({ '2025-01-06': 5, '2025-01-12': 2, '2025-01-11': 1 }), 2025);
    expect(r.byWeekday).toEqual([5, 0, 0, 0, 0, 1, 2]);
    expect(r.busiest).toBe(0);
  });

  it('ignores other years and empty days', () => {
    const r = rhythm(rv({ '2024-06-01': 9, '2025-06-01': 0, '2025-06-02': 3 }), 2025);
    expect(r.activeDays).toBe(1);
    expect(r.longest).toEqual({ days: 1, from: '2025-06-02', to: '2025-06-02' });
  });

  it('knows a leap year has one more day', () => {
    expect(rhythm(rv(days(['2024-02-29'])), 2024).yearDays).toBe(366);
  });

  it('finds the longest break between two active days', () => {
    // Nothing before the first commit or after the last one counts: that is
    // the calendar, not a habit.
    const r = rhythm(rv(days(['2025-01-01', '2025-01-04', '2025-01-06'])), 2025);
    expect(r.longestGap).toEqual({ days: 2, from: '2025-01-02', to: '2025-01-03' });
  });

  it('has no break with a single active day', () => {
    expect(rhythm(rv(days(['2025-05-05'])), 2025).longestGap).toBeNull();
  });

  it('splits commits by calendar month', () => {
    const r = rhythm(rv({ '2025-01-31': 2, '2025-02-01': 3, '2025-12-30': 1 }), 2025);
    expect(r.byMonth).toEqual([2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  });

  it('treats a day with a PR and no commits as active', () => {
    const r = rhythm(rv({ '2025-01-06': 2 }, [pr('2025-01-07'), pr('2025-01-08')]), 2025);
    expect(r.activeDays).toBe(3);
    expect(r.longest).toEqual({ days: 3, from: '2025-01-06', to: '2025-01-08' });
    // The weekday ledger is still commits only: Tuesday's PR adds no commit.
    expect(r.byWeekday).toEqual([2, 0, 0, 0, 0, 0, 0]);
  });

  it('leaves out PRs from another year', () => {
    const r = rhythm(rv({}, [pr('2024-12-31'), pr('2025-01-02')]), 2025);
    expect(r.activeDays).toBe(1);
    expect(r.longest).toEqual({ days: 1, from: '2025-01-02', to: '2025-01-02' });
  });
});

describe('activityByDay', () => {
  it('adds commits and PRs on the same day and keeps the year', () => {
    const map = activityByDay(rv({ '2025-01-02': 3, '2024-12-31': 9 }, [
      pr('2025-01-02'), pr('2025-01-05'), pr('2024-06-01'),
    ]), 2025);
    expect(map).toEqual({ '2025-01-02': 4, '2025-01-05': 1 });
  });
});
