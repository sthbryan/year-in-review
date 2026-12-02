import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { ChevronRight } from 'lucide-preact';
import type { Review } from '../../api';
import { useScrollX } from '../../app/useScrollX';
import { yearPRs } from '../../lib/aggregate';
import { dayLabel, fmt, mName } from '../../lib/format';
import { activityByDay } from '../../lib/rhythm';
import type { Lang } from '../../i18n';

const LEVELS = [0, 1, 2, 3, 4];

export function Heatmap({ data, year, lang, t, onGo }: {
  data: Review; year: number; lang: Lang; t: (k: string, v?: Record<string, string>) => string;
  onGo: (path: string) => void;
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
  // A finger reads a day in two taps; the square it showed stays marked until
  // the reader moves on, so the second tap is not a guess.
  const [open, setOpen] = useState<string | null>(null);
  const touch = useRef(false);

  const tap = (key: string, month: number, cell: Element) => {
    const go = `${year}/${month + 1}`;
    const tip = document.getElementById('tip');
    // A mouse already read the day on hover, so its click is the month. A
    // finger has no second channel: the first tap shows the day, the second
    // opens the month that day belongs to.
    if (!tip || !touch.current) { onGo(go); return; }
    if (open === key) {
      tip.classList.remove('on');
      tip.textContent = '';
      setOpen(null);
      onGo(go);
      return;
    }
    tip.textContent = `${cell.getAttribute('data-tip') || ''}\n${t('heatOpen', { month: mName(month, lang) })}`;
    tip.classList.add('on');
    // Above the square, or below it when the square sits near the top.
    const r = cell.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    const above = r.top - h - 10;
    const y = above >= 8 ? above : Math.min(r.bottom + 10, window.innerHeight - h - 8);
    tip.style.transform = `translate(${x}px,${y}px)`;
    setOpen(key);
  };

  // The detail is anchored to a square, so it goes when the reader taps
  // elsewhere or moves the page under it.
  useEffect(() => {
    if (!open) return;
    const tip = document.getElementById('tip');
    const away = (e: Event) => {
      if (e.type === 'pointerdown' && (e.target as Element).closest?.('.heat')) return;
      tip?.classList.remove('on');
      if (tip) tip.textContent = '';
      setOpen(null);
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('scroll', away, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('scroll', away, true);
    };
  }, [open]);

  const cells: JSX.Element[] = [];
  for (let w = 0; w < 53; w++) for (let d = 0; d < 7; d++) {
    const dt = new Date(start.getTime() + (w * 7 + d) * 864e5);
    if (dt.getUTCFullYear() !== year) { cells.push(<i key={`${w}-${d}`} class="blank"></i>); continue; }
    const key = dt.toISOString().slice(0, 10), n = totals[key] || 0, pr = prsDay[key] || 0, cm = dc[key] || 0;
    const lvl = n === 0 ? 0 : n <= max * 0.1 ? 1 : n <= max * 0.3 ? 2 : n <= max * 0.6 ? 3 : 4;
    const titles = (byDay[key] || []).slice(0, 3).map((x) => '\n· ' + x).join('');
    const tipText = n ? t('heatTip', { date: dayLabel(key, lang), commits: fmt(cm, lang), prs: fmt(pr, lang), list: titles }) : t('heatNone', { date: dayLabel(key, lang) });
    cells.push(<i key={key} data-l={lvl} data-tip={tipText} tabindex={0} role="button" aria-label={tipText.split('\n')[0]}
      onPointerDown={(e) => { touch.current = e.pointerType === 'touch'; }}
      onClick={(e) => tap(key, dt.getUTCMonth(), e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onGo(`${year}/${dt.getUTCMonth() + 1}`);
      }}></i>);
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
