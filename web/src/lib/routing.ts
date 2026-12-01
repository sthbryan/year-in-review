// The hash holds where you are: "/2026", "/2026/3", "/2026/3/2". wouter gives
// us the location, this turns it into a year/month/week and back.
export interface Route { year: number; month: number | null; week: number | null }

export function parsePath(path: string, thisYear = new Date().getFullYear()): Route {
  const parts = path.replace(/^#?\/?/, '').split('/').filter(Boolean).map(Number);
  const year = parts[0] >= 2000 ? parts[0] : thisYear;
  const month = parts[1] >= 1 && parts[1] <= 12 ? parts[1] - 1 : null;
  const week = month != null && parts[2] >= 1 && parts[2] <= 5 ? parts[2] - 1 : null;
  return { year, month, week };
}

// Human-facing months and weeks are 1-based; the route keeps them 0-based.
export function pathFor(year: number, month: number | null = null, week: number | null = null): string {
  if (month == null) return `/${year}`;
  if (week == null) return `/${year}/${month + 1}`;
  return `/${year}/${month + 1}/${week + 1}`;
}
