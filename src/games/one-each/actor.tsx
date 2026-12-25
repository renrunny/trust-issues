"use client";

/**
 * A player on this stage. The same characters as everywhere in the hub (faces,
 * gloves and shoes come from the cast), in the poses this game needs: standing
 * in the wings, on a chair, and in a heap on the floor next to it.
 *
 * All three pairs of legs are always drawn. Which one is seen hangs on
 * `data-legs` of whatever the scene wraps around the figure, so that legs
 * change in the very frame in which the body moves (see one-each.css).
 */

import { memo, type ComponentProps, type Ref } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

export type Arms =
  | "easy"
  | "hip"
  /** Up over their head: for joy, or for a sign. */
  | "up"
  | "cheeks"
  | "chin"
  | "scheme"
  | "folded"
  /** Holding something in front of them. */
  | "hold"
  | "pointLeft"
  | "pointRight"
  /** On their knees, as good as gold. */
  | "lap"
  /** One hand on the back of the chair beside them. */
  | "backLeft"
  | "backRight"
  /** Everywhere. */
  | "flail";

type Member = ReturnType<typeof memberOf>;

/** Where the body ends below, in figure units: this is what sits on a chair. */
export const hipOf = (m: Member): number => (m.legs ? m.legs.y + 7 : 210);

interface Reach {
  /** The glove, and the point the arm bends towards. */
  x: number;
  y: number;
  cx: number;
  cy: number;
  turn?: number;
  finger?: boolean;
}

function reach(arms: Arms, side: -1 | 1, m: Member): Reach {
  const { y, l, r } = m.arms;
  const { x: fx, y: fy, s } = m.face;
  const at = side < 0 ? l : r;
  /** Below the chin, whatever shape they are. */
  const chest = Math.min(196, Math.max(y + 20, fy + 48 * s));
  switch (arms) {
    case "hip":
      return { x: at + side * 2, y: y + 33, cx: at + side * 30, cy: y + 12, turn: side * -70 };
    case "up":
      return { x: at + side * 20, y: y - 70, cx: at + side * 34, cy: y - 14, turn: side * 14 };
    case "cheeks":
      return { x: fx + side * 38 * s, y: fy + 18 * s, cx: at + side * 26, cy: y + 6, turn: side * -24 };
    case "chin":
      return side > 0 ? { x: fx + 16 * s, y: fy + 40 * s, cx: r + 24, cy: y + 14, turn: -30 } : reach("hip", side, m);
    case "scheme":
      return { x: fx + side * 9, y: chest - 2, cx: at + side * 20, cy: y + 24, turn: side * -26 };
    case "folded":
      return { x: fx - side * 24, y: chest + (side < 0 ? 2 : -7), cx: at + side * 22, cy: chest + 10, turn: side * -80 };
    case "hold":
      return { x: 100 + side * 50, y: chest + 4, cx: at + side * 26, cy: y + 22, turn: side * -36 };
    case "pointLeft":
    case "pointRight": {
      const way = arms === "pointLeft" ? -1 : 1;
      return way === side ? { x: at + side * 40, y: y - 14, cx: at + side * 14, cy: y - 6, turn: side < 0 ? 188 : -8, finger: true } : reach("hip", side, m);
    }
    case "lap":
      return { x: 100 + side * 20, y: Math.max(chest + 4, hipOf(m) - 8), cx: at + side * 18, cy: y + 26, turn: side * -150 };
    case "backLeft":
    case "backRight": {
      const way = arms === "backLeft" ? -1 : 1;
      return way === side ? { x: at + side * 46, y: y + 8, cx: at + side * 22, cy: y - 16, turn: side * 120 } : reach("hip", side, m);
    }
    case "flail":
      return side < 0 ? { x: at - 34, y: y - 40, cx: at - 34, cy: y + 4, turn: -40 } : { x: at + 44, y: y + 16, cx: at + 22, cy: y - 22, turn: 96 };
    default:
      return { x: at + side * 14, y: y + 42, cx: at + side * 20, cy: y + 16, turn: side * -160 };
  }
}

function Arm({ arms, side, m }: { arms: Arms; side: -1 | 1; m: Member }) {
  const g = reach(arms, side, m);
  const from = side < 0 ? m.arms.l + 4 : m.arms.r - 4;
  return (
    <>
      <Hose colour={m.limb} d={`M${from} ${m.arms.y}Q${g.cx} ${g.cy} ${g.x} ${g.y}`} />
      <Glove x={g.x} y={g.y} turn={g.turn} flip={g.finger ? false : side < 0} finger={g.finger} />
    </>
  );
}

