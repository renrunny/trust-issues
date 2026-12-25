"use client";

/**
 * A racer. Whoever it is and whatever they have for feet, they run this race
 * in a burlap sack: one drawing that works for a ghost, a squid and a traffic
 * cone, and that nobody mistakes for one of the owners.
 *
 * Racers live in the same units as the rest of the cast: 200 wide, with the
 * floor at y = 222.
 */

import { memo, type CSSProperties } from "react";
import { FaceArt, Glove, Hose, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import { ink, Rocket, Rosette, StrawCrown } from "./props";

/** Height of the sack's edge, standing up and sitting down. */
const RIM = 138;
const LOW_RIM = 180;
/** Everybody stands deep enough in the sack to hide their legs, and high enough to be seen making a face. */
const liftOf = (cast: number): number => {
  const m = memberOf(cast);
  return Math.max(0, m.face.y + 36 * m.face.s - RIM + 4, m.arms.y - RIM + 12);
};
/** Half as wide as the sack. */
const girthOf = (cast: number): number => {
  const { l, r } = memberOf(cast).arms;
  return Math.min(74, Math.max(50, (r - l) / 2 + 13));
};

/** How far they reach to the right, in figure units: what crosses a line first. */
export const edgeOf = (cast: number): number => (memberOf(cast).arms.l + memberOf(cast).arms.r) / 2 + girthOf(cast);

/** The top of their head in the sack, for hats and flags. */
export const topOf = (cast: number): number => memberOf(cast).crown.y - liftOf(cast);

export type Pose =
  /** Holding the sack up by its edge. */
  | "run"
  /** Down in it, hands on the ground. */
  | "sit"
  /** One hand at the forehead, as told by a sign. */
  | "salute"
  /** Both arms in the air. */
  | "cheer";

interface Shape {
  cast: number;
  mood?: Mood;
  pose?: Pose;
  /** Wears the ribbon. */
  favorite?: boolean;
  /** Won the last one, and wears the straw. */
  champion?: boolean;
  /** Blinks. Not while running: that would paint the whole racer again and again. */
  lively?: boolean;
  /** Has been in the mud. */
  mud?: boolean;
  /** Tied on behind, and lit. */
  rocket?: boolean;
}

/** Drawn again only when something about it has changed: during a race that is one of them at a time. */
export const Racer = memo(function Racer({ className, style, ...shape }: Shape & { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 200 228" aria-hidden className={cx("block", className)} style={{ width: "1em", height: "1.14em", overflow: "visible", ...style }}>
      <RacerArt {...shape} />
    </svg>
  );
});

/** The same, to put in another drawing. */
export function RacerArt({ cast, mood = "idle", pose = "run", favorite, champion, lively, mud, rocket }: Shape) {
  const m = memberOf(cast);
  const low = pose === "sit";
  const rim = low ? LOW_RIM : RIM;
  const up = liftOf(cast) - (rim - RIM);
  const w = girthOf(cast) + (low ? 12 : 0);
  const c = (m.arms.l + m.arms.r) / 2;
  const [l, r] = [c - w, c + w];
  const sy = m.arms.y - up;
  const arm = (side: -1 | 1) => {
    const from = { x: side < 0 ? m.arms.l + 4 : m.arms.r - 4, y: Math.min(sy, rim - 6) };
    if (pose === "cheer" || (pose === "salute" && side > 0)) {
      const to = pose === "cheer" ? { x: from.x + side * 26, y: from.y - 64 } : { x: m.face.x + 34 * m.face.s, y: m.face.y - up - 24 * m.face.s };
      const by = pose === "cheer" ? { x: from.x + side * 36, y: from.y - 12 } : { x: from.x + 40, y: from.y - 6 };
      return (
        <>
          <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${by.x} ${by.y} ${to.x} ${to.y}`} />
          <Glove x={to.x} y={to.y - 4} turn={pose === "cheer" ? side * 14 : -58} flip={side < 0} />
        </>
      );
    }
    const edge = side < 0 ? l : r;
    if (low) {
      const to = { x: edge + side * 16, y: 212 };
      return (
        <>
          <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${edge + side * 22} ${from.y + 4} ${to.x} ${to.y}`} />
          <Glove x={to.x} y={to.y + 2} turn={side * -165} flip={side > 0} />
        </>
      );
    }
    const to = { x: edge - side * 6, y: rim + 3 };
    return (
      <>
        <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${edge + side * 26} ${(from.y + to.y) / 2 - 10} ${to.x} ${to.y}`} />
        <Glove x={to.x} y={to.y} turn={side * -150} flip={side > 0} />
      </>
    );
  };
  // The edge of the sack hangs down a little in front.
  const lip = 16;
  const top = 100;
  const sack = low
    ? `M${l} ${rim}C${l - 14} ${rim + 14} ${l - 24} 208 ${l - 14} 219Q${c - w * 0.5} 226 ${c} 222Q${c + w * 0.5} 226 ${r + 14} 219C${r + 24} 208 ${r + 14} ${rim + 14} ${r} ${rim}Q${c} ${rim + lip * 2} ${l} ${rim}Z`
    : `M${l} ${rim}C${l - 5} ${rim + 28} ${l - 4} 190 ${l - 13} 208Q${l - 18} 222 ${l + 2} 222Q${c - w * 0.4} 214 ${c} 217Q${c + w * 0.4} 214 ${r - 2} 222Q${r + 18} 222 ${r + 13} 208C${r + 4} 190 ${r + 5} ${rim + 28} ${r} ${rim}Q${c} ${rim + lip * 2} ${l} ${rim}Z`;
  return (
    <g>
      {rocket && (
        <g transform="translate(52 176) scale(1.2)">
          <Rocket lit />
        </g>
      )}
      <ellipse cx={c} cy={rim} rx={w} ry={9} fill="#6b4a2b" {...ink} />
      {/* What is in the sack stays in the sack: nothing of the body shows below its edge. */}
      <svg x={-60} y={-top} width={320} height={top + rim + lip * 0.55} viewBox={`-60 ${-top} 320 ${top + rim + lip * 0.55}`}>
        <g transform={`translate(0 ${-up})`}>
          {m.body}
          <FaceArt member={m} mood={mood} lively={!!lively} />
          {m.over}
        </g>
      </svg>
      {champion && (
        <g transform={`translate(${m.crown.x} ${m.crown.y - up})`}>
          <StrawCrown />
        </g>
      )}
      <path d={sack} fill="#dcb36d" {...ink} />
      <path d={low ? `M${r - 8} ${rim + 8}C${r + 4} 196 ${r + 8} 208 ${r - 2} 219Q${r + 6} 222 ${r + 14} 217C${r + 20} 206 ${r + 12} ${rim + 16} ${r} ${rim + 4}z` : `M${r - 4} ${rim + 9}C${r - 6} 170 ${r - 18} 200 ${r - 24} 215Q${r - 10} 219 ${r + 4} 219Q${r + 13} 217 ${r + 9} 207C${r + 1} 188 ${r + 2} ${rim + 28} ${r - 3} ${rim + 8}z`} fill="#a8763a" opacity="0.55" />
      <path d={`M${l + 3} ${rim + 7}Q${c} ${rim + lip * 2 + 8} ${r - 3} ${rim + 7}`} fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="3.5" strokeDasharray="7 7" />
      {mud && <path d={`M${l + 2} 214Q${l + 8} 196 ${c - 20} 200Q${c - 8} 184 ${c + 10} 198Q${r - 20} 188 ${r + 4} 212Q${c} 222 ${l + 2} 214z`} fill="#5d3b24" />}
      <path d={sack} fill="none" {...ink} />
      {favorite && (
        <g transform={`translate(${c} ${low ? 206 : 184})`}>
          <Rosette />
        </g>
      )}
      {arm(-1)}
      {arm(1)}
    </g>
  );
}
