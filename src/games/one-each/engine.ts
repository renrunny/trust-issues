/**
 * Who gets a chair, who lands on somebody's lap, and when the TV shows it.
 * Pure, so that the rules, the TV and the simulations agree.
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

/**
 * "list": a closed set with names. The TV gives the best-known one away, and that one pays more.
 * "people": the names are the people in the room, and nobody may shout their own.
 * "open": a set the family makes itself. There is no list, only "who else said yours?".
 */
export type Kind = "list" | "people" | "open";

/**
 * What a phone reports: a position in the names, or a noise. In an open set:
 * MINE for "nobody else said it", or the id of somebody who did.
 */
export const NOISE = "noise";
export const MINE = "mine";

/**
 * Points. The name on the TV pays more because it is the one name everybody in
 * the room can say, so it is the chair with the most company. Paying more for
 * the forgotten name instead made it a quiz: whoever knew it sat there alone.
 */
export const ALONE = 2;
export const GIVEN = 3;
export const FULL = 3;
export const LAST_TIMES = 3;

/** A set as it lies on the table: names in no particular order. */
export interface Dealt {
  kind: Kind;
  /** Labels, or player ids for "people". Empty for an open set. */
  names: string[];
  /** For a list, how forgettable each name is. 0 is the one everybody says, and the one the TV gives away. */
  rank: number[];
}

/** One thing that happens in the show. The TV plays them in this order. */
export interface Beat {
  /**
   * sit: one person alone on a name takes a chair.
   * noise: somebody only made a noise, and stays standing.
   * crash: everybody who shouted the same name runs for the same chair.
   * empty: the light finds the chairs nobody took. All of them are in `chairs`, but no more than SIGNS have a name.
   * full: every chair is taken.
   */
  kind: "sit" | "noise" | "crash" | "empty" | "full";
  who: PlayerId[];
  /** Which chairs, counted from the left. */
  chairs: number[];
  /** What was shouted (or, for "empty", what wasn't), one for each chair. Empty if there is no list. */
  names: string[];
  /** The name the TV gave away is among them. */
  gold: boolean;
  /** The name everybody forgets is among them. */
  rare: boolean;
  /** Two people in an open set, and this one says there was nobody else. */
  denies?: PlayerId;
}

export interface Result {
  chairs: number;
  beats: Beat[];
  /** Nobody ever said what they shouted. */
  silent: PlayerId[];
  points: Record<PlayerId, number>;
  full: boolean;
}

/** This many empty chairs say what they were for. More would be a list, and nobody shouts a list at a TV. */
const SIGNS = 3;

/** The position a report points at, or null for a noise and the answers to an open set. */
export function spot(d: Dealt, say: string | undefined): number | null {
  // One spelling for each position: "00" would sit down next to "0" without bumping into it.
  if (say === undefined || !/^(0|[1-9]\d?)$/.test(say)) return null;
  const at = Number(say);
  return at < d.names.length ? at : null;
}

/** Is this something that `seat` can have shouted? `here` are the people who can have said the same. */
export function allowed(d: Dealt, seat: PlayerId, say: string, here: readonly PlayerId[]): boolean {
  if (say === NOISE) return true;
  if (d.kind === "open") return say === MINE || (say !== seat && here.includes(say));
  const at = spot(d, say);
  return at !== null && !(d.kind === "people" && d.names[at] === seat);
}

/**
 * Who shouted the same thing, one list of people for each shout.
 *
 * In an open set one person's word is enough: whoever is named goes down with
 * whoever named them, also if they never noticed, or did and kept quiet.
 */