/** A shoe from the front, for people whose feet dangle. */
const TOE = "M-11 10c-2 -14 4 -21 12 -21s14 7 12 21z";
const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Off the edge of a chair, seen from the front. */
function Dangling({ m, crossed }: { m: Member; crossed?: boolean }) {
  if (!m.legs) return null;
  const y = m.legs.y;
  return (
    <>
      {([-1, 1] as const).map((side) => {
        const x = side < 0 ? m.legs!.l : m.legs!.r;
        if (crossed && side > 0)
          // One ankle on the other knee.
          return (
            <g key={side} transform={`translate(${x} 0)`}>
              <Hose colour={m.limb} d={`M0 ${y}Q8 ${y + 14} -14 ${y + 18}T-38 ${y + 22}`} />
              <path d={TOE} transform={`translate(-44 ${y + 22}) rotate(68)`} fill={m.shoes} {...ink} />
            </g>
          );
        return (
          <g key={side} transform={`translate(${x} 0) scale(${side} 1)`}>
            <Hose colour={m.limb} d={`M-2 ${y}Q12 ${y + 6} 9 ${y + 36}`} />
            <path d={TOE} transform={`translate(9 ${y + 42})`} fill={m.shoes} {...ink} />
          </g>
        );
      })}
    </>
  );
}

/** Flat out on the floor, soles first. */
function Splayed({ m }: { m: Member }) {
  if (!m.legs) return null;
  const y = m.legs.y;
  return (
    <>
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`translate(${side < 0 ? m.legs!.l : m.legs!.r} 0) scale(${side} 1)`}>
          <Hose colour={m.limb} d={`M0 ${y}Q18 ${y - 6} 27 ${y + 4}`} />
          <ellipse cx="32" cy={y + 1} rx="11" ry="15" transform={`rotate(18 32 ${y + 1})`} fill={m.shoes} {...ink} />
        </g>
      ))}
    </>
  );
}

const Actor = memo(function Actor({
  index,
  mood = "idle",
  arms = "easy",
  left,
  talking,
  crossed,
  still,
}: {
  index: number;
  mood?: Mood;
  arms?: Arms;
  /** Looks to their right, which is our left. */
  left?: boolean;
  /** Mumbling. */
  talking?: boolean;
  /** One ankle on the other knee, when seated. */
  crossed?: boolean;
  /** No blinking. */
  still?: boolean;
}) {
  const m = memberOf(index);
  const behind = arms === "up";
  const both = (
    <>
      <Arm arms={arms} side={arms === "folded" ? 1 : -1} m={m} />
      <Arm arms={arms} side={arms === "folded" ? -1 : 1} m={m} />
    </>
  );
  return (
    <svg viewBox="0 0 200 228" aria-hidden className="one-actor">
      {m.legs && (
        <g className="one-stand">
          <g className="one-step-l">
            <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
          </g>
          <g className="one-step-r">
            <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
          </g>
        </g>
      )}
      {behind && both}
      {m.body}
      <g transform={left ? `translate(${m.face.x * 2} 0) scale(-1 1)` : undefined}>
        <FaceArt member={m} mood={mood} lively={!still} talking={talking} />
      </g>
      {m.over}
      <g className="one-sit">
        <Dangling m={m} crossed={crossed} />
      </g>
      <g className="one-floor">
        <Splayed m={m} />
      </g>
      {!behind && both}
    </svg>
  );
});

/**
 * An actor on the scene. Its (0, 0) is where the body ends below, so that a
 * chair can be put under it. The scene moves `ref` and turns or squashes `body`.
 */
export function Figure({ size, ref, body, ...actor }: ComponentProps<typeof Actor> & { /** Its width in scene units. */ size: number; ref?: Ref<HTMLDivElement>; body?: Ref<HTMLDivElement> }) {
  const hip = hipOf(memberOf(actor.index));
  return (
    <div ref={ref} className="party-at one-figure" data-legs="stand" style={{ fontSize: `${size / 16}rem` }}>
      <div ref={body} className="one-body" style={{ top: `${-hip / 200}em`, transformOrigin: `50% ${((hip / 228) * 100).toFixed(2)}%` }}>
        <Actor {...actor} />
      </div>
    </div>
  );
}
