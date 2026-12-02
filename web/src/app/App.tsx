import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { navigate as navigateHash, useHashLocation } from 'wouter/use-hash-location';
import { DICT, detectLang, type Lang } from '../i18n';
import { fetchMeta, type Meta, type Review } from '../api';
import { readOrg } from '../lib/pick';
import { parsePath, pathFor } from '../lib/routing';
import { prefersReducedMotion, withViewTransition } from '../lib/viewTransition';
import { Sidebar } from '../components/chrome/Sidebar';
import { Crumbs } from '../components/chrome/Crumbs';
import { OrgPicker } from '../components/picker/OrgPicker';
import { Loader } from '../components/feedback/Loader';
import { Skeleton } from '../components/feedback/Skeleton';
import { ReadingBar } from '../components/feedback/ReadingBar';
import { ErrorView } from '../components/feedback/ErrorView';
import { YearView } from '../components/views/YearView';
import { readHide, writeHide } from '../lib/privacy';
import { MonthView } from '../components/views/MonthView';
import { useReview } from './useReview';
import { useTheme } from './useTheme';
import { useAccent } from './useAccent';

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
  const [hide, setHideState] = useState(() => readHide((k) => localStorage.getItem(k)));
  const [picking, setPicking] = useState(false);
  const [path, navigate] = useHashLocation();
  const route = useMemo(() => parsePath(path), [path]);
  const [filter, setFilter] = useState('all');
  const [repo, setRepo] = useState<string | null>(null);
  // A project row opens its month already filtered; the reset below runs
  // after the route changes, so the repo travels beside it or is dropped.
  const pendingRepo = useRef<string | null>(null);
  const { theme, set: setTheme } = useTheme();
  const { accent, set: setAccent } = useAccent();
  const setHide = (v: boolean) => { setHideState(v); writeHide((k, val) => localStorage.setItem(k, val), v); };
  const { data, partial, progress, error, startedAt, refreshing, refresh, retry, reset } = useReview(org, route.year);

  // The full year if it matches this org+year, otherwise the aggregate that has
  // already arrived: the dashboard appears long before the read is complete.
  const same = (rv: Review | null) => !!rv && rv.org === org && rv.year === route.year;
  const full = same(data) ? data : null;
  const view = full ?? (same(partial) ? partial : null);
  // A read for another year of the same account: we have the page's shape, so it
  // can hold that shape while the new year arrives instead of going blank.
  const shaped = !!data && data.org === org;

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
    fetchMeta().then(setMeta).catch((e) => setMeta({ login: '', years: [], orgs: [], orgsError: (e as Error).message }));
  }, []);

  // A new route or account is a new page: filtering from the old one and keeping
  // its scroll position left the reader halfway down a page they had not seen.
  useLayoutEffect(() => {
    setFilter('all');
    setRepo(pendingRepo.current);
    pendingRepo.current = null;
    window.scrollTo(0, 0);
  }, [path, org]);

  // A project row opens the month where that project did the most, with its
  // repo filtered, instead of sending the reader to GitHub in another tab.
  const openRepo = (next: string, month: number) => {
    pendingRepo.current = next;
    go(pathFor(route.year, month));
  };

  const pick = (next: string) => {
    saveOrg(next);
    reset();
    setRepo(null);
    setFilter('all');
    // Picker to dashboard in one transition, not two states snapped apart.
    withViewTransition(document, prefersReducedMotion(), () => {
      setOrg(next);
      setPicking(false);
      navigate('/' + route.year);
    });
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
      <Sidebar org={org} login={meta?.login ?? '—'} years={meta?.years ?? []} year={route.year} hide={hide} onHide={setHide}
        data={full} lang={lang} theme={theme} accent={accent} t={t}
        onOrg={() => setPicking(true)} onYear={(y) => go(`${y}`)} onLang={setLang} onTheme={setTheme} onAccent={setAccent}
        onRefresh={refresh} refreshing={refreshing} />
      <main id="content" tabIndex={-1}>
        <Crumbs year={route.year} month={route.month} week={route.week} lang={lang} t={t} onGo={go} />
        {error ? <ErrorView error={error} t={t} onRetry={retry} />
          : !view
            ? (shaped
              ? <Skeleton key={`${org}|${route.year}`} year={route.year} t={t} />
              : <Loader key={`${org}|${route.year}`} progress={progress} startedAt={startedAt} lang={lang} t={t} />)
            : <>
                {!full ? <ReadingBar progress={progress} lang={lang} t={t} /> : null}
                {route.month == null
                  ? <YearView data={view} year={route.year} lang={lang} t={t} onGo={go} onOpenRepo={openRepo} pending={!full} hide={hide} />
                  : <MonthView data={view} year={route.year} month={route.month} week={route.week} lang={lang} t={t} onGo={go} hide={hide}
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
