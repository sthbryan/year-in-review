import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { DICT, detectLang, type Lang } from './i18n';
import { fetchMeta, loadReview, type Meta, type Progress, type Review } from './api';
import { Sidebar, Crumbs } from './components/Chrome';
import { Loader, ErrorView } from './components/Loader';
import { YearView } from './components/YearView';
import { MonthView } from './components/MonthView';

interface Route { year: number; month: number | null; week: number | null }

function parseHash(): Route {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(Number);
  const year = parts[0] >= 2000 ? parts[0] : new Date().getFullYear();
  const month = parts[1] >= 1 && parts[1] <= 12 ? parts[1] - 1 : null;
  const week = month != null && parts[2] >= 1 && parts[2] <= 5 ? parts[2] - 1 : null;
  return { year, month, week };
}

const go = (path: string) => {
  const h = '#/' + path;
  if (location.hash !== h) location.hash = h;
};

export function App(): JSX.Element {
  const [lang, setLang] = useState<Lang>(detectLang);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [data, setData] = useState<Review | null>(null);
  const [route, setRoute] = useState<Route>(parseHash);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');
  const [repo, setRepo] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const reqId = useRef(0);

  const t = useCallback((k: string, vars?: Record<string, string>) => {
    let s: string = (DICT[lang] as Record<string, string>)[k] ?? (DICT.en as Record<string, string>)[k] ?? k;
    if (vars) for (const key in vars) s = s.split(`{${key}}`).join(vars[key]);
    return s;
  }, [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${lang === 'es' ? 'Tu año en GitHub' : 'Year in Review'} · Abaco-Tech`;
    try { localStorage.setItem('yir-lang', lang); } catch { /* sin storage */ }
  }, [lang]);

  useEffect(() => {
    fetchMeta().then(setMeta).catch((e) => setError(e.message));
  }, []);

  const load = useCallback(async (year: number, refresh: boolean) => {
    const my = ++reqId.current;
    setError(null);
    try {
      const j = await loadReview(year, refresh, (p) => { if (my === reqId.current) setProgress(p); });
      if (my !== reqId.current) return;
      setData(j);
      setProgress(null);
    } catch (e) {
      if (my === reqId.current) setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const onHash = () => { setFilter('all'); setRepo(null); setRoute(parseHash()); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!data || data.year !== route.year) void load(route.year, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.year, data?.year]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(route.year, true);
    setRefreshing(false);
  };

  return (
    <div class="app">
      <a class="skip-link" href="#content">{t('loadTitle')}</a>
      <Sidebar org={meta?.org ?? '—'} login={meta?.login ?? '—'} years={meta?.years ?? []} year={route.year}
        data={data} lang={lang} t={t} onYear={(y) => go(`${y}`)} onLang={setLang} onRefresh={onRefresh} refreshing={refreshing} />
      <main id="content" tabIndex={-1}>
        <Crumbs year={route.year} month={route.month} week={route.week} lang={lang} t={t} onGo={go} />
        {error ? <ErrorView error={error} t={t} onRetry={() => { setData(null); void load(route.year, false); }} />
          : !data || data.year !== route.year ? <Loader progress={progress} lang={lang} t={t} />
          : route.month == null
            ? <YearView data={data} year={route.year} lang={lang} t={t} onGo={go} repo={repo} onRepo={setRepo} />
            : <MonthView data={data} year={route.year} month={route.month} week={route.week} lang={lang} t={t} onGo={go}
                filter={filter} onFilter={setFilter} repo={repo} onRepo={setRepo} />}
      </main>
      <div id="tip" role="tooltip"></div>
    </div>
  );
}

// Navegación por [data-go] (gráficos y heatmap): click y Enter/Espacio por teclado.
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

// Tooltip global: cualquier [data-tip] muestra su texto cerca del cursor.
document.addEventListener('mouseover', (e) => {
  const tip = document.getElementById('tip');
  if (!tip) return;
  const el = (e.target as Element).closest?.('[data-tip]');
  if (!el) { tip.classList.remove('on'); return; }
  tip.textContent = el.getAttribute('data-tip');
  tip.classList.add('on');
});
document.addEventListener('mousemove', (e) => {
  const tip = document.getElementById('tip');
  if (!tip?.classList.contains('on')) return;
  const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
  const y = Math.min(e.clientY + 16, window.innerHeight - tip.offsetHeight - 8);
  tip.style.transform = `translate(${Math.max(8, x)}px,${Math.max(8, y)}px)`;
});
