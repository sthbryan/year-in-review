import type { JSX } from 'preact';

type T = (k: string, v?: Record<string, string>) => string;

/**
 * What happened in the project the reader just picked: one paragraph, no
 * heading, no controls. It answers "so what is this repo doing" and stops.
 */
export function Brief({ text, rows, t }: { text: string; rows: number; t: T }): JSX.Element | null {
  if (!text || rows === 0) return null;
  return (
    <div class="brief rise" style={{ '--d': '520ms' }}>
      <span class="bk">{t('briefLabel')}</span>
      <p>{text}</p>
    </div>
  );
}
