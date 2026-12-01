import { describe, expect, it } from 'vitest';
import { canTransition, withViewTransition } from './viewTransition';

const host = (fn?: (update: () => void | Promise<void>) => unknown) => ({ startViewTransition: fn });

describe('canTransition', () => {
  it('needs the API and a reader who allows motion', () => {
    expect(canTransition(host(() => {}), false)).toBe(true);
    expect(canTransition(host(() => {}), true)).toBe(false);
    expect(canTransition(host(), false)).toBe(false);
    expect(canTransition({}, false)).toBe(false);
  });
});

describe('withViewTransition', () => {
  it('runs the update once, and hands it to the browser when it can', async () => {
    let ran = 0;
    withViewTransition(host(), false, () => { ran++; });
    expect(ran).toBe(1);

    let passed: (() => void | Promise<void>) | null = null;
    withViewTransition(host((cb) => { passed = cb; }), false, () => { ran++; });
    expect(ran).toBe(1);
    expect(typeof passed).toBe('function');
    await (passed as unknown as () => Promise<void>)();
    expect(ran).toBe(2);
  });

  it('still updates when the reader prefers less motion', () => {
    let ran = 0;
    const called: boolean[] = [];
    withViewTransition({ startViewTransition: () => { called.push(true); } }, true, () => { ran++; });
    expect(ran).toBe(1);
    expect(called).toEqual([]);
  });
});
