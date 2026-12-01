// Ordered dithering (Bayer) helpers. Pure — no canvas, no DOM — so the maths is
// testable and both the canvas veil and the SVG chart fills share one matrix.

/** 8x8 Bayer matrix, normalised to (0..1). Values are (index + 0.5) / 64. */
export const BAYER8: number[][] = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
].reduce<number[][]>((rows, v, i) => {
  if (i % 8 === 0) rows.push([]);
  rows[rows.length - 1].push((v + 0.5) / 64);
  return rows;
}, []);

/**
 * Maps a tone in 0..1 to one of `levels` ink steps, offset by the matrix so
 * neighbouring cells pick different steps for the same tone. That is what turns
 * a smooth gradient into the crosshatched dither ramp.
 */
export function quantize(tone: number, levels: number, x: number, y: number): number {
  const t = tone <= 0 ? 0 : tone >= 1 ? 1 : tone;
  const scaled = t * (levels - 1);
  const base = Math.floor(scaled);
  const frac = scaled - base;
  const ink = base + (frac > BAYER8[y & 7][x & 7] ? 1 : 0);
  return ink > levels - 1 ? levels - 1 : ink;
}

/** The cells of an 8x8 tile that are inked at `density` (0..1). */
export function dotCells(density: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) if (density > BAYER8[y][x]) out.push([x, y]);
  }
  return out;
}

/** Fraction of a tile that `dotCells(density)` inks, for tests and legends. */
export function coverage(density: number): number {
  return dotCells(density).length / 64;
}
