import { describe, expect, it } from 'vitest';
import { HIDE_KEY, readHide, repoHref, repoLabel, writeHide } from './privacy';

const MASK = 'a private project';

describe('privacy', () => {
  it('renames only private repos, and only when asked', () => {
    expect(repoLabel('acme/dotfiles', true, true, MASK)).toBe(MASK);
    expect(repoLabel('acme/dotfiles', true, false, MASK)).toBe('acme/dotfiles');
    expect(repoLabel('acme/website', false, true, MASK)).toBe('acme/website');
  });

  it('treats an unknown repo as public', () => {
    expect(repoLabel('acme/x', undefined, true, MASK)).toBe('acme/x');
  });

  it('offers a repository link unless it hides a private name', () => {
    expect(repoHref('acme/dotfiles', true, true)).toBeNull();
    expect(repoHref('acme/dotfiles', true, false)).toBe('https://github.com/acme/dotfiles');
    expect(repoHref('acme/website', false, true)).toBe('https://github.com/acme/website');
    expect(repoHref('acme/x', undefined, true)).toBe('https://github.com/acme/x');
  });

  it('reads the stored flag', () => {
    expect(readHide(() => '1')).toBe(true);
    expect(readHide(() => '0')).toBe(false);
    expect(readHide(() => null)).toBe(false);
    expect(readHide(() => { throw new Error('blocked'); })).toBe(false);
  });

  it('writes the flag as 1 or 0 and survives storage that refuses', () => {
    const store: Record<string, string> = {};
    writeHide((k, v) => { store[k] = v; }, true);
    expect(store[HIDE_KEY]).toBe('1');
    writeHide((k, v) => { store[k] = v; }, false);
    expect(store[HIDE_KEY]).toBe('0');
    expect(() => writeHide(() => { throw new Error('blocked'); }, true)).not.toThrow();
  });
});
