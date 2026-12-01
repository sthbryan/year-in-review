// What a share card says, decided without a canvas so it can be tested. The
// painter draws this; nothing here knows about pixels.
import type { Review } from '../api';
import type { Lang } from '../i18n';
import { agg, monthPRs, monthTotals, projects, yearPRs, yearTotals } from './aggregate';
import { big, fmt, mName, shortDate } from './format';
import { repoLabel } from './privacy';

type T = (k: string, v?: Record<string, string>) => string;

export const CARD_W = 1200;
export const CARD_H = 630;

export interface CardStat { label: string; value: string; tone?: 'pos' | 'neg' }
export interface CardNote { label: string; value: string }
export interface CardModel {
  eyebrow: string;
  year: string;
  story: string;
  stats: CardStat[];
  /** 53 weeks of 7 days; a level 0–4, or -1 for a day outside the year. */
  weeks: number[][];
  notes: CardNote[];
  footer: string;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function cardFilename(rv: Review, year: number): string {
  const name = rv.login && rv.login !== rv.org ? `${rv.login}-${rv.org}` : rv.org || rv.login;
  return `yir-${year}-${slug(name) || 'year'}.png`;
}

/** Same buckets as the on-page heatmap, so the card and the report agree. */
function weeks(rv: Review, year: number): number[][] {
  const dc = rv.dayCommits || {};
  const prsDay: Record<string, number> = {};
  for (const p of yearPRs(rv, year)) {
    const k = p.createdAt.slice(0, 10);
    prsDay[k] = (prsDay[k] || 0) + 1;
  }
  const totals: Record<string, number> = {};
  for (const k of new Set([...Object.keys(prsDay), ...Object.keys(dc)])) totals[k] = (prsDay[k] || 0) + (dc[k] || 0);
  const max = Math.max(1, ...Object.values(totals));
  const start = new Date(Date.UTC(year, 0, 1));
  start.setUTCDate(1 - start.getUTCDay());
  const out: number[][] = [];
  for (let w = 0; w < 53; w++) {
    const week: number[] = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getTime() + (w * 7 + d) * 864e5);
      if (dt.getUTCFullYear() !== year) { week.push(-1); continue; }
      const n = totals[dt.toISOString().slice(0, 10)] || 0;
      week.push(n === 0 ? 0 : n <= max * 0.1 ? 1 : n <= max * 0.3 ? 2 : n <= max * 0.6 ? 3 : 4);
    }
    out.push(week);
  }
  return out;
}

export function cardModel(rv: Review, year: number, lang: Lang, t: T): CardModel {
  const prs = yearPRs(rv, year), a = agg(prs), tt = yearTotals(rv, year);
  const months = [...Array(12)].map((_, m) => ({ m, a: agg(monthPRs(rv, year, m)), t: monthTotals(rv, year, m) }));
  const projs = projects(prs, rv.commitRepos);
  const top = projs[0];
  const busiest = months.reduce((b, x) => (x.t.total > b.t.total ? x : b), months[0]);
  const biggest = prs.reduce(
    (b, p) => ((p.additions + p.deletions) > (b ? b.additions + b.deletions : -1) ? p : b),
    null as (typeof prs)[number] | null,
  );
  const story = t('story', {
    prs: fmt(a.total, lang), projects: fmt(projs.length, lang), merged: `${Math.round((a.merged / Math.max(a.total, 1)) * 100)}%`,
    commits: fmt(tt.commits, lang), reviews: fmt(tt.reviews, lang),
  }).replace(/<[^>]+>/g, '');

  const notes: CardNote[] = [
    { label: t('busiest'), value: mName(busiest.m, lang) },
    // The card is the thing that gets posted: a private repo is not named on it.
    { label: t('mainProject'), value: top ? repoLabel(top.repo.split('/')[1], top.private, true, t('privateProject')) : '—' },
    { label: t('biggestPR'), value: biggest ? `#${biggest.number}` : '—' },
  ];

  return {
    eyebrow: `Year in Review · ${rv.org}`.toUpperCase(),
    year: String(year),
    story,
    stats: [
      { label: t('contribsW'), value: fmt(tt.total, lang) },
      { label: t('prsH'), value: fmt(a.total, lang) },
      { label: t('statusMerged'), value: fmt(a.merged, lang) },
      { label: t('linesAdded'), value: '+' + big(a.add, lang), tone: 'pos' },
      { label: t('linesRemoved'), value: '−' + big(a.del, lang), tone: 'neg' },
      { label: t('commitsW'), value: fmt(tt.commits, lang) },
    ],
    weeks: weeks(rv, year),
    notes,
    footer: `@${rv.login} · ${shortDate(rv.fetchedAt, lang)}`,
  };
}
