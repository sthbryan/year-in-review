// Months as small multiples: twelve tiles, one shape each, one scale for all
// of them. No y axis and no ticks — every tile carries its own number, so the
// eye compares silhouettes instead of reading positions against a grid.
import type { JSX } from 'preact';
import type { Seg } from './types';
import { fmt } from '../../lib/format';

export interface MonthTileWeek { label: string; vals: Record<string, number>; tip: string }
export interface MonthTile {
  m: number; name: string;
  /** pull requests, the sum of the weeks below */
  prs: number;
  /** every contribution that month, for the quiet line under the marks */
  contribs: number;
  go: string;
  weeks: MonthTileWeek[];
}

export function MonthTiles({ tiles, segs, max, lang, t, onGo }: {
  tiles: MonthTile[]; segs: Seg[];
  /** the tallest week of the year: every tile is drawn against it */
  max: number;
  lang: 'en' | 'es'; t: (k: string, v?: Record<string, string>) => string;
  onGo: (path: string) => void;
}): JSX.Element {
  const W = 150, H = 48, base = 46, top = 18;
  // Same scale in every tile, but on a square root: one 300-PR week would
  // flatten the other eleven months into a line. The order is unchanged, and
  // the exact numbers are printed, so nothing is hidden — only the distance.
  const scale = (v: number) => (Math.sqrt(v) / Math.sqrt(max)) * (base - top);
  return (
    <div class="mtiles">
      {tiles.map((tile, i) => {
        const slot = W / tile.weeks.length;
        const bw = Math.min(slot * 0.66, 16);
        const totals = tile.weeks.map((w) => segs.reduce((s, g) => s + (w.vals[g.key] || 0), 0));
        const peak = totals.indexOf(Math.max(...totals));
        return (
          <button key={tile.m} type="button" class={`mt${tile.contribs ? '' : ' empty'}`}
            style={{ '--d': `${i * 30}ms` }} onClick={() => onGo(tile.go)}
            aria-label={`${tile.name} · ${fmt(tile.prs, lang)} ${t('prWord')} · ${fmt(tile.contribs, lang)} ${t('contributionsWord')}`}>
            <span class="mth">
              <span class="mtn">{tile.name}</span>
              <span class="mtv">{fmt(tile.prs, lang)}</span>
            </span>
            <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              <line x1="0" x2={W} y1={base} y2={base} stroke="var(--text)" stroke-opacity=".3" />
              {tile.weeks.map((w, j) => {
                const x = j * slot + (slot - bw) / 2;
                const cap = [...segs].reverse().find((s) => (w.vals[s.key] || 0) > 0)?.key;
                const weekTotal = segs.reduce((s, g) => s + (w.vals[g.key] || 0), 0);
                const weekHeight = weekTotal ? scale(weekTotal) : 0;
                let y = base;
                const stack = segs.map((s) => {
                  const c = w.vals[s.key] || 0;
                  if (!c) return null;
                  const h = (c / weekTotal) * weekHeight;
                  y -= h;
                  return <rect key={s.key} x={x} y={y} width={bw} height={h} rx={s.key === cap ? 2 : 0} fill={s.color} />;
                });
                return (
                  <g key={j}>
                    <rect x={j * slot} y="0" width={slot} height={H} fill="transparent" data-tip={w.tip} />
                    {stack}
                  </g>
                );
              })}
              {totals[peak] ? (
                <text x={peak * slot + slot / 2} y={Math.max(8, base - scale(totals[peak]) - 4)}
                  text-anchor="middle" font-family="var(--mono)" font-size="9.5" fill="var(--ink2)" aria-hidden="true">
                  {fmt(totals[peak], lang)}
                </text>
              ) : null}
            </svg>
            <span class="mts">{fmt(tile.contribs, lang)} {t(tile.contribs === 1 ? 'contributionsOne' : 'contributionsWord')}</span>
          </button>
        );
      })}
    </div>
  );
}