function shouts(d: Dealt, says: Readonly<Record<PlayerId, string>>, all: readonly PlayerId[]): { at: number | null; who: PlayerId[] }[] {
  const key: Record<PlayerId, string> = {};
  for (const id of all) if (says[id] !== undefined && says[id] !== NOISE) key[id] = d.kind === "open" ? id : says[id];
  if (d.kind === "open") {
    for (const id of all) {
      const other = says[id];
      if (other === undefined || !all.includes(other)) continue;
      const theirs = key[other] ?? other;
      key[other] = theirs;
      for (const x of Object.keys(key)) if (key[x] === theirs) key[x] = key[id];
    }
  }
  return [...new Set(all.map((id) => key[id]).filter((k) => k !== undefined))].map((k) => ({
    at: d.kind === "open" ? null : spot(d, k),
    who: all.filter((id) => key[id] === k),
  }));
}

/**
 * Works out a set, once, when the last report is in.
 *
 * `here` are the people in the room; whoever reported and then left still
 * counts, and so does somebody who left after another person had heard them say
 * the same. There is a chair for each of them. The order of the show: safe
 * people first (the name from the TV last among them), then noises, then the
 * crashes from small to large, and the empty chairs at the very end.
 */
export function settle(d: Dealt, says: Readonly<Record<PlayerId, string>>, here: readonly PlayerId[], times: number, rng: Rng): Result {
  const named = d.kind === "open" ? Object.values(says).filter((say) => say !== MINE && say !== NOISE) : [];
  const all = [...new Set([...here, ...Object.keys(says), ...named])];
  const last = d.names.length - 1;
  const gold = (at: number | null) => d.kind === "list" && at !== null && d.rank[at] === 0;
  const rare = (at: number | null) => d.kind === "list" && at !== null && d.rank[at] === last;

  const taken = shouts(d, says, all).map(({ at, who }) => {
    const alone = who.filter((id) => says[id] === MINE);
    return {
      who,
      names: at === null ? [] : [d.names[at]],
      gold: gold(at),
      rare: rare(at),
      ...(who.length === 2 && alone.length === 1 ? { denies: alone[0] } : {}),
    };
  });
  const heard = taken.flatMap((g) => g.who);
  const silent = all.filter((id) => says[id] === undefined && !heard.includes(id));
  const noises = all.filter((id) => says[id] === NOISE && !heard.includes(id));

  const chairs = all.length;
  const late = (g: { gold: boolean; rare: boolean }) => (g.gold ? 2 : g.rare ? 1 : 0);
  const mixed = shuffle(taken, rng);
  const sits = mixed.filter((g) => g.who.length === 1).sort((a, b) => late(a) - late(b));
  const crashes = mixed.filter((g) => g.who.length > 1).sort((a, b) => a.who.length - b.who.length || late(a) - late(b));
  const full = chairs > 1 && sits.length === chairs;
  let order = shuffle(Array.from({ length: chairs }, (_, i) => i), rng);
  if (chairs === 4 && crashes.length === 2) {
    // Two pairs at a table of four: one heap at each end, or they would be a single one. The first
    // doesn't land on whoever still waits right beside the row: that is the second person or the third.
    const waits = (i: number) => crashes[1].who.includes(all[i]);
    const ends = waits(1) === waits(2) ? shuffle([0, 3], rng) : waits(1) ? [3, 0] : [0, 3];
    order = [...ends, ...shuffle([1, 2], rng)];
  }

  const beats: Beat[] = sits.map((g) => ({ kind: "sit", ...g, chairs: order.splice(0, 1) }));
  if (noises.length) beats.push({ kind: "noise", who: noises, chairs: [], names: [], gold: false, rare: false });
  beats.push(...crashes.map((g): Beat => ({ kind: "crash", ...g, chairs: order.splice(0, 1) })));
  if (full) beats.push({ kind: "full", who: all, chairs: [], names: [], gold: false, rare: false });
  else if (order.length) {
    // The one that was on the TV all along makes the best empty chair, then the most forgotten. That one comes last.
    const unsaid = d.names.map((_, i) => i).filter((i) => !taken.some((g) => g.names[0] === d.names[i]));
    if (d.kind === "list") unsaid.sort((a, b) => Number(gold(b)) - Number(gold(a)) || d.rank[b] - d.rank[a]);
    const shown = unsaid.slice(0, Math.min(SIGNS, order.length));
    if (d.kind === "list") shown.sort((a, b) => Number(gold(b)) - Number(gold(a)) || d.rank[a] - d.rank[b]);
    beats.push({ kind: "empty", who: [], chairs: order, names: shown.map((i) => d.names[i]), gold: shown.some(gold), rare: shown.some(rare) });
  }

  const points: Record<PlayerId, number> = Object.fromEntries(all.map((id) => [id, 0]));
  for (const g of sits) points[g.who[0]] = ((g.gold ? GIVEN : ALONE) + (full ? FULL : 0)) * times;
  return { chairs, beats, silent, points, full };
}

