// Walking a short list with a keyboard: the year index runs vertically, the
// settings segments horizontally, and both answer to Home/End. Edges wrap, so
// holding an arrow never dead-ends on the first or last item. Pure, so the
// rules can be tested without a DOM.
export type Axis = 'x' | 'y';

const STEPS: Record<Axis, Record<string, number>> = {
  x: { ArrowLeft: -1, ArrowRight: 1 },
  y: { ArrowUp: -1, ArrowDown: 1 },
};

export function listTarget(count: number, current: number, key: string, axis: Axis): number | null {
  if (count <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const step = STEPS[axis][key];
  if (!step) return null;
  const i = Math.min(Math.max(current, 0), count - 1);
  return (i + step + count) % count;
}
