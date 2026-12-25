"use client";

/** The players' characters, with legs that walk, arms that carry, and feet that hang over an edge. */

import type { ReactNode, Ref } from "react";
import { Leg, memberOf, type Mood } from "@/components/cast/Character";
import { crown, Puppet, type Arm } from "@/party";

/** How high somebody's crown is above their feet, in figure widths. */
export const headOf = (avatar: number): number => (222 - crown(avatar).y) / 200;

/** Both hands under what's on their head. She gets held by the legs. */
export function carrying(avatar: number, cow: boolean): { l: Arm; r: Arm } {
  const { x, y } = crown(avatar);
  const [reach, drop] = cow ? [66, 26] : [66, 3];
  return { l: { x: x - reach, y: y + drop, bend: -26 }, r: { x: x + reach, y: y + drop, bend: 26 } };
}

function Legs({ avatar, className }: { avatar: number; className?: string }) {
  const m = memberOf(avatar);
  if (!m.legs) return null;
  return (
    <svg viewBox="0 0 200 228" className={className} aria-hidden>
      {([-1, 1] as const).map((side) => (
        <g key={side} className="cow-leg" data-side={side} style={{ transformOrigin: `${side < 0 ? m.legs!.l : m.legs!.r}px ${m.legs!.y}px` }}>
          <Leg x={side < 0 ? m.legs!.l : m.legs!.r} y={m.legs!.y} side={side} m={m} />
        </g>
      ))}
    </svg>
  );
}

/** Moved by its ref; (0, 0) is between their feet. `size` is their width in scene units. */
export function Figure({
  ref,
  avatar,
  size,
  z,
  mood,
  l,
  r,
  flip,
  hat,
  hop,
  calm,
  seated,
}: {
  ref?: Ref<HTMLDivElement>;
  avatar: number;
  size: number;
  z: number;
  mood: Mood;
  l?: Arm;
  r?: Arm;
  flip?: boolean;
  hat?: ReactNode;
  /** One small jump, whenever this turns on. */
  hop?: boolean;
  calm: boolean;
  /** Their legs are somewhere else: see Dangling. */
  seated?: boolean;
}) {
  return (
    <div ref={ref} className="party-at" style={{ zIndex: z, fontSize: `${size / 16}rem` }}>
      <div className="cow-body" data-hop={hop && !calm ? "" : undefined}>
        {!seated && <Legs avatar={avatar} />}
        <Puppet index={avatar} mood={mood} legs={false} l={l} r={r} flip={flip} still={calm} hat={hat} />
      </div>
    </div>
  );
}

/** How far below the seat somebody's feet hang, in figure widths. */
export const seatOf = (avatar: number): number => (222 - (memberOf(avatar).legs?.y ?? 206)) / 200;

/** Just the legs of somebody who sits on an edge, so that the edge can go in between. */
export function Dangling({ ref, avatar, size, z }: { ref?: Ref<HTMLDivElement>; avatar: number; size: number; z: number }) {
  return (
    <div ref={ref} className="party-at" style={{ zIndex: z, fontSize: `${size / 16}rem` }}>
      <div className="cow-body">
        <Legs avatar={avatar} className="cow-dangling" />
      </div>
    </div>
  );
}
