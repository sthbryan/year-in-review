import type { JSX } from 'preact';
import type { Review } from '../../api';
import type { Lang } from '../../i18n';
import { fmt, pct, shortDate } from '../../lib/format';
import { rhythm } from '../../lib/rhythm';
import { Bars } from '../charts/Bars';
import { Pace } from '../charts/Pace';

// Streaks and the shape of the year, computed from the day map the payload
// already carries. No second read of GitHub: four facts, the weekday
// distribution and the pace of the year are all one pass over dayCommits.
export function Rhythm({ data, year, lang, t }: {
  data: Review; year: number; lang: Lang;
  t: (k: string, v?: Record<string, string>) => string;
}): JSX.Element | null {
  const r = rhythm(data, year);
  if (!r.activeDays || !r.longest) return null;
  // The weekday ledger is about commits; with none in the year there is no
  // weekday to crown, even when PRs keep the streak alive.
  const commits = r.byMonth.reduce((s, n) => s + n, 0);
  const span = (n: number) => t(n === 1 ? 'streakOne' : 'streakDays', { n: fmt(n, lang) });
  const buckets = r.byWeekday.map((n, i) => ({
    label: t(`wd${i}`),
    vals: { commits: n },
    tip: `${t(`wd${i}`)}\n${fmt(n, lang)} ${t('commitsW').toLowerCase()}`,
  }));
  return (
    <section>
      <div class="sec rise" style={{ '--d': '600ms' }}>
        <h2>{t('rhythm')}</h2><span class="hint">{t('rhythmHint')}</span>
      </div>
      <div class="card rh rise" style={{ '--d': '640ms' }}>
        <div class="rh-fact">
          <span class="k">{t('longestStreak')}</span>
          <span class="t">{span(r.longest.days)}</span>
          <span class="s">{shortDate(r.longest.from, lang)} → {shortDate(r.longest.to, lang)}</span>
        </div>
        <div class="rh-fact">
          <span class="k">{t('activeDays')}</span>
          <span class="t">{fmt(r.activeDays, lang)}</span>
          <span class="s">{t('activeSub', { n: pct(r.activeDays / r.yearDays) })}</span>
        </div>
        <div class="rh-fact">
          <span class="k">{t('busiestWeekday')}</span>
          <span class="t">{commits ? t(`wd${r.busiest}`) : '—'}</span>
          <span class="s">{commits ? t('weekdaySub', { n: fmt(r.byWeekday[r.busiest], lang) }) : ''}</span>
        </div>
        <div class="rh-fact">
          <span class="k">{t('longestGap')}</span>
          <span class="t">{r.longestGap ? span(r.longestGap.days) : '—'}</span>
          <span class="s">{r.longestGap ? `${shortDate(r.longestGap.from, lang)} → ${shortDate(r.longestGap.to, lang)}` : ''}</span>
        </div>
      </div>
      <div class="grid2" style={{ marginTop: '12px' }}>
        <div class="card rise" style={{ '--d': '680ms' }}>
          <h3>{t('weekdayChart')}</h3>
          <Bars id="weekday" buckets={buckets} segs={[{ key: 'commits', name: 'commitsW', color: 'var(--chart)' }]}
            t={t} label={t('weekdayChart')} values="all" maxBar={40} w={520} h={236} />
        </div>
        <div class="card rise" style={{ '--d': '720ms' }}>
          <h3>{t('pace')}</h3>
          <Pace values={r.byMonth} t={t} lang={lang} label={t('pace')} w={520} h={236} />
        </div>
      </div>
    </section>
  );
}
