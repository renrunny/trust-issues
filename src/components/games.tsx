/**
 * The games at a glance: name, one-line pitch, colour and badge.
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
  // Somebody else's parcel, and it's ticking.
  hot: (
    <>
      <path d="M72 26c7-4 5-13 11-18" {...line} strokeWidth={7} fill="none" />
      <path d="M72 26c7-4 5-13 11-18" stroke={PAPER} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <path d="M84-6l3 8 9-2-6 7 7 6-9-1-2 9-4-8-9 3 5-8-6-6 9 1z" fill={GOLD} {...line} strokeWidth={3} />
      <path d="M12 34l38-10 38 10v50L50 94 12 84z" fill="#d79a5b" {...line} />
      <path d="M50 44l38-10v50L50 94z" fill="#a86b32" opacity=".55" />
      <path d="M31 29l38 10v50M69 29L31 39v50" fill="none" stroke={CORAL} strokeWidth="6" />
      <path d="M12 34l38 10 38-10" fill="none" {...line} strokeWidth={3.5} />
      <circle cx="50" cy="66" r="17" fill={PAPER} {...line} />
      <path d="M50 57v9l6 4" fill="none" {...line} strokeWidth={3.5} />
    </>
  ),
  // Someone is definitely behind the curtain.
  hide: (
    <>
      <path d="M14 14h72v72H14z" fill="#150f33" {...line} />
      <Eyes x={50} y={46} s={0.95} look={3} />
      <path d="M12 14h24c4 26-1 48-10 74H10c2-26 2-50 2-74zM88 14H64c-4 26 1 48 10 74h16c-2-26-2-50-2-74z" fill={MINT} {...line} />
      <path d="M20 20c1 20 0 40-3 60M80 20c-1 20 0 40 3 60" fill="none" {...line} strokeWidth={3} opacity=".4" />
      <path d="M6 12h88" {...line} strokeWidth={13} />
      <path d="M6 12h88" stroke={GOLD} strokeWidth="5" strokeLinecap="round" />
      <path d="M36 90c0-8 12-8 12 0zM52 90c0-8 12-8 12 0z" fill={CORAL} {...line} strokeWidth={4} />
    </>
  ),
  // A lovely box with a tag that says trust me.
  gift: (
    <>
      <path d="M16 46h68v42c0 2-1 3-3 3H19c-2 0-3-1-3-3z" fill={VIOLET} {...line} />
      <path d="M68 48h15v40c0 1-1 2-2 2H68z" fill="#000" opacity=".16" />
      <path d="M42 46h16v45H42z" fill={PAPER} {...line} strokeWidth={3.5} />
      <path d="M10 32h80v17H10z" fill={VIOLET} {...line} />
      <path d="M42 32h16v17H42z" fill={PAPER} {...line} strokeWidth={3.5} />
      <path d="M50 30C42 8 22 8 22 20c0 9 16 11 28 10zM50 30c8-22 28-22 28-10 0 9-16 11-28 10z" fill={PAPER} {...line} />
      <circle cx="50" cy="29" r="6" fill={PAPER} {...line} />
      <path d="M31 62c-5-8-15-2-10 6 3 5 7 7 10 9 3-2 7-4 10-9 5-8-5-14-10-6z" fill={CORAL} {...line} strokeWidth={3.5} transform="translate(39 3)" />
      <path d="M70 60l-6 8 7 3-4 9" fill="none" {...line} strokeWidth={3} />
    </>
  ),
  // The chair from the last act: a dial with a seat in front of it.
  detector: (
    <>
      <path d="M43 74h14v12H43z" fill="#c9d3ea" {...line} />
      <path d="M27 92c0-7 10-10 23-10s23 3 23 10z" fill={GOLD} {...line} />
      <path d="M4 50a46 46 0 0 1 92 0v18c0 4-2 6-6 6H10c-4 0-6-2-6-6z" fill={GOLD} {...line} />
      <path d="M14 52a36 36 0 0 1 72 0z" fill={PAPER} {...line} strokeWidth={3.5} />
      <g fill="none" strokeWidth="9">
        <path d="M21 50a29 29 0 0 1 14.5-25" stroke={CORAL} />
        <path d="M64.5 25A29 29 0 0 1 79 50" stroke={MINT} />
      </g>
      <path d="M46.5 53L64 21l-10.5 35z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 52c0-4 3-6 7-6h34c4 0 7 2 7 6v10c0 4-3 7-7 7H33c-4 0-7-3-7-7z" fill={CORAL} {...line} />
      <path d="M35 54h18" stroke="#fff" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round" />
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
  sort: { name: "Sort Yourself Out", line: "Two piles, not much time, no thinking.", tone: "#c05cf0" },
  hot: { name: "Hot Goods", line: "It pays while you hold it. Until it goes bang.", tone: "#f2542d" },
  hide: { name: "Hide and Sneak", line: "Pick a hiding place. Then lie about it.", tone: "#2fa38f" },
  gift: { name: "White Lie Elephant", line: "Talk up your junk. Take someone else's.", tone: "#7a6bf0" },
  detector: { name: "The Lie Detector", line: "Take the chair. Swear it's true. Or that it isn't.", tone: "#ffc531" },
};

/** A game's badge. Sizes with the font: 1em square. */
export function GameBadge({ kind, className, style }: { kind: RoundKind | "board"; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-2 -8 104 108" aria-hidden className={className} style={{ width: "1em", height: "1.04em", overflow: "visible", ...style }}>
      {BADGES[kind]}
    </svg>
  );
}
