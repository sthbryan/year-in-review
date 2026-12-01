import type { JSX } from 'preact';
import type { Lang } from '../../i18n';
import { readAt } from '../../lib/format';
import type { Review } from '../../api';
import type { Theme } from '../../lib/theme';
import { ThemeMenu } from './ThemeMenu';
import { LangMenu } from './LangMenu';

export function Sidebar({ org, login, years, year, data, lang, theme, hide, t, onOrg, onYear, onLang, onTheme, onHide, onRefresh, refreshing }: {
  org: string; login: string; years: number[]; year: number; data: Review | null; lang: Lang; theme: Theme;
  t: (k: string, v?: Record<string, string>) => string;
  hide: boolean;
  onOrg: () => void; onYear: (y: number) => void; onLang: (l: Lang) => void; onTheme: (th: Theme) => void;
  onHide: (v: boolean) => void;
  onRefresh: () => void; refreshing: boolean;
}): JSX.Element {
  const list = [...years].sort((a, b) => b - a);
  const at = Math.max(0, list.indexOf(year));
  return (
    <aside>
      <div class="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--chart)" /><rect x="7" y="7" width="8" height="8" rx="2.5" fill="var(--on-chart)" /><rect x="17" y="7" width="8" height="8" rx="2.5" fill="var(--on-chart)" opacity=".5" /><rect x="7" y="17" width="8" height="8" rx="2.5" fill="var(--on-chart)" opacity=".5" /><rect x="17" y="17" width="8" height="8" rx="2.5" fill="var(--on-chart)" /></svg>
        <span>Year in Review</span>
      </div>

      {/* The scope is the report's cover: who, in whose account. */}
      <div class="sb-scope">
        <button class="org-switch" onClick={onOrg}>
          <span class="os-l">{t('orgLabel')}</span>
          <span class="os-v">{org}</span>
          <span class="os-x">{t('change')}
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 3.6 10.6 8l-4.4 4.4" /></svg>
          </span>
        </button>
        <p class="sb-user"><span>{t('userLabel')}</span><b>{login}</b></p>
      </div>

      {/* Years as a ledger index: one column, the year in force carrying the ink. */}
      <nav class="years" aria-label={t('years')}>
        <p class="sb-lab">{t('years')}<span aria-hidden="true">{list.length}</span></p>
        <div class="year-list">
          {/* The year in force rides inside the block, so the numeral and its ink
              never separate mid-slide. */}
          <span class="ymark" style={{ '--i': String(at) }} aria-hidden="true">{year}</span>
          {list.map((y) => (
            <button key={y} class={y === year ? 'on' : ''} aria-current={y === year ? 'true' : undefined}
              onClick={() => onYear(y)}>{y}</button>
          ))}
        </div>
      </nav>

      <div class="side-foot">
        {/* A switch, not a menu: it names what it does, and it is the one
            control here that changes what the page is allowed to say. */}
        <label class="hide-sw" title={t('hidePrivateHint')}>
          <span class="sw-l">{t('hidePrivate')}</span>
          <input type="checkbox" checked={hide} onChange={(e) => onHide(e.currentTarget.checked)} />
          <span class="sw-track" aria-hidden="true"><span class="sw-knob"></span></span>
        </label>
        <div class="foot-row">
          <LangMenu lang={lang} onPick={onLang} t={t} />
          <ThemeMenu theme={theme} onPick={onTheme} t={t} />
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
