import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { CardModel } from '../../lib/card';
import { cardPng } from '../art/cardCanvas';

/**
 * The card before it leaves the page: you see the actual PNG, pick which of the
 * two palettes it is drawn in, then save it. Esc and the backdrop close it.
 */
export function CardDialog({ model, filename, t, onClose }: {
  model: CardModel; filename: string; t: (k: string, v?: Record<string, string>) => string;
  onClose: () => void;
}): JSX.Element {
  const dark = document.documentElement.dataset.theme === 'dark';
  const [theme, setTheme] = useState<'light' | 'dark'>(dark ? 'dark' : 'light');
  const [url, setUrl] = useState('');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    setUrl('');
    cardPng(model, theme).then((u) => { if (live) setUrl(u); }).catch(() => undefined);
    return () => { live = false; };
  }, [model, theme]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled])');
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
      <div class="card-dlg" role="dialog" aria-modal="true" aria-label={t('shareCard')} tabIndex={-1} ref={panel}>
        {url ? <img src={url} alt={t('cardAlt', { y: model.year })} width="1200" height="630" /> : <div class="card-load" aria-hidden="true"></div>}
        <div class="card-bar">
          <div class="card-seg" role="group" aria-label={t('theme')}>
            <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>{t('themeLight')}</button>
            <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>{t('themeDark')}</button>
          </div>
          <span class="card-hint">{t('cardHint')}</span>
          <span class="sp"></span>
          <button type="button" class="btn" onClick={onClose}>{t('close')}</button>
          <a class="btn btn-primary" href={url || undefined} download={filename} aria-disabled={!url}>
            {t('downloadPng')}
          </a>
        </div>
      </div>
    </div>
  );
}
