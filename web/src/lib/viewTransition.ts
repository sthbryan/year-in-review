// Same-document view transitions: the browser snapshots the page, we change
// state, and it morphs between the two. Skipped when the reader asked for less
// motion, and when the API is missing (Safari before 18, older Firefox).
export interface TransitionHost {
  startViewTransition?: (update: () => void | Promise<void>) => unknown;
}

export function canTransition(host: TransitionHost, reduceMotion: boolean): boolean {
  return !reduceMotion && typeof host.startViewTransition === 'function';
}

const nextFrame = () => new Promise<void>((done) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => done());
  else setTimeout(done, 0);
});

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Preact applies state on a microtask, so the callback waits one frame before
// returning: the browser then captures the new layout, not the old one.
export function withViewTransition(host: TransitionHost, reduceMotion: boolean, update: () => void): void {
  if (!canTransition(host, reduceMotion)) { update(); return; }
  try {
    host.startViewTransition!(() => { update(); return nextFrame(); });
  } catch {
    // A browser that refuses a second transition mid-flight must not eat the
    // navigation with it: the page changes either way.
    update();
  }
}
