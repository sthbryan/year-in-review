import type { JSX } from 'preact';
import { Monitor, Moon, Sun } from 'lucide-preact';
import type { Theme } from '../../lib/theme';

// Three glyphs, three literal meanings: the screen (follow the device), the sun,
// the moon. Lucide draws them on the same 24px grid as the rest of the chrome.
const GLYPH = { system: Monitor, light: Sun, dark: Moon } as const;

export function ThemeGlyph({ theme }: { theme: Theme }): JSX.Element {
  const Glyph = GLYPH[theme];
  return <Glyph size={14} strokeWidth={1.6} aria-hidden="true" />;
}
