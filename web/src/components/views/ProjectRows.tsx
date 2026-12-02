import type { JSX } from 'preact';
import type { Project } from '../../lib/aggregate';
import { fmt, fmtK, short } from '../../lib/format';
import { repoHref, repoLabel } from '../../lib/privacy';
import type { Lang } from '../../i18n';

/**
 * The project ranking. With `onPick` the rows filter the pull requests below
 * (the month view). Without it the year has no list to filter, so each public
 * row is a link to its repository on GitHub: the ranking is also an index of the
 * year. A private repo whose name is hidden keeps its row but not the link.
 */
export function ProjectRows({ list, repo, lang, t, onPick, hide = false }: {
  list: Project[]; repo?: string | null; lang: Lang; hide?: boolean;
  t: (k: string, v?: Record<string, string>) => string; onPick?: (r: string | null) => void;
}): JSX.Element {
  if (!list.length) return <div class="empty-msg">—</div>;
  const top = (list[0].prs + list[0].commits) || 1;
  return (
    <div>
      {list.map((x, i) => {
        const tot = x.prs + x.commits, w = Math.max(2, (tot / top) * 100);
        const pw = (x.prs / Math.max(tot, 1)) * w;
        const body = (
          <>
            <span class="pn">{repoLabel(short(x.repo), x.private, hide, t('privateProject'))}<small>{x.repo.split('/')[0]} ·{" "}
              <span class={`pt${x.private ? ' priv' : ''}`}>{x.private ? t('repoPrivate') : t('repoPublic')}</span>
            </small></span>
            <span class="pb">
              <span style={{ width: `${pw}%`, background: 'var(--chart)', animationDelay: `${i * 30}ms` }}></span>
              <span style={{ width: `${w - pw}%`, background: 'var(--chart-soft)', animationDelay: `${i * 30 + 120}ms` }}></span>
            </span>
            <span class="pm"><b>{fmt(x.prs, lang)}</b> {t('prWord')} · <b>{fmt(x.commits, lang)}</b> commits<br />
              <span class="pos">+{fmtK(x.add)}</span> <span class="neg">−{fmtK(x.del)}</span></span>
          </>
        );
        const delay = { '--d': `${i * 30}ms` } as JSX.CSSProperties;
        if (onPick) return (
          <button key={x.repo} class={`proj${repo === x.repo ? ' on' : ''} rise`} style={delay}
            onClick={() => onPick(repo === x.repo ? null : x.repo)}>{body}</button>
        );
        // The row is still part of the ranking, but with private names hidden
        // it must not hand out the path the reader asked to keep off screen.
        const href = repoHref(x.repo, x.private, hide);
        return href
          ? <a key={x.repo} class="proj rise" style={delay} href={href}
              target="_blank" rel="noopener">{body}</a>
          : <div key={x.repo} class="proj rise" style={delay}>{body}</div>;
      })}
    </div>
  );
}
