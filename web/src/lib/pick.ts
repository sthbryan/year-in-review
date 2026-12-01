// Pure helpers for the org picker and its persisted choice. No DOM access, so
// they can be tested with vitest.
export interface OrgChoice { name: string; account: boolean }

/** Merges the user's own account with the org list and filters by query. */
export function choices(login: string, orgs: string[], query: string): OrgChoice[] {
  const all: OrgChoice[] = [
    ...(login ? [{ name: login, account: true }] : []),
    ...orgs.filter((o) => o !== login).map((name) => ({ name, account: false })),
  ];
  const q = query.trim().toLowerCase();
  if (!q) return all;
  return all.filter((x) => x.name.toLowerCase().includes(q));
}

/** The persisted org, or null when nothing (or something unreadable) is stored. */
export function readOrg(get: (k: string) => string | null): string | null {
  try {
    const v = get('yir-org');
    return v && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}
