import type { JSX } from 'preact';
import { ChevronRight } from 'lucide-preact';
import type { Review } from '../../api';
import { useScrollX } from '../../app/useScrollX';
import { yearPRs } from '../../lib/aggregate';
import { dayLabel, fmt } from '../../lib/format';
import { activityByDay } from '../../lib/rhythm';
import type { Lang } from '../../i18n';

const LEVELS = [0, 1, 2, 3, 4];

export function Heatmap({ data, year, lang, t }: {
  data: Review; year: number; lang: Lang; t: (k: string, v?: Record<string, string>) => string;
}): JSX.Element {
  const prsDay: Record<string, number> = {};
  const byDay: Record<string, string[]> = {};
  for (const p of yearPRs(data, year)) {
    const k = p.createdAt.slice(0, 10);
    prsDay[k] = (prsDay[k] || 0) + 1;
    (byDay[k] ||= []).push(p.title);
  }
  const dc = data.dayCommits || {};
  // The same map the rhythm and the share card read: commits and the PRs opened.
  const totals = activityByDay(data, year);
  const max = Math.max(1, ...Object.values(totals));
  const start = new Date(Date.UTC(year, 0, 1));
  start.setUTCDate(1 - start.getUTCDay());
  // The year needs 53 columns and a phone does not: the arrow marks the side
  // where the weeks continue, and goes once the grid reaches December.
  const [wrapRef, more] = useScrollX<HTMLDivElement>();
  const cells: JSX.Element[] = [];
  for (let w = 0; w < 53; w++) for (let d = 0; d < 7; d++) {
    const dt = new Date(start.getTime() + (w * 7 + d) * 864e5);
    if (dt.getUTCFullYear() !== year) { cells.push(<i key={`${w}-${d}`} class="blank"></i>); continue; }
    const key = dt.toISOString().slice(0, 10), n = totals[key] || 0, pr = prsDay[key] || 0, cm = dc[key] || 0;
    const lvl = n === 0 ? 0 : n <= max * 0.1 ? 1 : n <= max * 0.3 ? 2 : n <= max * 0.6 ? 3 : 4;
    const titles = (byDay[key] || []).slice(0, 3).map((x) => '\n· ' + x).join('');
    const tipText = n ? t('heatTip', { date: dayLabel(key, lang), commits: fmt(cm, lang), prs: fmt(pr, lang), list: titles }) : t('heatNone', { date: dayLabel(key, lang) });
    cells.push(<i key={key} data-l={lvl} data-go={`${year}/${dt.getUTCMonth() + 1}`} data-tip={tipText} tabindex={0} role="button" aria-label={tipText.split('\n')[0]}></i>);
  }
  return (
    <div>
      <div class="heat-scroll">
        <div class="heat-wrap" ref={wrapRef}><div class="heat" role="img" aria-label={t('dayHeat')}>{cells}</div></div>
        {more ? <span class="heat-fade" aria-hidden="true"><ChevronRight size={14} strokeWidth={1.8} /></span> : null}
      </div>
      <div class="heat-legend">{t('heatLess')} {LEVELS.map((l) => <i key={l} data-l={l}></i>)} {t('heatMore')} · {t('heatMax', { n: fmt(max, lang) })}</div>
    </div>
  );
}
