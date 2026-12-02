# yir — design direction

## Direction

An annual report, not a SaaS dashboard. The subject world is the year-end
  statement: ruled pages, oversized numerals, monospace labels set like a ledger,
one ink that marks what is yours and nothing else — graphite by default, with
  clay, petrol and ochre as the reader's choice.

- **Audience and job:** a developer opening their year once, skimming the
  headline numbers, then drilling into a month and a PR. Often on a laptop, then
  screenshotted for a post.
- **Subject world:** the printed almanac — page rules, tabular figures, small
  caps labels, a single ink for the data that matters.
- **Signature element:** the year as an oversized numeral over a hairline rule,
  with the org named in monospace directly beneath it. The org picker is the
  cover page of the same report.
- **Will not:** glassmorphism (dark mode is ink, not blur), gradient meshes, cards inside cards,
  icon-per-stat decoration, marketing hero with a CTA.

## Palette

Four palettes, one set of token names. A palette is the page's ink — paper,
text and a single accent; the theme is the light it is read under. **Graphite**
is the default: near-black marks on warm grey paper, so the report reads first
and the hue stays out of the way. Clay, Petrol and Ochre are the same page in
another ink.

| Palette | `--chart` light | `--chart` dark | Ground light / dark |
|---|---|---|---|
| Graphite (default) | `#26251f` | `#dedcd4` | `#f4f3f0` / `#121211` |
| Clay | `#b3441f` | `#e98a60` | `#f6f2ec` / `#121110` |
| Petrol | `#0f5f66` | `#6ec7c1` | `#f2f3f0` / `#0f1212` |
| Ochre | `#8f5f0e` | `#e3b455` | `#f8f3e7` / `#131110` |

Within a palette the roles are fixed:

| Token | Role |
|---|---|
| `--ground` / `--surface` / `--raised` | page / raised data surfaces / pressed and selected fills |
| `--border` / `--rule` | card edge / row separator |
| `--text` / `--ink2` / `--muted` / `--axis` | ink / body prose / labels and hints / chart axes |
| `--chart` | the one accent: data, focus and the active affordance |
| `--positive` / `--negative` | added / removed lines only |
| `--heat-0…4` | the heat ramp, light to heavy in that palette's ink |

Colour carries exactly one meaning each; no tint is used for decoration.

### Dark

Dark is the same page lit from the other side: paper turns to ink, not to glass.
There is no glow, no gradient and no second accent to compensate. Every palette
has its own dark set, with the accent lifted until it holds contrast on the
ground, and its heat ramp turned around so the heavy end stays the bright one.

Three pairs exist so a surface can flip against the page instead of being fixed:
`--on-chart` (the mark drawn on the accent: paper on the light accent, ink on
the lifted one), `--ink-bg` / `--ink-fg` (the inverted pair itself: the selected
picker row and the skip link) and `--tip-bg` / `--tip-fg` (the tooltip, ink on
paper and lifted on ink). Charts read `var(--…)` as SVG fills, so a palette
change repaints them without touching a component, and the dither veil re-reads
its ink when `data-theme` or `data-accent` changes.

Theme is **Auto → Light → Dark**; `Auto` follows `prefers-color-scheme` and keeps
following it. Palette is one of the four, shown as a swatch and its name. Both
live in the Settings sheet, both are written to `localStorage`, and a tiny inline
script applies them before the first paint, so a dark reader never sees a white
flash and a clay reader never sees graphite.

## Type

- Sans (`Geist` → Inter → system) for numerals and prose. Headline
  `clamp(38px, 6.2vw, 82px)/0.94`, `-0.045em`; hero year `clamp(56px, 7vw, 80px)`.
- Mono (`Geist Mono` → ui-monospace) for anything the tool reads from an
  identity: org names, logins, row labels, keyboard hints. Uppercase, `0.09em`
  tracking, 11.5–12px — the rail is read at arm's length, not squinted at.
- Scripts: Geist carries Latin, Latin Extended, Cyrillic and Vietnamese. It has
  no lowercase Greek, so Greek comes from Inter in prose and from Noto Sans
  Mono in the ledger, which advances at the same 600/1000 as Geist Mono. CJK
  takes the platform's own face, since a slice that covers arbitrary names
  weighs megabytes. Every file carries a `unicode-range`, so a page read in
  Latin downloads only the two Latin files.
- Body 15px/1.5; prose 22px; section titles 22px/600; stat numerals
  `clamp(25px, 2.6vw, 34px)`.
