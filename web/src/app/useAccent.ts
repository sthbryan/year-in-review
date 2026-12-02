import { useEffect, useState } from 'preact/hooks';
import { parseAccent, type Accent } from '../lib/accent';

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

  // Instant, like the theme: the palette is tokens, not a page swap, and the
  // attribute lands on the click so the very next frame is already the new ink.
  const set = (next: Accent) => {
    document.documentElement.dataset.accent = next;
    setAccent(next);
  };

  return { accent, set };
}
