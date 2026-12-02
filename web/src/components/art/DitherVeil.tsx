import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import { quantize } from '../../lib/dither';

/** Cheap sine lookup: the field is evaluated ~50k times a frame. */
const TAU = Math.PI * 2;
const SIN = new Float32Array(2048);
for (let i = 0; i < 2048; i++) SIN[i] = Math.sin((i / 2048) * TAU);
const sin = (x: number) => SIN[((x * 326) | 0) & 2047];

function rgba(hex: string): [number, number, number] {
  const h = hex.trim().replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Animated ordered-dither veil. A plasma field is quantised through the 8x8
 * Bayer matrix into a few ink steps, painted on a canvas that is a few hundred
 * pixels wide and scaled up by CSS with `image-rendering: pixelated` — that is
 * the chunky 1-bit look, and it costs one fillRect per cell instead of a shader.
 * Pauses offscreen and renders a single still frame under reduced motion.
 */
export function DitherVeil({ cell = 6, levels = 4, speed = 0.55, class: cls, color = '--chart' }: {
  cell?: number; levels?: number; speed?: number; class?: string; color?: string;
}): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const css = getComputedStyle(document.documentElement);
    // Re-read on theme or palette change: the ink is a CSS variable either way.
    const ink = () => rgba(css.getPropertyValue(color).trim() || '#26251f');
    const [ir, ig, ib] = ink();

    let cols = 0, rows = 0, img: ImageData | null = null;
    let nx = new Float32Array(0), ny = new Float32Array(0), dist = new Float32Array(0);
    let raf = 0, last = 0, visible = true;

    // Ink ramp: step 0 is paper (fully transparent, the CSS ground shows
    // through), the last step is the accent at full strength.
    const ramp: Array<[number, number, number, number]> = [];
    for (let i = 0; i < levels; i++) {
      const k = i / (levels - 1);
      ramp.push([ir, ig, ib, Math.round(255 * (i === 0 ? 0 : 0.18 + 0.82 * k))]);
    }

    const build = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      cols = Math.max(4, Math.ceil(w / cell));
      rows = Math.max(4, Math.ceil(h / cell));
      canvas.width = cols;
      canvas.height = rows;
      img = ctx.createImageData(cols, rows);
      nx = new Float32Array(cols);
      ny = new Float32Array(rows);
      for (let x = 0; x < cols; x++) nx[x] = x / cols;
      for (let y = 0; y < rows; y++) ny[y] = y / rows;
      dist = new Float32Array(cols * rows);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const dx = nx[x] - 0.72, dy = ny[y] - 0.28;
          dist[y * cols + x] = Math.sqrt(dx * dx + dy * dy);
        }
      }
      paint(t);
    };

    let t = 0;
    const paint = (time: number) => {
      if (!img) return;
      const d = img.data;
      let i = 0;
      for (let y = 0; y < rows; y++) {
        const v = ny[y];
        for (let x = 0; x < cols; x++) {
          const u = nx[x];
          // Three cheap waves: drift + diagonal + a radial ring, the last one
          // gives the veil its centre-of-ink feel.
          const field = 0.5 + 0.42 * (
            sin(u * 5.5 + time) * 0.5 +
            sin((u + v) * 4.5 - time * 0.8) * 0.32 +
            sin(dist[y * cols + x] * 8 - time * 1.1) * 0.42
          ) / 1.24;
          const step = quantize(field, levels, x, y);
          const c = ramp[step];
          d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = c[3];
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = (now: number) => {
      // ~24fps is plenty for a dither ramp and keeps the main thread quiet.
      if (visible && now - last > 42) {
        t += speed * 0.02;
        paint(t);
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };

    build();
    const themeObs = new MutationObserver(() => {
      const [r, g, b] = ink();
      for (let i = 0; i < ramp.length; i++) ramp[i] = [r, g, b, ramp[i][3]];
      paint(t);
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    const ro = new ResizeObserver(() => build());
    ro.observe(canvas);

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
    io.observe(canvas);

    if (!reduce) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      themeObs.disconnect();
      ro.disconnect();
      io.disconnect();
    };
  }, [cell, levels, speed, color]);

  return <canvas ref={ref} class={`veil${cls ? ' ' + cls : ''}`} aria-hidden="true" />;
}
