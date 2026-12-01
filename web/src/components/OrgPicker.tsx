import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { choices } from '../lib/pick';
import type { Lang } from '../i18n';

type T = (k: string, v?: Record<string, string>) => string;

/**
 * Full-screen organization picker: the first thing shown when nothing is
 * selected. It is the app's cover page — oversized headline, ruled rows and
 * monospace names — not a modal dropped over a dashboard.
 */
export function OrgPicker({ login, orgs, orgsError, lang, t, onPick, onCancel }: {
  login: string; orgs: string[]; orgsError?: string; lang: Lang; t: T;
  onPick: (org: string) => void; onCancel?: () => void;
}): JSX.Element {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const items = useMemo(() => choices(login, orgs, q), [login, orgs, q]);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { setActive(0); }, [q]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && items[active]) { e.preventDefault(); onPick(items[active].name); }
    else if (e.key === 'Escape' && onCancel) { e.preventDefault(); onCancel(); }
  };

  return (
    <div class="pick">
      <header class="pick-head">
        <div>
          <div class="eyebrow rise">{t('pickEyebrow')}{login ? ' · ' + login : ''}</div>
          <h1 class="rise" style={{ '--d': '60ms' }}>{t('pickTitle')}</h1>
          <p class="pick-sub rise" style={{ '--d': '120ms' }}>{t('pickSub')}</p>
          <p class="pick-scope rise" style={{ '--d': '150ms' }}>{t('pickScope')}</p>
        </div>
        {onCancel ? <div class="pick-actions"><button class="btn" onClick={onCancel}>{t('pickBack')}</button></div> : null}
      </header>

      <div class="pick-body rise" style={{ '--d': '180ms' }}>
        <div class="pick-field">
          <label class="visually-hidden" for="orgq">{t('pickSearch')}</label>
          <input id="orgq" ref={input} type="search" value={q} placeholder={t('pickSearch')}
            autocomplete="off" spellcheck={false} onInput={(e) => setQ((e.target as HTMLInputElement).value)}
            onKeyDown={onKey} aria-controls="orglist" aria-activedescendant={items[active] ? `org-${active}` : undefined} />
          <span class="pick-count" aria-live="polite">{t('pickCount', { n: String(items.length) })}</span>
        </div>

        {items.length === 0 ? (
          <p class="pick-empty">
            {q ? t('pickEmpty', { q }) : t('pickNone')}
          </p>
        ) : (
          <ul class="pick-list" id="orglist" role="listbox" aria-label={t('pickOrg')}>
            {items.map((x, i) => (
              <li key={x.name} role="option" id={`org-${i}`} aria-selected={i === active}>
                <button type="button" class={`pick-row${i === active ? ' on' : ''}`} tabIndex={-1}
                  onMouseEnter={() => setActive(i)} onClick={() => onPick(x.name)}>
                  <span class="pr-name">{x.name}</span>
                  <span class="pr-kind">{x.account ? t('pickAccount') : ''}</span>
                  <span class="pr-go" aria-hidden="true">↵</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {orgsError ? <p class="pick-err">{t('pickErr', { e: orgsError })}</p> : null}
      </div>

      <footer class="pick-foot">
        <span class="kbd">{t('pickHint')}</span>
        <span class="pick-lang" lang={lang}>{lang.toUpperCase()}</span>
      </footer>
    </div>
  );
}
