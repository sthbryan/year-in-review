import type { JSX } from 'preact';

type T = (k: string, v?: Record<string, string>) => string;

export function ErrorView({ error, t, onRetry }: { error: string; t: T; onRetry: () => void }): JSX.Element {
  return (
    <div class="loader">
      <h2 class="ld-step">{t('errTitle')}</h2>
      <div class="err">{error}</div>
      <p>{t('errHint')}</p>
      <div style={{ marginTop: '20px' }}><button class="btn" onClick={onRetry}>{t('retry')}</button></div>
    </div>
  );
}
