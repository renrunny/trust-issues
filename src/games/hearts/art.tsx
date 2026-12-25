/** Small drawings that only Hearts needs. All of them size with the font. */

import type { CSSProperties } from "react";
import { SuitSign } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";

interface Sign {
  className?: string;
  style?: CSSProperties;
}

const HEART = "M0 44C-15 29-47 9-47-17-47-34-34-45-21-45-11-45-3-39 0-30 3-39 11-45 21-45 34-45 47-34 47-17 47 9 15 29 0 44Z";

/** Hearts that can't be led yet have a padlock on them. */
export function HeartSign({ locked, className, style }: Sign & { locked: boolean }) {
  return (
    <svg viewBox="-54 -54 108 108" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", ...style }}>
      <path d={HEART} fill={locked ? "#8d5f8b" : "var(--color-coral)"} />
      {locked && (
        <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
          <path d="M-15 4V-10a15 15 0 0 1 30 0V4" fill="none" stroke={INK} strokeWidth="19" />
          <path d="M-15 4V-10a15 15 0 0 1 30 0V4" fill="none" stroke="#fff8ec" strokeWidth="8" />
          <rect x="-26" y="0" width="52" height="38" rx="9" fill="var(--color-gold)" />
          <circle cy="17" r="4" fill={INK} />
        </g>
      )}
    </svg>
  );
}

/** Somebody may be after the moon, or has shot it. */
export function MoonSign({ className, style }: Sign) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", ...style }}>
      <path d="M25 3C12 4 5 13 6 23s11 16 21 13c4-1 7-3 9-6-9 2-17-2-19-10S18 6 25 3Z" fill="#ffe58a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

/** Ahead so far: fewest points. */
export function CrownSign({ className, style }: Sign) {
  return (
    <svg viewBox="0 0 24 20" aria-hidden className={className} style={{ display: "inline-block", width: "1.1em", height: "0.92em", verticalAlign: "-0.06em", ...style }}>
      <path d="M1.5 4.5 7 9l5-8 5 8 5.5-4.5L20 18H4Z" fill="var(--color-gold)" />
    </svg>
  );
}

const THIRTEEN = Array.from({ length: 13 }, (_, i) => i);

/** All the hearts there are. The ones that somebody has caught are only holes. */
export function Pips({ left }: { left: number }) {
  return (
    <span className="hrt-pips" aria-hidden>
      {THIRTEEN.map((i) => (
        <SuitSign key={i} suit="H" fill={i < left ? "var(--color-coral)" : "#ffffff26"} />
      ))}
    </span>
  );
}
