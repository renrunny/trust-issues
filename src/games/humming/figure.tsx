"use client";

/**
 * One of the cast, at work: sitting on a fridge, at the wheel of a mower, with
 * a hand on a cello. Everything around them is drawn in station units: (0, 0)
 * is the floor under the middle of somebody's place, up is negative, and a
 * place is about 240 wide and 236 high.
 */

import { type ReactNode } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

/** Where somebody is: the middle of their feet, or of what they sit on. */
export interface Seat {
  x: number;
  y: number;
  /** Size: 1 is 200 units wide and 222 high. */
  f: number;
  legs: "stand" | "dangle" | "floor" | "hidden";
}

/** A hand, in station units. `bend` pushes the elbow outwards. */
export interface Goal {
  x: number;
  y: number;
  bend?: number;
  turn?: number;
  /** The glove is drawn by the thing, because it moves. */
  bare?: boolean;
}

export type Arms = "hips" | "cheeks" | "up" | "clap" | "point" | { l: Goal | "hip"; r: Goal | "hip" };

type Member = ReturnType<typeof memberOf>;

/** The line in figure units that goes on the floor or on the seat. */
const baseOf = (m: Member, legs: Seat["legs"]): number => (legs === "stand" ? 222 : m.legs ? m.legs.y + 5 : 206);

/** From figure units to station units. */
function onStation(index: number, seat: Seat, spot: { x: number; y: number }): { x: number; y: number } {
  const base = baseOf(memberOf(index), seat.legs);
  return { x: seat.x + (spot.x - 100) * seat.f, y: seat.y + (spot.y - base) * seat.f };
}

/** The middle of their face, and how large it is. */
export function faceAt(index: number, seat: Seat): { x: number; y: number; s: number } {
  const { face } = memberOf(index);
  return { ...onStation(index, seat, face), s: face.s * seat.f };
}

export function crownAt(index: number, seat: Seat): { x: number; y: number } {
  return onStation(index, seat, memberOf(index).crown);
}

/** Two shoes and not much else, for whoever sits on something high. */
function Dangling({ m, floor }: { m: Member; floor?: boolean }) {
  if (!m.legs) return null;
  const { y, l, r } = m.legs;
  return (
    <>
      {[l, r].map((x, i) => {
        const side = i ? 1 : -1;
        return (
          <g key={side} transform={`translate(${x} ${floor ? y - 26 : y}) scale(${side} 1)`}>
            {!floor && <Hose colour={m.limb} d="M0 -8Q3 12 4 30" />}
            <path transform="translate(1 -182)" d="M-7 222c-3-10 3-17 13-16 11 1 20 7 20 16z" fill={m.shoes} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          </g>
        );
      })}
    </>
  );
}

