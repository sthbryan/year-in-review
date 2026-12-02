// Stacked bars: mono frame, dot field, one peak annotation.
import type { JSX } from 'preact';
import { fmt } from '../../lib/format';
import type { Bucket, Seg } from './types';
import { axis, DotField, DitherFill, GRID, INK, MUTED, MONO, PeakMark } from './marks';
import { useWidth } from './useWidth';

export function Bars({ buckets, segs, t, label, fill = 0.6, maxBar = 44, dither = {}, id, values = 'all', w = 600, h = 260 }: {
  buckets: Bucket[]; segs: Seg[]; t: (k: string, v?: Record<string, string>) => string;
  label: string; fill?: number; maxBar?: number;
  /** density per seg key; 1 (or absent) keeps the series solid */
  dither?: Record<string, number>; id: string;
  /** label every bar, only the peak, or none */
  values?: 'all' | 'peak' | 'none';
  /** the width the chart is drawn at, so labels keep their size */
  w?: number; h?: number;
}): JSX.Element {
  const pat = (k: string) => `dither-${id}-${k}`;
  const fillOf = (s: Seg) => (dither[s.key] != null && dither[s.key] < 1 ? `url(#${pat(s.key)})` : s.color);
  const [ref, W] = useWidth(w);
  const H = h, pl = 34, pr = 6, pt = values === 'peak' ? 32 : 24, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const totals = buckets.map((b) => segs.reduce((s, g) => s + (b.vals[g.key] || 0), 0));
  const peakAt = totals.indexOf(Math.max(...totals));
  const { marks, top } = axis(Math.max(1, ...totals));
  const slot = iw / buckets.length, bw = Math.min(slot * fill, maxBar);
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <DotField id={`dots-${id}`} />
        {segs.filter((s) => dither[s.key] != null && dither[s.key] < 1)
          .map((s) => <DitherFill key={s.key} id={pat(s.key)} color={s.color} density={dither[s.key]} />)}
      </defs>
      <rect x={pl} y={pt - 8} width={iw} height={ih + 8} fill={`url(#dots-${id})`} />
      {marks.map((tk) => {
        const y = pt + ih - (tk / top) * ih;
        return (<g key={tk}>
          <line x1={pl} x2={W - pr} y1={y} y2={y} stroke={GRID} stroke-width="1" stroke-dasharray={tk ? '2 4' : undefined} />
          {values === 'all' ? null
            : <text x={pl - 8} y={y + 3} text-anchor="end" font-family={MONO} font-size="11" fill={MUTED}>{tk}</text>}
        </g>);
      })}
      {/* The baseline closes the frame: the dots alone left the bars floating. */}
      <line x1={pl} x2={W - pr} y1={pt + ih} y2={pt + ih} stroke={INK} stroke-width="1" stroke-opacity=".45" />
      {buckets.map((b, i) => {
        const cx = pl + i * slot + slot / 2, x = cx - bw / 2;
        // Only the top of a stack gets the rounded cap; the seams stay square.
        const cap = [...segs].reverse().find((s) => (b.vals[s.key] || 0) > 0)?.key;
        let y = pt + ih;
        const bars = segs.map((s) => {
          const c = b.vals[s.key] || 0;
          if (!c) return null;
          const bh = (c / top) * ih; y -= bh;
          return <rect key={s.key} class="bar" style={{ '--d': `${i * 28}ms` }} x={x} y={y} width={bw} height={bh} rx={s.key === cap ? 3 : 0} fill={fillOf(s)}
            data-tip={`${b.tip || b.label}\n${t(s.name)}: ${fmt(c, 'en')}`} />;
        });
        const yTop = pt + ih - (totals[i] / top) * ih;
        return (
          <g key={i} class={b.go ? 'clickable' : undefined} data-go={b.go} tabindex={b.go ? 0 : undefined} role={b.go ? 'button' : undefined} aria-label={b.go ? (b.tip || b.label) : undefined}>
            <rect class="hit" x={pl + i * slot} y={pt - 12} width={slot} height={ih + 12} fill="transparent" data-tip={b.tip || b.label} />
            {bars}
            {totals[i] && values === 'all'
              ? <text x={cx} y={yTop - 6} text-anchor="middle" font-family={MONO} font-size="10.5" fill="var(--ink2)">{fmt(totals[i], 'en')}</text>
              : null}
            {totals[i] && values === 'peak' && i === peakAt
              ? <PeakMark cx={cx} top={yTop} pt={pt} right={W - pr} text={`${t('peak').toUpperCase()} · ${buckets[peakAt].label} ${fmt(totals[i], 'en')}`} />
              : null}
            {b.label ? <text x={cx} y={H - 8} text-anchor="middle" font-family={MONO} font-size="10.5" fill={MUTED}>{b.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}
