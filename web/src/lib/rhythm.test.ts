import { describe, expect, it } from 'vitest';
import { rhythm } from './rhythm';

const days = (keys: string[], n = 1) => Object.fromEntries(keys.map((k) => [k, n]));

describe('rhythm', () => {
  it('says nothing when nobody committed', () => {
    const r = rhythm(undefined, 2025);
    expect(r.longest).toBeNull();
    expect(r.activeDays).toBe(0);
    expect(r.byWeekday).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(r.yearDays).toBe(365);
  });

  it('follows a streak across a month boundary', () => {
    const r = rhythm(days(['2025-01-30', '2025-01-31', '2025-02-01']), 2025);
    expect(r.longest).toEqual({ days: 3, from: '2025-01-30', to: '2025-02-01' });
  });

  it('keeps the longest of several runs', () => {
    const r = rhythm(days([
      '2025-03-01', '2025-03-02',
      '2025-03-10', '2025-03-11', '2025-03-12', '2025-03-13',
      '2025-03-20',
    ]), 2025);
    expect(r.longest).toEqual({ days: 4, from: '2025-03-10', to: '2025-03-13' });
    expect(r.activeDays).toBe(7);
  });

  it('does not join days that only look close', () => {
    expect(rhythm(days(['2025-12-31', '2026-01-01']), 2025).longest)
      .toEqual({ days: 1, from: '2025-12-31', to: '2025-12-31' });
  });

  it('counts commits per weekday, Monday first', () => {
    // 2025-01-06 is a Monday, 2025-01-12 a Sunday.
    const r = rhythm({ '2025-01-06': 5, '2025-01-12': 2, '2025-01-11': 1 }, 2025);
    expect(r.byWeekday).toEqual([5, 0, 0, 0, 0, 1, 2]);
    expect(r.busiest).toBe(0);
  });

  it('ignores other years and empty days', () => {
    const r = rhythm({ '2024-06-01': 9, '2025-06-01': 0, '2025-06-02': 3 }, 2025);
    expect(r.activeDays).toBe(1);
    expect(r.longest).toEqual({ days: 1, from: '2025-06-02', to: '2025-06-02' });
  });

  it('knows a leap year has one more day', () => {
    expect(rhythm(days(['2024-02-29']), 2024).yearDays).toBe(366);
  });

  it('finds the longest break between two active days', () => {
    // Nothing before the first commit or after the last one counts: that is
    // the calendar, not a habit.
    const r = rhythm(days(['2025-01-01', '2025-01-04', '2025-01-06']), 2025);
    expect(r.longestGap).toEqual({ days: 2, from: '2025-01-02', to: '2025-01-03' });
  });

  it('has no break with a single active day', () => {
    expect(rhythm(days(['2025-05-05']), 2025).longestGap).toBeNull();
  });

  it('splits commits by calendar month', () => {
    const r = rhythm({ '2025-01-31': 2, '2025-02-01': 3, '2025-12-30': 1 }, 2025);
    expect(r.byMonth).toEqual([2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  });
});
