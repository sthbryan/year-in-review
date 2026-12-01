// Gráficos SVG: barras apiladas y divergentes (líneas +/-). Sin dependencias.
import type { JSX } from 'preact';
import { fmt, fmtK } from '../lib/format';

export interface Seg { key: string; name: string; color: string }
export interface Bucket { label: string; go?: string; vals: Record<string, number>; tip?: string }

function ticks(max: number) {
  const step = Math.max(1, Math.ceil(max / 4)), arr: number[] = [];
  for (let v = 0; v <= max; v += step) arr.push(v);
  if (arr[arr.length - 1] !== max && arr.length < 6) arr.push(max);
  return arr;
}

export function Bars({ buckets, segs, t, label, fill = 0.6, maxBar = 44 }: {
  buckets: Bucket[]; segs: Seg[]; t: (k: string, v?: Record<string, string>) => string;
  label: string; fill?: number; maxBar?: number;
}): JSX.Element {
  const W = 600, H = 250, pl = 34, pr = 4, pt = 22, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const totals = buckets.map((b) => segs.reduce((s, g) => s + (b.vals[g.key] || 0), 0));
  const max = Math.max(1, ...totals);
  const slot = iw / buckets.length, bw = Math.min(slot * fill, maxBar);
  const grid = ticks(max).map((tk) => {
    const y = pt + ih - (tk / max) * ih;
    return (<g key={tk}>
      <line x1={pl} x2={W - pr} y1={y} y2={y} stroke="#e6e5e1" />
      <text x={pl - 8} y={y + 4} text-anchor="end" font-size="11" fill="#6b6b6b">{tk}</text>
    </g>);
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {grid}
      {buckets.map((b, i) => {
        const cx = pl + i * slot + slot / 2, x = cx - bw / 2;
        let y = pt + ih;
        const bars = segs.map((s) => {
          const c = b.vals[s.key] || 0;
          if (!c) return null;
          const h = (c / max) * ih; y -= h;
          return <rect key={s.key} class="bar" style={{ '--d': `${i * 28}ms` }} x={x} y={y} width={bw} height={h} rx="3" fill={s.color}
            data-tip={`${b.tip || b.label}\n${t(s.name)}: ${fmt(c, 'en')}`} />;
        });
        return (
          <g key={i} class={b.go ? 'clickable' : undefined} data-go={b.go} tabindex={b.go ? 0 : undefined} role={b.go ? 'button' : undefined} aria-label={b.go ? (b.tip || b.label) : undefined}>
            <rect class="hit" x={pl + i * slot} y={pt - 12} width={slot} height={ih + 12} fill="transparent" data-tip={b.tip || b.label} />
            {bars}
            {totals[i] ? <text x={cx} y={y - 6} text-anchor="middle" font-size="12" font-weight="500" fill="#0a0a0a">{fmt(totals[i], 'en')}</text> : null}
            {b.label ? <text x={cx} y={H - 8} text-anchor="middle" font-size="11" fill="#6b6b6b">{b.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}

export function Diverging({ buckets, t, label }: {
  buckets: { label: string; go?: string; add: number; del: number; tip?: string }[];
  t: (k: string, v?: Record<string, string>) => string; label: string;
}): JSX.Element {
  const W = 600, H = 250, pl = 44, pr = 4, pt = 10, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const max = Math.max(1, ...buckets.flatMap((b) => [b.add, b.del]));
  const mid = pt + ih / 2, half = ih / 2;
  const slot = iw / buckets.length, bw = Math.min(slot * 0.32, 26);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line x1={pl} x2={W - pr} y1={mid} y2={mid} stroke="#0a0a0a" stroke-width=".8" />
      <text x={pl - 8} y={pt + 4} text-anchor="end" font-size="11" fill="#6b6b6b">{fmtK(max)}</text>
      <text x={pl - 8} y={pt + ih + 4} text-anchor="end" font-size="11" fill="#6b6b6b">−{fmtK(max)}</text>
      {buckets.map((b, i) => {
        const x0 = pl + i * slot, cx = x0 + slot / 2;
        const ha = (b.add / max) * half, hd = (b.del / max) * half;
        return (
          <g key={i} class={b.go ? 'clickable' : undefined} data-go={b.go} tabindex={b.go ? 0 : undefined} role={b.go ? 'button' : undefined} aria-label={b.go ? (b.tip || b.label) : undefined}>
            <rect class="hit" x={x0} y={pt} width={slot} height={ih} fill="transparent" data-tip={b.tip || b.label} />
            {ha > 0 ? <rect class="bar" style={{ '--d': `${i * 28}ms` }} x={cx - bw - 1} y={mid - ha} width={bw} height={ha} rx="3" fill="#0a0a0a"
              data-tip={`${b.tip || b.label}\n+${fmt(b.add, 'en')} ${t('lines')}`} /> : null}
            {hd > 0 ? <rect class="bar" style={{ '--d': `${i * 28}ms` }} x={cx + 1} y={mid} width={bw} height={hd} rx="3" fill="#c4242a"
              data-tip={`${b.tip || b.label}\n−${fmt(b.del, 'en')} ${t('lines')}`} /> : null}
            <text x={cx} y={H - 8} text-anchor="middle" font-size="11" fill="#6b6b6b">{b.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export const Legend = ({ segs, t }: { segs: Seg[]; t: (k: string) => string }) => (
  <div class="legend">{segs.map((s) => <span key={s.key}><i style={{ background: s.color }}></i>{t(s.name)}</span>)}</div>
);
export const LegendLines = ({ t }: { t: (k: string) => string }) => (
  <div class="legend">
    <span><i style={{ background: '#0a0a0a' }}></i>{t('linesAdded')}</span>
    <span><i style={{ background: '#c4242a' }}></i>{t('linesRemoved')}</span>
  </div>
);
