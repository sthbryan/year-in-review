import type { JSX } from 'preact';
import type { Project } from '../../lib/aggregate';
import { fmt, fmtK, short } from '../../lib/format';
import type { Lang } from '../../i18n';

export function ProjectRows({ list, repo, lang, t, onPick }: {
  list: Project[]; repo: string | null; lang: Lang;
  t: (k: string, v?: Record<string, string>) => string; onPick: (r: string | null) => void;
}): JSX.Element {
  if (!list.length) return <div class="empty-msg">—</div>;
  const top = (list[0].prs + list[0].commits) || 1;
  return (
    <div>
      {list.map((x, i) => {
        const tot = x.prs + x.commits, w = Math.max(2, (tot / top) * 100);
        const pw = (x.prs / Math.max(tot, 1)) * w;
        return (
          <button key={x.repo} class={`proj${repo === x.repo ? ' on' : ''} rise`} style={{ '--d': `${i * 30}ms` }}
            onClick={() => onPick(repo === x.repo ? null : x.repo)}>
            <span class="pn">{short(x.repo)}<small>{x.repo.split('/')[0]} ·{" "}
              <span class={`pt${x.private ? ' priv' : ''}`}>{x.private ? t('repoPrivate') : t('repoPublic')}</span>
            </small></span>
            <span class="pb">
              <span style={{ width: `${pw}%`, background: 'var(--chart)', animationDelay: `${i * 30}ms` }}></span>
              <span style={{ width: `${w - pw}%`, background: 'var(--chart-soft)', animationDelay: `${i * 30 + 120}ms` }}></span>
            </span>
            <span class="pm"><b>{fmt(x.prs, lang)}</b> {t('prWord')} · <b>{fmt(x.commits, lang)}</b> commits<br />
              <span class="pos">+{fmtK(x.add)}</span> <span class="neg">−{fmtK(x.del)}</span></span>
          </button>
        );
      })}
    </div>
  );
}
