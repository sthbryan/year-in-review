import { describe, expect, it } from 'vitest';
import { parsePath, pathFor } from './routing';

describe('parsePath', () => {
  it('reads a year', () => {
    expect(parsePath('/2026', 1999)).toEqual({ year: 2026, month: null, week: null });
  });

  it('reads year, month and week as 0-based', () => {
    expect(parsePath('/2024/3/2')).toEqual({ year: 2024, month: 2, week: 1 });
  });

  it('falls back to this year for a bare or unreadable path', () => {
    expect(parsePath('/', 2026).year).toBe(2026);
    expect(parsePath('/nope', 2026).year).toBe(2026);
    expect(parsePath('/1999', 2026).year).toBe(2026);
  });

  it('drops a month out of range and a week with no month', () => {
    expect(parsePath('/2026/13').month).toBe(null);
    expect(parsePath('/2026/0').month).toBe(null);
    expect(parsePath('/2026/4/9')).toEqual({ year: 2026, month: 3, week: null });
    expect(parsePath('/2026').week).toBe(null);
  });
});

describe('pathFor', () => {
  it('builds every level from 0-based values', () => {
    expect(pathFor(2026)).toBe('/2026');
    expect(pathFor(2026, 3)).toBe('/2026/4');
    expect(pathFor(2026, 3, 1)).toBe('/2026/4/2');
  });

  it('round-trips through parsePath', () => {
    for (const p of ['/2026', '/2026/4', '/2026/4/2']) {
      const r = parsePath(p);
      expect(pathFor(r.year, r.month, r.week)).toBe(p);
    }
  });
});
