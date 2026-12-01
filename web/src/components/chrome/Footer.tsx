import type { JSX } from 'preact';
import { prefersReducedMotion } from '../../lib/viewTransition';

type T = (k: string, v?: Record<string, string>) => string;

// A real footer: the report's colophon. It answers the question the numbers
// raise — what gets counted, and where a day begins — in sentences, not in a
// formula. Grouped, labelled and scannable, so it is read once and remembered
// rather than scrolled past.
export function Footer({ org, t }: { org: string; t: T }): JSX.Element {
  const notes = [
    { label: t('footLContrib'), text: t('footContrib', { org }) },
    { label: t('footLLines'), text: t('footLines') },
    { label: t('footLReviews'), text: t('footReviews') },
    { label: t('footLDates'), text: t('footDates') },
  ];
  return (
    <footer class="foot">
      <div class="foot-mark">
        <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--chart)" /><rect x="7" y="7" width="8" height="8" rx="2.5" fill="var(--on-chart)" /><rect x="17" y="7" width="8" height="8" rx="2.5" fill="var(--on-chart)" opacity=".5" /><rect x="7" y="17" width="8" height="8" rx="2.5" fill="var(--on-chart)" opacity=".5" /><rect x="17" y="17" width="8" height="8" rx="2.5" fill="var(--on-chart)" /></svg>
        <span>Year in Review</span>
      </div>

      <div class="foot-notes">
        <h2 class="foot-lead">{t('footLead')}</h2>
        <dl>
          {notes.map((n) => (
            <div key={n.label}>
              <dt>{n.label}</dt>
              <dd>{n.text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div class="foot-end">
        <p>{t('footSig')}</p>
        <button class="foot-top" onClick={() => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })}>
          {t('footTop')}
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12.5V3.5M4 7.5 8 3.5l4 4" /></svg>
        </button>
      </div>
    </footer>
  );
}
