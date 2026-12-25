/** How a computer herds sheep: from its own screen only, and about as well as a cousin who was half listening. */

import type { Rng } from "@/game/rng";
import { FIELD, STRAW, type Field, type Spot } from "./field";
import { KEVIN_RUN } from "./flock";

export interface Sight {
  map: Field;
  sheep: readonly Spot[];
  penned: readonly number[];
  dressed: readonly number[];
  /** Null while nobody can tell which one he is. */
  kevin: number | null;
  /** 1 to 3, and 1 to 4. */
  field: number;
  bark: number;
  /** The last bark of the game: Kevin alone, from dog to dog. */
  last: boolean;
  /** Which dog of how many this is. */
  seat: number;
  dogs: number;
}

const far = (a: Spot, b: Spot) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));

/** Sheep that stand together, the biggest bunch first. */
export function bunches(sheep: readonly Spot[], skip: readonly number[], reach = 150): Spot[][] {
  const left = sheep.flatMap((at, i) => (skip.includes(i) ? [] : [at]));
  const out: Spot[][] = [];
  while (left.length) {
    const bunch = [left.shift()!];
    for (let k = 0; k < bunch.length; k++) {
      for (let j = left.length - 1; j >= 0; j--) if (bunch.length < 8 && far(bunch[k], left[j]) < reach) bunch.push(...left.splice(j, 1));
    }
    out.push(bunch);
  }
  return out.sort((a, b) => b.length - a.length);
}

export function onMap([x, y]: Spot): Spot {
  const fit = (n: number, max: number) => Math.round(Math.min(max - 15, Math.max(15, n)));
  return [fit(x, FIELD.w), fit(y, FIELD.h)];
}

/** On the far side of a bunch, seen from the gate. */
export function behind(map: Field, bunch: readonly Spot[], room = 60): Spot {
  const { gate } = map.pen;
  const mid: Spot = [bunch.reduce((s, p) => s + p[0], 0) / bunch.length, bunch.reduce((s, p) => s + p[1], 0) / bunch.length];
  const d = far(mid, gate) || 1;
  const back = Math.max(20, ...bunch.map((p) => far(p, gate) - d)) + room;
  return [mid[0] + ((mid[0] - gate[0]) / d) * back, mid[1] + ((mid[1] - gate[1]) / d) * back];
}

export const middleOfPen = ({ pen }: Field): Spot => [pen.x + pen.w / 2, pen.y + pen.h / 2];

/** In front of Kevin on his way to the gate, or in the pen once he can get there. With time to spare, through the wedding tent first. */
export function forKevin(map: Field, kevin: Spot, viaTent = false): Spot {
  const pen = middleOfPen(map);
  if (viaTent && map.tent) {
    const tent: Spot = [map.tent.x + map.tent.w / 2, map.tent.y + map.tent.h / 2];
    if (far(kevin, tent) < KEVIN_RUN + 40) return tent;
  }
  if (far(kevin, pen) < KEVIN_RUN + 90) return pen;
  const { gate, out } = map.pen;
  const aim: Spot = [gate[0] + out[0] * (STRAW + 40), gate[1] + out[1] * (STRAW + 40)];
  const d = far(kevin, aim) || 1;
  const k = Math.min(1, (KEVIN_RUN - 40) / d);
  return [kevin[0] + (aim[0] - kevin[0]) * k, kevin[1] + (aim[1] - kevin[1]) * k];
}

/** The last bark: a row of `of` dogs from Kevin to the pen, the last one just inside the gate. This is number k, from 1. */
export function inARow(map: Field, kevin: Spot, k: number, of: number): Spot {
  const { gate, out } = map.pen;
  if (k >= of) return [gate[0] - out[0] * 70, gate[1] - out[1] * 70];
  return [kevin[0] + ((gate[0] - kevin[0]) * k) / of, kevin[1] + ((gate[1] - kevin[1]) * k) / of];
}

/**
 * Dogs can't see each other, so they share out the work by seat, the way
 * people do when they talk: one goes for Kevin, the others take a bunch each,
 * and now and then somebody wasn't listening.
 */
export function place(s: Sight, rng: Rng): Spot {
  const wobble = (at: Spot, by: number): Spot => onMap([at[0] + (rng() - 0.5) * 2 * by, at[1] + (rng() - 0.5) * 2 * by]);
  const aim = 30 + ((s.seat * 17) % 40);
  // Whoever has Kevin this time, and which job that leaves for the rest.
  const turn = (s.seat + s.field + s.bark) % s.dogs;
  if (s.last && s.kevin !== null) return wobble(inARow(s.map, s.sheep[s.kevin], (rng() < 0.12 ? Math.floor(rng() * s.dogs) : turn) + 1, s.dogs), aim);

  const kevinAt = s.kevin !== null && !s.penned.includes(s.kevin) ? s.sheep[s.kevin] : null;
  const bunch = bunches(s.sheep, s.kevin === null ? s.penned : [...s.penned, s.kevin]);
  if (!bunch.length || rng() < 0.12) return wobble(bunch.length ? behind(s.map, bunch[Math.floor(rng() * bunch.length)]) : middleOfPen(s.map), aim);

  const call = kevinAt && forKevin(s.map, kevinAt, s.bark < 3 && !s.dressed.includes(s.kevin!));
  if (call && turn === 0) return wobble(call, 50);
  let spots = bunch.map((b) => behind(s.map, b)).sort((a, b) => far(a, s.map.pen.gate) - far(b, s.map.pen.gate));
  // Nobody else barks closer to Kevin than the one who is calling him.
  if (call && kevinAt) {
    const clear = spots.filter((p) => far(p, kevinAt) > far(call, kevinAt) + 40);
    if (clear.length) spots = clear;
  }
  return wobble(spots[(call ? turn - 1 : turn) % spots.length], aim);
}
