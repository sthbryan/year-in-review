import type { JSX } from 'preact';
import type { Theme } from '../../lib/theme';

const KEY: Record<Theme, string> = { system: 'themeAuto', light: 'themeLight', dark: 'themeDark' };

const Glyph = ({ theme }: { theme: Theme }): JSX.Element => {
  if (theme === 'dark') {
    return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M13 10.5A5.5 5.5 0 1 1 5.5 3a4.4 4.4 0 0 0 7.5 7.5Z" /></svg>;
  }
  if (theme === 'light') {
    return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3.2" /><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3.1 3.1l1.1 1.1M11.8 11.8l1.1 1.1M12.9 3.1l-1.1 1.1M4.2 11.8l-1.1 1.1" /></svg>;
  }
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5.4" /><path d="M8 2.6a5.4 5.4 0 0 1 0 10.8Z" fill="currentColor" stroke="none" /></svg>;
};

/** One button, three states: follow the system, force light, force dark. */
export function ThemeToggle({ theme, onCycle, t }: {
  theme: Theme; onCycle: () => void; t: (k: string) => string;
}): JSX.Element {
  const label = t(KEY[theme]);
  return (
    <button class="theme" onClick={onCycle} title={`${t('theme')}: ${label}`} aria-label={`${t('theme')}: ${label}`}>
      <Glyph theme={theme} />
      <span aria-hidden="true">{label}</span>
    </button>
  );
}
