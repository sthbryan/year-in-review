import type { JSX } from 'preact';
import type { Seg } from './types';

export const Legend = ({ segs, t, dither = {} }: {
  segs: Seg[]; t: (k: string) => string; dither?: Record<string, number>;
}): JSX.Element => (
  <div class="legend">{segs.map((s) => (
    <span key={s.key}>
      <i style={{ background: s.color, opacity: dither[s.key] != null && dither[s.key] < 1 ? dither[s.key] : 1 }}></i>{t(s.name)}
    </span>
  ))}</div>
);

export const LegendLines = ({ t }: { t: (k: string) => string }): JSX.Element => (
  <div class="legend">
    <span><i style={{ background: 'var(--text)' }}></i>{t('linesAdded')}</span>
    <span><i style={{ background: 'var(--negative)' }}></i>{t('linesRemoved')}</span>
  </div>
);
