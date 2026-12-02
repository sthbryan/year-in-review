import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Lang } from '../../i18n';
import type { Review } from '../../api';
import type { Theme } from '../../lib/theme';
import { THEMES } from '../../lib/theme';
import { ACCENTS, ACCENT_NAMES, type Accent } from '../../lib/accent';
import { readAt } from '../../lib/format';
import { ThemeGlyph } from './ThemeGlyph';
import { Seg } from './Seg';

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
  // The caller hands us a new onClose on every rail render, and the rail re-renders
  // whenever a theme or palette lands. Reading it through a ref lets the effect
  // below run once: otherwise it re-ran and pulled focus back to the sheet in the
  // middle of an arrow walk.
  const close = useRef(onClose);
  close.current = onClose;

  // Esc closes; Tab stays inside the sheet. The trigger gets focus back from the
  // caller once this unmounts.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close.current(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled])')];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      const at = items.indexOf(document.activeElement as HTMLElement);
      // Focus starts on the sheet itself; Tab from there enters at the top, and
      // Shift+Tab at the bottom, instead of slipping out behind the dialog.
      if (at === -1) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
      if (!e.shiftKey && at === items.length - 1) { e.preventDefault(); first.focus(); }
      if (e.shiftKey && at === 0) { e.preventDefault(); last.focus(); }
    };
    document.addEventListener('keydown', key);
    panel.current?.focus();
    return () => document.removeEventListener('keydown', key);
  }, []);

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
              <Seg label={t('theme')} value={theme} onPick={onTheme}
                items={THEMES.map((th) => ({
                  key: th, class: 'set-glyph',
                  label: <><ThemeGlyph theme={th} /><span>{t(THEME_KEY[th])}</span></>,
                }))} />
            </div>
            <div class="set-row">
              <span class="set-l">{t('palette')}</span>
              <Seg label={t('palette')} class="set-pal" value={accent} onPick={onAccent}
                items={ACCENTS.map((a) => ({
                  key: a,
                  label: <><span class="pal-sw" data-sw={a} aria-hidden="true" /><span>{ACCENT_NAMES[a]}</span></>,
                }))} />
            </div>
          </section>

          <section class="set-grp">
            <h3>{t('language')}</h3>
            <div class="set-row">
              <span class="set-l">{t('language')}</span>
              <Seg label={t('language')} value={lang} onPick={onLang}
                items={LANGS.map((l) => ({ key: l.lang, label: l.name }))} />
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
