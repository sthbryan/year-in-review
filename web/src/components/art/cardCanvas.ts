// Paints the share card on a canvas. The palette is read from tokens.css, so
// the image follows the same two palettes as the page and no colour is written
// twice. Nothing here is Preact: it takes a model and returns a PNG data URL.
import { CARD_H, CARD_W, type CardModel } from '../../lib/card';

const SCALE = 2;
const PAD = 56;
const SANS = '"Geist",Inter,ui-sans-serif,system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif';
const MONO = '"Geist Mono",ui-monospace,Menlo,monospace';

interface Palette {
  ground: string; text: string; ink2: string; muted: string; border: string;
  chart: string; pos: string; neg: string; heat: string[];
}

/** The tokens live in CSS only; read them by asking the root for both themes. */
function palette(theme: 'light' | 'dark'): Palette {
  const root = document.documentElement;
  const prev = root.dataset.theme;
  root.dataset.theme = theme;
  const cs = getComputedStyle(root);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  const p: Palette = {
    ground: v('--ground'), text: v('--text'), ink2: v('--ink2'), muted: v('--muted'), border: v('--border'),
    chart: v('--chart'), pos: v('--positive'), neg: v('--negative'),
    heat: [v('--heat-0'), v('--heat-1'), v('--heat-2'), v('--heat-3'), v('--heat-4')],
  };
  if (prev === undefined) delete root.dataset.theme; else root.dataset.theme = prev;
  return p;
}

function track(ctx: CanvasRenderingContext2D, px: number) {
  // letterSpacing is recent; without it the type is just a little looser.
  try { (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`; } catch { /* older canvas */ }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, limit: number): string[] {
  const words = text.split(/\s+/), lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > max && line) { lines.push(line); line = w; } else line = next;
    if (lines.length === limit) break;
  }
  if (line && lines.length < limit) lines.push(line);
  return lines;
}

function draw(ctx: CanvasRenderingContext2D, m: CardModel, p: Palette) {
  ctx.fillStyle = p.ground;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, CARD_W - 1, CARD_H - 1);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = p.muted;
  ctx.font = `500 15px ${MONO}`;
  track(ctx, 2.2);
  ctx.fillText(m.eyebrow, PAD, 76);

  // The year, set like the page: oversized, tight, its own scale.
  ctx.fillStyle = p.text;
  ctx.font = `700 176px ${SANS}`;
  track(ctx, -8);
  ctx.fillText(m.year, PAD - 6, 250);
  track(ctx, 0);

  // The year in miniature, top right.
  const cell = 9, gap = 2, step = cell + gap;
  const gx = CARD_W - PAD - (53 * step - gap), gy = 52;
  for (let w = 0; w < m.weeks.length; w++) {
    for (let d = 0; d < 7; d++) {
      const lvl = m.weeks[w][d];
      if (lvl < 0) continue;
      ctx.fillStyle = p.heat[lvl];
      ctx.beginPath();
      ctx.roundRect(gx + w * step, gy + d * step, cell, cell, 1.6);
      ctx.fill();
    }
  }

  ctx.font = `400 24px ${SANS}`;
  ctx.fillStyle = p.ink2;
  track(ctx, -0.3);
  wrap(ctx, m.story, 800, 3).forEach((line, i) => ctx.fillText(line, PAD, 300 + i * 32));
  track(ctx, 0);

  // Six numbers in one ledger row.
  const colW = (CARD_W - PAD * 2) / m.stats.length;
  m.stats.forEach((s, i) => {
    const x = PAD + i * colW;
    ctx.fillStyle = s.tone === 'pos' ? p.pos : s.tone === 'neg' ? p.neg : p.text;
    ctx.font = `500 38px ${SANS}`;
    track(ctx, -1.2);
    ctx.fillText(s.value, x, 424);
    track(ctx, 0);
    ctx.fillStyle = p.muted;
    ctx.font = `500 11px ${MONO}`;
    track(ctx, 1.4);
    ctx.fillText(s.label.toUpperCase(), x, 448);
    track(ctx, 0);
  });

  ctx.fillStyle = p.border;
  ctx.fillRect(PAD, 476, CARD_W - PAD * 2, 1);

  const noteW = (CARD_W - PAD * 2) / m.notes.length;
  m.notes.forEach((n, i) => {
    const x = PAD + i * noteW;
    ctx.fillStyle = p.muted;
    ctx.font = `500 11px ${MONO}`;
    track(ctx, 1.4);
    ctx.fillText(n.label.toUpperCase(), x, 510);
    track(ctx, 0);
    ctx.fillStyle = p.text;
    ctx.font = `500 22px ${SANS}`;
    track(ctx, -0.4);
    ctx.fillText(n.value, x, 542);
    track(ctx, 0);
  });

  ctx.fillStyle = p.muted;
  ctx.font = `500 12px ${MONO}`;
  track(ctx, 0.6);
  ctx.fillText(`Year in Review · ${m.footer}`, PAD, 590);
  ctx.fillStyle = p.chart;
  ctx.fillRect(CARD_W - PAD - 40, 580, 40, 3);
  track(ctx, 0);
}

/** Draws the card at 2× and returns a PNG data URL ready for <img> and <a>. */
export async function cardPng(model: CardModel, theme: 'light' | 'dark'): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W * SCALE;
  canvas.height = CARD_H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  try { await document.fonts.ready; } catch { /* system fonts are fine */ }
  await Promise.all([
    document.fonts.load('700 176px "Geist"').catch(() => undefined),
    document.fonts.load('400 24px "Geist"').catch(() => undefined),
    document.fonts.load('500 15px "Geist Mono"').catch(() => undefined),
  ]);
  ctx.scale(SCALE, SCALE);
  draw(ctx, model, palette(theme));
  return canvas.toDataURL('image/png');
}
