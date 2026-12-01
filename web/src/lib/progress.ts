// Reading a year happens in stages whose sizes are known up front: 12 months of
// PR searches, 24 review/issue counts, one repository listing, then one request
// per repo. Progress is weighted by those stages and clamped so it can never run
// backwards — the old loader showed 37% and then 0%.

export interface ProgressLike { phase: string; done: number; total: number; detail: string }

/** Stages in the order the server runs them. */
export const STAGES = ['prs', 'counts', 'repos', 'commits'] as const;
export type Stage = (typeof STAGES)[number];

/** Share of the whole read each stage takes. Commits dominate: one call per repo. */
const WEIGHT: Record<Stage, number> = { prs: 0.4, counts: 0.2, repos: 0.05, commits: 0.35 };

function fraction(p: ProgressLike): number {
  if (!p.total || p.total <= 0) return 0;
  return Math.min(1, Math.max(0, p.done / p.total));
}

/** 0..1 completion for the current stage, ignoring earlier stages. */
export function stageProgress(p: ProgressLike): number {
  return fraction(p);
}

/** 0..1 across the whole read. Unknown phases count as finished. */
export function overall(p: ProgressLike): number {
  let acc = 0;
  for (const s of STAGES) {
    if (s === p.phase) return Math.min(1, acc + WEIGHT[s] * fraction(p));
    acc += WEIGHT[s];
  }
  return 1;
}

/** Never let the reported number go down (stage changes reset done to 0). */
export function monotonic(prev: number, next: number): number {
  return next > prev ? next : prev;
}

/** "0:07", "1:42", "12:05" */
export function elapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
