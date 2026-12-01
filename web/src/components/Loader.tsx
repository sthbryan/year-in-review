import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Progress } from '../api';
import { elapsed, monotonic, overall, STAGES } from '../lib/progress';
import { fmt } from '../lib/format';
import type { Lang } from '../i18n';

type T = (k: string, v?: Record<string, string>) => string;

const STEP_KEY: Record<string, string> = {
  prs: 'stepPRs',
  counts: 'stepCounts',
  repos: 'stepRepos',
  commits: 'stepCommits',
};

/**
 * The loader says what is happening: which of the four stages is running, how
 * far it is, and for how long — instead of one big number that could jump back.
 */
export function Loader({ progress, startedAt, lang, t }: {
  progress: Progress | null; startedAt: number; lang: Lang; t: T;
}): JSX.Element {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const pct = progress ? overall(progress) * 100 : 0;
  const seen = useRef(0);
  const shown = monotonic(seen.current, pct);
  seen.current = shown;

  const stage = progress && STAGES.includes(progress.phase as never) ? progress.phase : 'prs';
  const at = STAGES.indexOf(stage as never);
  const label = t(STEP_KEY[stage] || 'stepPRs');

  return (
    <div class="loader" role="status" aria-live="polite">
      <div class="eyebrow">
        <span class="pulse" aria-hidden="true"></span>
        {t('loadTitle')} · {elapsed(now - startedAt)}
      </div>

      <h2 class="ld-step">{label}</h2>
      <p class="ld-detail">
        {progress?.detail ? progress.detail : t('loadSub')}
        {progress && progress.total > 0 ? <span class="ld-count"> · {fmt(progress.done, lang)}/{fmt(progress.total, lang)}</span> : null}
      </p>

      <div class="track" role="progressbar" aria-valuenow={Math.round(shown)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${shown}%` }}></span>
      </div>

      <ol class="ld-steps">
        {STAGES.map((s, i) => {
          const state = i < at ? 'done' : i === at ? 'on' : 'next';
          return (
            <li key={s} class={`ld-step-row ${state}`}>
              <span class="k">{t(STEP_KEY[s])}</span>
              <span class="v">
                {state === 'done' ? '✓' : i === at && progress?.total ? `${fmt(progress.done, lang)}/${fmt(progress.total, lang)}` : ''}
              </span>
            </li>
          );
        })}
      </ol>

      <p class="ld-note">{t('loadNote')}</p>
    </div>
  );
}

export function ErrorView({ error, t, onRetry }: { error: string; t: T; onRetry: () => void }): JSX.Element {
  return (
    <div class="loader">
      <h2 style={{ fontSize: '40px' }}>{t('errTitle')}</h2>
      <div class="err">{error}</div>
      <p>{t('errHint')}</p>
      <div style={{ marginTop: '20px' }}><button class="btn" onClick={onRetry}>{t('retry')}</button></div>
    </div>
  );
}
