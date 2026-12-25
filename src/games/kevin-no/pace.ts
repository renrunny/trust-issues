/**
 * How long a bark takes, and when Kevin holds his breath. Pure: the rules set
 * their timer by it, and the TV and the phones play by the same numbers.
 *
 * Everything is in field units and in seconds after the woof.
 */

import type { Did } from "./content";
import { inBox, type Field } from "./field";

/** What there is to see: ten pictures a second, and who went where. */
export interface Run {
  path: readonly number[][];
  inAt: readonly { sheep: number; t: number }[];
  /** Went through the marquee. */
  dressed: readonly number[];
  /** On the last bark, whom he met. */
  visits: readonly { t: number }[];
  did: Did;
}

/** The seconds in a path. */
export const lengthOf = (path: readonly unknown[]): number => (path.length - 1) / 10;

/** When somebody has got to where they were going: from then on they hardly move. */
export function restOf(path: readonly number[][], i: number): number {
  const end = path[path.length - 1];
  let k = path.length - 1;
  while (k > 0 && Math.hypot(path[k - 1][2 * i] - end[2 * i], path[k - 1][2 * i + 1] - end[2 * i + 1]) < 26) k--;
  return k / 10;
}

/** Nobody barked, or nobody was near enough to care. */
export const nothingMoves = (path: readonly number[][]): boolean => path[0].every((_, k) => k % 2 === 1 || restOf(path, k / 2) < 0.2);

/** When each of these is under the tent's roof, and when it is out again. */
export function throughTent(map: Field, path: readonly number[][], who: readonly number[]): { sheep: number; from: number; to: number }[] {
  const { tent } = map;
  if (!tent) return [];
  return who.map((sheep) => {
    const under = (k: number) => inBox(tent, path[k][2 * sheep], path[k][2 * sheep + 1]);
    let from = 0;
    while (from < path.length - 1 && !under(from)) from++;
    // Some never come out at the other end. They step through the canvas in front.
    const stays = Math.ceil(restOf(path, sheep) * 10);
    let to = from;
    while (to < path.length - 1 && under(to) && (to < stays || to < from + 3)) to++;
    return { sheep, from: from / 10, to: to / 10 };
  });
}

/* ------------------------------------------------------------------ */
/* Kevin's own clock                                                   */
/* ------------------------------------------------------------------ */

/** He stops in the gate for this long. Nobody breathes. */
const THRESHOLD = 1;
/** After that he catches up with himself. */
const HURRY = 0.8;

export interface Pause {
  at: number;
  long: number;
  /** In the gate. Out in the field, considering it. Or in the marquee, where nobody can see what he is putting on. */
  where: "gate" | "field" | "tent";
}

/**
 * Kevin holds still for a moment before he does it, or doesn't: in the gate if
 * he goes in on this bark, and right after the woof if he is about to say no.
 */
export function pauseOf(run: Run, kevin: number | null, last: boolean, map: Field): Pause | null {
  if (kevin === null) return null;
  const at = run.inAt.find((e) => e.sheep === kevin)?.t;
  if (at !== undefined) return { at: at - 0.05, long: THRESHOLD, where: "gate" };
  if (last) return null;
  if (run.did === "no") return { at: 0.05, long: THRESHOLD, where: "field" };
  if (!run.dressed.includes(kevin)) return null;
  const [pass] = throughTent(map, run.path, [kevin]);
  return pass ? { at: (pass.from + pass.to) / 2, long: 0.6, where: "tent" } : null;
}

/** The camera leaves for the gate a little before he gets there. In the evening not before he has: nobody knows it is him. And never while somebody is still barking. */
export const toTheGate = (pause: Pause, secret: boolean): number => Math.max(0.6, pause.at + (secret ? 0.05 : -0.7));

const haste = (pause: Pause): number => 1 + pause.long / (pause.where === "gate" ? HURRY : 2 * HURRY);

/** The same as everybody's, but it holds its breath with him. */
export function kevinTime(t: number, pause: Pause | null): number {
  if (!pause || t <= pause.at) return t;
  if (t < pause.at + pause.long) return pause.at;
  return Math.min(t, pause.at + (t - pause.at - pause.long) * haste(pause));
}

/** The other way round: when he gets to where his path is after `t` seconds. */
export const kevinAt = (t: number, pause: Pause | null): number => (!pause || t <= pause.at ? t : Math.max(t, pause.at + pause.long + (t - pause.at) / haste(pause)));

/* ------------------------------------------------------------------ */
/* How long it all takes                                               */
/* ------------------------------------------------------------------ */

const LEAST = 2.6;
const MOST = 5;
/** Nothing at all happens. That takes a moment too: it is a joke. */
const NOTHING = 3.6;
/** From the gate he goes to stand with his dog. */
export const STEPS_IN = 0.7;
/** Kevin is home. Nobody says a word or writes a number. */
const TRIUMPH = 1.2;
/** The last bark, and he hears nobody new: he stops, looks left, looks right, and then everybody sees how far he can hear. */
export const LISTENS = { left: 0.4, right: 0.9, circle: 1.35, dark: 2.4 } as const;
/** Then the lamps go out one by one, and the one in the pen last. */
export const lampsOut = (met: number): number => Math.min(0.25, 1.6 / (met + 1));
/** When he stops on the last bark, if he doesn't get home. If he hears nobody at all, not before everybody has seen them all barking for nothing. */
export const stopsAt = (run: Pick<Run, "path" | "visits">): number => (run.visits.length ? lengthOf(run.path) : 1.3);

/** The seconds a bark needs until everybody has got where they are going. `kevin` is null as long as the TV isn't supposed to know which one he is. */
export function runsOf(run: Run, kevin: number | null, last: boolean, map: Field): number {
  const tenth = (n: number) => Math.round(n * 10) / 10;
  const { path, inAt } = run;
  const pause = pauseOf(run, kevin, last, map);
  if (last && !pause) return run.did === "asleep" ? NOTHING : tenth(stopsAt(run) + LISTENS.dark + lampsOut(run.visits.length) * (run.visits.length + 1));
  if (last) return tenth(pause!.at + pause!.long + STEPS_IN + TRIUMPH);
  if (nothingMoves(path)) return NOTHING;
  const there = Array.from({ length: path[0].length / 2 }, (_, i) => (i === kevin ? kevinAt(restOf(path, i), pause) : restOf(path, i)));
  const all = Math.min(MOST, Math.max(LEAST, ...there, ...inAt.map((e) => e.t + 0.4)));
  // Whatever the others do, he is given the time to step in.
  return tenth(pause?.where === "gate" ? Math.max(all, pause.at + pause.long + STEPS_IN + 0.5) : all);
}
