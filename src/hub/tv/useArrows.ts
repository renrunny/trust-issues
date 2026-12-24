"use client";

import { useEffect, type RefObject } from "react";

/**
 * Arrow keys move between buttons by where they are on screen, so the TV can
 * be driven with a keyboard or a TV remote and no mouse. The page has one of
 * these for everything on it, and each dialog its own while it is open.
 */
export function useArrows(area: RefObject<HTMLElement | null>, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      const root = area.current;
      if (!way || !root || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const from = document.activeElement;
      if (from instanceof HTMLInputElement) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      if (!(from instanceof HTMLElement) || !root.contains(from)) {
        e.preventDefault();
        (root.querySelector<HTMLElement>("[data-main]:not([disabled]), [data-first] button:not([disabled])") ?? items[0]).focus();
        return;
      }
      const a = from.getBoundingClientRect();
      const [dx, dy] = way;
      let best: HTMLElement | null = null;
      let bestCost = Infinity;
      for (const el of items) {
        if (el === from) continue;
        const b = el.getBoundingClientRect();
        const x = b.left + b.width / 2 - (a.left + a.width / 2);
        const y = b.top + b.height / 2 - (a.top + a.height / 2);
        const along = x * dx + y * dy;
        const across = Math.abs(x * dy) + Math.abs(y * dx);
        // Something counts as "that way" if it lies past the edge of where we are, or clearly in that direction.
        if (along <= 4 || (across > along * 2.5 && along < (dx ? a.width : a.height) / 2)) continue;
        const cost = along + across * 2;
        if (cost < bestCost) {
          best = el;
          bestCost = cost;
        }
      }
      // Nothing that way: the key is left to scroll whatever can be scrolled.
      if (!best) return;
      e.preventDefault();
      best.focus();
      best.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [area, enabled]);
}