- `font-variant-numeric: tabular-nums` everywhere: numbers must not jump.

## Spacing and shape

4px base, sections at 52px, page padding `clamp(24px, 4vw, 48px)`. One spread of
1472 (232 sidebar + 1240 of report) centered in the window, so a wide screen
gets equal paper on both sides instead of a column pinned to the sidebar.
Radius 10px on
cards, 8px on controls. Elevation is a 1px ring (`box-shadow: 0 0 0 1px`), never
a blur — the page has no drop shadows except the tooltip and hover lifts.

## Components

- **Org picker (cover):** an index card on paper, 720 wide and 16 radius, over
  a radial paper ground. Header (eyebrow, one-line question, one-line fact),
  then a 44-tall search field with a count, then 56-tall rows on one grid:
  2-digit index, 36px avatar, name, `You` tag, return hint. The active row
  inverts to ink and prints a dithered right edge; hover is a 4px dot wash.
  Footer is keycaps, not prose. There are no group headers: the order is fixed
  so the list is the same map at every keystroke.
- **Sidebar:** the report's cover. The account is a card with the name set in
  the large mono and a chevron for changing it; the years are a ledger index
  where the year in force is an ink block that *slides* between rows (38px
  pitch); the colophon is one Settings door. Light, palette, language, private
  names and the read stamp live in the sheet behind it.
- **Icons:** UI glyphs come from Lucide (`lucide-preact`), on its 24px grid at
  12–16px and 1.4–1.6 stroke, so they carry the same weight as the mono labels.
  The brand mark (four squares on an accent tile) is the one icon drawn here;
  chart marks are data, not icons, and stay hand-made SVG.
- **Stats:** one surface divided by hairlines, not six floating cards.
- **Tables:** sticky header, hairline rows, hover tint `#faf9f7`.
- **Footer:** the report's colophon, and a real `<footer>`: the mark, then a
  labelled definition list that answers what the numbers count and where a day
  begins, then the signature and a back-to-top control. Sentences, not formulas;
  no rule above it — space and the mark separate it from the data.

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
- **Picker card**: one veil at `cell 4`, 5 ink steps, 0.32 opacity, clipped by
  the card's top-right corner in the accent. It is the only colour on the cover.
- **Chart fills**: secondary series use an 8×8 `<pattern>` tile (26% tint plus
  inked cells) at a density per series, so a stacked bar reads as a printed ramp:
  commits 0.72, reviews 0.45, issues 0.22; open 0.70, draft 0.42, closed 0.20;
  removed lines 0.72. The primary series (PRs) stays solid — dither is texture,
  never a second accent.
- **Chart frame**: a 10px dot field marks the plot as paper, the y grid is a
  dashed hairline in `--rule`, ticks land on 1/2/5 steps, and every label is
  mono (`11px` ticks, `10.5px` values and categories) so the data ink stays the
  only coloured thing on the card. The viewBox is sized to the width the chart
  is drawn at, so those labels keep their size in a half-width card.
- **One annotation**: the tallest bar gets a 3px ink square, a hairline up to a
  mono `PEAK n` callout, and the rest of the bars keep their numbers only where
  there is room for them (months, weeks). A day chart with 30 labelled bars is a
  table: it shows the peak and leaves the rest to the hover.
- **Small multiples**: the twelve months are twelve tiles, not one chart with a
  y axis. Each tile prints its own total and its tallest week, and every tile
  shares one square-root scale — a 317-PR week would flatten the other eleven
  into a line. The exact numbers sit on the tiles, so the scale changes the
  distance and never the order.
- **Pace**: the year's commits accumulated against the straight line of an even
  year, labelled at the last point and on the reference and nowhere else. It
  answers "late or early" without an axis.

## Motion

`cubic-bezier(.2,.7,.2,1)`; 150ms for state, 600ms for the entry rise, max
stagger 45ms per item. The picker enters as a card (420ms) with rows revealed by
a 380ms clip-path wipe, 26ms apart, and leaves in 170ms before the next screen. Bars grow from their baseline, numbers count up once.
Navigations are same-document view transitions: the sidebar keeps its place while
the content crossfades with an 8px drift (140ms out, 220ms in). The reading
screen only appears if a read takes longer than 200ms, so a cached year goes
straight to the dashboard instead of flashing a loader for two frames. A read for
another year of the same account holds the page's own shape — a skeleton of the
hero, the six numbers, the heatmap and the twelve months — so the switch fills
the page in rather than blanking it. The year in force rides inside the ink block
that slides between rows of the rail.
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
