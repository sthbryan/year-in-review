import { useEffect, useState } from 'preact/hooks';
import { parseAccent, type Accent } from '../lib/accent';
import { prefersReducedMotion, withViewTransition } from '../lib/viewTransition';

const KEY = 'yir-accent';

function stored(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** Palette choice, written to <html data-accent> so tokens.css can switch it. */
export function useAccent(): { accent: Accent; set: (a: Accent) => void } {
  const [accent, setAccent] = useState<Accent>(() => parseAccent(stored()));

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try { localStorage.setItem(KEY, accent); } catch { /* no storage: the choice just won't persist */ }
  }, [accent]);

  // A palette change repaints every surface: crossfade it instead of blinking.
  const set = (next: Accent) => withViewTransition(document, prefersReducedMotion(), () => setAccent(next));

  return { accent, set };
}
