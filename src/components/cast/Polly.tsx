/**
 * Polly Graph, the host: a lie detector with trust issues.
 *
 * Same faces, gloves and shoes as the players' cast, plus the one thing only a
 * host has: a dial on the forehead that swings between LIE and TRUE.
 */

import type { CSSProperties } from "react";
import { FaceArt, Glove, Hose, Leg, type Mood } from "./Character";
import { INK } from "./members";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const LOOK = { face: { x: 100, y: 122, s: 1.12 }, limb: "#ffb93b", shoes: "#ff5470" };

/** Where the needle points: a lie, the truth, or it can't decide. */
export type Reading = "lie" | "truth" | "unsure";

const NEEDLE: Record<Reading, number> = { lie: -58, truth: 58, unsure: 0 };

/** A slice of the dial, from one angle to another (0 is straight up). */
function arc(from: number, to: number, r: number): string {
  const at = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(100 + r * Math.cos(a)).toFixed(1)} ${(68 + r * Math.sin(a)).toFixed(1)}`;
  };
  return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`;
}

function Dial({ reading }: { reading: Reading }) {
  return (
    <g>
      <path d="M46 74a54 54 0 0 1 108 0z" fill="#fff8ec" {...line} />
      <g fill="none" strokeWidth="11">
        <path d={arc(-80, -30, 41)} stroke="#ff5470" />
        <path d={arc(-30, 30, 41)} stroke="#ffcc3d" />
        <path d={arc(30, 80, 41)} stroke="#34e8ad" />
      </g>
      <g className={`polly-needle polly-needle-${reading}`} style={{ transformOrigin: "100px 68px", transform: `rotate(${NEEDLE[reading]}deg)` }}>
        <path d="M96.5 68L100 24l3.5 44z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      </g>
      <circle cx="100" cy="68" r="7" fill="#ff5470" {...line} strokeWidth={4} />
    </g>
  );
}

function Arms({ mood }: { mood: Mood }) {
  // The microphone hand never rests; the other one does the acting.
  const mic = (
    <>
      <Hose colour={LOOK.limb} d="M156 138Q188 146 170 168" />
      <g transform="translate(166 158) rotate(-24)">
        <path d="M-5 -2h10l-2 30h-6z" fill="#3b2a63" {...line} strokeWidth={4} />
        <circle cx="0" cy="-12" r="13" fill="#c9d3ea" {...line} strokeWidth={4.5} />
        <path d="M-9 -15h18M-9 -8h18" stroke={INK} strokeWidth="2.5" />
      </g>
      <Glove x={168} y={172} turn={-70} />
    </>
  );
  const free =
    mood === "win" || mood === "wave" ? (
      <g className="cast-wave" style={{ transformOrigin: "44px 138px" }}>
        <Hose colour={LOOK.limb} d="M44 138Q8 128 18 84" />
        <Glove x={18} y={76} turn={-10} flip />
      </g>
    ) : mood === "point" ? (
      <g className="cast-jab">
        <Hose colour={LOOK.limb} d="M44 138Q24 140 6 126" />
        <g transform="translate(-2 124) scale(-1 1)">
          <Glove x={0} y={0} turn={-6} finger />
        </g>
      </g>
    ) : mood === "shock" ? (
      <>
        <Hose colour={LOOK.limb} d="M44 138Q14 150 52 146" />
        <Glove x={56} y={142} turn={24} flip />
      </>
    ) : mood === "sad" || mood === "asleep" ? (
      <>
        <Hose colour={LOOK.limb} d="M44 138Q20 156 28 184" />
        <Glove x={28} y={190} turn={160} />
      </>
    ) : (
      <>
        <Hose colour={LOOK.limb} d="M44 138Q8 150 42 172" />
        <Glove x={46} y={173} turn={70} flip />
      </>
    );
  return (
    <>
      {free}
      {mic}
    </>
  );
}

const MOTION: Partial<Record<Mood, string>> = { win: "cast-jump", shock: "cast-jolt", sad: "cast-slump", asleep: "cast-snooze" };

/** Sizes with the font, like Character: 1.24em wide, 1.27em tall. */
export function Polly({
  mood = "idle",
  reading = "unsure",
  talking,
  className,
  style,
}: {
  mood?: Mood;
  reading?: Reading;
  /** The mouth moves. */
  talking?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg viewBox="-24 -14 248 254" aria-hidden className={className} style={{ width: "1.24em", height: "1.27em", overflow: "visible", ...style }}>
      <ellipse cx="100" cy="228" rx="60" ry="8" fill="#000" opacity="0.32" />
      <g className={talking && !MOTION[mood] ? "polly-gab" : (MOTION[mood] ?? "cast-breathe")} style={{ transformOrigin: "100px 222px" }}>
        <Leg x={80} y={186} side={-1} m={LOOK} />
        <Leg x={120} y={186} side={1} m={LOOK} />
        <path d="M62 36L44 8" {...line} strokeWidth={11} />
        <path d="M62 36L44 8" {...line} stroke="#fff8ec" strokeWidth={4} />
        <circle className="polly-bulb" cx="42" cy="4" r="9" fill="#ff5470" {...line} />
        <Dial reading={reading} />
        <rect x="40" y="72" width="120" height="118" rx="22" fill="#ffb93b" {...line} />
        <path d="M140 74c12 2 20 10 20 20v74c0 12-10 22-22 22h-18c18-26 26-74 20-116z" fill="#c96f10" opacity=".45" />
        <rect x="52" y="84" width="96" height="78" rx="18" fill="#fff8ec" {...line} strokeWidth={4} />
        <g fill={INK}>
          <circle cx="54" cy="176" r="3.5" />
          <circle cx="146" cy="176" r="3.5" />
        </g>
        <path d="M100 176c-10-12-26-12-26 0s16 12 26 0c10 12 26 12 26 0s-16-12-26 0z" fill="#ff5470" {...line} strokeWidth={4.5} />
        <circle cx="100" cy="176" r="5.5" fill="#ff5470" {...line} strokeWidth={4} />
        <FaceArt member={LOOK} mood={mood} lively talking={talking} />
        <Arms mood={mood} />
      </g>
    </svg>
  );
}
