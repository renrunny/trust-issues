"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";

/**
 * Holds one scene. If the scene is taller or wider than the space it has
 * (a very long question, eleven long answers), the whole scene is scaled
 * down to fit rather than being cut off.
 */
export function Fit({ children, className }: { children: ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    // The last width ratio that could be trusted (see below).
    let wide = 1;
    let frame = 0;
    const measure = (readWidth: boolean) => {
      // Entrances start scaled up or shifted (a stamp begins at 2.6 times its size), which inflates
      // scrollWidth for a moment. So the width is only read once every entrance has landed.
      // offsetHeight is never affected by transforms, and neither value sees our own scale.
      const moving =
        typeof i.getAnimations === "function" &&
        typeof CSSAnimation !== "undefined" &&
        i
          .getAnimations({ subtree: true })
          .some((a) => a instanceof CSSAnimation && a.playState !== "finished" && a.effect?.getComputedTiming().iterations !== Infinity);
      if (readWidth && !moving) wide = o.clientWidth / Math.max(1, i.scrollWidth);
      const next = Math.min(1, o.clientHeight / Math.max(1, i.offsetHeight), wide);
      setScale((prev) => (Math.abs(prev - next) < 0.004 ? prev : next));
    };
    // "animationend" fires before that frame's layout, so the final position of an entrance is only
    // measurable a frame later. Waiting two keeps a busy machine honest.
    const settle = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => measure(true));
      });
    };
    const changed = () => {
      measure(false);
      settle();
    };
    const observer = new ResizeObserver(changed);
    observer.observe(o);
    observer.observe(i);
    // A new scene can be exactly as tall as the last one, so also look again when the content changes.
    const swaps = new MutationObserver(changed);
    swaps.observe(i, { childList: true, subtree: true });
    i.addEventListener("animationend", settle);
    i.addEventListener("animationcancel", settle);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      swaps.disconnect();
      i.removeEventListener("animationend", settle);
      i.removeEventListener("animationcancel", settle);
    };
  }, []);

  return (
    <div ref={outer} className={cx("relative min-h-0 flex-1", className)}>
      <div
        ref={inner}
        className="flex min-h-full w-full flex-col"
        style={scale < 1 ? { transform: `scale(${scale})`, transformOrigin: "50% 0" } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
