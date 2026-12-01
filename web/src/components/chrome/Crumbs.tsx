import type { JSX } from 'preact';
import { mName } from '../../lib/format';
import { weekLabel } from '../../lib/aggregate';
import type { Lang } from '../../i18n';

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
