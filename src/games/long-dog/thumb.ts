"use client";

/**
 * One thumb anywhere on the phone. What counts is when the glass felt it, not
 * when this phone got round to telling us: a slow one is late with both, and
 * judge() only sees the first.
 */

import { useEffect, useRef, type RefObject } from "react";
import type { Press } from "./engine";

/** No phone is later than this with a finger. Anything above is another clock. */
export const LATEST = 0.4;
const lag = (e: Event): number => {
  const late = (performance.now() - e.timeStamp) / 1000;
  return late > 0 && late < LATEST ? late : 0;
};

/** Every thumb since `key` changed. `on` is false while there is nothing to tap. */
export function useThumb(box: RefObject<HTMLElement | null>, playhead: () => number, on: boolean, key: string, feel: (down: boolean) => void): RefObject<Press[]> {
  const presses = useRef<Press[]>([]);
  const felt = useRef(feel);
  useEffect(() => {
    felt.current = feel;
  });
  useEffect(() => {
    presses.current = [];
  }, [key]);

  useEffect(() => {
    const el = box.current;
    if (!el || !on) return;
    let finger: number | "mouse" | "key" | null = null;
    const close = (at: number): boolean => {
      const last = presses.current[presses.current.length - 1];
      if (!last || last.up !== null) return false;
      last.up = Math.max(last.down, at);
      return true;
    };
    const down = (e: Event, who: typeof finger) => {
      const at = playhead() - lag(e);
      // A second thumb takes over from the first: somebody who taps with two taps twice.
      close(at);
      finger = who;
      presses.current.push({ down: at, up: null });
      felt.current(true);
    };
    const up = (e: Event | null) => {
      finger = null;
      if (close(playhead() - (e ? lag(e) : 0))) felt.current(false);
    };
    const touchDown = (e: TouchEvent) => {
      // No zoom, no mouse afterwards.
      if (e.cancelable) e.preventDefault();
      down(e, e.changedTouches[0].identifier);
    };
    const touchUp = (e: TouchEvent) => {
      if ([...e.changedTouches].some((t) => t.identifier === finger)) up(e);
    };
    const mouseDown = (e: MouseEvent) => e.button === 0 && down(e, "mouse");
    const mouseUp = (e: MouseEvent) => finger === "mouse" && up(e);
    const keyDown = (e: KeyboardEvent) => {
      if ((e.key !== " " && e.key !== "Enter") || e.repeat || (e.target !== document.body && !el.contains(e.target as Node))) return;
      e.preventDefault();
      down(e, "key");
    };
    const keyUp = (e: KeyboardEvent) => finger === "key" && up(e);
    // A call, a notification, another app: nobody is holding any more.
    const away = () => up(null);
    el.addEventListener("touchstart", touchDown, { passive: false });
    el.addEventListener("touchend", touchUp);
    el.addEventListener("touchcancel", touchUp);
    el.addEventListener("mousedown", mouseDown);
    window.addEventListener("mouseup", mouseUp);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    return () => {
      away();
      el.removeEventListener("touchstart", touchDown);
      el.removeEventListener("touchend", touchUp);
      el.removeEventListener("touchcancel", touchUp);
      el.removeEventListener("mousedown", mouseDown);
      window.removeEventListener("mouseup", mouseUp);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
    };
  }, [box, on, playhead]);
  return presses;
}
