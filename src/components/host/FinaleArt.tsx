"use client";

/**
 * The props of the closing ceremony, drawn like the cast (same ink outline,
 * flat colours): the envelope and the cards in it, the trophy, the crown on
 * its cushion, the framed line of the night, and what people threw at each
 * other. Everything sizes with the font.
 */

import type { CSSProperties, ReactNode } from "react";
import { memberOf, Portrait, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/members";
import { cx } from "@/components/ui";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...line, strokeWidth: 3.5, fill: "none" } as const;

type Props = { className?: string; style?: CSSProperties };

/* ------------------------------------------------------------------ */
/* The envelope                                                        */
/* ------------------------------------------------------------------ */

const CROWN = "M-34 0L-40 -38L-20 -22L0 -46L20 -22L40 -38L34 0Q0 9 -34 0Z";

function Wax() {
  return (
    <g>
      <path d="M150 84c9-7 17 0 25 4s18 4 20 14-3 15-1 25-8 15-16 19-13 11-24 9-17-2-26-3-19-7-19-17 1-14-2-24 6-16 15-19 17-5 28-8z" fill="#ff5470" {...line} />
      <circle cx="150" cy="119" r="25" fill="#d92f52" stroke={INK} strokeWidth={3.5} />
      <path d={CROWN} transform="translate(150 131) scale(.42)" fill="#ff8ea1" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    </g>
  );
}

/**
 * The envelope with the scores in it. Whatever is passed as children stands
 * inside, behind the front and in front of the open flap. 1em wide.
 *  - closing: open, then shut and sealed
 *  - opening: sealed, then broken open
 */
export function Envelope({ state, children, className, style }: Props & { state: "closing" | "opening" | "open"; children?: ReactNode }) {
  return (
    <span className={cx("env", className)} data-state={state} style={style} aria-hidden>
      <svg viewBox="0 0 300 200" className="env-layer">
        <path className="env-flap-up" d="M16 16L142 -84Q150 -90 158 -84L284 16z" fill="#e9b95c" {...line} />
        <path d="M10 26Q10 14 22 14H278Q290 14 290 26V184Q290 196 278 196H22Q10 196 10 184z" fill="#a8742c" {...line} />
      </svg>
      <span className="env-inside">{children}</span>
      <svg viewBox="0 0 300 200" className="env-layer">
        <path d="M12 20L138 104Q150 112 162 104L288 20V184Q288 196 276 196H24Q12 196 12 184z" fill="#ffe2a3" {...line} />
        <path d="M18 191L122 98M282 191L178 98" {...thin} />
        <path className="env-flap-down" d="M12 20Q14 14 22 14H278Q286 14 288 20L163 122Q150 132 137 122z" fill="#ffd27a" {...line} />
        <g className="env-seal">
          <Wax />
        </g>
      </svg>
    </span>
  );
}

