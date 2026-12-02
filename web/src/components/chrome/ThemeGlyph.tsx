import type { JSX } from 'preact';
import type { Theme } from '../../lib/theme';

// Three glyphs, three literal meanings: the screen (follow the device), the sun,
// the moon. No abstract "auto" circle — the monitor says who decides.
export function ThemeGlyph({ theme }: { theme: Theme }): JSX.Element {
  if (theme === 'dark') {
    return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M13.2 10.3A5.6 5.6 0 1 1 5.7 2.8a4.5 4.5 0 0 0 7.5 7.5Z" /></svg>;
  }
  if (theme === 'light') {
    return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3.1" /><path d="M8 1.2v1.5M8 13.3v1.5M1.2 8h1.5M13.3 8h1.5M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M12.8 3.2l-1.1 1.1M4.3 11.7l-1.1 1.1" /></svg>;
  }
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><rect x="1.6" y="2.6" width="12.8" height="8.4" rx="1.4" /><path d="M5.6 13.6h4.8" stroke-linecap="round" /><path d="M8 11v2.6" /></svg>;
}
