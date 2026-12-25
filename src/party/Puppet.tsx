"use client";

/**
 * A player's character with its arms where the scene needs them: carrying a
 * piano, holding a rope, waving from a lift. <Character> has ready-made poses;
 * this one is for everything else.
 *
 * Figures live in their own units: 200 wide, feet at y = 222, shoulders where
 * the member says. shoulder() gives them, so that a scene can draw an arm that
 * is much longer than any arm should be.
 */

import type { CSSProperties, ReactNode } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { cx } from "@/hub/kit";

export type Arm =
  /** Not drawn: the scene draws it, or it is behind their back. */
  | "none"
  | "hip"
  | "hang"
  | "up"
  /** Straight out to the side. */
  | "out"
  /** The glove ends here, in figure units. */
  | { x: number; y: number; bend?: number };

/** Where an arm starts, in figure units (0 to 200 across, 222 at the feet). */
export function shoulder(index: number, side: "l" | "r"): { x: number; y: number } {
  const { y, l, r } = memberOf(index).arms;
  return { x: side === "l" ? l + 4 : r - 4, y };
}

/** The top of their head, for hats and for hands that need something to hold. */
export function crown(index: number): { x: number; y: number } {
  return memberOf(index).crown;
}

/** The colour of their arms and legs. */
export function limbColour(index: number): string {
  return memberOf(index).limb;
}

function PuppetArm({ index, side, arm }: { index: number; side: "l" | "r"; arm: Arm }) {
  if (arm === "none") return null;
  const m = memberOf(index);
  const from = shoulder(index, side);
  const way = side === "l" ? -1 : 1;
  const goal =
    arm === "hip"
      ? { x: from.x + way * 6, y: from.y + 33, bend: way * 30 }
      : arm === "hang"
        ? { x: from.x + way * 14, y: from.y + 42, bend: way * 10 }
        : arm === "up"
          ? { x: from.x + way * 26, y: from.y - 66, bend: way * 22 }
          : arm === "out"
            ? { x: from.x + way * 58, y: from.y - 4, bend: 0 }
            : arm;
  // `bend` pushes the middle of the arm sideways, away from the straight line.
  const mx = (from.x + goal.x) / 2 + (goal.bend ?? 0);
  const my = (from.y + goal.y) / 2 + 6;
  const turn = (Math.atan2(goal.y - my, goal.x - mx) * 180) / Math.PI + 90;
  return (
    <>
      <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${mx} ${my} ${goal.x} ${goal.y}`} />
      <Glove x={goal.x} y={goal.y} turn={turn} flip={side === "l"} />
    </>
  );
}

export function Puppet({
  index,
  mood = "idle",
  l = "hang",
  r = "hang",
  legs = true,
  armsBehind,
  flip,
  still,
  talking,
  shadow = false,
  hat,
  children,
  className,
  style,
}: {
  index: number;
  mood?: Mood;
  l?: Arm;
  r?: Arm;
  legs?: boolean;
  /** Draw the arms behind the body, for instance when they are raised. */
  armsBehind?: boolean;
  flip?: boolean;
  /** No blinking. */
  still?: boolean;
  /** Their mouth moves. */
  talking?: boolean;
  shadow?: boolean;
  /** Drawn on the top of the head, with (0, 0) at the crown. */
  hat?: ReactNode;
  /** Drawn in front of everything, in figure units. */
  children?: ReactNode;
  className?: string;
  /** Size it with fontSize: 1em is 200 figure units. */
  style?: CSSProperties;
}) {
  const m = memberOf(index);
  const arms = (
    <>
      <PuppetArm index={index} side="l" arm={l} />
      <PuppetArm index={index} side="r" arm={r} />
    </>
  );
  const up = armsBehind ?? (l === "up" || r === "up");
  return (
    <svg viewBox="0 0 200 228" aria-hidden className={cx("block", className)} style={{ width: "1em", height: "1.14em", overflow: "visible", ...style }}>
      {shadow && <ellipse cx="100" cy="226" rx="54" ry="8" fill="#000" opacity="0.32" />}
      <g transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
        {legs && m.legs && (
          <>
            <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
            <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
          </>
        )}
        {up && arms}
        {m.body}
        <FaceArt member={m} mood={mood} lively={!still} talking={talking} />
        {m.over}
        {hat && <g transform={`translate(${m.crown.x} ${m.crown.y})`}>{hat}</g>}
        {!up && arms}
        {children}
      </g>
    </svg>
  );
}