function Limb({ m, from, to, way, finger }: { m: Member; from: { x: number; y: number }; to: { x: number; y: number; bend?: number; turn?: number; bare?: boolean }; way: -1 | 1; finger?: boolean }) {
  const mx = (from.x + to.x) / 2 + (to.bend ?? 0);
  const my = (from.y + to.y) / 2 + 6;
  const turn = to.turn ?? (Math.atan2(to.y - my, to.x - mx) * 180) / Math.PI + 90;
  return (
    <>
      <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${mx} ${my} ${to.x} ${to.y}`} />
      {!to.bare && (finger ? <Glove x={to.x} y={to.y} turn={way < 0 ? 6 : -6} flip={way < 0} finger /> : <Glove x={to.x} y={to.y} turn={turn} flip={way < 0} />)}
    </>
  );
}

/** What is left of a face after a fuse: two eyes. */
function Soot({ m }: { m: Member }) {
  const { x, y, s } = m.face;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#2b2233">
      <path d="M-37 -8C-44 -26 -26 -33 -19 -31C-14 -43 8 -42 13 -33C28 -37 41 -22 36 -7C43 6 36 22 27 24C24 38 4 42 -4 35C-18 42 -31 32 -30 22C-41 17 -43 2 -37 -8z" />
      <circle cx="-31" cy="42" r="4.5" />
      <circle cx="30" cy="-44" r="4" />
      <circle cx="36" cy="38" r="3" />
    </g>
  );
}

/** Laurels for the highest number, worn like a hat. */
export function Wreath({ bow }: { bow?: boolean }) {
  const leaf = "M0 0C-9 -6 -9 -20 0 -27C9 -20 9 -6 0 0z";
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" fill="#ffcc3d">
      <path d="M-42 6Q0 -14 42 6" fill="none" strokeWidth="9" strokeLinecap="round" />
      <path d="M-42 6Q0 -14 42 6" fill="none" stroke="#d99a1f" strokeWidth="4" strokeLinecap="round" />
      {[-1, 1].map((side) => [40, 27, 14].map((x, i) => <path key={`${side}${x}`} d={leaf} transform={`translate(${side * x} ${[5, 1, -2][i]}) rotate(${side * [58, 42, 26][i]})`} />))}
      {bow && (
        <g transform="translate(0 -2)" fill="#fff1d6">
          <path d="M0 0L-18 -10V11z M0 0L18 -10V11z" />
          <circle r="5" />
        </g>
      )}
    </g>
  );
}

export function Figure({ index, seat, arms, mood, left, lively, soot, hat }: { index: number; seat: Seat; arms: Arms; mood: Mood; /** Turned to the left of the stage. */ left?: boolean; lively: boolean; soot?: boolean; hat?: ReactNode }) {
  const m = memberOf(index);
  const base = baseOf(m, seat.legs);
  const flip = left ? "translate(200 0) scale(-1 1)" : undefined;
  const faceX = left ? 200 - m.face.x : m.face.x;
  const l = { x: (left ? 200 - m.arms.r : m.arms.l) + 4, y: m.arms.y };
  const r = { x: (left ? 200 - m.arms.l : m.arms.r) - 4, y: m.arms.y };
  const goal = (g: Goal | "hip", from: { x: number; y: number }, way: -1 | 1) => (g === "hip" ? { x: from.x - way * 4, y: from.y + 33, bend: way * 30 } : { ...g, bend: g.bend === undefined ? way * 14 : g.bend, x: (g.x - seat.x) / seat.f + 100, y: (g.y - seat.y) / seat.f + base });
  const s = m.face.s;
  let behind: ReactNode = null;
  let front: ReactNode = null;
  if (arms === "up")
    behind = (
      <>
        <Limb m={m} from={l} way={-1} to={{ x: l.x - 26, y: l.y - 64, bend: -24, turn: -14 }} />
        <Limb m={m} from={r} way={1} to={{ x: r.x + 26, y: r.y - 64, bend: 24, turn: 14 }} />
      </>
    );
  else if (arms === "cheeks")
    front = (
      <>
        <Limb m={m} from={l} way={-1} to={{ x: faceX - 39 * s, y: m.face.y + 19 * s, bend: -20, turn: 24 }} />
        <Limb m={m} from={r} way={1} to={{ x: faceX + 39 * s, y: m.face.y + 19 * s, bend: 20, turn: -24 }} />
      </>
    );
  else if (arms === "clap") {
    const y = Math.max(m.arms.y + 20, m.face.y + 48 * s);
    front = (
      <>
        <g className="hum-clap" data-side="l">
          <Limb m={m} from={l} way={-1} to={{ x: faceX - 8, y, bend: -26, turn: 40 }} />
        </g>
        <g className="hum-clap" data-side="r">
          <Limb m={m} from={r} way={1} to={{ x: faceX + 8, y, bend: 26, turn: -40 }} />
        </g>
      </>
    );
  } else if (arms === "point") {
    // At somebody on the side they are turned to.
    const near = left ? l : r;
    const far = left ? r : l;
    const way = left ? -1 : 1;
    front = <Limb m={m} from={far} way={left ? 1 : -1} to={goal("hip", far, left ? 1 : -1)} />;
    behind = <Limb m={m} from={near} way={way} to={{ x: near.x + way * 38, y: near.y - 12, bend: 0 }} finger />;
  } else {
    const pair = arms === "hips" ? { l: "hip" as const, r: "hip" as const } : arms;
    front = (
      <>
        <Limb m={m} from={l} way={-1} to={goal(pair.l, l, -1)} />
        <Limb m={m} from={r} way={1} to={goal(pair.r, r, 1)} />
      </>
    );
  }
  const crown = { x: left ? 200 - m.crown.x : m.crown.x, y: m.crown.y };
  return (
    <g transform={`translate(${seat.x} ${seat.y}) scale(${seat.f}) translate(-100 ${-base})`}>
      <g transform={flip}>
        {seat.legs === "stand" && m.legs && (
          <>
            <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
            <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
          </>
        )}
        {seat.legs === "dangle" && <Dangling m={m} />}
      </g>
      {behind}
      <g transform={flip}>
        {m.body}
        {soot && <Soot m={m} />}
        <FaceArt member={m} mood={mood} lively={lively} />
        {m.over}
        {seat.legs === "floor" && <Dangling m={m} floor />}
      </g>
      {hat && <g transform={`translate(${crown.x} ${crown.y})`}>{hat}</g>}
      {front}
    </g>
  );
}

/** All there is to see of somebody in the dark. `shut` closes them for good. */
export function Eyes({ index, seat, shut, wide }: { index: number; seat: Seat; shut?: boolean; wide?: boolean }) {
  const { x, y, s } = faceAt(index, seat);
  const k = s * 1.3;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})`}>
      <g className="hum-lids" data-shut={shut ? "" : undefined}>
        <g className={wide ? undefined : "hum-blink"} style={{ animationDelay: `${-((index * 1.37) % 4).toFixed(2)}s` }}>
          {[-18, 18].map((ex) => (
            <g key={ex}>
              <ellipse cx={ex} rx={wide ? 15.5 : 13.5} ry={wide ? 19 : 16} fill="#fffaf0" />
              <circle cx={ex + (wide ? 0 : 3)} cy={wide ? 0 : 1} r={wide ? 4.8 : 7} fill={INK} />
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}
