// HTTP client for the Go binary's /api/*. The organization is always explicit:
// the server has no default, so every read names the org it belongs to.
export interface PR {
  number: number; title: string; state: string; isDraft: boolean;
  createdAt: string; mergedAt: string | null; closedAt: string | null;
  additions: number; deletions: number; changedFiles: number; url: string;
  repository: { nameWithOwner: string; isPrivate?: boolean };
}
export interface MonthContrib { commits: number; issues: number; prs: number; reviews: number }
export interface RepoCount { repo: string; count: number; private?: boolean }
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

/**
 * Reads a year over one SSE connection: the server pushes a `progress` frame
 * for every step it takes, then a `review` frame with the data and closes.
 * One request for the whole read instead of one every 700ms.
 */
export function streamReview(
  org: string, year: number, refresh: boolean,
  onProgress?: (p: Progress) => void, onPartial?: (rv: Review) => void, signal?: AbortSignal,
): Promise<Review> {
  return new Promise((resolve, reject) => {
    if (typeof EventSource === 'undefined') {
      reject(new Error('no EventSource'));
      return;
    }
    const q = `/api/stream?org=${encodeURIComponent(org)}&year=${year}`;
    const es = new EventSource(refresh ? `${q}&refresh=1` : q);
    let settled = false;
    const stop = () => { settled = true; es.close(); };
    const fail = (msg: string) => { if (!settled) { stop(); reject(new Error(msg)); } };

    es.addEventListener('progress', (e) => {
      if (settled) return;
      try {
        onProgress?.((JSON.parse((e as MessageEvent).data) as { progress: Progress }).progress);
      } catch { /* a bad frame is not worth failing the whole read */ }
    });
    // The aggregate arrives before the PR list: paint it right away.
    es.addEventListener('partial', (e) => {
      if (settled) return;
      try { onPartial?.(JSON.parse((e as MessageEvent).data) as Review); } catch { /* ignore */ }
    });
    es.addEventListener('review', (e) => {
      if (settled) return;
      try {
        const rv = JSON.parse((e as MessageEvent).data) as Review;
        stop();
        resolve(rv);
      } catch { fail('unreadable review frame'); }
    });
    es.addEventListener('failed', (e) => {
      let msg = 'read failed';
      try { msg = (JSON.parse((e as MessageEvent).data) as { error: string }).error || msg; } catch { /* default */ }
      fail(msg);
    });
    es.onerror = () => fail('stream closed');
    signal?.addEventListener('abort', () => fail('cancelled'), { once: true });
  });
}

/** Polling fallback: reads a year; while the server answers 202, reports progress. */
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
