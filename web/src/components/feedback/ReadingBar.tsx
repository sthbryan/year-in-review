import type { JSX } from 'preact';
import type { Progress } from '../../api';
import { fmt } from '../../lib/format';
import type { Lang } from '../../i18n';

type T = (k: string, v?: Record<string, string>) => string;

/**
 * Sits above the year once the aggregate is on screen and the pull requests are
 * still arriving, so the charts are readable while the list fills in.
 */
export function ReadingBar({ progress, t, lang }: { progress: Progress | null; t: T; lang: Lang }): JSX.Element {
  // How many PRs GitHub holds is only known once the searches answer, so this
  // shows what has been read and an indeterminate track — not a fake percent.
  const n = progress?.done ?? 0;
  return (
    <div class="reading" role="status">
      <span class="pulse" aria-hidden="true"></span>
      <span class="reading-k">{t('readingPRs')}</span>
      <span class="reading-track" aria-hidden="true"><i></i></span>
      {n > 0 ? <span class="reading-v" aria-hidden="true">{fmt(n, lang)}</span> : null}
    </div>
  );
}
