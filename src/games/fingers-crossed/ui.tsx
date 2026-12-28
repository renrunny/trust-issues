/** Shared building blocks of this game's TV and phone screens. */

import type { CSSProperties } from "react";
import { cx } from "@/hub/kit";
import { memberOf } from "./cast/cast";
import { HandFace, type Mood } from "./cast/Hand";

export { cx, fmt, listNames, signed } from "@/hub/kit";

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th" */
export function ordinal(n: number): string {
  const teens = n % 100;
  if (teens >= 11 && teens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The wordmark. Size it with a font-size class on the parent or via `className`. */
export function Logo({ className, stacked = false }: { className?: string; stacked?: boolean }) {
  return (
    <span
      role="img"
      aria-label="Fingers Crossed"
      className={cx("fc-font-display inline-flex -rotate-2 leading-none whitespace-nowrap", stacked ? "flex-col items-center" : "items-baseline gap-[0.26em]", className)}
    >
      <span aria-hidden className="fc-outlined">
        Fingers
      </span>
      <span aria-hidden className={cx("fc-outlined", stacked && "mt-[-0.12em] ml-[0.45em]")} style={{ color: "var(--color-gold)" }}>
        Crossed
      </span>
    </span>
  );
}

const RAYS = Array.from({ length: 18 }, (_, i) => {
  const at = (k: number): string => {
    const a = (k / 36) * 2 * Math.PI;
    return `${(100 * Math.cos(a)).toFixed(3)} ${(100 * Math.sin(a)).toFixed(3)}`;
  };
  return `M0 0L${at(i * 2)}L${at(i * 2 + 1)}Z`;
}).join("");

/** The sunburst behind everything. */
export function Rays({ a, b, y, className }: { a?: string; b?: string; y?: string; className?: string }) {
  const style = { ...(a ? { "--ray-a": a } : {}), ...(b ? { "--ray-b": b } : {}), ...(y ? { "--ray-y": y } : {}) } as CSSProperties;
  return (
    <div aria-hidden className={cx("fc-rays", className)} style={style}>
      <svg viewBox="-100 -100 200 200">
        <path d={RAYS} />
      </svg>
    </div>
  );
}

/** A player's hand on their own colour. Size with a font-size class: the disc is 1.8em wide. */
export function Avatar({
  index,
  mood = "grin",
  className,
  ring,
  dim,
  style,
}: {
  index: number;
  /** How they are taking it. */
  mood?: Mood;
  className?: string;
  /** Outline colour, e.g. "var(--color-gold)". */
  ring?: string;
  /** Greyed out (disconnected, sitting out). */
  dim?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={cx("inline-flex size-[1.8em] shrink-0 overflow-hidden rounded-full border-[0.1em] border-ink leading-none select-none", dim && "opacity-60 grayscale", className)}
      style={{ background: memberOf(index).back, boxShadow: ring ? `0 0 0 0.14em ${ring}` : undefined, ...style }}
    >
      <HandFace index={index} mood={dim ? "asleep" : mood} />
    </span>
  );
}