/** One player's score card: their face, and nothing you didn't already know. 1em wide, 1.32em tall. */
export function ScoreCard({ avatar, mood = "idle", className, style }: Props & { avatar: number; mood?: Mood }) {
  return (
    <span className={cx("env-card", className)} style={style}>
      <span className="env-card-face" style={{ background: memberOf(avatar).color }}>
        <Portrait index={avatar} mood={mood} />
      </span>
      <span className="env-card-lines" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Prizes                                                              */
/* ------------------------------------------------------------------ */

/** The same crown the winner will wear. */
export function CrownArt({ className, style }: Props) {
  return (
    <svg viewBox="-52 -62 104 74" aria-hidden className={className} style={{ width: "1em", height: "0.71em", overflow: "visible", flex: "none", ...style }}>
      <path d={CROWN} fill="#ffcc3d" {...line} />
      <path d="M12 3L22 -20L20 -22L40 -38L34 0Q24 3 12 3Z" fill="#c96f10" opacity="0.4" />
      <path d={CROWN} fill="none" {...line} />
      <circle cx="-40" cy="-40" r="6" fill="#ff5470" {...line} strokeWidth={4} />
      <circle cx="0" cy="-48" r="7" fill="#34e8ad" {...line} strokeWidth={4} />
      <circle cx="40" cy="-40" r="6" fill="#62d2ff" {...line} strokeWidth={4} />
    </svg>
  );
}

/** The crown, waiting for somebody. 1em wide. */
export function CushionArt({ className, style }: Props) {
  return (
    <svg viewBox="0 0 160 130" aria-hidden className={className} style={{ width: "1em", height: "0.81em", overflow: "visible", flex: "none", ...style }}>
      <g transform="translate(80 74) rotate(-4) scale(1.15)">
        <path d={CROWN} fill="#ffcc3d" {...line} />
        <path d="M12 3L22 -20L20 -22L40 -38L34 0Q24 3 12 3Z" fill="#c96f10" opacity="0.4" />
        <path d={CROWN} fill="none" {...line} />
        <circle cx="-40" cy="-40" r="6" fill="#ff5470" {...line} strokeWidth={4} />
        <circle cx="0" cy="-48" r="7" fill="#34e8ad" {...line} strokeWidth={4} />
        <circle cx="40" cy="-40" r="6" fill="#62d2ff" {...line} strokeWidth={4} />
      </g>
      <path d="M18 80c-8-10 2-16 14-10 30 8 66 8 96 0 12-6 22 0 14 10-6 10-6 24 0 34 8 10-2 16-14 11-30-7-66-7-96 0-12 5-22-1-14-11 6-10 6-24 0-34z" fill="#c22c56" {...line} />
      <path d="M124 74c12-5 20 0 13 8-6 10-6 22 0 32 6 8 0 13-10 10 6-16 6-34-3-50z" fill="#000" opacity=".18" />
      <path d="M36 88c26 6 62 6 88 0" {...thin} opacity=".4" />
    </svg>
  );
}

/** An award. The picture on the front says what for. 1em wide, 1.2em tall. */
export function TrophyArt({ emoji, className, style }: Props & { emoji: string }) {
  return (
    <svg viewBox="0 0 200 240" aria-hidden className={className} style={{ width: "1em", height: "1.2em", overflow: "visible", flex: "none", ...style }}>
      <path d="M46 44C6 34 2 96 58 116M154 44c40-10 44 52-12 72" fill="none" stroke={INK} strokeWidth={24} strokeLinecap="round" />
      <path d="M46 44C6 34 2 96 58 116M154 44c40-10 44 52-12 72" fill="none" stroke="#f0ab1c" strokeWidth={13} strokeLinecap="round" />
      <path d="M86 146h28l6 44H80z" fill="#f0ab1c" {...line} />
      <path d="M38 22h124c2 74-18 130-62 130S36 96 38 22z" fill="#ffcc3d" {...line} />
      <path d="M134 26h28c0 72-18 124-56 126 20-20 32-68 28-126z" fill="#c96f10" opacity=".35" />
      <path d="M30 14h140v16H30z" fill="#ffdf7e" {...line} />
      <path d="M56 46c0 26 4 46 12 62" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={8} strokeLinecap="round" />
      <circle cx="100" cy="80" r="37" fill="#fff8ec" {...line} />
      <text x="100" y="98" textAnchor="middle" fontSize="50">
        {emoji}
      </text>
      <path d="M58 190h84l8 38H50z" fill="#5a3b9c" {...line} />
      <path d="M76 202h48v14H76z" fill="#ffcc3d" stroke={INK} strokeWidth={3.5} />
    </svg>
  );
}

/** The star that goes off behind the winner, in their own colour. */
export function BurstArt({ color, className, style }: Props & { color: string }) {
  const star = (points: number, outer: number, inner: number, turn: number) =>
    Array.from({ length: points * 2 }, (_, i) => {
      const r = i % 2 ? inner : outer * (i % 4 ? 0.9 : 1);
      const a = (Math.PI * i) / points + turn;
      return `${(200 + r * Math.sin(a)).toFixed(1)} ${(200 - r * Math.cos(a)).toFixed(1)}`;
    }).join("L");
  return (
    <svg viewBox="0 0 400 400" aria-hidden className={className} style={{ width: "1em", height: "1em", overflow: "visible", flex: "none", ...style }}>
      <path d={`M${star(14, 200, 142, 0)}z`} fill="#ff5470" {...line} />
      <path d={`M${star(14, 166, 118, 0.11)}z`} fill={color} {...line} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* What they did to each other                                         */
/* ------------------------------------------------------------------ */

export function DaggerArt({ className, style }: Props) {
  return (
    <svg viewBox="0 0 120 50" aria-hidden className={className} style={{ width: "1.2em", height: "0.5em", overflow: "visible", flex: "none", ...style }}>
      <path d="M4 25l22-10h46v20H26z" fill="#e9eefc" {...line} strokeWidth={4.5} />
      <path d="M12 25h58" {...thin} opacity=".5" />
      <path d="M70 6h12v38H70z" fill="#ffcc3d" {...line} strokeWidth={4.5} />
      <path d="M82 17h26v16H82z" fill="#ff5470" {...line} strokeWidth={4.5} />
      <circle cx="111" cy="25" r="8" fill="#ffcc3d" {...line} strokeWidth={4.5} />
    </svg>
  );
}

export function HeartArt({ className, style }: Props) {
  return (
    <svg viewBox="0 0 100 92" aria-hidden className={className} style={{ width: "1em", height: "0.92em", overflow: "visible", flex: "none", ...style }}>
      <path d="M50 86C14 62 4 46 4 28 4 4 38-2 50 22 62-2 96 4 96 28c0 18-10 34-46 58z" fill="#ff5470" {...line} strokeWidth={6} />
      <path d="M20 30c0-10 6-14 13-14" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={7} strokeLinecap="round" />
    </svg>
  );
}

export function ChipArt({ className, style }: Props) {
  return (
    <svg viewBox="0 0 100 44" aria-hidden className={className} style={{ width: "1em", height: "0.44em", overflow: "visible", flex: "none", ...style }}>
      <path d="M4 16v12c0 18 92 18 92 0V16z" fill="#129a6c" {...line} />
      <ellipse cx="50" cy="16" rx="46" ry="13" fill="#34e8ad" {...line} />
      <ellipse cx="50" cy="16" rx="25" ry="6.5" fill="#fff8ec" stroke={INK} strokeWidth={3.5} />
      <path d="M22 31v10M50 34v10M78 31v10" {...line} stroke="#fff8ec" strokeWidth={7} />
    </svg>
  );
}

/** A torch, and the light it throws on whoever is standing to the right of it. */
export function TorchArt({ className, style }: Props) {
  return (
    <svg viewBox="0 0 220 180" aria-hidden className={className} style={{ width: "2.2em", height: "1.8em", overflow: "visible", flex: "none", ...style }}>
      <path className="bond-beam" d="M50 80L118 -34a108 126 0 1 1 0 248L50 100z" fill="#ffe27a" />
      <path d="M2 80h30v20H2z" fill="#ff5470" {...line} />
      <path d="M30 78l20-10v44l-20-10z" fill="#ffcc3d" {...line} />
      <path d="M12 80v20" {...thin} />
    </svg>
  );
}
