// Streaks and the shape of a week, straight out of the data the payload
// already carries. No new query, no new field: the day map and the PR dates
// are enough.
import type { Review } from '../api';
import { yearPRs } from './aggregate';

const DAY = 864e5;

export interface Streak { days: number; from: string; to: string }

export interface Rhythm {
  /** the longest run of consecutive days with activity */
  longest: Streak | null;
  /** days with at least one commit or one pull request opened */
  activeDays: number;
  /** commits per ISO weekday, Monday first */
  byWeekday: number[];
  busiest: number;
  /** the longest run of empty days between two active ones, not at the edges */
  longestGap: Streak | null;
  /** commits per calendar month, January first */
  byMonth: number[];
  /** length of the year, so the view can say "58% of it" */
  yearDays: number;
}

// Dates are parsed as UTC midnight, never as local time: a reader in UTC-6 must
// not see a Monday turn into a Sunday.
const at = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));

/** The YYYY-MM-DD key of a UTC midnight, the same one the payload uses. */
const key = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Monday-first weekday, 0..6, from a YYYY-MM-DD key. */
const weekday = (day: string) => (new Date(at(day)).getUTCDay() + 6) % 7;

/**
 * The one definition of an active day: a day with at least one commit or at
 * least one pull request opened. The heatmap, the share card and the rhythm
 * all read this map, so a day cannot be coloured in one and empty in another.
 * The value is the day's activity, used only to grade the heat.
 */
export function activityByDay(rv: Review, year: number): Record<string, number> {
  const out: Record<string, number> = {};
  const prefix = `${year}-`;
  for (const [day, n] of Object.entries(rv.dayCommits ?? {})) {
    if (n > 0 && day.startsWith(prefix)) out[day] = (out[day] || 0) + n;
  }
  for (const p of yearPRs(rv, year)) {
    const day = p.createdAt.slice(0, 10);
    out[day] = (out[day] || 0) + 1;
  }
  return out;
}

export function rhythm(rv: Review, year: number): Rhythm {
  const prefix = `${year}-`;
  const commits: Record<string, number> = {};
  for (const [day, n] of Object.entries(rv.dayCommits ?? {})) {
    if (n > 0 && day.startsWith(prefix)) commits[day] = n;
  }

  const days = Object.entries(activityByDay(rv, year)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  const byMonth = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let longest: Streak | null = null;
  let run = 0;

  for (let i = 0; i < days.length; i++) {
    const [day] = days[i];
    const n = commits[day] || 0;
    byWeekday[weekday(day)] += n;
    byMonth[+day.slice(5, 7) - 1] += n;
    // A streak continues while the next day is exactly one midnight away.
    run = i > 0 && at(day) - at(days[i - 1][0]) === DAY ? run + 1 : 1;
    if (!longest || run > longest.days) longest = { days: run, from: days[i - run + 1][0], to: day };
  }

  // A break only counts between two active days: a quiet January before the
  // first commit is the calendar, not a habit worth reporting.
  let longestGap: Streak | null = null;
  for (let i = 1; i < days.length; i++) {
    const gap = (at(days[i][0]) - at(days[i - 1][0])) / DAY - 1;
    if (gap > 0 && (!longestGap || gap > longestGap.days)) {
      longestGap = { days: gap, from: key(at(days[i - 1][0]) + DAY), to: key(at(days[i][0]) - DAY) };
    }
  }

  const yearDays = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY);
  return {
    longest,
    activeDays: days.length,
    byWeekday,
    busiest: byWeekday.indexOf(Math.max(...byWeekday)),
    longestGap,
    byMonth,
    yearDays,
  };
}
