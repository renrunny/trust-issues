/**
 * The eight games at a glance: name, one-line pitch, colour and badge.
 * Used by title cards, the line-up, the lobby's game picker and the phones,
 * so a game looks the same wherever it turns up.
 *
 * Badges are drawn with the same outline and colours as the cast.
 */

import type { CSSProperties, ReactNode } from "react";
import type { RoundKind } from "@/game/types";
import { INK } from "./cast/members";

const line = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const CORAL = "#ff5470";
const MINT = "#34e8ad";
const GOLD = "#ffcc3d";
const PAPER = "#fff8ec";
const SKY = "#62d2ff";
const VIOLET = "#9d8cff";

function Eyes({ x, y, s = 1, look = 0 }: { x: number; y: number; s?: number; look?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-10, 10].map((dx) => (
        <g key={dx}>
          <ellipse cx={dx} cy="0" rx="8" ry="10" fill="#fff" {...line} strokeWidth={4} />
          <circle cx={dx + look} cy="1" r="4" fill={INK} />
        </g>
      ))}
    </g>
  );
}

const BADGES: Record<RoundKind | "board", ReactNode> = {
  // A speech bubble whose nose has grown.
  fib: (
    <>
      <path d="M12 44c0-20 16-32 38-32s38 12 38 32-16 32-38 32c-5 0-10-1-14-2L18 88l4-22c-6-6-10-13-10-22z" fill={CORAL} {...line} />
      <Eyes x={40} y={36} s={0.95} look={2} />
      <path d="M50 44c14-5 28-6 42-3 5 1 5 9 0 10-14 2-28 2-40-1-5-1-6-4-2-6z" fill="#ffd2a8" {...line} />
      <path d="M30 60c8 5 18 5 26 0" fill="none" {...line} />
    </>
  ),
  // A crystal ball with an eye in it.
  read: (
    <>
      <path d="M24 78h52l8 12H16z" fill={GOLD} {...line} />
      <circle cx="50" cy="46" r="34" fill={VIOLET} {...line} />
      <path d="M22 46c14-19 42-19 56 0-14 19-42 19-56 0z" fill="#fff" {...line} />
      <circle cx="50" cy="46" r="11" fill={SKY} {...line} />
      <circle cx="50" cy="46" r="4.5" fill={INK} />
      <path d="M32 24c4-4 9-6 14-7" stroke="#fff" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
  // A brain on a parachute... with a doubtful rope.
  trust: (
    <>
      <path d="M8 40C10 16 30 6 50 6s40 10 42 34c-8-6-14-6-21 0-7-6-14-6-21 0-7-6-14-6-21 0-7-6-13-6-21 0z" fill={SKY} {...line} />
      <path d="M29 40c0-18 8-30 21-34 13 4 21 16 21 34" fill="none" {...line} strokeWidth={3.5} />
      <path d="M11 42l25 26M89 42L64 68M50 42v20" fill="none" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />
      <path d="M50 60c5-5 14-4 16 2 8 0 11 9 6 14 2 8-5 13-12 11-3 5-9 5-10 0-1 5-7 5-10 0-7 2-14-3-12-11-5-5-2-14 6-14 2-6 11-7 16-2z" fill="#ff9ec7" {...line} />
      <path d="M50 62v24M39 70c4 0 6 3 5 7M61 70c-4 0-6 3-5 7" fill="none" {...line} strokeWidth={3} />
    </>
  ),
  // A heart with a dagger through it.
  dilemma: (
    <>
      <path d="M50 86C20 64 10 48 14 32c4-16 26-20 36-4 10-16 32-12 36 4 4 16-6 32-36 54z" fill={CORAL} {...line} />
      <path d="M25 32c2-5 6-8 11-8" stroke="#fff" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" fill="none" />
      <g transform="rotate(42 50 50)">
        <path d="M45 10h10v48l-5 12-5-12z" fill="#dfe6f2" {...line} />
        <path d="M34 8h32v7H34z" fill={GOLD} {...line} />
        <path d="M45 -12h10V8H45z" fill="#7a5cff" {...line} />
      </g>
    </>
  ),
  // Two memos; one of them is not like the other.
  memo: (
    <>
      <g transform="rotate(-10 36 50)">
        <path d="M14 18h42v62H14z" fill={PAPER} {...line} />
        <path d="M22 32h26M22 44h26M22 56h16" fill="none" stroke={VIOLET} strokeWidth="4.5" strokeLinecap="round" />
      </g>
      <g transform="rotate(9 66 54)">
        <path d="M44 22h32l12 12v52H44z" fill={CORAL} {...line} />
        <path d="M76 22v12h12" fill="#ffb3c0" {...line} />
        <path d="M58 48c0-12 17-11 16 0 0 7-8 7-8 14M66 73v.5" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </g>
    </>
  ),
  // The straightest face in show business.
  face: (
    <>
      <circle cx="50" cy="50" r="40" fill={GOLD} {...line} />
      <path d="M76 22c10 10 14 24 10 38-5 18-20 29-36 30 24-14 34-42 26-68z" fill="#c98a00" opacity=".4" />
      <Eyes x={50} y={42} s={1.15} />
      <path d="M32 68h36" fill="none" {...line} strokeWidth={6} />
      <path d="M78 34c6 8 7 14 1 15-6 0-7-7-1-15z" fill={SKY} {...line} strokeWidth={3.5} />
    </>
  ),
  // A door left open, and something shiny behind it.
  doors: (
    <>
      <path d="M18 90V18c0-5 3-8 8-8h48c5 0 8 3 8 8v72z" fill="#3b2a63" {...line} />
      <path d="M26 88V20h48v68z" fill={GOLD} />
      <path d="M50 30v14M34 40l9 9M66 40l-9 9M32 62h11M68 62H57" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M26 20l30 8v64H26z" fill={MINT} {...line} />
      <circle cx="48" cy="60" r="4" fill={INK} />
      <path d="M8 92h84" fill="none" stroke={PAPER} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  // One thing, two boxes.
  sort: (
    <>
      <path d="M8 56h36v32H8z" fill={VIOLET} {...line} />
      <path d="M56 56h36v32H56z" fill={MINT} {...line} />
      <path d="M50 34v6C38 40 27 40 26 50M50 40c12 0 23 0 24 10M19 44l7 8 7-8M81 44l-7 8-7-8" fill="none" stroke={PAPER} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="20" r="14" fill={CORAL} {...line} />
      <path d="M46 16c1-6 9-5 9 0 0 3-4 3-4 7M51 27.5v.5" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </>
  ),
  board: (
    <>
      <path d="M10 88V56h26v32z" fill={SKY} {...line} />
      <path d="M36 88V34h28v54z" fill={GOLD} {...line} />
      <path d="M64 88V64h26v24z" fill={CORAL} {...line} />
      <path d="M36 24l4-14 7 8 5-10 5 10 7-8 0 14z" fill={GOLD} {...line} transform="translate(-1 0)" />
    </>
  ),
};

export interface GameInfo {
  name: string;
  /** What you do, in one breath. */
  line: string;
  /** The game's colour, for borders and the curtain. */
  tone: string;
}

export const GAMES: Record<RoundKind, GameInfo> = {
  fib: { name: "Fib", line: "Invent a fake answer. Then spot the real one.", tone: "#ff5470" },
  read: { name: "Read the Room", line: "Answer honestly. Then guess what the room said.", tone: "#8f7bff" },
  trust: { name: "Trust Fall", line: "See the category. Bet on a brain. Then answer.", tone: "#3fb8ee" },
  dilemma: { name: "The Dilemma", line: "One secret choice each. Play nice, or stab.", tone: "#e0455f" },
  memo: { name: "Wrong Memo", line: "One of you got a different question. Sniff them out.", tone: "#ff7a45" },
  face: { name: "Straight Face", line: "Write the funniest answer. Then don't give it away.", tone: "#f0b429" },
  doors: { name: "One More Door", line: "Grab more loot, or run before the alarm.", tone: "#1fbf8f" },
  sort: { name: "Sort Yourself Out", line: "Two piles, half a minute, no thinking.", tone: "#c05cf0" },
};

/** A game's badge. Sizes with the font: 1em square. */
export function GameBadge({ kind, className, style }: { kind: RoundKind | "board"; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-2 -8 104 108" aria-hidden className={className} style={{ width: "1em", height: "1.04em", overflow: "visible", ...style }}>
      {BADGES[kind]}
    </svg>
  );
}
