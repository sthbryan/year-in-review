import { useEffect, useState } from 'preact/hooks';
import { parseTheme, resolveTheme, type Theme } from '../lib/theme';

const KEY = 'yir-theme';

function stored(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** Theme choice, resolved against the system and written to <html data-theme>. */
export function useTheme(): { theme: Theme; set: (t: Theme) => void } {
  const [theme, setTheme] = useState<Theme>(() => parseTheme(stored()));
  const [systemDark, setSystemDark] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const resolved = resolveTheme(theme, systemDark);
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    try { localStorage.setItem(KEY, theme); } catch { /* no storage: the choice just won't persist */ }
  }, [theme, resolved]);

  // No view transition here: swapping tokens is a style recalculation, and the
  // transition's snapshot of a long, canvas-heavy page made the change arrive
  // hundreds of milliseconds after the click. The attribute is written in the
  // click itself rather than from the effect below, so the page is already in
  // the new light when the next frame is painted. The crossfade stays for
  // navigation, which is where it earns its cost.
  const set = (next: Theme) => {
    document.documentElement.dataset.theme = resolveTheme(next, systemDark);
    setTheme(next);
  };

  return { theme, set };
}
