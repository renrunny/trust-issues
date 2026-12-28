"use client";

/**
 * Everybody's fingers on one phone. The runaways are no buttons: two arms come
 * from two sides, a palm lies on it, and all of that has to count in the same
 * frame. So the counter takes the touches itself, as many as there are.
 *
 * A finger that stays is remembered with its place, because it may be lying
 * there when somebody gets a number.
 */

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { WIDE } from "./stage";

export interface Finger {
  /** Where it is, and how thick, in units of the stage. */
  x: number;
  y: number;
  r: number;
}

/** What a mouse counts as. */
const MOUSE = -1;

/** Fingers on the element that gets the ref. `down` hears of each as it lands, before the next picture. */
export function useFingers(live: boolean, down: (f: Finger) => void): { ref: (root: HTMLElement | null) => (() => void) | undefined; fingers: RefObject<Map<number, Finger>> } {
  const fingers = useRef(new Map<number, Finger>());
  const now = useRef({ live, down });
  useEffect(() => {
    now.current = { live, down };
    if (!live) fingers.current.clear();
  });

  const ref = useCallback((root: HTMLElement | null) => {
    if (!root) return;
    const held = fingers.current;
    const place = (x: number, y: number, r: number): Finger => {
      const box = root.getBoundingClientRect();
      const k = WIDE / (box.width || WIDE);
      return { x: (x - box.left) * k, y: (y - box.top) * k, r: r * k };
    };
    /** An ellipse, if the phone tells. A flat hand is much longer than it is wide. */
    const thick = (t: Touch) => Math.sqrt(Math.max(1, t.radiusX || 1) * Math.max(1, t.radiusY || 1));
    const touch = (e: TouchEvent) => {
      if (!now.current.live) return;
      if (e.cancelable) e.preventDefault();
      // Nobody says goodbye for a finger whose screen has changed under it.
      const there = new Set(Array.from(e.touches, (t) => t.identifier));
      for (const id of held.keys()) if (id !== MOUSE && !there.has(id)) held.delete(id);
      for (const t of Array.from(e.changedTouches)) {
        if (e.type === "touchend" || e.type === "touchcancel") {
          held.delete(t.identifier);
          continue;
        }
        const f = place(t.clientX, t.clientY, thick(t));
        held.set(t.identifier, f);
        if (e.type === "touchstart") now.current.down(f);
      }
    };
    const mouse = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !now.current.live) return;
      if (e.type === "pointerdown") {
        const f = place(e.clientX, e.clientY, 1);
        held.set(MOUSE, f);
        now.current.down(f);
      } else if (e.type === "pointermove") {
        if (held.has(MOUSE)) held.set(MOUSE, place(e.clientX, e.clientY, 1));
      } else held.delete(MOUSE);
    };
    const gone = () => {
      if (document.hidden) held.clear();
    };
    const kinds = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
    const clicks = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerleave"] as const;
    for (const kind of kinds) root.addEventListener(kind, touch, { passive: false });
    for (const kind of clicks) root.addEventListener(kind, mouse);
    document.addEventListener("visibilitychange", gone);
    return () => {
      for (const kind of kinds) root.removeEventListener(kind, touch);
      for (const kind of clicks) root.removeEventListener(kind, mouse);
      document.removeEventListener("visibilitychange", gone);
      held.clear();
    };
  }, []);
  return { ref, fingers };
}
