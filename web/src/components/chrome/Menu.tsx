import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';

export interface MenuOption { key: string; label: string; icon?: ComponentChildren }

// A small popover menu: one trigger, a list of exclusive choices. Chosen over a
// cycling button because three states (Auto, Light, Dark) have no natural order,
// and over a segmented control because the panel gives each choice its name and
// icon in full — the pattern a settings surface uses when it has room to explain.
export function Menu({ label, value, options, onPick, align, trigger }: {
  label: string; value: string; options: MenuOption[];
  onPick: (key: string) => void;
  /** which edge of the trigger the panel hangs from */
  align?: 'start' | 'end';
  trigger: (current: MenuOption) => ComponentChildren;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.key === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  // Opening moves focus into the list, on the choice in force.
  useEffect(() => {
    if (!open) return;
    const items = choices();
    (items.find((i) => i.getAttribute('aria-checked') === 'true') ?? items[0])?.focus();
  }, [open]);

  const choices = () => [...(panel.current?.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]') ?? [])];

  const onKeys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      btn.current?.focus();
      return;
    }
    const items = choices(), at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => { e.preventDefault(); items[i]?.focus(); };
    if (e.key === 'ArrowDown') go((at + 1) % items.length);
    if (e.key === 'ArrowUp') go((at - 1 + items.length) % items.length);
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(items.length - 1);
  };

  return (
    <div class="menu" ref={wrap}>
      <button ref={btn} class="menu-btn" aria-haspopup="menu" aria-expanded={open} aria-label={label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } }}>
        {trigger(current)}
      </button>
      {open ? (
        <div ref={panel} class={`menu-panel${align === 'end' ? ' end' : ''}`} role="menu" aria-label={label} onKeyDown={onKeys}>
          {options.map((o) => (
            <button key={o.key} role="menuitemradio" class="menu-item" aria-checked={o.key === value}
              onClick={() => { onPick(o.key); setOpen(false); btn.current?.focus(); }}>
              {o.icon}<span>{o.label}</span>
              <svg class="mk" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5 6.4 12 13 4.5" /></svg>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
