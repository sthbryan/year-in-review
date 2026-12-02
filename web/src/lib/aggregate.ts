// Pure aggregations over a year's PRs. No DOM: testable with vitest.
import type { PR, Review, RepoCount } from '../api';

export type Status = 'merged' | 'open' | 'draft' | 'closed';
export const STATUSES: Status[] = ['merged', 'open', 'draft', 'closed'];
export const SCOLOR: Record<Status, string> = { merged: 'var(--chart)', open: 'var(--chart-soft)', draft: 'var(--chart-draft)', closed: 'var(--negative)' };
export const STATUS_KEY: Record<Status, string> = { merged: 'statusMerged', open: 'statusOpen', draft: 'statusDraft', closed: 'statusClosed' };

export function status(p: PR): Status {
  if (p.mergedAt) return 'merged';
  if (p.state === 'OPEN') return p.isDraft ? 'draft' : 'open';
  return 'closed';
}
export const monthOf = (p: PR) => +p.createdAt.slice(5, 7) - 1;
export const dayOf = (p: PR) => +p.createdAt.slice(8, 10);
export const weekIdx = (d: number) => Math.min(Math.floor((d - 1) / 7), 4);
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export const numWeeks = (y: number, m: number) => Math.ceil(daysIn(y, m) / 7);
export function weekLabel(y: number, m: number, w: number) {
  const a = w * 7 + 1;
  return `${a}–${Math.min(a + 6, daysIn(y, m))}`;
}

export interface Agg {
  total: number; merged: number; open: number; draft: number; closed: number;
  add: number; del: number; files: number; repos: number; medianH: number | null;
}

function median(a: number[]): number | null {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
}

export function agg(prs: PR[]): Agg {
  const r: Agg = { total: 0, merged: 0, open: 0, draft: 0, closed: 0, add: 0, del: 0, files: 0, repos: 0, medianH: null };
  const repos = new Set<string>();
  const hours: number[] = [];
  for (const p of prs) {
    r.total++; r[status(p)]++;
    r.add += p.additions; r.del += p.deletions; r.files += p.changedFiles;
    repos.add(p.repository.nameWithOwner);
    if (p.mergedAt) hours.push((new Date(p.mergedAt).getTime() - new Date(p.createdAt).getTime()) / 3.6e6);
  }
  r.repos = repos.size; r.medianH = median(hours);
  return r;
}

export const yearPRs = (data: Review, year: number) => data.prs.filter((p) => +p.createdAt.slice(0, 4) === year);
export const monthPRs = (data: Review, year: number, m: number) => yearPRs(data, year).filter((p) => monthOf(p) === m);
export const weekPRs = (data: Review, year: number, m: number, w: number) => monthPRs(data, year, m).filter((p) => weekIdx(dayOf(p)) === w);

export interface MonthTotals { prs: number; commits: number; reviews: number; issues: number; total: number }
export function monthTotals(data: Review, year: number, m: number): MonthTotals {
  const c = data.contrib[m] || { commits: 0, issues: 0, prs: 0, reviews: 0 };
  const prs = monthPRs(data, year, m).length;
  return { prs, commits: c.commits, reviews: c.reviews, issues: c.issues, total: prs + c.commits + c.reviews + c.issues };
}
export function yearTotals(data: Review, year: number) {
  const acc = { prs: 0, commits: 0, reviews: 0, issues: 0, total: 0 };
  for (let m = 0; m < 12; m++) {
    const x = monthTotals(data, year, m);
    acc.prs += x.prs; acc.commits += x.commits; acc.reviews += x.reviews; acc.issues += x.issues; acc.total += x.total;
  }
  return acc;
}

export interface Project { repo: string; prs: number; commits: number; add: number; del: number; merged: number; private: boolean }
export function projects(prs: PR[], commitLists: RepoCount[][]): Project[] {
  const map = new Map<string, Project>();
  const get = (r: string) => {
    let x = map.get(r);
    if (!x) { x = { repo: r, prs: 0, commits: 0, add: 0, del: 0, merged: 0, private: false }; map.set(r, x); }
    return x;
  };
  for (const p of prs) {
    const x = get(p.repository.nameWithOwner);
    x.prs++; x.add += p.additions; x.del += p.deletions;
    if (p.mergedAt) x.merged++;
    if (p.repository.isPrivate) x.private = true;
  }
  // A repo can arrive through commits only: either source may know it is private.
  for (const list of commitLists) for (const rc of list || []) {
    const x = get(rc.repo);
    x.commits += rc.count;
    if (rc.private) x.private = true;
  }
  return [...map.values()].sort((a, b) => (b.prs + b.commits) - (a.prs + a.commits));
}

/**
 * The month a project's row should open. The filter it lands on is the PR
 * table, so the month where that repo opened the most PRs is the useful one,
 * even when its commits peak elsewhere; a repo with no PRs at all still opens
 * the month where it committed the most. Null when nothing can be dated.
 */
export function busiestMonth(data: Review, year: number, repo: string): number | null {
  const prs = Array.from({ length: 12 }, () => 0);
  const commits = Array.from({ length: 12 }, () => 0);
  for (const p of yearPRs(data, year)) {
    if (p.repository.nameWithOwner === repo) prs[monthOf(p)]++;
  }
  for (const [m, list] of (data.commitRepos || []).entries()) {
    for (const rc of list || []) if (rc.repo === repo) commits[m] += rc.count;
  }
  const peak = (score: number[]) => {
    let best: number | null = null, top = 0;
    for (let m = 0; m < 12; m++) if (score[m] > top) { top = score[m]; best = m; }
    return best;
  };
  return peak(prs) ?? peak(commits);
}

/** Global 0..1 progress from the current phase (for the loader). */
export function overall(p: { phase: string; done: number; total: number }) {
  const f = p.total ? p.done / p.total : 0;
  if (p.phase === 'prs') return f * 0.4;
  if (p.phase === 'counts') return 0.4 + f * 0.2;
  if (p.phase === 'commits') return 0.6 + f * 0.4;
  return 1;
}
