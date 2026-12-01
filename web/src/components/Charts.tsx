// SVG charts: stacked and diverging bars (lines +/-). No dependencies.
// Secondary series are filled with an ordered-dither pattern instead of a flat
// colour, so a stack reads as printed ink rather than four solid rectangles.
// The frame stays quiet — a dot field, dashed hairlines, mono micro-labels —
// and one annotation carries the story: the peak, marked with a rule and a
// value. Everything else is a hover away, because a number on every bar turns
// a chart into a table.
//
// The viewBox is sized to the width the chart is actually drawn at, so a 9.5px
// label stays 9.5px instead of shrinking with a 600-unit canvas.
import type { JSX } from 'preact';
import { fmt, fmtK } from '../lib/format';
import { BAYER8 } from '../lib/dither';

export interface Seg { key: string; name: string; color: string }
export interface Bucket { label: string; go?: string; vals: Record<string, number>; tip?: string }

const INK = '#0a0a0a';
const MUTED = '#8a8a86';
const GRID = '#e4e3df';
const MONO = 'var(--mono)';

/** One 8x8 Bayer tile: a faint tint of the colour plus its inked cells. */
function DitherFill({ id, color, density }: { id: string; color: string; density: number }): JSX.Element {
  const cells: JSX.Element[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (density > BAYER8[y][x]) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={color} />);
    }
  }
  return (
    <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="translate(.5 .5)">
      <rect width="8" height="8" fill={color} opacity={0.26} />
      {cells}
    </pattern>
  );
}

/** The paper the chart is printed on: 1px dots, lighter than any data ink. */
function DotField({ id }: { id: string }): JSX.Element {
  return (
    <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r=".6" fill="#eceae6" />
    </pattern>
  );
}

/** Axis steps people can read: 1, 2 or 5 times a power of ten. */
function axis(max: number): { marks: number[]; top: number } {
  const raw = max / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const marks: number[] = [];
  for (let v = 0; v <= top; v += step) marks.push(v);
  return { marks, top };
}

