// One rule for every place a repository name can reach the screen. The card and
// the Markdown already refuse to name a private repo; this makes the rest of the
// app agree, so a screenshot of the dashboard cannot leak what the export hides.
export const HIDE_KEY = 'yir-hide-private';

/**
 * The name to show: the real one, or — when the reader asked to hide private
 * names and the repo is private — the same phrase the card and the `.md` use.
 */
export function repoLabel(name: string, isPrivate: boolean | undefined, hide: boolean, mask: string): string {
  return hide && isPrivate ? mask : name;
}

/**
 * The repository URL a row may offer, or null when the reader asked to hide
 * private names and this is one: a masked label over a real link still hands
 * the path to anyone who copies it or reads the status bar.
 */
export function repoHref(name: string, isPrivate: boolean | undefined, hide: boolean): string | null {
  return hide && isPrivate ? null : `https://github.com/${name}`;
}

/** The persisted choice. Absent or unreadable storage means "show names". */
export function readHide(get: (k: string) => string | null): boolean {
  try {
    return get(HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeHide(set: (k: string, v: string) => void, hide: boolean): void {
  try {
    set(HIDE_KEY, hide ? '1' : '0');
  } catch {
    /* no storage: the choice just won't persist */
  }
}
