import type { JSX } from 'preact';
import type { Progress } from '../api';
import { overall } from '../lib/aggregate';
import { fmt } from '../lib/format';
import type { Lang } from '../i18n';

function phaseLabel(p: Progress, t: (k: string, v?: Record<string, string>) => string) {
  if (p.phase === 'prs') return p.detail ? t('phasePRs', { m: p.detail }) : t('loadTitle');
  if (p.phase === 'counts') return p.detail ? t('phaseCounts', { m: p.detail }) : t('loadTitle');
  if (p.phase === 'commits') return p.detail ? t('phaseCommits', { repo: p.detail }) : t('loadTitle');
  return t('phaseDone');
}

export function Loader({ progress, lang, t }: { progress: Progress | null; lang: Lang; t: (k: string, v?: Record<string, string>) => string }): JSX.Element {
  const pc = progress ? Math.round(overall(progress) * 100) : 0;
  return (
    <div class="loader" role="status" aria-live="polite">
      <div class="eyebrow"><span class="pulse" aria-hidden="true"></span>{t('loadTitle')}</div>
      <h2>{pc}%</h2>
      <p>{t('loadSub')}</p>
      <div class="track"><span style={{ width: `${pc}%` }}></span></div>
      <div class="row"><b>{progress ? phaseLabel(progress, t) : ''}</b><span>{progress?.total ? `${fmt(progress.done, lang)} / ${fmt(progress.total, lang)}` : ''}</span></div>
    </div>
  );
}

export function ErrorView({ error, t, onRetry }: { error: string; t: (k: string, v?: Record<string, string>) => string; onRetry: () => void }): JSX.Element {
  return (
    <div class="loader">
      <h2 style={{ fontSize: '40px' }}>{t('errTitle')}</h2>
      <div class="err">{error}</div>
      <p>{t('errHint')}</p>
      <div style={{ marginTop: '20px' }}><button class="btn" onClick={onRetry}>{t('retry')}</button></div>
    </div>
  );
}
