import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * Whether a strip still has content past its right edge. A hint that is always
 * drawn would claim a scroll the strip does not have, and one that never goes
 * away keeps pointing at the end; this answers both, on scroll and on resize.
 */
export function useScrollX<A extends HTMLElement>() {
  const ref = useRef<A>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 1);
    check();
    const frame = requestAnimationFrame(check);
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    ro?.observe(el);
    // The years are measured with the fallback font until the webfont lands.
    document.fonts?.ready.then(check).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
      ro?.disconnect();
    };
  }, []);
  return [ref, more] as const;
}
