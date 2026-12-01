import { useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Review } from '../../api';
import { agg, monthPRs, monthTotals, projects, SCOLOR, STATUSES, yearPRs, yearTotals } from '../../lib/aggregate';
import { big, fmt, mName, pct } from '../../lib/format';
import { StatsRow } from './Stats';
import { Heatmap } from './Heatmap';
import { Bars } from '../charts/Bars';
import { Diverging } from '../charts/Diverging';
import { Legend, LegendLines } from '../charts/Legend';
import type { Seg } from '../charts/types';
import { DitherVeil } from '../art/DitherVeil';
import { SummaryButton } from '../chrome/SummaryButton';
import { CardDialog } from '../chrome/CardDialog';
import { cardFilename, cardModel } from '../../lib/card';
import { summary, summaryFilename } from '../../lib/summary';
import { ProjectRows } from './ProjectRows';
import { Footer } from '../chrome/Footer';
import { Rhythm } from './Rhythm';
import { repoLabel } from '../../lib/privacy';
import type { Lang } from '../../i18n';

const TOP_PROJECTS = 5;

const SEG_YEAR: Seg[] = [
  { key: 'prs', name: 'prsH', color: 'var(--chart)' },
  { key: 'commits', name: 'commitsW', color: 'var(--seg-commits)' },
  { key: 'reviews', name: 'reviewsW', color: 'var(--text)' },
  { key: 'issues', name: 'issuesW', color: 'var(--seg-issues)' },
];

// Ink densities for the dither fills: PRs stay solid (the accent), the rest are
// printed as tonal steps so the stack reads as one dithered ramp.
const DITHER_YEAR: Record<string, number> = { commits: 0.72, reviews: 0.45, issues: 0.22 };

export function YearView({ data, year, lang, t, onGo, pending, hide = false }: {
  data: Review; year: number; lang: Lang; pending?: boolean; hide?: boolean;
  t: (k: string, v?: Record<string, string>) => string; onGo: (path: string) => void;
}): JSX.Element {
  const [card, setCard] = useState<ReturnType<typeof cardModel> | null>(null);
  const cardBtn = useRef<HTMLButtonElement>(null);
  const [allProj, setAllProj] = useState(false);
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
  const tipOf = (x: (typeof months)[number]) =>
    `${mName(x.m, lang)}\n${fmt(x.t.total, lang)} ${t('contributionsWord')}\n${fmt(x.t.prs, lang)} PRs · ${fmt(x.t.commits, lang)} commits · ${fmt(x.t.reviews, lang)} ${t('reviewsW').toLowerCase()}`;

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
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" fill="none"
                stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M8 2.5v6.5M5.2 6.4 8 9.2l2.8-2.8M2.5 13.2h11" />
              </svg>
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
        <div class="card rise" style={{ '--d': '260ms' }}><Heatmap data={data} year={year} lang={lang} t={t} /></div>
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '300ms' }}><h2>{t('months')}</h2><span class="hint">{t('contribsHint')}</span></div>
        <div class="grid2">
          <figure class="card rise" style={{ '--d': '340ms' }}>
            <h3>{t('contribs')}</h3>
            <Bars id="year" buckets={months.map((x) => ({ label: mName(x.m, lang, 'short'), go: `${year}/${x.m + 1}`, vals: x.t as unknown as Record<string, number>, tip: tipOf(x) }))} segs={SEG_YEAR} dither={DITHER_YEAR} t={t} label={t('contribsSeries')} w={440} />
            <Legend segs={SEG_YEAR} t={t} dither={DITHER_YEAR} />
          </figure>
          <figure class="card rise" style={{ '--d': '380ms' }}>
            <h3>{t('linesYear')}</h3>
            <Diverging buckets={months.map((x) => ({ label: mName(x.m, lang, 'short'), go: `${year}/${x.m + 1}`, add: x.a.add, del: x.a.del, tip: mName(x.m, lang) }))} t={t} label={t('linesYear')} id="year-lines" w={440} />
            <LegendLines t={t} />
          </figure>
        </div>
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
        {/* The year has no PR table to filter, so these rows are a ranking and
            not a control; the month view is where clicking does something. */}
        <div class="card rise" style={{ '--d': '660ms' }}><ProjectRows list={shownProj} lang={lang} t={t} hide={hide} /></div>
        {projs.length > TOP_PROJECTS ? (
          <div class="more-row rise" style={{ '--d': '700ms' }}>
            <button class="more" type="button" onClick={() => setAllProj(!allProj)}>
              {allProj ? t('showTop') : t('showAll', { n: fmt(projs.length, lang) })}
            </button>
          </div>
        ) : null}
      </section>
      <section>
        <div class="sec rise" style={{ '--d': '700ms' }}><h2>{t('months')}</h2><span class="hint">{t('monthsHint')}</span></div>
        <div class="months">
          {months.map((x, i) => {
            const bar = STATUSES.filter((k) => x.a[k]).map((k) => <span key={k} style={{ width: `${(x.a[k] / Math.max(x.a.total, 1)) * 100}%`, background: SCOLOR[k] }}></span>);
            return (
              <button key={x.m} class={`mo${x.t.total ? '' : ' empty'}`} style={{ '--d': `${i * 45}ms` }} onClick={() => onGo(`${year}/${x.m + 1}`)}>
                <span class="mn">{mName(x.m, lang)}</span>
                <span class="mc">{fmt(x.t.total, lang)}</span>
                <span class="md">{fmt(x.a.total, lang)} {t('prWord')} · {fmt(x.t.commits, lang)} commits</span>
                <span class="mbar">{bar}</span>
              </button>
            );
          })}
        </div>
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
