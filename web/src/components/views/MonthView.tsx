import type { JSX } from 'preact';
import type { Review } from '../../api';
import { agg, dayOf, daysIn, monthPRs, monthTotals, numWeeks, projects, SCOLOR, STATUSES, status, STATUS_KEY, weekLabel, weekPRs } from '../../lib/aggregate';
import { big, dayLabel, fmt, mName, short, shortDate } from '../../lib/format';
import { StatsRow } from './Stats';
import { Bars } from '../charts/Bars';
import { Diverging } from '../charts/Diverging';
import { Legend, LegendLines } from '../charts/Legend';
import type { Seg } from '../charts/types';
import { DitherVeil } from '../art/DitherVeil';
import { ProjectRows } from './ProjectRows';
import { Brief } from './Brief';
import { Footer } from '../chrome/Footer';
import { repoLabel } from '../../lib/privacy';
import { projectBrief } from '../../lib/brief';
import type { Lang } from '../../i18n';

const SEG_STATUS: Seg[] = STATUSES.map((k) => ({ key: k, name: STATUS_KEY[k], color: SCOLOR[k] }));
// Merged stays solid ink-accent; the other statuses are printed as ink steps.
const DITHER_STATUS: Record<string, number> = { open: 0.7, draft: 0.42, closed: 0.2 };
const FILTERS: [string, string][] = [['all', 'filterAll'], ['merged', 'filterMerged'], ['open', 'filterOpen'], ['draft', 'filterDraft'], ['closed', 'filterClosed']];

