import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { choices } from '../../lib/pick';
import { DitherVeil } from '../art/DitherVeil';
import type { Lang } from '../../i18n';

type T = (k: string, v?: Record<string, string>) => string;

const avatarURL = (name: string) => `https://github.com/${encodeURIComponent(name)}.png?size=96`;

/** Back arrow: same 16px box and stroke as every other icon in the chrome. */
function BackIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M13 8H3.5M7 3.5 2.5 8 7 12.5" stroke="currentColor" stroke-width="1.5"
        stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

/** Search glyph, drawn at the same 16px / 1.5 stroke as the rest of the chrome. */
function SearchIcon(): JSX.Element {
  return (
    <svg class="pick-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.5" />
      <path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  );
}

/**
 * The app's cover: an index card of accounts over a dithered ground. Rows keep
 * one height and one column grid (number, avatar, name, tag, open hint) so the
 * names line up, and the order never changes while typing — the list is the
 * same map every keystroke, only shorter.
 */
export function OrgPicker({ login, orgs, orgsError, lang, t, onPick, onCancel }: {
  login: string; orgs: string[]; orgsError?: string; lang: Lang; t: T;
  onPick: (org: string) => void; onCancel?: () => void;
}): JSX.Element {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const [leaving, setLeaving] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const items = useMemo(() => choices(login, orgs, q), [login, orgs, q]);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { setActive(0); }, [q]);

  // A short exit so the choice reads as a step, not a jump. Skipped entirely
  // when the system asks for less motion.
  const choose = (name: string) => {
    if (leaving) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onPick(name); return; }
    setLeaving(name);
    setTimeout(() => onPick(name), 170);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && items[active]) { e.preventDefault(); choose(items[active].name); }
    else if (e.key === 'Escape' && onCancel) { e.preventDefault(); onCancel(); }
  };

  return (
    <div class="pick">
      <div class={`pick-card${leaving ? ' leaving' : ''}`} aria-busy={!!leaving}>
        <DitherVeil class="pick-veil" cell={4} levels={5} speed={0.3} color="--chart" />
        <header class="pick-head">
          <div>
            <div class="pick-eyebrow">{t('pickEyebrow')}{login ? ` · @${login}` : ''}</div>
            <h1 class="pick-title">{t('pickTitle')}</h1>
            <p class="pick-sub">{t('pickSub')}</p>
          </div>
          {onCancel ? (
            <button class="pick-back" type="button" onClick={onCancel}>
              <BackIcon />{t('pickBack')}
            </button>
          ) : null}
        </header>

        <div class="pick-search">
          <SearchIcon />
          <label class="visually-hidden" for="orgq">{t('pickSearch')}</label>
          <input id="orgq" ref={input} type="search" value={q} placeholder={t('pickSearch')}
            autocomplete="off" spellcheck={false} onInput={(e) => setQ((e.target as HTMLInputElement).value)}
            onKeyDown={onKey} aria-controls="orglist" aria-activedescendant={items[active] ? `org-${active}` : undefined} />
          <span class="pick-count" aria-live="polite">{t('pickCount', { n: String(items.length) })}</span>
        </div>

        {items.length === 0 ? (
          <p class="pick-empty">{q ? t('pickEmpty', { q }) : t('pickNone')}</p>
        ) : (
          <ul class="pick-list" id="orglist" role="listbox" aria-label={t('pickOrg')}>
            {items.map((x, i) => (
              <li key={x.name} role="option" id={`org-${i}`} aria-selected={i === active}
                class="pick-item" style={{ '--d': `${Math.min(i, 8) * 26}ms` }}>
                <button type="button" class={`pick-row${i === active ? ' on' : ''}`} tabIndex={-1}
                  data-on={i === active} onMouseEnter={() => setActive(i)} onClick={() => choose(x.name)}>
                  <span class="pick-idx" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span class="pick-ava" aria-hidden="true">
                    {broken[x.name]
                      ? <b>{x.name.slice(0, 1).toUpperCase()}</b>
                      : <img src={avatarURL(x.name)} alt="" width="36" height="36" loading="lazy" decoding="async"
                          referrerpolicy="no-referrer"
                          onError={() => setBroken((b) => ({ ...b, [x.name]: true }))} />}
                  </span>
                  <span class="pick-name">{x.name}</span>
                  <span class="pick-tag">{x.account ? t('pickAccount') : ''}</span>
                  <span class="pick-go" aria-hidden="true">↵</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {orgsError ? <p class="pick-err">{t('pickErr', { e: orgsError })}</p> : null}

        <footer class="pick-foot">
          <span class="hint"><kbd>↑</kbd><kbd>↓</kbd> {t('pickMove')}</span>
          <span class="hint"><kbd>↵</kbd> {t('pickOpen')}</span>
          {onCancel ? <span class="hint"><kbd>esc</kbd> {t('pickBack')}</span> : null}
          <span class="pick-lang" lang={lang}>{lang.toUpperCase()}</span>
        </footer>
      </div>
    </div>
  );
}