/* ------------------------------------------------------------------ */
/* Time. The TV plays by the same numbers as the rules' clocks.        */
/* ------------------------------------------------------------------ */

/** Between two drum beats, in seconds. */
const BEAT = 0.75;

/** The warm-up and every shout: quiet, drum, drum, drum, SHOUT, then black until `light`, then on. */
export interface ShoutTimes {
  drums: [number, number, number];
  shout: number;
  light: number;
  end: number;
}

export function shoutTimes(moment: "warmup" | "first" | "set" | "last"): ShoutTimes {
  // The warm-up begins behind the box art, which the hub shows for two seconds.
  const quiet = { warmup: 6.5, first: 6.5, set: 5, last: 6.5 }[moment];
  const shout = quiet + 3 * BEAT;
  const light = shout + 1.1;
  return { drums: [quiet, quiet + BEAT, quiet + 2 * BEAT], shout, light, end: light + (moment === "warmup" ? 3 : 0.5) };
}

const SHOW_START = 0.5;
/** In the last half second of it no phone offers anything any more, so that what was tapped before still arrives. */
const POINTS_SECONDS = 2.2;
/** After the room has voted: when the chair is gone, or stays. Nothing says so before that. */
export const VERDICT_AT = 0.95;
/** Between one empty chair giving its name away and the next. */
export const UNROLL = 0.45;

/** What the clock has to know about a beat. The TV calls its names labels. */
type Timed = Pick<Beat, "kind" | "who" | "gold"> & { names?: readonly string[]; labels?: readonly string[] };

/**
 * The last one to sit, if it matters: they are on the name everybody wanted, or
 * they can still fill every chair. Then the whole stage holds its breath first.
 */
export const decides = (beats: readonly Pick<Beat, "kind" | "gold">[], i: number): boolean => beats[i].kind === "sit" && (beats[i].gold || beats[i + 1]?.kind === "full");

/** How long a beat takes. A crowd goes faster, but the best jokes keep their time. */
function lengthOf(beats: readonly Timed[], i: number): number {
  const b = beats[i];
  const alike = beats.filter((x) => x.kind === b.kind).length;
  switch (b.kind) {
    case "sit":
      return decides(beats, i) ? 2.6 : Math.min(0.9, 4.4 / alike);
    case "noise":
      return 1.7;
    case "crash":
      // Three or more on one chair: the last one lands after a second and a half, and then they look at each other.
      if (b.who.length > 2) return alike > 2 ? 2.6 : 3.2;
      return Math.min(2, 5 / alike);
    case "empty":
      // Dark, a lamp, a second in which the room yells the name, and only then the name.
      return 2.4 + UNROLL * Math.max(0, (b.names ?? b.labels ?? []).length - 1);
    case "full":
      return 2.1;
  }
}

/** When each beat of the show begins, when the points go up, and when it is over. */
export function showTimes(beats: readonly Timed[]): { at: number[]; points: number; end: number } {
  let t = SHOW_START;
  const at = beats.map((_, i) => {
    const now = t;
    t += lengthOf(beats, i);
    return now;
  });
  return { at, points: t, end: t + POINTS_SECONDS };
}
