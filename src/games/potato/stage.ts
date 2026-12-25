/** Where everything stands, in scene units (1216 x 528). Pure arithmetic, no screen needed. */

import type { PlayerId } from "@/hub/contract";
import { seated, type Side } from "./engine";
import type { View } from "./rules";

/** The line on the rug where people have their feet. */
export const FEET = 502;
/** The plinth in the middle: the guides stand on top of it, and its front carries a brass plate. */
export const PLINTH = { x: 608, top: 440, bottom: 486, w: 392 } as const;
/** The people are the stars: whatever Potato and Remote do is drawn at this size, around the middle of the plinth's top. */
export const DUO = 0.8;
/** Beyond both ends of the TV, whatever its shape. */
export const OFF = { left: -220, right: 1436 } as const;
/** Under the lower edge of the stage. */
export const BELOW = 640;

export interface Spot {
  /** Between their feet. */
  x: number;
  y: number;
  /** Width of the figure. */
  size: number;
}

export interface Group {
  /** The middle of the side. */
  x: number;
  y: number;
  size: number;
  /** Room for one side, in scene units. */
  room: number;
  /** Each member's own place. */
  who: Record<PlayerId, Spot>;
}

/** Shoulder to shoulder: from one to the next in the same side, in widths of a figure. */
const shoulderOf = (crew: number): number => (crew > 2 ? 0.44 : 0.56);
/** As large as the narrowest place allows. One alone needs nearly the whole width of a figure, arms included. */
const sizeFor = (sides: number, crew: number, room: number): number => Math.min(sides <= 3 ? 172 : 160, crew > 1 ? 128 : 172, crew > 1 ? (room - 16) / (shoulderOf(crew) * (crew - 1) + 0.62) : (room - 6) / 0.98);

const sideFor = (sides: readonly Side[], id: PlayerId): Side => sides.find((s) => s.id === id) ?? { id, who: [id] };
const crewOf = (sides: readonly Side[], order: readonly PlayerId[]): number => Math.max(...order.map((id) => sideFor(sides, id).who.length));

function group(side: Side, x: number, y: number, size: number, room: number): Group {
  const n = side.who.length;
  return { x, y, size, room, who: Object.fromEntries(side.who.map((id, i) => [id, { x: x + (i - (n - 1) / 2) * size * shoulderOf(n), y, size }])) };
}
const shift = (g: Group, x: number, y: number): Group => ({ ...g, x, y, who: Object.fromEntries(Object.entries(g.who).map(([id, s]) => [id, { ...s, x: s.x - g.x + x, y }])) });

/** Everybody on the rug, left to right, with the plinth in the middle. Half of them stand on either side of it. */
export function onRug(sides: readonly Side[], order: readonly PlayerId[]): Record<PlayerId, Group> {
  const n = order.length;
  if (!n) return {};
  const crew = crewOf(sides, order);
  const left = Math.ceil(n / 2);
  const wing = PLINTH.x - PLINTH.w / 2 - 14;
  const size = sizeFor(n, crew, wing / left);
  const spread = (k: number, i: number) => {
    const room = Math.min(crew > 1 ? 260 : 205, wing / k);
    return { at: wing / 2 + (i - (k - 1) / 2) * room + (k === 1 ? 24 : 0), room };
  };
  return Object.fromEntries(
    order.map((id, i) => {
      const onLeft = i < left;
      const { at, room } = onLeft ? spread(left, i) : spread(n - left, n - 1 - i);
      return [id, group(sideFor(sides, id), onLeft ? at : 1216 - at, FEET, size, room)];
    }),
  );
}

/** The plinth has gone and the whole rug is theirs. At a table of four everybody is right above their own name. */
export function acrossRug(sides: readonly Side[], order: readonly PlayerId[]): Record<PlayerId, Group> {
  if (!order.length) return {};
  const crew = crewOf(sides, order);
  const room = 1216 / order.length;
  const size = crew > 1 ? Math.min(165, (room - 16) / (shoulderOf(crew) * (crew - 1) + 0.62)) : Math.min(210, room * 0.94);
  return Object.fromEntries(order.map((id, i) => [id, group(sideFor(sides, id), (i + 0.5) * room, FEET, size, room)]));
}

/** The ones who aren't in it stand on the plinth and look on. */
export function onPlinth(sides: readonly Side[], order: readonly PlayerId[]): Record<PlayerId, Group> {
  const people = order.flatMap((id) => sideFor(sides, id).who).length;
  const size = people <= 1 ? 130 : people === 2 ? 110 : people <= 4 ? 96 : 78;
  const gap = Math.min(size * 0.9, (PLINTH.w - size * 0.6) / Math.max(1, people - 1));
  let k = 0;
  return Object.fromEntries(
    order.map((id) => {
      const who = Object.fromEntries(sideFor(sides, id).who.map((p) => [p, { x: PLINTH.x + (k++ - (people - 1) / 2) * gap, y: PLINTH.top, size }]));
      const xs = Object.values(who).map((w) => w.x);
      return [id, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: PLINTH.top, size, room: gap, who }];
    }),
  );
}

/** What stand() has to know of a contest. */
export type Standing = Pick<View, "phase" | "round" | "rounds" | "locked" | "sides" | "lineup" | "among" | "rematch" | "outcome">;

/** While they raise what they have and look at each other, the whole rug is theirs: no plinth, no frames, nobody on top. */
export const isWide = ({ phase, locked, round, rounds }: Pick<Standing, "phase" | "locked" | "round" | "rounds">): boolean => phase === "raise" || (phase === "back" && !locked && round < rounds);

/**
 * Where every side stands at this point of the show. `here` are the people who
 * haven't left, `past` says what has already happened (see show.ts). Always
 * in the order of the seats, which is the order of the names below the stage.
 */
