import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import { big, fmt } from '../../lib/format';
import { SCOLOR, type Status } from '../../lib/aggregate';
import type { Lang } from '../../i18n';

export interface StatItem { l: string; v: string; raw?: number; big?: boolean; sign?: string; cls?: string; d?: Status }

function CountUp({ target, isBig, sign, lang, cls }: {
  target: number; isBig: boolean; sign: string; lang: Lang; cls: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = sign + (isBig ? big(target, lang) : fmt(target, lang)); return; }
    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const k = Math.min(1, (now - start) / 900), e = 1 - Math.pow(1 - k, 3);
      el.textContent = sign + (isBig ? big(Math.round(target * e), lang) : fmt(Math.round(target * e), lang));
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [target, isBig, sign, lang]);
  return <div class={`v ${cls}`} ref={ref}>{sign + (isBig ? big(target, lang) : fmt(target, lang))}</div>;
}

export function StatsRow({ items, lang }: { items: StatItem[]; lang: Lang }): JSX.Element {
  return (
    <div class="stats">
      {items.map((x, i) => (
        <div class="stat rise" style={{ '--d': `${80 + i * 60}ms` }} key={x.l}>
          {x.raw != null
            ? <CountUp target={x.raw} isBig={!!x.big} sign={x.sign || ''} lang={lang} cls={x.cls || ''} />
            : <div class={`v ${x.cls || ''}`}>{x.v}</div>}
          <div class="l">{x.d ? <i class="dot" style={{ background: SCOLOR[x.d] }}></i> : null}{x.l}</div>
        </div>
      ))}
    </div>
  );
}
