// EN/ES dictionary. Keys are used via t(key, vars) with {var} interpolation.
export type Lang = 'en' | 'es';

const en = {
  orgLabel: 'Organization', userLabel: 'User', refresh: 'Refresh from GitHub', refreshing: 'Refreshing…',
  pickTitle: 'Whose year?', pickSub: 'Pick an account. It is all read from your GitHub session.',
  pickSearch: 'Filter', pickAccount: 'You', pickOrg: 'Accounts',
  pickEmpty: 'No account called “{q}”', pickNone: 'No organizations in this session. Your own account is still here.',
  pickMove: 'Move', pickOpen: 'Open', pickErr: 'Could not list organizations: {e}', change: 'Change',
  pickEyebrow: 'Year in review',
  pickBack: 'Back',
  fetchedCache: 'From cache', fetchedNow: 'Read at',
  loadTitle: 'Reading your year', loadSub: 'The first read of a year takes about a minute. After that it opens instantly.',
  stepTotals: 'Your year', stepPRs: 'Pull requests',
  stepTotalsSub: 'Commits, pull requests, reviews and issues for all twelve months, in one query.',
  stepPRsSub: 'Titles, lines and status for every pull request you opened.',
  readingPRs: 'Reading pull requests',
  storyPending: 'You made {commits} commits and reviewed {reviews} pull requests. The pull request list is still arriving.',
  loadNote: 'Two GitHub reads: the whole year in one query, then the pull request list. The charts appear as soon as the first one lands, and the result is cached per organization and year.',
  pickCount: '{n} accounts',
  errTitle: "Couldn't read GitHub", errHint: 'Check that `gh auth status` is logged in.', retry: 'Try again',
  story: 'You opened <strong>{prs} pull requests</strong> across <strong>{projects} projects</strong>. <strong>{merged}</strong> reached merge. You made <strong>{commits} commits</strong> and reviewed <strong>{reviews}</strong> pull requests from teammates.',
  storyNone: 'No pull requests in {y} inside {org}.',
  storyMonth: 'In {m} you made <strong>{total} contributions</strong>: {prs} pull requests, {commits} commits and {reviews} reviews, across <strong>{projects} projects</strong>.',
  storyMonthNone: 'Nothing in {m} {y}.',
  eyebrowYear: 'Organization {org}', eyebrowMonth: '{y} · {org}',
  dayHeat: 'Your year, day by day', dayHeatHint: 'Each square is a day · hover for detail', heatLess: 'Less', heatMore: 'More', heatMax: 'busiest day: {n}',
  heatTip: '{date}\n{commits} commits · {prs} pull requests{list}', heatNone: '{date}\nNothing that day',
  contribs: 'Contributions', contribsHint: 'By type, per month', contribsSeries: 'Contributions per month',
  linesYear: 'Lines of code (PRs only)', linesAdded: 'Lines added', linesRemoved: 'Lines removed', lines: 'lines',
  highlights: 'What stood out', busiest: 'Busiest month', mainProject: 'Main project', biggestPR: 'Biggest PR',
  busiestSub: '{t} contributions · {p} PRs', mainSub: '{p} PRs · {c} commits',
  projects: 'Projects', projectsHint: 'Click a project to see its PRs', projectsWeek: 'In this period · click to filter',
  months: 'Months', monthsHint: 'Click to drill in', weeks: 'Weeks', weeksHint: 'Click a week to filter',
  prsPerDay: 'Pull requests per day', prsPerWeek: 'Pull requests per week', linesPerWeek: 'Lines per week',
  dayChartHint: 'Pull requests created each day', week: 'Week', allMonth: 'Whole month', prsH: 'Pull requests',
  contribsW: 'Contributions', commitsW: 'Commits', reviewsW: 'Reviews', issuesW: 'Issues',
  filterAll: 'All', statusMerged: 'Merged', statusOpen: 'Open', statusDraft: 'Draft', statusClosed: 'Closed without merge',
  filterMerged: 'Merged', filterOpen: 'Open', filterDraft: 'Draft', filterClosed: 'Closed',
  tableCreated: 'Created', tableTitle: 'Title', tableRepo: 'Repo', tableStatus: 'Status', tableAdd: '+', tableDel: '−', tableFiles: 'Files',
  nothingFilter: 'Nothing matches this filter.', showingOf: '{n} of {total}', clearFilter: 'Clear project filter',
  prWord: 'PRs', contributionsWord: 'contributions', peak: 'Peak', theme: 'Theme',
  shareCard: 'Share card', downloadPng: 'Download PNG', close: 'Close', markdown: 'Markdown',
  cardHint: 'PNG · 1200×630', cardAlt: 'Share card of {y}', themeAuto: 'Auto', themeLight: 'Light', themeDark: 'Dark',
  footYear: 'Contributions = PRs created + commits + PRs from others you reviewed + issues, inside {org}. Reviews count by the PR\'s last update. Lines count PRs only. Months use UTC.',
  footMonth: 'Contributions = PRs created + commits + PRs from others you reviewed + issues, inside {org}. Reviews count by the PR\'s last update. Lines count PRs only.',
};

