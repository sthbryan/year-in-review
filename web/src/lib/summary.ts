// The year as a file: the report's numbers in Markdown, ready for a README, a
// post or a message. Pure string building — no DOM, so it is testable.
import type { Review } from '../api';
import type { Lang } from '../i18n';
import { agg, monthPRs, monthTotals, projects, yearPRs, yearTotals } from './aggregate';
import { big, fmt, mName, pct, shortDate } from './format';
import { repoLabel } from './privacy';
import { rhythm } from './rhythm';

type T = (k: string, v?: Record<string, string>) => string;

// A cell may not carry a pipe or a newline: either one breaks the table.
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim();

// The card's rule, applied to the file: a private repository is not named in
// something the user is about to hand over.
const name = (repo: string, isPrivate: boolean | undefined, t: T) => repoLabel(repo, isPrivate, true, t('privateProject'));

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** yir-2025-acme.md, or yir-2025-login-org.md when the org is not the login. */
export function summaryFilename(rv: Review, year: number): string {
  const name = rv.login && rv.login !== rv.org ? `${rv.login}-${rv.org}` : rv.org || rv.login;
  return `yir-${year}-${slug(name) || 'year'}.md`;
}

/** Markdown summary of one year inside one organization. */
export function summary(rv: Review, year: number, lang: Lang, t: T): string {
  const prs = yearPRs(rv, year), a = agg(prs), tt = yearTotals(rv, year);
  const months = [...Array(12)].map((_, m) => ({ m, a: agg(monthPRs(rv, year, m)), t: monthTotals(rv, year, m) }));
  const projs = projects(prs, rv.commitRepos);
  const top = projs[0];
  const busiest = months.reduce((b, x) => (x.t.total > b.t.total ? x : b), months[0]);
  const biggest = prs.reduce(
    (b, p) => ((p.additions + p.deletions) > (b ? b.additions + b.deletions : -1) ? p : b),
    null as (typeof prs)[number] | null,
  );
  const r = rhythm(rv, year);
  const out: string[] = [];

  out.push(`# ${year} — @${rv.login} · ${rv.org}`, '');
  out.push([
    `${fmt(tt.total, lang)} ${t('contributionsWord')}`,
    `${fmt(a.total, lang)} ${t('prsH').toLowerCase()}`,
    `${fmt(a.merged, lang)} ${t('statusMerged').toLowerCase()}`,
    `+${big(a.add, lang)} / −${big(a.del, lang)} ${t('lines')}`,
    `${fmt(tt.commits, lang)} ${t('commitsW').toLowerCase()}`,
  ].join(' · '), '');

  out.push(`## ${t('months')}`, '');
  out.push(`| ${t('months')} | ${t('contribsW')} | ${t('prsH')} | ${t('commitsW')} | ${t('reviewsW')} | + | − |`);
  out.push('|---|--:|--:|--:|--:|--:|--:|');
  for (const x of months) {
    out.push(`| ${mName(x.m, lang)} | ${fmt(x.t.total, lang)} | ${fmt(x.a.total, lang)} | `
      + `${fmt(x.t.commits, lang)} | ${fmt(x.t.reviews, lang)} | ${fmt(x.a.add, lang)} | ${fmt(x.a.del, lang)} |`);
  }
  out.push('');

  out.push(`## ${t('highlights')}`, '');
  out.push(`- **${t('busiest')}** — ${mName(busiest.m, lang)}: ${fmt(busiest.t.total, lang)} `
    + `${t('contributionsWord')}, ${fmt(busiest.a.total, lang)} ${t('prWord')}`);
  if (top) {
    out.push(`- **${t('mainProject')}** — ${name(top.repo, top.private, t)}: ${fmt(top.prs, lang)} ${t('prWord')}, `
      + `${fmt(top.commits, lang)} ${t('commitsW').toLowerCase()}`);
  }
  if (biggest) {
    // Its title and its URL both spell the repo out, so a private one keeps only the number.
    const ref = biggest.repository.isPrivate
      ? `#${biggest.number}`
      : `[#${biggest.number} ${cell(biggest.title)}](${biggest.url})`;
    out.push(`- **${t('biggestPR')}** — ${ref}: `
      + `+${fmt(biggest.additions, lang)} −${fmt(biggest.deletions, lang)}`);
  }
  out.push('');

  if (projs.length) {
    out.push(`## ${t('projects')}`, '');
    out.push(`| ${t('projects')} | ${t('prsH')} | ${t('commitsW')} | + | − |`);
    out.push('|---|--:|--:|--:|--:|');
    for (const x of projs) {
      // A zero stays a zero: "+0 / −0" reads like a bug, not like a quiet repo.
      out.push(`| ${cell(name(x.repo, x.private, t))} | ${fmt(x.prs, lang)} | ${fmt(x.commits, lang)} | `
        + `${x.add ? '+' + big(x.add, lang) : '0'} | ${x.del ? '−' + big(x.del, lang) : '0'} |`);
    }
    out.push('');
  }

  // The file carries the same three facts the Rhythm section prints, from the
  // same pass over dayCommits, so the two can never disagree.
  if (r.longest && r.activeDays) {
    const span = t(r.longest.days === 1 ? 'streakOne' : 'streakDays', { n: fmt(r.longest.days, lang) });
    // The weekday line is about commits; a year with PRs but no commits has
    // no weekday to crown.
    const commits = r.byMonth.reduce((s, n) => s + n, 0);
    out.push(`## ${t('rhythm')}`, '');
    // The file says what a day counts, like the section hint on the page.
    out.push(`_${t('rhythmHint')}_`, '');
    out.push(`- **${t('longestStreak')}** — ${span}: `
      + `${shortDate(r.longest.from, lang)} → ${shortDate(r.longest.to, lang)}`);
    out.push(`- **${t('activeDays')}** — ${fmt(r.activeDays, lang)}, `
      + `${t('activeSub', { n: pct(r.activeDays / r.yearDays) })}`);
    if (commits) {
      out.push(`- **${t('busiestWeekday')}** — ${t(`wd${r.busiest}`)}, `
        + `${t('weekdaySub', { n: fmt(r.byWeekday[r.busiest], lang) })}`);
    }
    out.push('');
  }

  out.push(`_Year in Review · ${rv.org} · ${shortDate(rv.fetchedAt, lang)}_`, '');
  return out.join('\n');
}
