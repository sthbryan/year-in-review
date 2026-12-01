// Streaks and the shape of a week, straight out of the day map the payload
// already carries. No new query, no new field: dayCommits is enough.
const DAY = 864e5;

export interface Streak { days: number; from: string; to: string }

export interface Rhythm {
  /** the longest run of consecutive days with at least one commit */
  longest: Streak | null;
  activeDays: number;
  /** commits per ISO weekday, Monday first */
  byWeekday: number[];
  busiest: number;
  /** length of the year, so the view can say "58% of it" */
  yearDays: number;
}

// Dates are parsed as UTC midnight, never as local time: a reader in UTC-6 must
// not see a Monday turn into a Sunday.
const at = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));

/** Monday-first weekday, 0..6, from a YYYY-MM-DD key. */
const weekday = (day: string) => (new Date(at(day)).getUTCDay() + 6) % 7;

export function rhythm(dayCommits: Record<string, number> | null | undefined, year: number): Rhythm {
  const prefix = `${year}-`;
  const days = Object.entries(dayCommits ?? {})
    .filter(([day, n]) => n > 0 && day.startsWith(prefix))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  let longest: Streak | null = null;
  let run = 0;

  for (let i = 0; i < days.length; i++) {
    const [day, n] = days[i];
    byWeekday[weekday(day)] += n;
    // A streak continues while the next day is exactly one midnight away.
    run = i > 0 && at(day) - at(days[i - 1][0]) === DAY ? run + 1 : 1;
    if (!longest || run > longest.days) longest = { days: run, from: days[i - run + 1][0], to: day };
  }

  const yearDays = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY);
  return {
    longest,
    activeDays: days.length,
    byWeekday,
    busiest: byWeekday.indexOf(Math.max(...byWeekday)),
    yearDays,
  };
}