/** Vertical rule from the tallest bar to a mono callout at the top. */
function PeakMark({ cx, top, pt, right, text }: {
  cx: number; top: number; pt: number; right: number; text: string;
}): JSX.Element {
  const anchor = cx > right - 55 ? 'end' : cx < 55 ? 'start' : 'middle';
  const x = anchor === 'end' ? cx + 6 : anchor === 'start' ? cx - 6 : cx;
  return (
    <g aria-hidden="true">
      <rect x={cx - 1.5} y={top - 3} width="3" height="3" fill={INK} />
      <line x1={cx} x2={cx} y1={top - 5} y2={pt - 3} stroke={INK} stroke-opacity=".2" />
      <text x={x} y={pt - 7} text-anchor={anchor} font-family={MONO} font-size="10" letter-spacing=".09em" fill="#3d3d3d">{text}</text>
    </g>
  );
}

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
  const W = w, H = h, pl = 34, pr = 6, pt = values === 'peak' ? 32 : 24, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const totals = buckets.map((b) => segs.reduce((s, g) => s + (b.vals[g.key] || 0), 0));
  const peakAt = totals.indexOf(Math.max(...totals));
  const { marks, top } = axis(Math.max(1, ...totals));
  const slot = iw / buckets.length, bw = Math.min(slot * fill, maxBar);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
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
          <text x={pl - 8} y={y + 3} text-anchor="end" font-family={MONO} font-size="11" fill={MUTED}>{tk}</text>
        </g>);
      })}
      {buckets.map((b, i) => {
        const cx = pl + i * slot + slot / 2, x = cx - bw / 2;
        let y = pt + ih;
        const bars = segs.map((s) => {
          const c = b.vals[s.key] || 0;
          if (!c) return null;
          const bh = (c / top) * ih; y -= bh;
          return <rect key={s.key} class="bar" style={{ '--d': `${i * 28}ms` }} x={x} y={y} width={bw} height={bh} rx="2" fill={fillOf(s)}
            data-tip={`${b.tip || b.label}\n${t(s.name)}: ${fmt(c, 'en')}`} />;
        });
        const yTop = pt + ih - (totals[i] / top) * ih;
        return (
          <g key={i} class={b.go ? 'clickable' : undefined} data-go={b.go} tabindex={b.go ? 0 : undefined} role={b.go ? 'button' : undefined} aria-label={b.go ? (b.tip || b.label) : undefined}>
            <rect class="hit" x={pl + i * slot} y={pt - 12} width={slot} height={ih + 12} fill="transparent" data-tip={b.tip || b.label} />
            {bars}
            {totals[i] && values === 'all'
              ? <text x={cx} y={yTop - 6} text-anchor="middle" font-family={MONO} font-size="10.5" fill="#3d3d3d">{fmt(totals[i], 'en')}</text>
              : null}
            {totals[i] && values === 'peak' && i === peakAt
              ? <PeakMark cx={cx} top={yTop} pt={pt} right={W - pr} text={`${t('peak').toUpperCase()} ${fmt(totals[i], 'en')}`} />
              : null}
            {b.label ? <text x={cx} y={H - 8} text-anchor="middle" font-family={MONO} font-size="10.5" fill={MUTED}>{b.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}

export function Diverging({ buckets, t, label, id, w = 600, h = 260 }: {
  buckets: { label: string; go?: string; add: number; del: number; tip?: string }[];
  t: (k: string, v?: Record<string, string>) => string; label: string; id: string;
  w?: number; h?: number;
}): JSX.Element {
  const W = w, H = h, pl = 42, pr = 6, pt = 12, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const { top } = axis(Math.max(1, ...buckets.flatMap((b) => [b.add, b.del])));
  const mid = pt + ih / 2, half = ih / 2;
  const slot = iw / buckets.length, bw = Math.min(slot * 0.32, 26);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <DotField id={`dots-${id}`} />
        <DitherFill id={`dither-${id}-del`} color="#c4242a" density={0.72} />
      </defs>
      <rect x={pl} y={pt} width={iw} height={ih} fill={`url(#dots-${id})`} />
      {[mid - half / 2, mid + half / 2].map((y) => (
        <line key={y} x1={pl} x2={W - pr} y1={y} y2={y} stroke={GRID} stroke-width="1" stroke-dasharray="2 4" />
      ))}
      <line x1={pl} x2={W - pr} y1={mid} y2={mid} stroke={INK} stroke-width=".8" stroke-opacity=".55" />
      <text x={pl - 8} y={pt + 3} text-anchor="end" font-family={MONO} font-size="11" fill={MUTED}>+{fmtK(top)}</text>
      <text x={pl - 8} y={mid + 3} text-anchor="end" font-family={MONO} font-size="11" fill={MUTED}>0</text>
      <text x={pl - 8} y={pt + ih + 3} text-anchor="end" font-family={MONO} font-size="11" fill={MUTED}>−{fmtK(top)}</text>
      {buckets.map((b, i) => {
        const x0 = pl + i * slot, cx = x0 + slot / 2;
        const ha = (b.add / top) * half, hd = (b.del / top) * half;
        return (
          <g key={i} class={b.go ? 'clickable' : undefined} data-go={b.go} tabindex={b.go ? 0 : undefined} role={b.go ? 'button' : undefined} aria-label={b.go ? (b.tip || b.label) : undefined}>
            <rect class="hit" x={x0} y={pt} width={slot} height={ih} fill="transparent" data-tip={b.tip || b.label} />
            {ha > 0 ? <rect class="bar" style={{ '--d': `${i * 28}ms` }} x={cx - bw - 1} y={mid - ha} width={bw} height={ha} rx="2" fill={INK}
              data-tip={`${b.tip || b.label}\n+${fmt(b.add, 'en')} ${t('lines')}`} /> : null}
            {hd > 0 ? <rect class="bar" style={{ '--d': `${i * 28}ms` }} x={cx + 1} y={mid} width={bw} height={hd} rx="2" fill={`url(#dither-${id}-del)`}
              data-tip={`${b.tip || b.label}\n−${fmt(b.del, 'en')} ${t('lines')}`} /> : null}
            {b.label ? <text x={cx} y={H - 8} text-anchor="middle" font-family={MONO} font-size="10.5" fill={MUTED}>{b.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}

export const Legend = ({ segs, t, dither = {} }: {
  segs: Seg[]; t: (k: string) => string; dither?: Record<string, number>;
}) => (
  <div class="legend">{segs.map((s) => (
    <span key={s.key}>
      <i style={{ background: s.color, opacity: dither[s.key] != null && dither[s.key] < 1 ? dither[s.key] : 1 }}></i>{t(s.name)}
    </span>
  ))}</div>
);
export const LegendLines = ({ t }: { t: (k: string) => string }) => (
  <div class="legend">
    <span><i style={{ background: '#0a0a0a' }}></i>{t('linesAdded')}</span>
    <span><i style={{ background: '#c4242a' }}></i>{t('linesRemoved')}</span>
  </div>
);
