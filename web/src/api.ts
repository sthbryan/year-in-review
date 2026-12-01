// HTTP client for the Go binary's /api/*. The organization is always explicit:
// the server has no default, so every read names the org it belongs to.
export interface PR {
  number: number; title: string; state: string; isDraft: boolean;
  createdAt: string; mergedAt: string | null; closedAt: string | null;
  additions: number; deletions: number; changedFiles: number; url: string;
  repository: { nameWithOwner: string };
}
export interface MonthContrib { commits: number; issues: number; prs: number; reviews: number }
export interface RepoCount { repo: string; count: number }
export interface Review {
  login: string; org: string; year: number; fetchedAt: string; cached: boolean;
  prs: PR[]; contrib: MonthContrib[]; commitRepos: RepoCount[][];
  dayCommits: Record<string, number>;
}
export interface Meta {
  login: string; orgs: string[]; years: number[]; orgsError?: string;
}
export interface Progress { phase: string; done: number; total: number; detail: string }

export async function fetchMeta(): Promise<Meta> {
  const r = await fetch('/api/meta');
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j as Meta;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reads a year; while the server answers 202, reports progress and retries. */
export async function loadReview(
  org: string, year: number, refresh: boolean, onProgress?: (p: Progress) => void,
): Promise<Review> {
  const base = `/api/review?org=${encodeURIComponent(org)}&year=${year}`;
  let url = refresh ? `${base}&refresh=1` : base;
  for (;;) {
    const r = await fetch(url);
    const j = await r.json();
    if (r.status === 200) return j as Review;
    if (r.status === 202) {
      onProgress?.(j.progress as Progress);
      await sleep(700);
      url = base;
      continue;
    }
    throw new Error(j.error || `HTTP ${r.status}`);
  }
}
