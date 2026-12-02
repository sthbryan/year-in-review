// Pace: the year's commits accumulated month by month, against the straight
// line an even year would draw. Where the curve sits above the line the year
// ran ahead; where it sits below, the work piled up late. Two direct labels —
// the total at the last point and the reference itself — and no axis, so the
// chart says one thing.
import type { JSX } from 'preact';
import { fmt } from '../../lib/format';
import { INK, MONO, MUTED } from './marks';
import { useWidth } from './useWidth';

export function Pace({ values, t, lang, label, w = 520, h = 236 }: {
  /** commits per month, January first */
  values: number[];
  t: (k: string, v?: Record<string, string>) => string;
  lang: 'en' | 'es'; label: string;
  w?: number; h?: number;
}): JSX.Element {
  const [ref, W] = useWidth(w);
  const H = h, pl = 10, pr = 12, pt = 30, pb = 20;
  const iw = W - pl - pr, ih = H - pt - pb;
  const total = values.reduce((s, v) => s + v, 0);
  const max = Math.max(1, total);
  let run = 0;
  const pts = values.map((v, i) => {
    run += v;
    const x = pl + (values.length > 1 ? (i / (values.length - 1)) * iw : 0);
    return { x, y: pt + ih - (run / max) * ih };
  });
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1].x} ${pt + ih} L${pts[0].x} ${pt + ih} Z`;
  const evenAt = (f: number) => pt + ih - f * ih;
  const last = pts[pts.length - 1];
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line x1={pl} x2={W - pr} y1={pt + ih} y2={pt + ih} stroke={INK} stroke-width="1" stroke-opacity=".45" />
      <path d={area} fill="var(--chart)" fill-opacity=".09" />
      {/* The even year: same total, spread flat. */}
      <path d={`M${pl} ${pt + ih} L${W - pr} ${evenAt(1)}`} fill="none" stroke={MUTED} stroke-width="1" stroke-dasharray="3 4" />
      <text x={pl + iw * 0.62} y={evenAt(0.62) - 7} text-anchor="middle" font-family={MONO} font-size="10"
        letter-spacing=".08em" fill={MUTED}>{t('paceEven').toUpperCase()}</text>
      <path d={line} fill="none" stroke="var(--chart)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <circle cx={last.x} cy={last.y} r="2.6" fill="var(--chart)" />
      <text x={last.x} y={last.y - 9} text-anchor="end" font-family={MONO} font-size="11" fill="var(--ink2)">
        {fmt(total, lang)}
      </text>
    </svg>
  );
}