export function MonthView({ data, year, month, week, lang, t, onGo, filter, onFilter, repo, onRepo, hide = false }: {
  data: Review; year: number; month: number; week: number | null; lang: Lang;
  t: (k: string, v?: Record<string, string>) => string;
  onGo: (path: string) => void; filter: string; onFilter: (f: string) => void;
  repo: string | null; onRepo: (r: string | null) => void; hide?: boolean;
}): JSX.Element {
  const nw = numWeeks(year, month);
  const mp = monthPRs(data, year, month);
  const weeks = [...Array(nw)].map((_, w) => ({ w, range: weekLabel(year, month, w), a: agg(weekPRs(data, year, month, w)) }));
  const base = week != null ? weekPRs(data, year, month, week) : mp;
  const a = agg(base);
  const tt = monthTotals(data, year, month);
  const projs = projects(base, week != null ? [] : [data.commitRepos[month]]);
  const shown = (repo ? base.filter((p) => p.repository.nameWithOwner === repo) : base)
    .filter((p) => filter === 'all' || status(p) === filter)
    .sort((x, y) => +new Date(y.createdAt) - +new Date(x.createdAt));
  const picked = repo ? projs.find((x) => x.repo === repo) : undefined;
  const brief = repo && picked ? projectBrief(picked, base.filter((p) => p.repository.nameWithOwner === repo), lang, t) : '';
  const wpath = (w: number) => `${year}/${month + 1}/${w + 1}`;
  const story = tt.total
    ? t('storyMonth', { m: mName(month, lang), total: fmt(tt.total, lang), prs: fmt(tt.prs, lang), commits: fmt(tt.commits, lang), reviews: fmt(tt.reviews, lang), projects: fmt(projs.length, lang) })
    : t('storyMonthNone', { m: mName(month, lang), y: String(year) });
  const dailyVals = [...Array(daysIn(year, month))].map((_, i) => {
    const d = i + 1, n = mp.filter((p) => dayOf(p) === d).length;
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return { label: d === 1 || d % 5 === 0 ? String(d) : '', vals: { prs: n }, tip: `${dayLabel(key, lang)}\n${fmt(n, lang)} ${t('prWord')} · ${fmt((data.dayCommits || {})[key] || 0, lang)} commits` };
  });

  return (
    <div>
      <header class="hero">
        <DitherVeil cell={6} levels={4} speed={0.42} />
        <div class="eyebrow rise">{t('eyebrowMonth', { y: String(year), org: data.org })}</div>
        <h1 class="rise" style={{ '--d': '60ms' }}>{mName(month, lang)}{week != null ? <span class="sm">{t('week').toLowerCase()} {weekLabel(year, month, week)}</span> : null}</h1>
        <p class="story rise" style={{ '--d': '140ms' }} dangerouslySetInnerHTML={{ __html: story }}></p>
      </header>
      <StatsRow lang={lang} items={[
        { l: t('contribsW'), v: fmt(tt.total, lang), raw: tt.total },
        { l: t('prsH'), v: fmt(a.total, lang), raw: a.total },
        { l: t('statusMerged'), v: fmt(a.merged, lang), raw: a.merged, d: 'merged' },
        { l: t('statusOpen'), v: fmt(a.open, lang), raw: a.open, d: 'open' },
        { l: t('linesAdded'), v: '+' + big(a.add, lang), raw: a.add, big: true, sign: '+', cls: 'pos' },
        { l: t('linesRemoved'), v: '−' + big(a.del, lang), raw: a.del, big: true, sign: '−', cls: 'neg' },
      ]} />
      <section>
        <div class="sec rise" style={{ '--d': '200ms' }}><h2>{t('prsPerDay')}</h2><span class="hint">{t('dayChartHint')}</span></div>
        <div class="card rise" style={{ '--d': '240ms' }}>
          <Bars id="month-day" buckets={dailyVals} segs={[{ key: 'prs', name: 'prsH', color: 'var(--chart)' }]} t={t} label={t('prsPerDay')} fill={0.7} maxBar={20} values="peak" w={900} h={300} />
        </div>
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '300ms' }}><h2>{t('weeks')}</h2><span class="hint">{t('weeksHint')}</span></div>
        <div class="grid2">
          <figure class="card rise" style={{ '--d': '340ms' }}>
            <h3>{t('prsPerWeek')}</h3>
            <Bars id="month-week" buckets={weeks.map((x) => ({ label: x.range, go: wpath(x.w), vals: { merged: x.a.merged, open: x.a.open, draft: x.a.draft, closed: x.a.closed }, tip: `${t('week')} ${x.range}\n${fmt(x.a.total, lang)} ${t('prWord')}` }))} segs={SEG_STATUS} dither={DITHER_STATUS} t={t} label={t('prsPerWeek')} w={440} />
            <Legend segs={SEG_STATUS} t={t} dither={DITHER_STATUS} />
          </figure>
          <figure class="card rise" style={{ '--d': '380ms' }}>
            <h3>{t('linesPerWeek')}</h3>
            <Diverging buckets={weeks.map((x) => ({ label: x.range, go: wpath(x.w), add: x.a.add, del: x.a.del, tip: `${t('week')} ${x.range}` }))} t={t} label={t('linesPerWeek')} id="month-lines" w={440} />
            <LegendLines t={t} />
          </figure>
        </div>
        <div class="seg rise" style={{ '--d': '420ms', marginTop: '14px' }}>
          <button class={week == null ? 'on' : ''} onClick={() => onGo(`${year}/${month + 1}`)}>{t('allMonth')}<small>{fmt(mp.length, lang)}</small></button>
          {weeks.map((x) => (
            <button key={x.w} class={week === x.w ? 'on' : ''} onClick={() => onGo(week === x.w ? `${year}/${month + 1}` : wpath(x.w))}>{x.range}<small>{fmt(x.a.total, lang)}</small></button>
          ))}
        </div>
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '460ms' }}><h2>{t('projects')}</h2><span class="hint">{t('projectsWeek')}</span></div>
        <div class="card rise" style={{ '--d': '500ms' }}>
          <ProjectRows list={projs} repo={repo} lang={lang} t={t} onPick={onRepo} hide={hide} />
        </div>
        {repo ? <Brief text={brief} rows={base.filter((p) => p.repository.nameWithOwner === repo).length} t={t} /> : null}
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '540ms' }}><h2>{t('prsH')}</h2><span class="hint">{t('showingOf', { n: fmt(shown.length, lang), total: fmt(base.length, lang) })}</span></div>
        <div class="seg">
          {FILTERS.map(([k, l]) => {
            const n = k === 'all' ? base.length : base.filter((p) => status(p) === k).length;
            return <button key={k} class={filter === k ? 'on' : ''} onClick={() => onFilter(k)}>{t(l)}<small>{fmt(n, lang)}</small></button>;
          })}
          {repo ? <button class="pill-x" title={t('clearFilter')} onClick={() => onRepo(null)}>{repoLabel(short(repo), base.find((p) => p.repository.nameWithOwner === repo)?.repository.isPrivate, hide, t('privateProject'))} ✕</button> : null}
        </div>
        {shown.length ? (
          <div class="tblwrap rise" style={{ '--d': '580ms' }} tabindex={0} role="region" aria-label={t('prsH')}>
            <table>
              <caption class="visually-hidden">{t('prsH')}</caption>
              <thead><tr>
                <th scope="col">{t('tableCreated')}</th><th scope="col">{t('tableTitle')}</th><th scope="col">{t('tableRepo')}</th>
                <th scope="col">{t('tableStatus')}</th><th scope="col" class="n">{t('tableAdd')}</th><th scope="col" class="n">{t('tableDel')}</th><th scope="col" class="n">{t('tableFiles')}</th>
              </tr></thead>
              <tbody>
                {shown.map((p) => {
                  const s = status(p);
                  return (
                    <tr key={p.number}>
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
        ) : <div class="empty-msg">{t('nothingFilter')}</div>}
      </section>
      <Footer org={data.org} t={t} />
    </div>
  );
}
