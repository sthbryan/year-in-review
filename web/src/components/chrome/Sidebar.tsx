import { useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Lang } from '../../i18n';
import type { Review } from '../../api';
import type { Theme } from '../../lib/theme';
import type { Accent } from '../../lib/accent';
import { listTarget } from '../../lib/roving';
import { SettingsDialog } from './SettingsDialog';

export function Sidebar({ org, login, years, year, data, lang, theme, accent, hide, t, onOrg, onYear, onLang, onTheme, onAccent, onHide, onRefresh, refreshing }: {
  org: string; login: string; years: number[]; year: number; data: Review | null; lang: Lang; theme: Theme; accent: Accent;
  t: (k: string, v?: Record<string, string>) => string;
  hide: boolean;
  onOrg: () => void; onYear: (y: number) => void; onLang: (l: Lang) => void; onTheme: (th: Theme) => void; onAccent: (a: Accent) => void;
  onHide: (v: boolean) => void;
  onRefresh: () => void; refreshing: boolean;
}): JSX.Element {
  const list = [...years].sort((a, b) => b - a);
  const at = Math.max(0, list.indexOf(year));
  // If the year in force is not one of this account's years (a hand-typed URL),
  // the first row carries the tab stop so the list never becomes unreachable.
  const tabYear = list.includes(year) ? year : list[0];
  const [settings, setSettings] = useState(false);
  const setBtn = useRef<HTMLButtonElement>(null);

  return (
    <>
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
            {list.map((y, i) => (
              <button key={y} class={y === year ? 'on' : ''} aria-current={y === year ? 'true' : undefined}
                tabIndex={y === tabYear ? 0 : -1}
                onKeyDown={(e) => {
                  // Arrows walk the index without reading a year each step; Enter
                  // or Space picks one, like any other button.
                  const next = listTarget(list.length, i, e.key, 'y');
                  if (next == null) return;
                  e.preventDefault();
                  const rows = e.currentTarget.parentElement?.querySelectorAll('button');
                  (rows?.[next] as HTMLElement | undefined)?.focus();
                }}
                onClick={() => onYear(y)}>{y}</button>
            ))}
          </div>
        </nav>

        {/* One door for the four choices that used to sit here as a switch, two
            menus and a date: the rail keeps its list of years and nothing else. */}
        <div class="side-foot">
          <button class="set-btn" ref={setBtn} aria-haspopup="dialog" aria-expanded={settings}
            onClick={() => setSettings(true)}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="8" cy="8" r="2.2" />
              <path d="M8 1.4h.9l.3 1.9 1.3.7 1.7-.9.7.8-.8 1.7.3 1.5 1.6 1v1l-1.6 1-.3 1.5.8 1.7-.7.8-1.7-.9-1.3.7-.3 1.9H8l-.3-1.9-1.3-.7-1.7.9-.7-.8.8-1.7-.3-1.5-1.6-1v-1l1.6-1 .3-1.5-.8-1.7.7-.8 1.7.9 1.3-.7.3-1.9Z" />
            </svg>
            <span>{t('settings')}</span>
          </button>
        </div>
      </aside>

      {settings ? (
        <SettingsDialog lang={lang} theme={theme} accent={accent} hide={hide} data={data} refreshing={refreshing} t={t}
          onLang={onLang} onTheme={onTheme} onAccent={onAccent} onHide={onHide} onRefresh={onRefresh}
          onClose={() => { setSettings(false); setBtn.current?.focus(); }} />
      ) : null}
    </>
  );
}
