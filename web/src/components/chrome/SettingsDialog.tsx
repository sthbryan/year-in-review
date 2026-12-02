import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Lang } from '../../i18n';
import type { Review } from '../../api';
import type { Theme } from '../../lib/theme';
import { THEMES } from '../../lib/theme';
import { ACCENTS, ACCENT_NAMES, type Accent } from '../../lib/accent';
import { readAt } from '../../lib/format';
import { ThemeGlyph } from './ThemeGlyph';

const LANGS: { lang: Lang; name: string }[] = [{ lang: 'en', name: 'English' }, { lang: 'es', name: 'Español' }];
// "Auto" is the label; the stored value is still "system".
const THEME_KEY: Record<Theme, string> = { system: 'themeAuto', light: 'themeLight', dark: 'themeDark' };

/**
 * The rail's colophon was four controls stacked in a 250px column: a switch, two
 * menus, a date and a refresh. The same controls belong in one sheet, with room
 * to say what each one does. Everything here is a choice about the page, not
 * about the data in it, so the sheet never covers a number it would change.
 */
export function SettingsDialog({ lang, theme, accent, hide, data, refreshing, t, onLang, onTheme, onAccent, onHide, onRefresh, onClose }: {
  lang: Lang; theme: Theme; accent: Accent; hide: boolean; data: Review | null; refreshing: boolean;
  t: (k: string, v?: Record<string, string>) => string;
  onLang: (l: Lang) => void; onTheme: (th: Theme) => void; onAccent: (a: Accent) => void;
  onHide: (v: boolean) => void; onRefresh: () => void; onClose: () => void;
}): JSX.Element {
  const panel = useRef<HTMLDivElement>(null);

  // Esc closes; Tab stays inside the sheet. The trigger gets focus back from the
  // caller once this unmounts.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),label');
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    };
    document.addEventListener('keydown', key);
    panel.current?.focus();
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  return (
    <div class="backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="set-dlg" role="dialog" aria-modal="true" aria-labelledby="set-title" tabIndex={-1} ref={panel}>
        <div class="set-head">
          <h2 id="set-title">{t('settings')}</h2>
          <button class="set-x" type="button" onClick={onClose} aria-label={t('close')}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m4.2 4.2 7.6 7.6M11.8 4.2l-7.6 7.6" /></svg>
          </button>
        </div>
        <div class="set-body">
          <section class="set-grp">
            <h3>{t('appearance')}</h3>
            <div class="set-row">
              <span class="set-l">{t('theme')}</span>
              <div class="card-seg" role="group" aria-label={t('theme')}>
                {THEMES.map((th) => (
                  <button key={th} type="button" class="set-glyph" aria-pressed={theme === th} onClick={() => onTheme(th)}>
                    <ThemeGlyph theme={th} /><span>{t(THEME_KEY[th])}</span>
                  </button>
                ))}
              </div>
            </div>
            <div class="set-row">
              <span class="set-l">{t('palette')}</span>
              <div class="card-seg set-pal" role="group" aria-label={t('palette')}>
                {ACCENTS.map((a) => (
                  <button key={a} type="button" aria-pressed={accent === a} onClick={() => onAccent(a)}>
                    <span class="pal-sw" data-sw={a} aria-hidden="true" /><span>{ACCENT_NAMES[a]}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section class="set-grp">
            <h3>{t('language')}</h3>
            <div class="set-row">
              <span class="set-l">{t('language')}</span>
              <div class="card-seg" role="group" aria-label={t('language')}>
                {LANGS.map((l) => (
                  <button key={l.lang} type="button" aria-pressed={lang === l.lang} onClick={() => onLang(l.lang)}>{l.name}</button>
                ))}
              </div>
            </div>
          </section>

          <section class="set-grp">
            <h3>{t('privacy')}</h3>
            <label class="hide-sw set-sw">
              <span class="sw-l"><b>{t('hidePrivate')}</b><span>{t('hidePrivateHint')}</span></span>
              <input type="checkbox" checked={hide} onChange={(e) => onHide(e.currentTarget.checked)} />
              <span class="sw-track" aria-hidden="true"><span class="sw-knob"></span></span>
            </label>
          </section>

          <section class="set-grp">
            <h3>{t('data')}</h3>
            <div class="set-row">
              <span class="fetched">{data ? <><span>{data.cached ? t('fetchedCache') : t('fetchedNow')}</span>{readAt(data.fetchedAt, lang)}</> : '—'}</span>
              <button class={`refresh ${refreshing ? 'busy' : ''}`} disabled={refreshing} onClick={onRefresh}>
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M13.4 8a5.4 5.4 0 1 1-1.58-3.82" /><path d="M13.6 1.9v3.1h-3.1" /></svg>
                {refreshing ? t('refreshing') : t('refresh')}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
