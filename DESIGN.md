# yir — design direction

## Direction

An annual report, not a SaaS dashboard. The subject world is the year-end
statement: ruled pages, oversized numerals, monospace labels set like a ledger,
one accent that marks what is yours and nothing else.

- **Audience and job:** a developer opening their year once, skimming the
  headline numbers, then drilling into a month and a PR. Often on a laptop, then
  screenshotted for a post.
- **Subject world:** the printed almanac — page rules, tabular figures, small
  caps labels, a single ink blue for the data that matters.
- **Signature element:** the year as an oversized numeral over a hairline rule,
  with the org named in monospace directly beneath it. The org picker is the
  cover page of the same report.
- **Will not:** dark glassmorphism, gradient meshes, cards inside cards,
  icon-per-stat decoration, marketing hero with a CTA.

## Palette

| Token | Value | Role |
|---|---|---|
| `--ground` | `#f4f3f1` | page (warm paper, not white) |
| `--surface` | `#ffffff` | raised data surfaces only |
| `--border` / `--rule` | `#e6e6e6` / `#ecebe8` | card edge / row separator |
| `--text` | `#0a0a0a` | ink, and the selected row fill |
| `--ink2` | `#3d3d3d` | body prose |
| `--muted` | `#6b6b6b` | labels, hints |
| `--chart` | `#1d5fbf` | one accent: data, focus, active affordance |
| `--positive` / `--negative` | `#2e7d32` / `#c4242a` | added / removed lines only |

Colour carries exactly one meaning each; no tint is used for decoration.

## Type

- Sans (`Geist` → Inter → system) for numerals and prose. Headline
  `clamp(38px, 6.2vw, 82px)/0.94`, `-0.045em`; hero year `clamp(56px, 7vw, 80px)`.
- Mono (`Geist Mono` → ui-monospace) for anything the tool reads from an
  identity: org names, logins, row labels, keyboard hints. Uppercase, `0.09em`
  tracking, 11px.
- Body 14px/1.5; prose 20px; section titles 20px/600.
- `font-variant-numeric: tabular-nums` everywhere: numbers must not jump.

## Spacing and shape

4px base, sections at 52px, page padding `clamp(20px, 6vw, 88px)`. Radius 10px on
cards, 8px on controls. Elevation is a 1px ring (`box-shadow: 0 0 0 1px`), never
a blur — the page has no drop shadows except the tooltip and hover lifts.

## Components

- **Org picker (cover):** full-viewport grid, headline left, ruled rows of org
  names in mono. The active row inverts to ink with white text. Search is a
  single underlined field, not a box.
- **Sidebar:** scope first (org switcher, then user), years as a vertical list,
  language and refresh pinned to the bottom.
- **Stats:** one surface divided by hairlines, not six floating cards.
- **Tables:** sticky header, hairline rows, hover tint `#faf9f7`.

## Dither

The print metaphor is literal: gradients are quantised through an **8×8 Bayer
matrix** (`web/src/lib/dither.ts`) instead of being blended.

- `quantize(tone, levels, x, y)` carries the fractional part into the next ink
  step, so a tone of 0.42 inks 42% of a tile. Same matrix in canvas and SVG.
- **Veil** (`components/Dither.tsx`): three cheap sine fields on a canvas 6 CSS px
  per cell — an 80×40-ish buffer — scaled up with `image-rendering: pixelated`,
  4 ink steps of the accent, ~24fps, radial mask so it bleeds into the page.
  It is the hero's only decoration. Pauses offscreen and paints one still frame
  under `prefers-reduced-motion`.
- **Chart fills**: secondary series use an 8×8 `<pattern>` tile (26% tint plus
  inked cells) at a density per series, so a stacked bar reads as a printed ramp:
  commits 0.72, reviews 0.45, issues 0.22; open 0.70, draft 0.42, closed 0.20;
  removed lines 0.72. The primary series (PRs) stays solid — dither is texture,
  never a second accent.

## Motion

`cubic-bezier(.2,.7,.2,1)`; 150ms for state, 600ms for the entry rise, max
stagger 45ms per item. Bars grow from their baseline, numbers count up once.
Everything is cancelled under `prefers-reduced-motion: reduce`.

## Do / Don't

- Do let one accent mean "yours" — active row, merged PR, focus ring.
- Do keep every interactive element's hover, focus-visible and active state.
- Don't add a second accent colour, a serif display face, or a chart library.
- Don't put a card around a single number; only data surfaces get a ring.

## References

Ideas borrowed; no code, assets or fonts copied.

- `sites/atomic-tessellator.md` — measured headline over a neutral ground, data drawn as line work.
- `sites/plausible.md` — compact one-page dashboard: scope, numbers, then
  breakdowns, with no navigation chrome per section.
- `sites/dataviz-project.md` — chart forms chosen by the shape of the data.

Not checked: the atlas runs from its bundled snapshot (2026-11-30), so site
pages, style files and live examples were unavailable; the direction above is
written from the catalogue descriptions and the project's existing tokens.
