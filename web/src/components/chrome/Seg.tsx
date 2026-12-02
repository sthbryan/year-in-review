import { useEffect, useRef } from 'preact/hooks';
import type { JSX } from 'preact';
import { listTarget } from '../../lib/roving';

export interface SegItem<T extends string> { key: T; label: JSX.Element | string; class?: string }

/**
 * A small group of choices (theme, palette, language). One tab stop, always the
 * chosen segment; arrows walk the group and pick as they go, the way a radio
 * group does, and Home/End jump to the ends. Without this, every segment was
 * its own tab stop and the arrows did nothing.
 */
export function Seg<T extends string>({ items, value, onPick, label, class: cls }: {
  items: SegItem<T>[]; value: T; onPick: (v: T) => void; label: string; class?: string;
}): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  // The pick travels through a view transition, so `value` can still be the old
  // one when the next key arrives. This cursor moves on the key, which keeps
  // held arrows stepping instead of landing on the same segment twice.
  const cursor = useRef(value);
  useEffect(() => { cursor.current = value; }, [value]);

  const onKey = (e: JSX.TargetedKeyboardEvent<HTMLDivElement>) => {
    const here = items.findIndex((it) => it.key === cursor.current);
    const next = listTarget(items.length, here < 0 ? 0 : here, e.key, 'x');
    if (next == null) return;
    e.preventDefault();
    const group = root.current;
    // Focus moves on the key itself, not on a frame: under a view transition
    // requestAnimationFrame is throttled, and the arrow walk lost its place.
    (group?.children[next] as HTMLElement | undefined)?.focus();
    cursor.current = items[next].key;
    if (items[next].key !== value) onPick(items[next].key);
  };

  return (
    <div class={cls ? `card-seg ${cls}` : 'card-seg'} role="group" aria-label={label} ref={root} onKeyDown={onKey}>
      {items.map((it) => (
        <button key={it.key} type="button" class={it.class} tabIndex={it.key === value ? 0 : -1}
          aria-pressed={it.key === value} onClick={() => { cursor.current = it.key; onPick(it.key); }}>{it.label}</button>
      ))}
    </div>
  );
}
