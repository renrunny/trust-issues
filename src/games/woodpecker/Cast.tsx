"use client";

/** The people on the stump: how they stand, what they hold, and the performer's two fists. */

import { INK } from "@/components/cast/ink";
import { Character, ems, type Mood } from "@/hub/kit";
import { limbColour, Puppet, shoulder, type Arm } from "@/party";
import { Sheet } from "./props";
import { FIGURE } from "./stage";
import { ink, WOOD } from "./world";

/** What somebody's hands are doing. Without it they do whatever goes with the mood. */
export type Hands =
  /** Round a crate. */
  | "carry"
  /** Sheet music against the chest. */
  | "sheet"
  /** A small plank, see `sign`. */
  | "sign"
  /** Holding something up over their head. */
  | "aloft"
  /** Cracking their knuckles. */
  | "crack"
  /** Arms folded: they have said what they think it is. */
  | "folded"
  | "hips"
  /** Not here: they are drawn over the table (see Fists). */
  | "table";

/** What it says on the plank somebody is holding, and what it is painted with. */
export interface Sign {
  text: string;
  paint: keyof typeof PAINT;
}
const PAINT = { mint: "#34e8ad", cream: WOOD.cream, gold: "#ffcc3d" } as const;

export interface Act {
  mood: Mood;
  hands?: Hands;
  /** Looks to the left. */
  flip?: boolean;
  sign?: Sign;
}

const HANDS: Record<Exclude<Hands, "sign">, [Arm, Arm]> = {
  carry: [
    { x: 58, y: 182, bend: -26 },
    { x: 142, y: 182, bend: 26 },
  ],
  sheet: [
    { x: 74, y: 172, bend: -24 },
    { x: 126, y: 172, bend: 24 },
  ],
  aloft: [
    { x: 34, y: 2, bend: -34 },
    { x: 166, y: 2, bend: 34 },
  ],
  crack: [
    { x: 88, y: 168, bend: -30 },
    { x: 112, y: 168, bend: 30 },
  ],
  folded: [
    { x: 118, y: 160, bend: -34 },
    { x: 82, y: 152, bend: 34 },
  ],
  hips: ["hip", "hip"],
  table: ["none", "none"],
};

/** How big the plank is that somebody of this size can hold so that it can be read, in figure units. A number gets a wide one: something to hold, and not a label. */
function plank({ text }: Sign, size: number): { type: number; w: number; h: number } {
  const number = text.length < 4;
  const type = Math.max(number ? 42 : 27, (23 * 200) / size);
  return { type, w: Math.max(number ? 88 : 0, type * ems(text) * 1.06 + 22), h: Math.max(number ? 60 : 0, type * 1.5) };
}

/** A word or a number on a small plank. */
function Plank({ sign, size }: { sign: Sign; size: number }) {
  const { text, paint } = sign;
  const { type, w, h } = plank(sign, size);
  return (
    <g transform="translate(100 168) rotate(-2)">
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="7" fill={PAINT[paint]} {...ink} />
      <text y={type * 0.32} textAnchor="middle" fill={INK} fontSize={type} fontWeight={800} fontFamily="var(--ff-display), var(--ff-body), sans-serif">
        {text}
      </text>
    </g>
  );
}

/** The same one that the hub hands out. */
const Crown = () => (
  <>
    <path d="M-30 4L-36 -30L-17 -15L0 -38L17 -15L36 -30L30 4Q0 11 -30 4z" fill="#ffcc3d" {...ink} />
    <circle cy="-9" r="4.5" fill="#ff5470" />
  </>
);

/** Somebody, with their feet at the corner of the element that carries them. Drawn at FIGURE and scaled by the stagehands. */
export function Figure({ index, act, still, size, crowned }: { index: number; act: Act; still?: boolean; size: number; crowned?: boolean }) {
  const { mood, hands, flip, sign } = act;
  const at = { fontSize: `${FIGURE / 16}rem` };
  if (!hands)
    return (
      <div className="woodpecker-figure" style={at}>
        <Character index={index} mood={mood} flip={flip} still={still} crowned={crowned} style={{ position: "absolute", left: "-0.62em", bottom: "-0.09em" }} />
      </div>
    );
  // On both ends of the plank, however long it is.
  const reach = sign ? plank(sign, size).w / 2 + 2 : 54;
  const [l, r]: [Arm, Arm] =
    hands === "sign"
      ? [
          { x: 100 - reach, y: 170, bend: -20 },
          { x: 100 + reach, y: 170, bend: 20 },
        ]
      : HANDS[hands];
  return (
    <div className="woodpecker-figure" style={at}>
      <Puppet index={index} mood={mood} l={l} r={r} flip={flip} still={still} shadow={hands !== "table"} armsBehind={hands === "aloft"} hat={crowned && <Crown />} style={{ position: "absolute", left: "-0.5em", bottom: "-0.03em" }}>
        {hands === "sheet" && <Sheet />}
      </Puppet>
      {/* Over the hands, and never in mirror writing. */}
      {sign && (
        <svg viewBox="0 0 200 228" style={{ position: "absolute", left: "-0.5em", bottom: "-0.03em", width: "1em", height: "1.14em", overflow: "visible" }} aria-hidden>
          <Plank sign={sign} size={size} />
        </svg>
      )}
    </div>
  );
}

/** How far the hands reach down from the shoulders, in figure units. */
const REACH = 46;

/** Where their feet go so that their fists land exactly on the table top at `top`. */
export const seatFor = (index: number, size: number, top: number): number => top + ((222 - shoulder(index, "l").y - REACH) * size) / 200;

const fist = "M-13 -7q0 -10 10 -11h8q12 1 13 12v6q-1 14 -15 14h-4q-13 -1 -12 -15z";

/**
 * The performer's arms, over the table. Each is a drawing of its own that
 * turns about its shoulder: 0 has the fist on the wood, 1 has it in the air.
 */
export function Fists({ index }: { index: number }) {
  return (
    <div className="woodpecker-figure" style={{ fontSize: `${FIGURE / 16}rem` }}>
      {(["l", "r"] as const).map((side) => {
        const from = shoulder(index, side);
        const way = side === "l" ? -1 : 1;
        const d = `M${from.x} ${from.y}Q${from.x + way * 26} ${from.y + 12} ${from.x + way * 14} ${from.y + REACH - 8}`;
        return (
          <svg key={side} data-m={`fist:${side}`} viewBox="0 0 200 228" className="woodpecker-arm" style={{ transformOrigin: `${from.x / 200}em ${from.y / 200}em` }} aria-hidden>
            <path d={d} fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
            <path d={d} fill="none" stroke={limbColour(index)} strokeWidth="7" strokeLinecap="round" />
            <g transform={`translate(${from.x + way * 14} ${from.y + REACH - 8}) scale(${way} 1)`}>
              <path d={fist} fill="#fff" {...ink} strokeWidth={4.5} />
              <path d="M-5 -4h13M-5 3h12" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>
        );
      })}
    </div>
  );
}

/** Where a fist lands, in scene units from the performer's feet. */
export const fistAt = (index: number, side: "l" | "r", size: number): number => ((shoulder(index, side).x + (side === "l" ? -14 : 14) - 100) * size) / 200;
