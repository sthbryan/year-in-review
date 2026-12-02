import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * The width a chart is drawn at. A drawing has one set of label sizes, so a
 * 1120-unit chart squeezed into a phone halved them to four pixels, and a
 * 520-unit one stretched across a tablet printed them at fifteen. This measures
 * the box the chart occupies and draws at that width, so every axis and every
 * value keeps the size the chart was designed with. The prop is the first
 * paint's width, before the box has been measured.
 */
export function useWidth(design: number) {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(design);
  useEffect(() => {
    const svg = ref.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    ro.observe(svg);
    return () => ro.disconnect();
  }, [design]);
  return [ref, width] as const;
}
