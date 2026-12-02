import type { JSX } from 'preact';
import type { PR } from '../../api';
import { fmt, short, shortDate } from '../../lib/format';
import { SCOLOR, status, STATUS_KEY } from '../../lib/aggregate';
import { repoLabel } from '../../lib/privacy';
import type { Lang } from '../../i18n';

/**
 * The pull request list itself: a scrollable region with sticky headers, the
 * same columns in the month and in a project opened from the year. It owns the
 * empty case too, so a view never guesses whether there are rows to show.
 */
export function PRTable({ rows, lang, t, hide = false, empty }: {
  rows: PR[]; lang: Lang; t: (k: string, v?: Record<string, string>) => string; hide?: boolean; empty?: string;
}): JSX.Element {
  if (!rows.length) return <div class="empty-msg">{empty ?? t('nothingFilter')}</div>;
  return (
    <div class="tblwrap" tabindex={0} role="region" aria-label={t('prsH')}>
      <table>
        <caption class="visually-hidden">{t('prsH')}</caption>
        <thead><tr>
          <th scope="col">{t('tableCreated')}</th><th scope="col">{t('tableTitle')}</th><th scope="col">{t('tableRepo')}</th>
          <th scope="col">{t('tableStatus')}</th><th scope="col" class="n">{t('tableAdd')}</th><th scope="col" class="n">{t('tableDel')}</th><th scope="col" class="n">{t('tableFiles')}</th>
        </tr></thead>
        <tbody>
          {rows.map((p) => {
            const s = status(p);
            return (
              <tr key={`${p.repository.nameWithOwner}#${p.number}`}>
                <td class="muted nw">{shortDate(p.createdAt, lang)}</td>
                <td class="t"><a href={p.url} target="_blank" rel="noopener">{p.title}</a> <span class="muted nw">#{p.number}</span></td>
                <td class="nw muted">{repoLabel(short(p.repository.nameWithOwner), p.repository.isPrivate, hide, t('privateProject'))}</td>
                <td class="nw"><span class="st"><i class="dot" style={{ background: SCOLOR[s] }}></i>{t(STATUS_KEY[s])}</span></td>
                <td class="n pos">+{fmt(p.additions, lang)}</td>
                <td class="n neg">−{fmt(p.deletions, lang)}</td>
                <td class="n muted">{fmt(p.changedFiles, lang)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
