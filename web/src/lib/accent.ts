// The palette is a choice about ink, not about the data: four of them, each a
// full set of tokens for light and dark. Kept as a list so the picker, the
// stored value and the document attribute can never drift apart.
export type Accent = 'graphite' | 'clay' | 'petrol' | 'ochre';

export const ACCENTS: Accent[] = ['graphite', 'clay', 'petrol', 'ochre'];

export const DEFAULT_ACCENT: Accent = 'graphite';

/** Palette names are proper nouns; they read the same in both languages. */
export const ACCENT_NAMES: Record<Accent, string> = {
  graphite: 'Graphite',
  clay: 'Clay',
  petrol: 'Petrol',
  ochre: 'Ochre',
};

export const parseAccent = (v: string | null): Accent =>
  (ACCENTS as string[]).includes(v ?? '') ? (v as Accent) : DEFAULT_ACCENT;
