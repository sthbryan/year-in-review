// What happened in one project, in two sentences. The counts come from the
// month's own rows, so the paragraph can never disagree with the table below it.
import type { PR } from '../api';
import type { Lang } from '../i18n';
import { agg, dayOf } from './aggregate';
import { big, fmt, ordinal } from './format';

type T = (k: string, v?: Record<string, string>) => string;

export function projectBrief(counts: { prs: number; commits: number }, list: PR[], lang: Lang, t: T): string {
  if (!list.length) return '';
  const a = agg(list);
  const files = list.reduce((n, p) => n + p.changedFiles, 0);
  const perDay = new Map<number, number>();
  for (const p of list) perDay.set(dayOf(p), (perDay.get(dayOf(p)) ?? 0) + 1);
  // The busiest day, and the earliest of them when two tie: a date, not a guess.
  let day = 0;
  let most = 0;
  for (const [d, n] of [...perDay].sort((x, y) => x[0] - y[0])) {
    if (n > most) { day = d; most = n; }
  }
  const out = [t('briefOne', {
    prs: fmt(list.length, lang),
    commits: fmt(counts.commits, lang),
    merged: fmt(a.merged, lang),
    add: big(a.add, lang),
    del: big(a.del, lang),
    files: fmt(files, lang),
  })];
  if (most > 1) out.push(t('briefDay', { d: ordinal(day, lang), n: fmt(most, lang) }));
  return out.join(' ');
}
