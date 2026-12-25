/** Ten Thousand: what the shared pieces don't have. A dice cup, a flame and a crown, all sized by the font. */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";

interface ArtProps {
  className?: string;
  style?: CSSProperties;
}

const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** One lick of fire: 1em wide, 1.3em tall, standing on its lower edge. */
export function Flame({ className, style }: ArtProps) {
  return (
    <svg viewBox="0 0 100 130" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1.3em", overflow: "visible", ...style }}>
      <path d="M50 126C18 126 5 104 8 80 10 62 22 54 24 36 34 42 38 50 38 58 46 44 50 24 42 5 66 14 80 38 78 62 84 58 86 50 86 44 98 62 98 78 94 92 90 114 74 126 50 126Z" fill="#ff6a2b" {...line} />
      <path d="M51 120C32 120 24 106 27 90 29 80 37 74 39 64 46 70 48 76 48 80 55 72 58 62 56 50 70 60 77 78 76 94 75 110 66 120 51 120Z" fill="#ffcc3d" />
      <path d="M52 118C42 118 37 110 39 101 41 94 47 90 50 82 60 90 65 98 64 106 63 113 59 118 52 118Z" fill="#fff6c9" />
    </svg>
  );
}

/** Whoever is in front wears it. */
export function CrownMark({ className, style }: ArtProps) {
  return (
    <svg viewBox="-48 -56 96 66" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "0.7em", overflow: "visible", ...style }}>
      <path d="M-34 0L-40 -38L-20 -22L0 -46L20 -22L40 -38L34 0Q0 9 -34 0Z" fill="#ffcc3d" {...line} strokeWidth={8} />
      <circle cx="0" cy="-47" r="8" fill="#ff5470" {...line} strokeWidth={6} />
    </svg>
  );
}

const IN_THE_CUP = [
  { value: 5, left: 0.17, top: 0.08, turn: -18 },
  { value: 1, left: 0.52, top: 0.02, turn: 14 },
  { value: 4, left: 0.36, top: 0.15, turn: 4 },
];

/** The dice before the first roll of a turn. 1em wide, 1.15em tall. */
export function Cup({ className, style }: ArtProps) {
  return (
    <span aria-hidden className={`relative inline-block ${className ?? ""}`} style={{ width: "1em", height: "1.15em", ...style }}>
      {IN_THE_CUP.map((d) => (
        <span key={d.value} className="absolute" style={{ left: `${d.left}em`, top: `${d.top}em` }}>
          <Die decorative value={d.value} style={{ display: "block", width: "0.32em", height: "0.32em", transform: `rotate(${d.turn}deg)` }} />
        </span>
      ))}
      <svg viewBox="0 0 200 230" className="absolute inset-0 size-full" style={{ overflow: "visible" }}>
        <path d="M22 68L40 206Q42 222 58 222H142Q158 222 160 206L178 68Q100 92 22 68Z" fill="#a4532a" {...line} strokeWidth={8} />
        <path d="M150 77L136 219H142Q158 219 160 204L177 70Q164 75 150 77Z" fill="#5f2a17" opacity="0.5" />
        <path d="M29 122Q100 144 171 122L168 146Q100 168 32 146Z" fill="#ffcc3d" {...line} strokeWidth={6} />
        <path d="M22 68Q100 92 178 68" fill="none" stroke="#d98a4e" strokeWidth="7" strokeLinecap="round" transform="translate(0 11)" />
        <path d="M42 100L45 118" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="8" strokeLinecap="round" />
      </svg>
    </span>
  );
}
