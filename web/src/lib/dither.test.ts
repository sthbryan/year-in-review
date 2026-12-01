import { describe, expect, it } from 'vitest';
import { BAYER8, coverage, dotCells, quantize } from './dither';

describe('BAYER8', () => {
  it('is an 8x8 matrix of 64 distinct thresholds in (0,1)', () => {
    const flat = BAYER8.flat();
    expect(BAYER8).toHaveLength(8);
    expect(BAYER8.every((r) => r.length === 8)).toBe(true);
    expect(new Set(flat).size).toBe(64);
    expect(Math.min(...flat)).toBeGreaterThan(0);
    expect(Math.max(...flat)).toBeLessThan(1);
  });
});

describe('quantize', () => {
  it('always returns the bottom step for tone 0 and the top for tone 1', () => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        expect(quantize(0, 4, x, y)).toBe(0);
        expect(quantize(1, 4, x, y)).toBe(3);
      }
    }
  });

  it('never leaves the step range', () => {
    for (let i = 0; i <= 20; i++) {
      const v = quantize(i / 20, 5, i, i * 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(4);
    }
  });

  it('dithers: a fractional tone spreads across both neighbouring steps', () => {
    // 0.42 * (3-1) = 0.84, so ~16% of the tile carries into the next step.
    const seen = new Set<number>();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) seen.add(quantize(0.42, 3, x, y));
    expect([...seen].sort()).toEqual([0, 1]);
  });

  it('carries into the next step at the tone’s own fraction (unbiased)', () => {
    const carry = (t: number) => {
      let n = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (quantize(t, 2, x, y) === 1) n++;
      return n / 64;
    };
    expect(Math.abs(carry(0.25) - 0.25)).toBeLessThanOrEqual(0.08);
    expect(Math.abs(carry(0.75) - 0.75)).toBeLessThanOrEqual(0.08);
  });

  it('is stable for the same cell', () => {
    expect(quantize(0.42, 4, 3, 5)).toBe(quantize(0.42, 4, 3, 5));
  });
});

describe('dotCells', () => {
  it('inks nothing at 0 and everything at 1', () => {
    expect(dotCells(0)).toHaveLength(0);
    expect(dotCells(1)).toHaveLength(64);
  });

  it('covers about the requested density', () => {
    for (const d of [0.25, 0.5, 0.75]) expect(Math.abs(coverage(d) - d)).toBeLessThanOrEqual(0.08);
  });
});
