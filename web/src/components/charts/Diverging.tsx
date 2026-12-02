// Diverging bars: lines added above the rule, lines removed below it.
import type { JSX } from 'preact';
import { fmt, fmtK } from '../../lib/format';
import { axis, DotField, DitherFill, GRID, INK, MUTED, MONO } from './marks';
import { useWidth } from './useWidth';

export function Diverging({ buckets, t, label, id, w = 600, h = 260 }: {
  buckets: { label: string; go?: string; add: number; del: number; tip?: string }[];
  t: (k: string, v?: Record<string, string>) => string; label: string; id: string;
  w?: number; h?: number;
}): JSX.Element {
  const [ref, W] = useWidth(w);
  const H = h, pl = 42, pr = 6, pt = 12, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const { top } = axis(Math.max(1, ...buckets.flatMap((b) => [b.add, b.del])));
  const mid = pt + ih / 2, half = ih / 2;
  const slot = iw / buckets.length, bw = Math.min(slot * 0.42, 30);

  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <DotField id={`dots-${id}`} />
        <DitherFill id={`dither-${id}-del`} color="var(--negative)" density={0.72} />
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
            {ha > 0 ? <rect class="bar" style={{ '--d': `${i * 28}ms` }} x={cx - bw - 1} y={mid - ha} width={bw} height={ha} rx="3" fill={INK}
              data-tip={`${b.tip || b.label}\n+${fmt(b.add, 'en')} ${t('lines')}`} /> : null}
            {hd > 0 ? <rect class="bar" style={{ '--d': `${i * 28}ms` }} x={cx + 1} y={mid} width={bw} height={hd} rx="3" fill={`url(#dither-${id}-del)`}
              data-tip={`${b.tip || b.label}\n−${fmt(b.del, 'en')} ${t('lines')}`} /> : null}
            {b.label ? <text x={cx} y={H - 8} text-anchor="middle" font-family={MONO} font-size="10.5" fill={MUTED}>{b.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}
