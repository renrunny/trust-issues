/** The little signs in front of the twelve boxes, and the crown. Drawn in code like the dice, and sized by the font. */

import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";
import { BOXES, type Box } from "./boxes";

const ink = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The boxes that aren't a number: a coloured die with a picture where the dots would be. */
const SIGNS: Partial<Record<Box, { colour: string; art: ReactNode }>> = {
  fullHouse: { colour: "#ffa24d", art: <path d="M50 18L84 48H75V80H25V48H16z" fill="#fff" {...ink} /> },
  fourOfAKind: {
    colour: "#9d8cff",
    art: (
      <g fill="#fff" {...ink} strokeWidth={5}>
        {[21, 53].flatMap((x) => [21, 53].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="26" height="26" rx="7" />))}
      </g>
    ),
  },
  littleStraight: { colour: "#62d2ff", art: <path d="M20 79V65H40V52H60V39H80V79z" fill="#fff" {...ink} /> },
  bigStraight: { colour: "#4b8df8", art: <path d="M17 81V66H34V51H50V36H67V20H84V81z" fill="#fff" {...ink} /> },
  choice: { colour: "#ffcc3d", art: <path d="M50 16L60 38L84 41L66 57L71 81L50 69L29 81L34 57L16 41L40 38z" fill="#fff" {...ink} /> },
  yacht: {
    colour: "#2dd4bf",
    art: (
      <g fill="#fff" {...ink} strokeWidth={5}>
        <path d="M46 16V60H21z" />
        <path d="M56 28V60H78z" />
        <path d="M16 68H84L74 84H28z" />
      </g>
    ),
  },
};

/** 1em square. Decoration only: the name of the box is always next to it. */
export function BoxSign({ box, className, style }: { box: Box; className?: string; style?: CSSProperties }) {
  const sign = SIGNS[box];
  if (!sign) return <Die value={BOXES.indexOf(box) + 1} decorative className={className} style={style} />;
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", ...style }}>
      <rect x="3" y="3" width="94" height="94" rx="22" fill={sign.colour} stroke={INK} strokeWidth="6" />
      <path d="M7 74Q50 86 93 74V76Q93 93 76 93H24Q7 93 7 76Z" fill={INK} opacity="0.13" />
      {sign.art}
    </svg>
  );
}

/** On the head of whoever is in front. */
export function Crown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 74" aria-hidden className={className} style={{ width: "1em", height: "0.74em", overflow: "visible" }}>
      <path d="M14 66L6 20L30 38L50 8L70 38L94 20L86 66Q50 76 14 66z" fill="#ffcc3d" {...ink} strokeWidth={8} />
    </svg>
  );
}

/** A kept die is locked. */
export function Lock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 22" aria-hidden className={className} style={{ display: "inline-block", width: "0.8em", height: "0.88em" }}>
      <path d="M5.5 10V6.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <rect x="2" y="9.5" width="16" height="11.5" rx="3" fill="currentColor" />
    </svg>
  );
}
