"use client";

/** What both kinds of phone screens have under and around the thumb. */

import { INK } from "@/components/cast/ink";

export function Print() {
  return (
    <svg viewBox="-60 -76 120 152" className="hum-print" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" aria-hidden>
      <path d="M-46 34C-52 2 -50 -28 -34 -46S20 -66 38 -44S52 6 46 38" />
      <path d="M-29 52C-37 18 -37 -14 -24 -29S14 -42 25 -27S36 18 27 54" />
      <path d="M-11 64C-21 28 -22 0 -13 -11S9 -20 14 -9S20 26 9 66" />
      <path d="M0 6C2 22 1 40 -2 56" />
    </svg>
  );
}

/** An iPhone shows a magnifying glass over a thumb that stays put, unless the touch is taken away from it. A tap that wakes the speaker has to stay a tap. */
export function noLoupe(el: HTMLDivElement | null) {
  const mine = (e: TouchEvent) => e.cancelable && el?.dataset.asleep === undefined && e.preventDefault();
  el?.addEventListener("touchstart", mine, { passive: false });
  return () => el?.removeEventListener("touchstart", mine);
}

/** For whoever stayed too long. */
export function BlownFuse() {
  return (
    <svg viewBox="-110 -110 220 180" className="w-56" aria-hidden>
      <g fill="none" stroke="#c8bfd6" strokeWidth="6" strokeLinecap="round">
        <path className="hum-wisp" d="M-6 -38q-14 -14 0 -28t0 -30" />
        <path className="hum-wisp" style={{ animationDelay: "-1.2s" }} d="M16 -36q12 -12 0 -24t2 -26" />
      </g>
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <rect x="-58" y="-24" width="116" height="48" rx="8" fill="#e6f1f6" />
        <path d="M-44 0H-18l8 -9M44 0H22l-10 10" fill="none" stroke="#d3a052" strokeWidth="6" />
        <path d="M-22 -22Q0 -40 26 -22L34 22Q4 34 -28 22z" fill="#2b2233" stroke="none" opacity=".88" />
        <rect x="-92" y="-30" width="38" height="60" rx="7" fill="#d3a052" />
        <rect x="54" y="-30" width="38" height="60" rx="7" fill="#d3a052" />
        <path d="M-82 -16v32M82 -16v32" stroke="#a87532" strokeWidth="6" />
      </g>
    </svg>
  );
}
