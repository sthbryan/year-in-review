// Light, dark, or whatever the system says. The choice lives in localStorage
// and lands on <html data-theme>, which is where the CSS tokens switch.
export type Theme = 'system' | 'light' | 'dark';
export type Resolved = 'light' | 'dark';

export const THEMES: Theme[] = ['system', 'light', 'dark'];

export function parseTheme(v: string | null): Theme {
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

/** system → light → dark → system */
export function nextTheme(t: Theme): Theme {
  return t === 'system' ? 'light' : t === 'light' ? 'dark' : 'system';
}

export function resolveTheme(t: Theme, systemDark: boolean): Resolved {
  return t === 'system' ? (systemDark ? 'dark' : 'light') : t;
}
