import { describe, expect, it } from 'vitest';
import { elapsed, monotonic, overall, stageProgress } from './progress';

const p = (phase: string, done = 0, total = 0) => ({ phase, done, total, detail: '' });

describe('overall', () => {
  it('is 0 at the very start and 1 when done', () => {
    expect(overall(p('prs', 0, 12))).toBe(0);
    expect(overall(p('done', 1, 1))).toBe(1);
  });

  it('moves forward with each stage', () => {
    const a = overall(p('prs', 11, 12));
    const b = overall(p('counts', 0, 24));
    const c = overall(p('repos', 1, 1));
    const d = overall(p('commits', 3, 10));
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(c).toBeLessThan(d);
  });

  it('treats a zero total as no progress instead of NaN', () => {
    // prs 0.4 + counts 0.2 + repos 0.05 precede commits.
    expect(overall(p('commits', 0, 0))).toBeCloseTo(0.65, 5);
    expect(Number.isNaN(overall(p('prs', 0, 0)))).toBe(false);
  });
});

describe('stageProgress', () => {
  it('is 0..1 and clamps overshoot', () => {
    expect(stageProgress(p('prs', 6, 12))).toBe(0.5);
    expect(stageProgress(p('prs', 13, 12))).toBe(1);
    expect(stageProgress(p('prs', 0, 0))).toBe(0);
  });
});

describe('monotonic', () => {
  it('never reports a smaller number', () => {
    expect(monotonic(0.37, 0)).toBe(0.37);
    expect(monotonic(0.37, 0.5)).toBe(0.5);
    expect(monotonic(0, 0)).toBe(0);
  });
});

describe('elapsed', () => {
  it('formats minutes and seconds', () => {
    expect(elapsed(0)).toBe('0:00');
    expect(elapsed(7_000)).toBe('0:07');
    expect(elapsed(102_000)).toBe('1:42');
    expect(elapsed(725_000)).toBe('12:05');
  });

  it('tolerates negative clocks', () => {
    expect(elapsed(-5_000)).toBe('0:00');
  });
});
