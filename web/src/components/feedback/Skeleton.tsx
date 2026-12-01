import type { JSX } from 'preact';

// The page's own shape while a year is read, instead of a blank frame that the
// data then replaces in one jump. Same blocks as the dashboard: hero, the row of
// numbers, the heatmap, the twelve months.
export function Skeleton({ year, t }: {
  year: number; t: (k: string, v?: Record<string, string>) => string;
}): JSX.Element {
  return (
    <div class="sk" role="status" aria-busy="true" aria-label={t('skReading', { y: String(year) })}>
      <div class="sk-hero">
        <i class="a" /><i class="b" /><i class="c" /><i class="d" />
      </div>
      <div class="sk-stats">{[...Array(6)].map((_, i) => <i key={i} />)}</div>
      <div class="sk-block" />
      <div class="sk-grid">{[...Array(12)].map((_, i) => <i key={i} />)}</div>
    </div>
  );
}
