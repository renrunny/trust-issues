/**
 * What a twist looks like: a colour, a drawing and a few words. The full rule
 * is in game/twists.ts and goes on the title card; the label is for next to
 * the game's name while the round is on, on the TV and on the phones.
 */

import type { CSSProperties, ReactNode } from "react";
import { TWISTS } from "@/game/twists";
import type { TwistId } from "@/game/types";
import { INK } from "./cast/ink";
import { cx } from "./ui";

const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const PAPER = "#fff8ec";
const GOLD = "#ffcc3d";
const CORAL = "#ff5470";

interface TwistLook {
  /** Flat and light enough for dark ink on top. */
  tone: string;
  /** The rule in a few words, for a small label. */
  short: string;
  art: ReactNode;
}

/** "clean" is on its way to the rules (see twists.ts); its look is ready for it. */
const LOOKS: Record<TwistId | "clean", TwistLook> = {
  // A coin that says what it is worth.
  golden: {
    tone: GOLD,
    short: "Everything counts double",
    art: (
      <>
        <circle cx="50" cy="50" r="42" fill={GOLD} {...line} />
        <circle cx="50" cy="50" r="30" fill="#ffe390" {...line} strokeWidth={4} />
        <path d="M31 42l14 16M45 42L31 58" fill="none" {...line} strokeWidth={7} />
        <path d="M54 43c2-10 17-9 16 1-1 7-10 9-15 16h17" fill="none" {...line} strokeWidth={7} />
      </>
    ),
  },
  // The underdog himself, and he's thrilled.
  underdog: {
    tone: "#62d2ff",
    short: "Last place earns double",
    art: (
      <>
        <path d="M22 30C8 26 2 44 8 60c4 9 14 8 18-2zM78 30c14-4 20 14 14 30-4 9-14 8-18-2z" fill="#a4602c" {...line} />
        <path d="M50 14c22 0 32 14 32 34S70 90 50 90 18 68 18 48s10-34 32-34z" fill="#e8a868" {...line} />
        <path d="M50 14c16 0 26 8 30 22-2 12-20 14-24 2-2-6-2-14-6-24z" fill="#a4602c" {...line} strokeWidth={4} />
        <circle cx="36" cy="44" r="5.5" fill={INK} />
        <circle cx="64" cy="42" r="5.5" fill={INK} />
        <path d="M41 56c0-5 18-5 18 0s-6 9-9 9-9-4-9-9z" fill={INK} />
        <path d="M50 65v5M36 70c4 5 11 4 14 0 3 4 10 5 14 0" fill="none" {...line} strokeWidth={5} />
        <path d="M45 74c0 14 14 14 13 0z" fill={CORAL} {...line} strokeWidth={4} />
      </>
    ),
  },
  // A mirror that has seen enough.
  noself: {
    tone: "#b3a4ff",
    short: "No betting on yourself",
    art: (
      <>
        <path d="M43 68h14l3 26H40z" fill={GOLD} {...line} />
        <ellipse cx="50" cy="40" rx="33" ry="35" fill={GOLD} {...line} />
        <ellipse cx="50" cy="40" rx="22" ry="24" fill="#d8f3ff" {...line} strokeWidth={5} />
        <path d="M58 17l-8 14 10 6-13 12 7 13" fill="none" {...line} strokeWidth={5} />
        <path d="M37 32c2-4 4-6 7-7" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
  // Say it in three.
  three: {
    tone: "#ff9ec7",
    short: "Three words, no more",
    art: (
      <>
        <path d="M50 12c27 0 42 13 42 31S77 74 50 74c-6 0-11 0-15-2L17 90l4-24C12 60 8 52 8 43c0-18 15-31 42-31z" fill={PAPER} {...line} />
        <path d="M24 44h11M45 44h11M66 44h11" stroke={CORAL} strokeWidth="13" strokeLinecap="round" />
      </>
    ),
  },
  // Three memos, all the same. Or are they?
  clean: {
    tone: "#8fe0b0",
    short: "Maybe no wrong memo at all",
    art: (
      <>
        <path d="M34 8h54v64H34z" fill="#fff" {...line} transform="rotate(9 61 40)" />
        <path d="M22 14h54v66H22z" fill={PAPER} {...line} transform="rotate(2 49 47)" />
        <path d="M10 22h56v70H10z" fill="#fff" {...line} transform="rotate(-6 38 57)" />
        <path d="M23 53l12 13 21-27" fill="none" stroke="#17a673" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  // An alarm bell with very little patience.
  vault: {
    tone: "#ff9a5c",
    short: "Double loot, jumpy alarm",
    art: (
      <>
        <path d="M14 26C8 34 6 42 6 50M86 26c6 8 8 16 8 24M25 20c-4 5-6 9-7 14M75 20c4 5 6 9 7 14" fill="none" {...line} />
        <path d="M50 14c20 0 26 16 26 34 0 14 4 18 9 24H15c5-6 9-10 9-24 0-18 6-34 26-34z" fill={GOLD} {...line} />
        <path d="M12 72h76v10H12z" fill={CORAL} {...line} />
        <path d="M42 84c0 12 16 12 16 0z" fill={PAPER} {...line} />
        <path d="M36 46c0-9 3-15 8-18" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
  // More bomb than fuse.
  fuses: {
    tone: "#ff7d92",
    short: "Three parcels, short fuses",
    art: (
      <>
        <circle cx="46" cy="58" r="34" fill="#4a3f75" {...line} />
        <path d="M60 22l18 12-8 12-18-12z" fill="#8d83b8" {...line} />
        <path d="M70 28c3-6 7-9 12-9" fill="none" {...line} strokeWidth={8} />
        <path d="M70 28c3-6 7-9 12-9" fill="none" stroke={PAPER} strokeWidth="3" strokeLinecap="round" />
        <path d="M86 4l3 9 9-1-6 8 5 8-9-2-5 8-3-9-9-1 8-5-2-9 8 4z" fill={GOLD} {...line} strokeWidth={4} />
        <path d="M24 52c1-8 6-14 13-17" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="6" strokeLinecap="round" />
      </>
    ),
  },
  // This way. No, that way.
  swap: {
    tone: "#d79bff",
    short: "The piles swap halfway",
    art: (
      <>
        <path d="M8 36h50V18l34 26-34 26V54H8z" fill={GOLD} {...line} transform="translate(0 -14) scale(1 .92)" />
        <path d="M92 66H42V48L8 74l34 26V84h50z" fill="#62d2ff" {...line} transform="translate(0 6) scale(1 .92)" />
      </>
    ),
  },
};

export function twistTone(id: TwistId): string {
  return LOOKS[id].tone;
}

/** The rule in a few words. */
export function twistShort(id: TwistId): string {
  return LOOKS[id].short;
}

/** A twist's drawing. Sizes with the font: 1em square. */
export function TwistBadge({ id, className, style }: { id: TwistId; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-2 -2 104 104" aria-hidden className={cx("shrink-0", className)} style={{ width: "1em", height: "1em", overflow: "visible", ...style }}>
      {LOOKS[id].art}
    </svg>
  );
}

/** The twist's name as a label. */
export function TwistTag({ id, className }: { id: TwistId; className?: string }) {
  return (
    <span className={cx("pill twist-tag", className)} style={{ background: LOOKS[id].tone, color: INK, fontWeight: 800 }}>
      <TwistBadge id={id} style={{ fontSize: "1.35em", marginBlock: "-0.2em" }} />
      {TWISTS[id].name}
    </span>
  );
}
