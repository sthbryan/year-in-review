// Shared chart ink. Everything is a CSS variable, so the charts follow the
// theme instead of carrying their own palette.
import type { JSX } from 'preact';
import { BAYER8 } from '../../lib/dither';

export const INK = 'var(--text)';
export const MUTED = 'var(--axis)';
export const GRID = 'var(--grid-line)';
export const MONO = 'var(--mono)';

/** One 8x8 Bayer tile: a faint tint of the colour plus its inked cells. */
export function DitherFill({ id, color, density }: { id: string; color: string; density: number }): JSX.Element {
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
export function DotField({ id }: { id: string }): JSX.Element {
  return (
    <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r=".6" fill="var(--dots)" />
    </pattern>
  );
}

/** Axis steps people can read: 1, 2 or 5 times a power of ten. */
export function axis(max: number): { marks: number[]; top: number } {
  const raw = max / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const marks: number[] = [];
  for (let v = 0; v <= top; v += step) marks.push(v);
  return { marks, top };
}

/** Vertical rule from the tallest bar to a mono callout at the top. */
export function PeakMark({ cx, top, pt, right, text }: {
  cx: number; top: number; pt: number; right: number; text: string;
}): JSX.Element {
  const anchor = cx > right - 55 ? 'end' : cx < 55 ? 'start' : 'middle';
  const x = anchor === 'end' ? cx + 6 : anchor === 'start' ? cx - 6 : cx;
  return (
    <g aria-hidden="true">
      <rect x={cx - 1.5} y={top - 3} width="3" height="3" fill={INK} />
      <line x1={cx} x2={cx} y1={top - 5} y2={pt - 3} stroke={INK} stroke-opacity=".2" />
      <text x={x} y={pt - 7} text-anchor={anchor} font-family={MONO} font-size="10" letter-spacing=".09em" fill="var(--ink2)">{text}</text>
    </g>
  );
}
