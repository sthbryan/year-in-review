import { describe, expect, it } from 'vitest';
import { ACCENTS, ACCENT_NAMES, DEFAULT_ACCENT, parseAccent } from './accent';

describe('parseAccent', () => {
  it('accepts the four palettes and nothing else', () => {
    for (const a of ACCENTS) expect(parseAccent(a)).toBe(a);
    expect(parseAccent('clayy')).toBe(DEFAULT_ACCENT);
    expect(parseAccent('')).toBe(DEFAULT_ACCENT);
    expect(parseAccent(null)).toBe(DEFAULT_ACCENT);
  });

  it('starts on graphite', () => {
    expect(DEFAULT_ACCENT).toBe('graphite');
    expect(ACCENTS).toHaveLength(4);
  });

  it('names every palette, in the same order the picker shows them', () => {
    expect(ACCENTS.map((a) => ACCENT_NAMES[a])).toEqual(['Graphite', 'Clay', 'Petrol', 'Ochre']);
  });
});
