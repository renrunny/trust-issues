"use client";

/** People in their windows: what the cast can't do by itself is look somewhere, and let its arms down slowly. */

import { memo } from "react";
import { memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { Mood } from "@/hub/kit";
import { Puppet, shoulder, type Arm } from "@/party";
import { put, shift, turn, type Parts } from "./scene";
import { Flashlight } from "./world";

/** A figure is cut off here by the sill: below it there are only legs. */
export const CUT = 180;

const line = { stroke: INK, strokeWidth: 4.5 } as const;
/** Moods with open eyes that look straight ahead. Only those can look elsewhere. */
const LOOKS: readonly Mood[] = ["deadpan", "idle", "happy"];

/** Eyes over the eyes of the face, whose pupils follow lookAt(). */
function Gaze({ index, hold }: { index: number; hold: (el: Element | null) => void }) {
  const { x, y, s } = memberOf(index).face;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="-18" cy="-2" rx="12.5" ry="15.5" fill="#fff" {...line} />
      <ellipse cx="18" cy="-2" rx="12.5" ry="15.5" fill="#fff" {...line} />
      <g ref={hold}>
        {[-18, 18].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="-1" r="7" fill={INK} />
            <circle cx={cx - 2.4} cy="-3.8" r="2.3" fill="#fff" />
          </g>
        ))}
      </g>
    </g>
  );
}

const TILT = 48;
function Torch({ index, side }: { index: number; side: -1 | 1 }) {
  const { x, y } = torchAt(index, side);
  return (
    <g transform={`translate(${x} ${y}) scale(${side} 1) rotate(${-TILT}) scale(1.4)`}>
      <Flashlight />
      <circle cx="-14" cy="0" r="12" fill="#fff" {...line} strokeWidth={4} />
      <path d="M-20 -5h11M-21 1h12" {...line} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  );
}

/** Both arms up, as a bow wants it. They come down from there by lower(). */
function Raised({ index, side, hold }: { index: number; side: "l" | "r"; hold: (el: Element | null) => void }) {
  const { x, y } = shoulder(index, side);
  const { limb } = memberOf(index);
  const way = side === "l" ? -1 : 1;
  return (
    <g ref={hold} style={{ transformOrigin: `${x}px ${y}px` }}>
      <path d={`M${x} ${y}q${way * 30} -20 ${way * 24} -66`} fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d={`M${x} ${y}q${way * 30} -20 ${way * 24} -66`} fill="none" stroke={limb} strokeWidth="7" strokeLinecap="round" />
      <g transform={`translate(${x + way * 24} ${y - 72}) rotate(${way * 12}) scale(${way} 1)`}>
        <path d="M-10 6c-6-2-8-9-3-12 3-2 6 0 7 2 0-9 3-15 8-14 3 1 3 4 3 6 4-4 9-1 9 4 5 3 4 12 0 16-6 6-18 6-24-2z" fill="#fff" {...line} strokeWidth={4} strokeLinejoin="round" />
        <path d="M4 -10l1 7M12 -6l-1 7" fill="none" {...line} strokeWidth={2.5} strokeLinecap="round" />
      </g>
    </g>
  );
}

/**
 * sill   on the sill. shrug  "none". eyes  can't look
 * light  one of them against the light. torch  a flashlight, to the left or to the right
 * up     both arms in the air, until lower() lets them down
 */
export type Hands = "sill" | "shrug" | "up" | "eyes" | "light" | "torch-l" | "torch-r";

function handsOf(index: number, hands: Hands): [Arm, Arm] {
  const m = memberOf(index);
  const [l, r] = [shoulder(index, "l"), shoulder(index, "r")];
  const { x, y, s } = m.face;
  if (hands === "sill") return [{ x: l.x - 8, y: CUT - 5, bend: -13 }, { x: r.x + 8, y: CUT - 5, bend: 13 }];
  if (hands === "shrug") return [{ x: l.x - 36, y: l.y - 16, bend: -12 }, { x: r.x + 36, y: r.y - 16, bend: 12 }];
  if (hands === "eyes") return [{ x: x - 17 * s, y: y + 1, bend: -34 }, { x: x + 17 * s, y: y + 1, bend: 34 }];
  if (hands === "light") return [{ x: x - 34 * s, y: y - 24 * s, bend: -26 }, { x: r.x + 8, y: CUT - 5, bend: 13 }];
  if (hands === "torch-r") return ["none", { ...torchAt(index, 1), bend: 6 }];
  if (hands === "torch-l") return [{ ...torchAt(index, -1), bend: -6 }, "none"];
  return ["none", "none"];
}

/** Where a hand holds a flashlight, in units of the figure. */
const torchAt = (index: number, side: -1 | 1): { x: number; y: number } => ({ x: 100 + side * 66, y: shoulder(index, side < 0 ? "l" : "r").y - 38 });
/** Where its light comes from. */
export function lampAt(index: number, side: -1 | 1): { x: number; y: number } {
  const { x, y } = torchAt(index, side);
  const a = (TILT / 180) * Math.PI;
  return { x: x + side * Math.cos(a) * 43, y: y - Math.sin(a) * 43 };
}

/** Drawn again only when something about it is new: a beat of the show is news for one or two of the eight. */
export const Person = memo(function Person({ index, mood, hands, size, parts, name, still = true }: { index: number; mood: Mood; hands: Hands; /** 200 units of the figure are so many rem. */ size: string; parts: Parts; name: string; still?: boolean }) {
  const [l, r] = handsOf(index, hands);
  return (
    <Puppet index={index} mood={mood} l={l} r={r} legs={false} still={still} armsBehind={false} style={{ fontSize: size }}>
      {LOOKS.includes(mood) && hands !== "eyes" && <Gaze index={index} hold={parts.hold(`${name}:gaze`)} />}
      {(hands === "torch-l" || hands === "torch-r") && <Torch index={index} side={hands === "torch-l" ? -1 : 1} />}
      {hands === "up" && <Raised index={index} side="l" hold={parts.hold(`${name}:armL`)} />}
      {hands === "up" && <Raised index={index} side="r" hold={parts.hold(`${name}:armR`)} />}
    </Puppet>
  );
});

/** Where somebody looks, from -1 to 1 each way. */
export const lookAt = (parts: Parts, name: string, x: number, y: number): void => put(parts.at(`${name}:gaze`), "transform", shift(x * 5.6, y * 5));

/** From here the hands are behind the sill, in degrees from all the way up. */
const DOWN = 150;
/** Arms from all the way up (0) to all the way down (1). */
export function lower(parts: Parts, name: string, k: number): void {
  put(parts.at(`${name}:armL`), "transform", turn(-k * DOWN).trim());
  put(parts.at(`${name}:armR`), "transform", turn(k * DOWN).trim());
}
