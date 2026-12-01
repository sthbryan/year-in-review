import { useEffect, useState } from 'preact/hooks';
import { parseTheme, resolveTheme, type Theme } from '../lib/theme';
import { prefersReducedMotion, withViewTransition } from '../lib/viewTransition';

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

  // A theme change repaints the whole page: crossfade it instead of blinking.
  const set = (next: Theme) => withViewTransition(document, prefersReducedMotion(), () => setTheme(next));

  return { theme, set };
}
