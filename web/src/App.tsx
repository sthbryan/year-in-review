import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { navigate as navigateHash, useHashLocation } from 'wouter/use-hash-location';
import { DICT, detectLang, type Lang } from './i18n';
import { fetchMeta, loadReview, streamReview, type Meta, type Progress, type Review } from './api';
import { readOrg } from './lib/pick';
import { parsePath } from './lib/routing';
import { prefersReducedMotion, withViewTransition } from './lib/viewTransition';
import { Sidebar, Crumbs } from './components/Chrome';
import { OrgPicker } from './components/OrgPicker';
import { Loader, ErrorView, ReadingBar } from './components/Loader';
import { YearView } from './components/YearView';
import { MonthView } from './components/MonthView';

// wouter owns the hash: everything below navigates through the same helper, so
// clicks in the sidebar, the crumbs and the charts all animate alike.
const go = (path: string) => withViewTransition(
  document,
  prefersReducedMotion(),
  () => navigateHash('/' + path.replace(/^\/+/, '')),
);

const saveOrg = (org: string | null) => {
  try {
    if (org) localStorage.setItem('yir-org', org);
    else localStorage.removeItem('yir-org');
  } catch { /* no storage: the choice just won't persist */ }
};

export function App(): JSX.Element {
  const [lang, setLang] = useState<Lang>(detectLang);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [org, setOrg] = useState<string | null>(() => readOrg((k) => localStorage.getItem(k)));
  const [picking, setPicking] = useState(false);
  const [data, setData] = useState<Review | null>(null);
  const [path, navigate] = useHashLocation();
  const route = useMemo(() => parsePath(path), [path]);
  const [progress, setProgress] = useState<Progress | null>(null);
  // The year's aggregate, painted before the PR list finishes.
  const [partial, setPartial] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [repo, setRepo] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const reqId = useRef(0);
  const inflight = useRef<AbortController | null>(null);
  // A read that lands from cache in milliseconds should not flash a loader.
  const [slow, setSlow] = useState(false);

  // The full year if it matches this org+year, otherwise the aggregate that has
  // already arrived: the dashboard appears long before the read is complete.
  const same = (rv: Review | null) => !!rv && rv.org === org && rv.year === route.year;
  const full = same(data) ? data : null;
  const view = full ?? (same(partial) ? partial : null);

  useEffect(() => {
    if (view || error) { setSlow(false); return; }
    const id = setTimeout(() => setSlow(true), 200);
    return () => clearTimeout(id);
  }, [view, error, org, route.year]);

  const t = useCallback((k: string, vars?: Record<string, string>) => {
    let s: string = (DICT[lang] as Record<string, string>)[k] ?? (DICT.en as Record<string, string>)[k] ?? k;
    if (vars) for (const key in vars) s = s.split(`{${key}}`).join(vars[key]);
    return s;
  }, [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = org ? `Year in Review · ${org}` : 'Year in Review';
    try { localStorage.setItem('yir-lang', lang); } catch { /* no storage */ }
  }, [lang, org]);

  useEffect(() => {
    fetchMeta().then(setMeta).catch((e) => setError(e.message));
  }, []);

  const load = useCallback(async (target: string, year: number, refresh: boolean) => {
    const my = ++reqId.current;
    inflight.current?.abort();
    const ac = new AbortController();
    inflight.current = ac;
    setError(null);
    setStartedAt(Date.now());
    setPartial(null);
    const onProgress = (p: Progress) => { if (my === reqId.current) setProgress(p); };
    const onPartial = (rv: Review) => {
      if (my !== reqId.current) return;
      // Loader to dashboard: the one change worth morphing into.
      withViewTransition(document, prefersReducedMotion(), () => setPartial(rv));
    };
    try {
      let j: Review;
      try {
        j = await streamReview(target, year, refresh, onProgress, onPartial, ac.signal);
      } catch {
        // A stream can die before its first frame (a buffering proxy, an older
        // server): the same job is still running, so polling finishes the read.
        if (my !== reqId.current) return;
        j = await loadReview(target, year, refresh, onProgress);
      }
      if (my !== reqId.current) return;
      setData(j);
      setPartial(null);
      setProgress(null);
    } catch (e) {
      if (my === reqId.current) setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    setFilter('all');
    setRepo(null);
  }, [path]);

  useEffect(() => {
    if (!org) return;
    if (!data || data.org !== org || data.year !== route.year) void load(org, route.year, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org, route.year, data?.org, data?.year]);

  const pick = (next: string) => {
    saveOrg(next);
    setData(null);
    setPartial(null);
    setProgress(null);
    setError(null);
    setRepo(null);
    setFilter('all');
    // Picker to dashboard in one transition, not two states snapped apart.
    withViewTransition(document, prefersReducedMotion(), () => {
      setOrg(next);
      setPicking(false);
      navigate('/' + route.year);
    });
  };

  const onRefresh = async () => {
    if (!org) return;
    setRefreshing(true);
    await load(org, route.year, true);
    setRefreshing(false);
  };

  // Nothing chosen yet (first run, or the user asked to change org): the picker
  // is the whole screen, not an overlay on top of an empty dashboard.
  if (!org || (picking && meta)) {
    return (
      <OrgPicker
        login={meta?.login ?? ''} orgs={meta?.orgs ?? []} orgsError={meta?.orgsError}
        lang={lang} t={t} onPick={pick}
        onCancel={org ? () => setPicking(false) : undefined}
      />
    );
  }

  return (
    <div class="app">
      <a class="skip-link" href="#content">{t('loadTitle')}</a>
      <Sidebar org={org} login={meta?.login ?? '—'} years={meta?.years ?? []} year={route.year}
        data={data && data.org === org && data.year === route.year ? data : null}
        lang={lang} t={t} onOrg={() => setPicking(true)}
        onYear={(y) => go(`${y}`)} onLang={setLang} onRefresh={onRefresh} refreshing={refreshing} />
      <main id="content" tabIndex={-1}>
        <Crumbs year={route.year} month={route.month} week={route.week} lang={lang} t={t} onGo={go} />
        {error ? <ErrorView error={error} t={t} onRetry={() => { setData(null); setPartial(null); void load(org, route.year, false); }} />
          : !view
            ? slow ? <Loader key={`${org}|${route.year}`} progress={progress} startedAt={startedAt} lang={lang} t={t} /> : null
            : <>
                {!full ? <ReadingBar progress={progress} lang={lang} t={t} /> : null}
                {route.month == null
                  ? <YearView data={view} year={route.year} lang={lang} t={t} onGo={go} repo={repo} onRepo={setRepo} pending={!full} />
                  : <MonthView data={view} year={route.year} month={route.month} week={route.week} lang={lang} t={t} onGo={go}
                      filter={filter} onFilter={setFilter} repo={repo} onRepo={setRepo} />}
              </>}
      </main>
      <div id="tip" role="tooltip"></div>
    </div>
  );
}

// [data-go] navigation (charts and heatmap): click and Enter/Space by keyboard.
document.addEventListener('click', (e) => {
  const g = (e.target as Element).closest?.('[data-go]');
  if (g) go(g.getAttribute('data-go')!);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const g = (e.target as Element).closest?.('[data-go]');
  if (g && (e.target as Element) !== g && !(e.target as HTMLElement).closest('button, a')) return;
  if (g) { e.preventDefault(); go(g.getAttribute('data-go')!); }
});

// Global tooltip: any [data-tip] shows its text near the cursor.
document.addEventListener('mouseover', (e) => {
  const tip = document.getElementById('tip');
  if (!tip) return;
  const el = (e.target as Element).closest?.('[data-tip]');
  const text = el?.getAttribute('data-tip');
  // An empty tooltip used to render as a small black bar at the cursor.
  if (!text) { tip.classList.remove('on'); tip.textContent = ''; return; }
  tip.textContent = text;
  tip.classList.add('on');
});
document.addEventListener('mousemove', (e) => {
  const tip = document.getElementById('tip');
  if (!tip?.classList.contains('on')) return;
  const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  const y = Math.min(e.clientY + 16, window.innerHeight - tip.offsetHeight - 8);
  tip.style.transform = `translate(${Math.max(8, x)}px,${Math.max(8, y)}px)`;
});