export function stand(v: Standing, here: readonly PlayerId[], past: (name: string) => boolean): Record<PlayerId, Group> {
  const { phase, sides, among, outcome } = v;
  const present = (id: PlayerId) => sideFor(sides, id).who.some((p) => here.includes(p));
  // Before the first contest and after the last one that is everybody, also whoever has only just come in.
  const order = v.round === 0 || phase === "over" ? sides.map((s) => s.id).filter(present) : seated(sides, v.lineup);
  if (isWide(v)) return acrossRug(sides, order);

  const winner = outcome?.kind === "win" ? outcome.top[0] : null;
  const crowned = phase === "result" && winner !== null && past("center");
  if (isAgain(v) && !crowned) {
    // Also somebody who came in the middle of this contest: they may be the only judge there is.
    const others = sides.map((s) => s.id).filter((id) => !among.includes(id) && present(id));
    return { ...noseToNose(onRug(sides, seated(sides, among)), v, past), ...onPlinth(sides, others) };
  }

  const rug = noseToNose(onRug(sides, order), v, past);
  if (!winner || !rug[winner]) return rug;
  const side = sideFor(sides, winner);
  const crew = side.who.length;
  // In front of the plinth while it is about them, a little smaller once there is a line of text overhead. Then up they go, like any other exhibit.
  if (crowned) rug[winner] = group(side, PLINTH.x, 508, crew > 2 ? 126 : crew > 1 ? 150 : 210, 420);
  if (phase === "name") rug[winner] = group(side, PLINTH.x, 508, crew > 2 ? 116 : crew > 1 ? 138 : 184, 420);
  if (phase === "plaque") rug[winner] = group(side, PLINTH.x, PLINTH.top, crew > 2 ? 98 : crew > 1 ? 120 : 160, 200);
  return rug;
}

/** A tie is being settled. */
export const isAgain = ({ phase, rematch }: Pick<Standing, "phase" | "rematch">): boolean => rematch && (phase === "do" || phase === "judge" || phase === "result");

/** The ones who are level, face to face in front of the plinth. */
function noseToNose(rug: Record<PlayerId, Group>, { phase, sides, outcome }: Standing, past: (name: string) => boolean): Record<PlayerId, Group> {
  if (phase !== "result" || outcome?.kind !== "tie" || !past("verdict")) return rug;
  const top = seated(sides, outcome.top).filter((id) => rug[id]);
  const width = (rug[top[0]]?.size ?? 0) * (top.some((id) => sideFor(sides, id).who.length > 1) ? 1.5 : 0.86);
  return { ...rug, ...Object.fromEntries(top.map((id, i) => [id, shift(rug[id], PLINTH.x + (i - (top.length - 1) / 2) * width, FEET + 2)])) };
}

/**
 * A place for every single person, in the order of their seats. Whoever isn't
 * in this contest waits below the stage, where the hub has written their name:
 * nobody sees them there, but their vote and their points come from somewhere.
 * `champions` have the plinth to themselves at the very end.
 */
export function places(groups: Readonly<Record<PlayerId, Group>>, seats: readonly PlayerId[], champions: readonly PlayerId[]): Record<PlayerId, Spot> {
  const out: Record<PlayerId, Spot> = Object.fromEntries(seats.map((id, i) => [id, { x: ((i + 0.5) * 1216) / seats.length, y: BELOW, size: 100 }]));
  for (const g of Object.values(groups)) Object.assign(out, g.who);
  const n = champions.length;
  const size = n <= 1 ? 160 : n === 2 ? 125 : 84;
  champions.forEach((id, i) => (out[id] = { x: PLINTH.x + (i - (n - 1) / 2) * Math.min(size * 0.86, 230 / n), y: PLINTH.top, size }));
  return out;
}

/** The face of somebody who is for this side, or has voted for it: how wide it is. */
export const faceOf = (g: Group): number => Math.max(34, Math.min(46, g.size * (Object.keys(g.who).length > 1 ? 0.36 : 0.29)));

/** The middle of face `i` out of `n`, in one or two straight rows over their heads. */
export function overhead(g: Group, i: number, n: number): { x: number; y: number } {
  const step = faceOf(g) + 2;
  const perRow = Math.max(2, Math.min(4, Math.floor((g.room + 4) / step)), Math.ceil(n / 2));
  const row = Math.floor(i / perRow);
  const reach = ((Math.min(perRow, n - row * perRow) - 1) / 2) * step;
  // A long row over the last ones on the rug moves in from the edge of the TV.
  const edge = reach + step / 2 + 4;
  const middle = Math.max(edge, Math.min(1216 - edge, g.x));
  return { x: middle - reach + (i % perRow) * step, y: g.y - g.size * 1.2 - step * 0.5 - row * step };
}

/** A frame's outside, in scene units, before it is scaled. */
export const FRAME = { w: 168, h: 118 } as const;

export interface Hang {
  /** Middle of the frame. */
  x: number;
  y: number;
  k: number;
}

const STEP = 196;
/** The row on the wall. The last contest is a size bigger, but its plate ends where the others do: there is a line of text below. */
export const inRow = (i: number): Hang => (i < 5 ? { x: 100 + i * STEP, y: 90, k: 1 } : { x: 100 + 4 * STEP + 218, y: 86, k: 1.25 });
/** One of them, down in the middle where everybody can read what is on it. */
export const CENTER: Hang = { x: 608, y: 146, k: 2.2 };
/** The same, but out of the way of a line of text. */
export const HIGH: Hang = { x: 608, y: 104, k: 1.18 };
/** On the wall for good, beside its label. */
export const HUNG: Hang = { x: 294, y: 150, k: 1.75 };
