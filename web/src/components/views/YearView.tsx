import { useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { Download } from 'lucide-preact';
import type { Review } from '../../api';
import { agg, monthPRs, monthTotals, numWeeks, projects, SCOLOR, STATUSES, STATUS_KEY, weekLabel, weekPRs, yearPRs, yearTotals } from '../../lib/aggregate';
import { big, fmt, mName, pct, short } from '../../lib/format';
import { StatsRow } from './Stats';
import { Heatmap } from './Heatmap';
import { MonthTiles } from '../charts/MonthTiles';
import { Diverging } from '../charts/Diverging';
import { Legend, LegendLines } from '../charts/Legend';
import type { Seg } from '../charts/types';
import { DitherVeil } from '../art/DitherVeil';
import { SummaryButton } from '../chrome/SummaryButton';
import { CardDialog } from '../chrome/CardDialog';
import { cardFilename, cardModel } from '../../lib/card';
import { summary, summaryFilename } from '../../lib/summary';
import { ProjectRows } from './ProjectRows';
import { PRTable } from './PRTable';
import { Footer } from '../chrome/Footer';
import { Rhythm } from './Rhythm';
import { repoLabel } from '../../lib/privacy';
import type { Lang } from '../../i18n';

const TOP_PROJECTS = 5;

const SEG_STATUS: Seg[] = STATUSES.map((k) => ({ key: k, name: STATUS_KEY[k], color: SCOLOR[k] }));

export function YearView({ data, year, lang, t, onGo, pending, hide = false }: {
  data: Review; year: number; lang: Lang; pending?: boolean; hide?: boolean;
  t: (k: string, v?: Record<string, string>) => string; onGo: (path: string) => void;
}): JSX.Element {
  const [card, setCard] = useState<ReturnType<typeof cardModel> | null>(null);
  const cardBtn = useRef<HTMLButtonElement>(null);
  const [allProj, setAllProj] = useState(false);
  // A row opens that project's pull requests right here, in the same page: the
  // ranking is an index of the year, not a door into some other month.
  const [picked, setPicked] = useState<string | null>(null);
  const prs = yearPRs(data, year), a = agg(prs), tt = yearTotals(data, year);
  const months = [...Array(12)].map((_, m) => ({ m, a: agg(monthPRs(data, year, m)), t: monthTotals(data, year, m) }));
  const projs = projects(prs, data.commitRepos);
  const shownProj = allProj ? projs : projs.slice(0, TOP_PROJECTS);
  const top = projs[0];
  const busiest = months.reduce((b, x) => (x.t.total > b.t.total ? x : b), months[0]);
  const bigPR = prs.reduce((b, p) => ((p.additions + p.deletions) > (b ? b.additions + b.deletions : -1) ? p : b), null as typeof prs[number] | null);
  // While the PR list is still loading there is nothing to say about merged
  // pull requests, and claiming there are none would be wrong.
  const later = !!pending && !a.total;
  const story = pending && !a.total
    ? t('storyPending', { commits: fmt(tt.commits, lang), reviews: fmt(tt.reviews, lang) })
    : a.total
      ? t('story', { prs: fmt(a.total, lang), projects: fmt(projs.length, lang), merged: pct(a.merged / a.total), commits: fmt(tt.commits, lang), reviews: fmt(tt.reviews, lang) })
      : t('storyNone', { y: String(year), org: data.org });
  // One shared scale for the twelve tiles: a tall week in March and a tall week
  // in August must read as the same height, or the comparison is a lie.
  const maxWeek = Math.max(1, ...months.flatMap((x) => [...Array(numWeeks(year, x.m))].map((_, w) => agg(weekPRs(data, year, x.m, w)).total)));
  const pickedPRs = picked
    ? prs.filter((p) => p.repository.nameWithOwner === picked).sort((x, y) => +new Date(y.createdAt) - +new Date(x.createdAt))
    : [];
  // Collapsing the ranking must not leave a list open under a row nobody sees.
  const toggleAll = () => {
    const next = !allProj;
    setAllProj(next);
    if (!next && picked && !projs.slice(0, TOP_PROJECTS).some((x) => x.repo === picked)) setPicked(null);
  };
  const tiles = months.map((x) => ({
    m: x.m,
    name: mName(x.m, lang),
    prs: x.a.total,
    contribs: x.t.total,
    go: `${year}/${x.m + 1}`,
    weeks: [...Array(numWeeks(year, x.m))].map((_, w) => {
      const wa = agg(weekPRs(data, year, x.m, w));
      return {
        label: weekLabel(year, x.m, w),
        vals: { merged: wa.merged, open: wa.open, draft: wa.draft, closed: wa.closed },
        tip: `${mName(x.m, lang)} · ${weekLabel(year, x.m, w)}\n${fmt(wa.total, lang)} ${t('prWord')}`,
      };
    }),
  }));

  return (
    <div>
      <header class="hero">
        <DitherVeil cell={6} levels={4} />
        <div class="eyebrow rise">{t('eyebrowYear', { org: data.org })}</div>
        <h1 class="rise" style={{ '--d': '60ms' }}>{year}</h1>
        <p class="story rise" style={{ '--d': '140ms' }} dangerouslySetInnerHTML={{ __html: story }}></p>
        {/* A card of numbers still arriving would be a lie. */}
        {pending ? null : (
          <div class="hero-act rise" style={{ '--d': '180ms' }}>
            <button class="dl" type="button" ref={cardBtn} onClick={() => setCard(cardModel(data, year, lang, t))}>
              <Download size={12} strokeWidth={1.4} aria-hidden="true" />
              {t('shareCard')}
            </button>
            <SummaryButton text={summary(data, year, lang, t)} filename={summaryFilename(data, year)}
              label={t('markdown')} quiet />
          </div>
        )}
      </header>
      {/* Until the PR list lands these numbers are unknown, not zero. */}
      <StatsRow lang={lang} items={[
        later ? { l: t('contribsW'), v: '—' }
          : { l: t('contribsW'), v: fmt(tt.total, lang), raw: tt.total },
        later ? { l: t('prsH'), v: '—' }
          : { l: t('prsH'), v: fmt(a.total, lang), raw: a.total },
        later ? { l: t('statusMerged'), v: '—' }
          : { l: t('statusMerged'), v: fmt(a.merged, lang), raw: a.merged, d: 'merged' },
        later ? { l: t('linesAdded'), v: '—' }
          : { l: t('linesAdded'), v: '+' + big(a.add, lang), raw: a.add, big: true, sign: '+', cls: 'pos' },
        later ? { l: t('linesRemoved'), v: '—' }
          : { l: t('linesRemoved'), v: '−' + big(a.del, lang), raw: a.del, big: true, sign: '−', cls: 'neg' },
        { l: t('commitsW'), v: fmt(tt.commits, lang), raw: tt.commits },
      ]} />
      <section>
        <div class="sec rise" style={{ '--d': '200ms' }}><h2>{t('dayHeat')}</h2><span class="hint">{t('dayHeatHint')}</span></div>
        <div class="card rise" style={{ '--d': '260ms' }}><Heatmap data={data} year={year} lang={lang} t={t} onGo={onGo} /></div>
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '300ms' }}><h2>{t('months')}</h2><span class="hint">{t('monthTilesHint')}</span></div>
        <div class="rise" style={{ '--d': '340ms' }}>
          <MonthTiles tiles={tiles} segs={SEG_STATUS} max={maxWeek} lang={lang} t={t} onGo={onGo} />
          <Legend segs={SEG_STATUS} t={t} />
        </div>
        <figure class="card rise" style={{ '--d': '400ms', marginTop: '18px' }}>
          <h3>{t('linesYear')}</h3>
          <Diverging buckets={months.map((x) => ({ label: mName(x.m, lang, 'short'), go: `${year}/${x.m + 1}`, add: x.a.add, del: x.a.del, tip: mName(x.m, lang) }))} t={t} label={t('linesYear')} id="year-lines" w={1120} h={240} />
          <LegendLines t={t} />
        </figure>
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '420ms' }}><h2>{t('highlights')}</h2></div>
        <div class="hl">
          <div class="card rise" style={{ '--d': '460ms' }}><div class="k">{t('busiest')}</div><div class="t">{mName(busiest.m, lang)}</div><div class="s">{t('busiestSub', { t: fmt(busiest.t.total, lang), p: fmt(busiest.a.total, lang) })}</div></div>
          <div class="card rise" style={{ '--d': '520ms' }}><div class="k">{t('mainProject')}</div><div class="t">{top ? repoLabel(top.repo.split('/')[1], top.private, hide, t('privateProject')) : '—'}</div><div class="s">{top ? t('mainSub', { p: fmt(top.prs, lang), c: fmt(top.commits, lang) }) : ''}</div></div>
          <div class="card rise" style={{ '--d': '580ms' }}><div class="k">{t('biggestPR')}</div><div class="t">{bigPR ? <a href={bigPR.url} target="_blank" rel="noopener">#{bigPR.number}</a> : '—'}</div><div class="s">{bigPR ? `${bigPR.title} · +${fmt(bigPR.additions, lang)} −${fmt(bigPR.deletions, lang)}` : ''}</div></div>
        </div>
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '620ms' }}><h2>{t('projects')}</h2>
          <span class="hint">{allProj ? t('projectsAll', { n: fmt(projs.length, lang) }) : t('projectsTop', { n: fmt(shownProj.length, lang) })}</span>
        </div>
        <div class="card rise" style={{ '--d': '660ms' }}>
          <ProjectRows list={shownProj} repo={picked} lang={lang} t={t} onPick={setPicked} hide={hide} />
        </div>
        {picked ? (
          <div class="proj-open rise">
            <div class="sec"><h2>{t('projectPRs')}</h2><span class="hint">{t('projectPRsN', { n: fmt(pickedPRs.length, lang) })}</span></div>
            <div class="seg">
              <button class="pill-x" type="button" title={t('clearFilter')} onClick={() => setPicked(null)}>
                {repoLabel(short(picked), projs.find((x) => x.repo === picked)?.private, hide, t('privateProject'))} ✕
              </button>
            </div>
            {later ? <div class="empty-msg">{t('readingPRs')}…</div>
              : pickedPRs.length ? <PRTable rows={pickedPRs} lang={lang} t={t} hide={hide} />
                : <div class="empty-msg">{t('nothingFilter')}</div>}
          </div>
        ) : null}
        {projs.length > TOP_PROJECTS ? (
          <div class="more-row rise" style={{ '--d': '700ms' }}>
            <button class="more" type="button" onClick={toggleAll}>
              {allProj ? t('showTop') : t('showAll', { n: fmt(projs.length, lang) })}
            </button>
          </div>
        ) : null}
      </section>
      <Rhythm data={data} year={year} lang={lang} t={t} />
      <Footer org={data.org} t={t} />
      {card ? (
        <CardDialog model={card} filename={cardFilename(data, year)} t={t}
          onClose={() => { setCard(null); cardBtn.current?.focus(); }} />
      ) : null}
    </div>
  );
}
