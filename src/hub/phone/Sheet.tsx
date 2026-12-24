"use client";

import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A dialog that comes up from the bottom of the phone. Closes on a tap outside, on Escape, and on its own button. Tab stays inside. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return onClose();
    const node = panel.current;
    if (e.key !== "Tab" || !node) return;
    const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
    const at = document.activeElement;
    const inside = node.contains(at) && at !== node;
    if (e.shiftKey ? !inside || at === items[0] : !inside || at === items.at(-1)) {
      e.preventDefault();
      (e.shiftKey ? items.at(-1) : items[0])?.focus();
    }
  });
  // Once, as it opens. The room behind changes all the time, and must not pull focus back to the top.
  useEffect(() => {
    const before = document.activeElement;
    panel.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handle = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handle);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", handle);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className="sheet-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className="sheet flex flex-col gap-4 outline-none">
        {children}
      </div>
    </div>
  );
}
