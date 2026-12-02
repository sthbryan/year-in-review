// Number and date formatting for the active locale. Pure functions.
import type { Lang } from '../i18n';

export const localeOf = (lang: Lang) => (lang === 'es' ? 'es-MX' : 'en-US');
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const fmt = (n: number, lang: Lang) => Number(n).toLocaleString(localeOf(lang));
export const fmtK = (n: number) => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(n);
// Compact for the headline numbers, but never unformatted: below 100k the count
// is written in full, with the locale's separators (87,239, not 87239).
export const big = (n: number, lang: Lang) => {
  const a = Math.abs(n);
  return a >= 1e6 ? (a / 1e6).toFixed(2) + ' M' : a >= 1e5 ? fmtK(a) : fmt(Math.round(n), lang);
};
export const pct = (x: number) => Math.round(x * 100) + '%';
// A day read out loud: "the 25th" in English, "el 25" in Spanish, which does
// not use a suffix for dates.
const ORDINAL: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
export function ordinal(n: number, lang: Lang): string {
  if (lang !== 'en') return String(n);
  return n + ORDINAL[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)];
}
export const short = (r: string) => r.split('/')[1] || r;

export function mName(m: number, lang: Lang, style: 'long' | 'short' = 'long') {
  return cap(new Intl.DateTimeFormat(localeOf(lang), { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m, 1))));
}
export function dayLabel(key: string, lang: Lang) {
  return new Intl.DateTimeFormat(localeOf(lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(key + 'T00:00:00Z'));
}
export function shortDate(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(localeOf(lang), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso));
}
export function readAt(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(localeOf(lang), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
}
