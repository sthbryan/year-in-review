import type { JSX } from 'preact';
import type { Lang } from '../../i18n';
import { Menu } from './Menu';

// Each language is named in its own tongue — the one label that needs no
// translating. The trigger keeps only the code, so the colophon stays quiet.
const NAMES: Record<Lang, string> = { en: 'English', es: 'Español' };
const CODES: Record<Lang, string> = { en: 'EN', es: 'ES' };

export function LangMenu({ lang, onPick, t }: {
  lang: Lang; onPick: (l: Lang) => void; t: (k: string) => string;
}): JSX.Element {
  const options = (['en', 'es'] as Lang[]).map((l) => ({ key: l, label: NAMES[l] }));
  return (
    <Menu label={t('language')} value={lang} options={options}
      onPick={(k) => onPick(k as Lang)}
      trigger={() => <><span aria-hidden="true">{CODES[lang]}</span>
        <svg class="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5" /></svg></>} />
  );
}
