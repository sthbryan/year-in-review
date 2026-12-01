import type { JSX } from 'preact';
import type { Lang } from '../i18n';
import { readAt, mName } from '../lib/format';
import { weekLabel } from '../lib/aggregate';
import type { Review } from '../api';

export function Sidebar({ org, login, years, year, data, lang, t, onOrg, onYear, onLang, onRefresh, refreshing }: {
  org: string; login: string; years: number[]; year: number; data: Review | null; lang: Lang;
  t: (k: string, v?: Record<string, string>) => string;
  onOrg: () => void; onYear: (y: number) => void; onLang: (l: Lang) => void; onRefresh: () => void; refreshing: boolean;
}): JSX.Element {
  return (
    <aside>
      <div class="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#1d5fbf" /><rect x="7" y="7" width="8" height="8" rx="2.5" fill="#fff" /><rect x="17" y="7" width="8" height="8" rx="2.5" fill="#fff" opacity=".5" /><rect x="7" y="17" width="8" height="8" rx="2.5" fill="#fff" opacity=".5" /><rect x="17" y="17" width="8" height="8" rx="2.5" fill="#fff" /></svg>
        <span>Year in Review</span>
      </div>
      <button class="org-switch" onClick={onOrg}>
        <span class="os-l">{t('orgLabel')}</span>
        <span class="os-v">{org}</span>
        <span class="os-x" aria-hidden="true">{t('change')}</span>
      </button>
      <div class="scope"><span>{t('userLabel')}</span><br /><b>{login}</b></div>
      <nav class="years" aria-label="Years">
        {[...years].reverse().map((y) => (
          <button key={y} class={y === year ? 'on' : ''} aria-current={y === year ? 'true' : undefined} onClick={() => onYear(y)}>{y}</button>
        ))}
      </nav>
      {/* Colophon: quiet controls, no boxes competing with the year list. */}
      <div class="side-foot">
        <div class="lang" role="group" aria-label="Language">
          <button aria-pressed={lang === 'en'} onClick={() => onLang('en')}>EN</button>
          <span aria-hidden="true">/</span>
          <button aria-pressed={lang === 'es'} onClick={() => onLang('es')}>ES</button>
        </div>
        {/* Label above value, like the org and the user: one line each, no wrap. */}
        <div class="fetched">{data ? <><span>{data.cached ? t('fetchedCache') : t('fetchedNow')}</span>{readAt(data.fetchedAt, lang)}</> : ''}</div>
        <button class={`refresh ${refreshing ? 'busy' : ''}`} disabled={refreshing} onClick={onRefresh}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M13.4 8a5.4 5.4 0 1 1-1.58-3.82" /><path d="M13.6 1.9v3.1h-3.1" /></svg>
          {refreshing ? t('refreshing') : t('refresh')}
        </button>
      </div>
    </aside>
  );
}

export function Crumbs({ year, month, week, lang, t, onGo }: {
  year: number; month: number | null; week: number | null; lang: Lang;
  t: (k: string, v?: Record<string, string>) => string; onGo: (path: string) => void;
}): JSX.Element {
  if (month == null) return <nav class="crumbs" aria-label="Breadcrumb"><b>{year}</b></nav>;
  return (
    <nav class="crumbs" aria-label="Breadcrumb">
      <button onClick={() => onGo(`${year}`)}>{year}</button><span>/</span>
      {week != null ? (
        <>
          <button onClick={() => onGo(`${year}/${month + 1}`)}>{mName(month, lang)}</button><span>/</span>
          <b>{t('week')} {weekLabel(year, month, week)}</b>
        </>
      ) : <b>{mName(month, lang)}</b>}
    </nav>
  );
}
