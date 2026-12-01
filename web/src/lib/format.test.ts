import { describe, expect, it } from 'vitest';
import { big, fmtK } from './format';

describe('big', () => {
  // The month view printed this as "−87239": under 100k the number was written
  // as a raw integer, while every other count in the app uses separators.
  it('groups the counts below 100k instead of printing a raw integer', () => {
    expect(big(87239, 'en')).toBe('87,239');
    expect(big(87239, 'es')).toBe('87,239');
    expect(big(87239, 'en')).not.toBe('87239');
  });

  it('keeps small counts plain', () => {
    expect(big(105, 'en')).toBe('105');
    expect(big(0, 'en')).toBe('0');
  });

  it('compacts from 100k up, like the year headline', () => {
    expect(big(204000, 'en')).toBe('204k');
    expect(fmtK(204000)).toBe('204k');
  });

  it('uses millions from a million up', () => {
    expect(big(1_250_000, 'en')).toBe('1.25 M');
  });

  it('rounds the halves it is given', () => {
    expect(big(1234.4, 'en')).toBe('1,234');
  });
});