type Dict = typeof en;
const es: Dict = {
  orgLabel: 'Organización', userLabel: 'Usuario', refresh: 'Actualizar desde GitHub', refreshing: 'Actualizando…',
  pickTitle: '¿De quién es el año?', pickSub: 'Elige una cuenta. Todo se lee desde tu sesión de GitHub.',
  pickSearch: 'Filtrar', pickAccount: 'Tú', pickOrg: 'Cuentas',
  pickEmpty: 'Ninguna cuenta se llama “{q}”', pickNone: 'No hay organizaciones en esta sesión. Tu cuenta sigue disponible.',
  pickMove: 'Mover', pickOpen: 'Abrir', pickErr: 'No pude listar organizaciones: {e}', change: 'Cambiar',
  pickEyebrow: 'Year in review',
  pickBack: 'Volver',
  fetchedCache: 'Desde caché', fetchedNow: 'Leído a las',
  loadTitle: 'Leyendo tu año', loadSub: 'La primera lectura de un año tarda como un minuto. Después se abre al instante.',
  stepTotals: 'Tu año', stepPRs: 'Pull requests',
  stepTotalsSub: 'Commits, pull requests, revisiones e issues de los doce meses, en una sola consulta.',
  stepPRsSub: 'Título, líneas y estado de cada pull request que abriste.',
  readingPRs: 'Leyendo pull requests',
  storyPending: 'Hiciste {commits} commits y revisaste {reviews} pull requests. La lista de pull requests todavía está llegando.',
  loadNote: 'Dos lecturas de GitHub: el año entero en una consulta y luego la lista de pull requests. Las gráficas aparecen apenas llega la primera, y el resultado queda en caché por organización y año.',
  pickCount: '{n} cuentas',
  errTitle: 'No pude leer GitHub', errHint: 'Revisa que `gh auth status` esté logueado.', retry: 'Reintentar',
  story: 'Abriste <strong>{prs} pull requests</strong> en <strong>{projects} proyectos</strong>. <strong>{merged}</strong> llegaron a merge. Hiciste <strong>{commits} commits</strong> y revisaste <strong>{reviews}</strong> pull requests de tus compañeros.',
  storyNone: 'Sin pull requests en {y} dentro de {org}.',
  storyMonth: 'En {m} sumaste <strong>{total} aportaciones</strong>: {prs} pull requests, {commits} commits y {reviews} revisiones, en <strong>{projects} proyectos</strong>.',
  storyMonthNone: 'Sin aportaciones en {m} {y}.',
  eyebrowYear: 'Organización {org}', eyebrowMonth: '{y} · {org}',
  dayHeat: 'Tu año, día por día', dayHeatHint: 'Cada cuadro es un día · pasa el cursor para ver detalle', heatLess: 'Menos', heatMore: 'Más', heatMax: 'día más intenso: {n}',
  heatTip: '{date}\n{commits} commits · {prs} pull requests{list}', heatNone: '{date}\nNada ese día',
  contribs: 'Aportaciones', contribsHint: 'Por tipo, por mes', contribsSeries: 'Aportaciones por mes',
  linesYear: 'Líneas de código (solo PRs)', linesAdded: 'Líneas añadidas', linesRemoved: 'Líneas eliminadas', lines: 'líneas',
  highlights: 'Lo que más pesó', busiest: 'Mes más activo', mainProject: 'Proyecto principal', biggestPR: 'PR más grande',
  busiestSub: '{t} aportaciones · {p} PRs', mainSub: '{p} PRs · {c} commits',
  projects: 'Proyectos', projectsHint: 'Clic en un proyecto para ver sus PRs', projectsWeek: 'En este periodo · clic para filtrar',
  months: 'Meses', monthsHint: 'Clic para desglosar', weeks: 'Semanas', weeksHint: 'Clic en una semana para filtrar',
  prsPerDay: 'Pull requests por día', prsPerWeek: 'Pull requests por semana', linesPerWeek: 'Líneas por semana',
  dayChartHint: 'Pull requests creados cada día', week: 'Semana', allMonth: 'Todo el mes', prsH: 'Pull requests',
  contribsW: 'Aportaciones', commitsW: 'Commits', reviewsW: 'Revisiones', issuesW: 'Issues',
  filterAll: 'Todas', statusMerged: 'Merged', statusOpen: 'Abierto', statusDraft: 'Draft', statusClosed: 'Cerrado sin merge',
  filterMerged: 'Merged', filterOpen: 'Abiertas', filterDraft: 'Draft', filterClosed: 'Cerradas',
  tableCreated: 'Creado', tableTitle: 'Título', tableRepo: 'Repo', tableStatus: 'Estado', tableAdd: '+', tableDel: '−', tableFiles: 'Archivos',
  nothingFilter: 'Nada con este filtro.', showingOf: '{n} de {total}', clearFilter: 'Quitar filtro de proyecto',
  prWord: 'PRs', contributionsWord: 'aportaciones', peak: 'Pico', theme: 'Tema',
  shareCard: 'Compartir tarjeta', downloadPng: 'Descargar PNG', close: 'Cerrar', markdown: 'Markdown',
  cardHint: 'PNG · 1200×630', cardAlt: 'Tarjeta de {y}', themeAuto: 'Auto', themeLight: 'Claro', themeDark: 'Oscuro',
  footYear: 'Aportaciones = PRs creados + commits + PRs de otros que revisaste + issues, dentro de {org}. Las revisiones se cuentan por la última actualización del PR. Las líneas cuentan solo PRs. Los meses usan UTC.',
  footMonth: 'Aportaciones = PRs creados + commits + PRs de otros que revisaste + issues, dentro de {org}. Las revisiones se cuentan por la última actualización del PR. Las líneas cuentan solo PRs.',
};

export const DICT: Record<Lang, Dict> = { en, es };
export type Key = keyof Dict;

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('yir-lang');
    if (saved === 'en' || saved === 'es') return saved;
  } catch { /* sin storage */ }
  return (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
}
