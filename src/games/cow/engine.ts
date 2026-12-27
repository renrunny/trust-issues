/**
 * What happens on the bridge, and when. Pure and free of content, so that the
 * rules, the simulations and the TV can all use it. Weights live in things.ts,
 * which no screen may import: a phone could look them up.
 */

import type { PlayerId } from "@/hub/contract";
import type { Rng } from "@/game/rng";
import { clamp } from "@/party/rules";

/** What the bridge can hold is 100, whatever that is in pounds tonight. You score the share that your thing takes up. */
export const FULL = 100;
/** On a snap, for the one person with the lightest thing. Simulated: see tests/games/cow.test.ts before touching it. */
export const SALVAGE = 50;
export const CROSSINGS = 6;
export const LUGGAGE_CROSSING = 4;
/** What the points of the last crossing are multiplied by. */
export const LAST_TIMES = 3;
/** The biggest number any scale goes up to on the luggage crossing. Most stop a lot sooner: see mostOf in questions.ts. */
export const MOST_LUGGAGE = 99_999;

/** Somebody with something in their arms, at the near end of the bridge. */
export interface Carrier {
  id: PlayerId;
  /** Which of the things in the pile. */
  what: string;
  weight: number;
}

export interface Step extends Carrier {
  /** On the bridge once they are on it, whatever was there already included. */
  load: number;
  /** Their share of what the bridge can hold: what this is worth if it holds. */
  worth: number;
}

export interface Trip {
  limit: number;
  /** What was on the bridge before anybody else. */
  already: number;
  /** Lightest first. */
  walk: Step[];
  /** The first one who was too much, as an index into `walk`. */
  over: number | null;
  snapped: boolean;
  /** Whoever has the heaviest thing when it snaps: the last to step on, and everybody carrying as much. Two suitcases can weigh the same. */
  blamed: PlayerId[];
  /** Floats down on the umbrella. */
  saved: PlayerId | null;
  /** Two or more had the lightest thing, so nobody got the umbrella. */
  tied: PlayerId[];
  points: Record<PlayerId, number>;
}

/** Whatever you carry is worth at least 1: showing up is more than nothing. */
const worthOf = (weight: number, limit: number, times = 1): number => Math.max(1, Math.round((weight / limit) * FULL)) * times;

export function trip(carriers: readonly Carrier[], limit: number, already = 0, times = 1): Trip {
  const order = carriers.map((c, i) => ({ c, i })).sort((a, b) => a.c.weight - b.c.weight || (a.c.what < b.c.what ? -1 : a.c.what > b.c.what ? 1 : a.i - b.i));
  let load = already;
  const walk = order.map(({ c }): Step => {
    load += c.weight;
    return { ...c, load, worth: worthOf(c.weight, limit, times) };
  });
  const first = walk.findIndex((w) => w.load > limit);
  const over = first < 0 ? null : first;
  const snapped = over !== null;
  const lightest = snapped ? walk.filter((w) => w.weight === walk[0].weight) : [];
  const saved = lightest.length === 1 ? lightest[0].id : null;
  const last = walk.at(-1);
  return {
    limit,
    already,
    walk,
    over,
    snapped,
    blamed: snapped && last ? walk.filter((w) => w.weight === last.weight).map((w) => w.id) : [],
    saved,
    tied: lightest.length > 1 ? lightest.map((w) => w.id) : [],
    points: Object.fromEntries(walk.map((w) => [w.id, snapped ? (w.id === saved ? SALVAGE * times : 0) : w.worth])),
  };
}

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

/** What the times below are made of, in seconds. */
export const SHOW = {
  /** Whoever was on the bridge already gets weighed. */
  already: 0.8,
  /** The first person steps on: later if there was somebody there to look at. */
  first: 1.1,
  firstAfterPassenger: 2.5,
  /** Between two people. A crowd goes faster, so that ten are on within 14 seconds. */
  gap: (n: number) => Math.min(1.7, 5.4 / Math.max(1, n - 1)),
  /** Extra, before the last one. Everybody on the bridge holds still. */
  breath: 1.9,
  /** The last one stands. Then the measuring board fills up, one block for everybody, and the last block takes until the verdict. */
  climb: 0.5,
  verdict: 2.7,
  /** After a snap: silence, and then who did it. */
  blame: 1.5,
  payAfterHeld: 2.1,
  payAfterSnap: 3.2,
  /** The points have the picture to themselves, umbrella included, before the things left behind are weighed. */
  leftAfterHeld: 1.1,
  leftAfterSnap: 1.7,
  /** The last crossing counts its points in three beats: +33, x3, +99. In seconds after the first, and everything after that waits for it. */
  times: 0.55,
  sum: 1.05,
  tally: 0.9,
  /** Between two things left behind. */
  tag: (n: number) => Math.min(0.35, 0.75 / Math.max(1, n - 1)),
  /** The same for suitcases: these have a name on them, and people will shout. */
  suitcase: (n: number) => Math.min(0.8, 1.9 / Math.max(1, n - 1)),
  /** Time to read why a cow weighs that much, or to look at everybody's numbers. */
  read: 3.4,
  readSuitcases: 3.6,
  /** Nobody went at all. */
  empty: 3,
} as const;

/** When things happen, in seconds after the show begins. The rules, the TV and the tests all go by these. */
export interface ShowTimes {
  /** Whatever was on the bridge already is weighed. Null if it was empty. */
  already: number | null;
  /** walk[i] steps on. */
  on: number[];
  /** Everything stops for the last one. Null if there are fewer than two people. */
  hush: number | null;
  /** The first block goes up on the measuring board. The last one arrives with the verdict. */
  climb: number;
  /** It holds, or it snaps. */
  verdict: number;
  /** Who did it. Null if it held. */
  blame: number | null;
  pay: number;
  /** The things nobody carried show what they weigh, one by one, the heaviest last. */
  left: number[];
  /** One line about the thing people argued over. Null on the luggage crossing, or if nobody went. */
  fact: number | null;
  end: number;
}

export interface Shape {
  people: number;
  /** Something was on the bridge already. */
  passenger: boolean;
  snapped: boolean;
  /** How many things nobody carried. */
  left: number;
  luggage: boolean;
  /** Everything counts more than once. */
  more?: boolean;
}

export function showTimes({ people, passenger, snapped, left, luggage, more }: Shape): ShowTimes {
  const already = passenger ? SHOW.already : null;
  const first = passenger ? SHOW.firstAfterPassenger : SHOW.first;
  if (people === 0) return { already, on: [], hush: null, climb: first, verdict: first, blame: null, pay: first, left: [], fact: null, end: first + SHOW.empty };
  const gap = SHOW.gap(people);
  const on = Array.from({ length: people }, (_, i) => first + i * gap + (i > 0 && i === people - 1 ? SHOW.breath : 0));
  const last = on[people - 1];
  const verdict = last + SHOW.verdict;
  const pay = verdict + (snapped ? SHOW.payAfterSnap : SHOW.payAfterHeld);
  const from = pay + (snapped ? SHOW.leftAfterSnap : SHOW.leftAfterHeld) + (more ? SHOW.tally : 0);
  const step = luggage ? SHOW.suitcase(left) : SHOW.tag(left);
  const tags = Array.from({ length: left }, (_, i) => from + i * step);
  const read = (tags.at(-1) ?? from - 0.4) + 0.4;
  return {
    already,
    on,
    hush: people > 1 ? last - SHOW.breath - 0.3 : null,
    climb: last + SHOW.climb,
    verdict,
    blame: snapped ? verdict + SHOW.blame : null,
    pay,
    left: tags,
    fact: luggage ? null : read,
    end: read + (luggage ? SHOW.readSuitcases : SHOW.read),
  };
}

/* ------------------------------------------------------------------ */
/* The same show on phones alone                                       */
/* ------------------------------------------------------------------ */

/**
 * A phone shows one person at a time, so each of them gets a moment longer.
 * What was left behind and why a cow weighs that much come after it, in a
 * picture that waits for people: see "tally" in rules.ts.
 */
export const POCKET = {
  already: 0.9,
  first: 1.4,
  firstAfterPassenger: 3.1,
  /** Between two people, if the second has something new, and if it's only one more of the same. */
  gap: 1.9,
  again: 0.95,
  /** All those gaps together, at most. */
  most: 9.5,
  /** The last one: the bridge from end to end, with everybody on it looking at whoever is missing. */
  breath: 2.4,
  hush: 2.75,
  climb: 1.5,
  /** The last bit of the climb takes this long, and nobody knows where it stops. */
  verdict: 4.2,
  blame: 1.6,
  payAfterHeld: 2.7,
  payAfterSnap: 5.1,
  /** From the points to the end: long enough to find everybody. */
  look: 3.4,
  tally: 0.9,
  empty: 3.6,
} as const;

/** `again` is, for everybody on the bridge, whether they have the same thing as the one before. */
export function pocketTimes({ again, passenger, snapped, more }: { again: readonly boolean[]; passenger: boolean; snapped: boolean; more?: boolean }): ShowTimes {
  const people = again.length;
  const already = passenger ? POCKET.already : null;
  const first = passenger ? POCKET.firstAfterPassenger : POCKET.first;
  if (!people) return { already, on: [], hush: null, climb: first, verdict: first, blame: null, pay: first, left: [], fact: null, end: first + POCKET.empty };
  const gaps = again.slice(1).map((same, i) => (same && i < people - 2 ? POCKET.again : POCKET.gap));
  const tight = Math.min(1, POCKET.most / Math.max(1, gaps.reduce((a, b) => a + b, 0)));
  const on: number[] = [first];
  gaps.forEach((gap, i) => on.push(on[i] + gap * tight + (i === people - 2 ? POCKET.breath : 0)));
  const last = on[people - 1];
  const verdict = last + POCKET.verdict;
  const pay = verdict + (snapped ? POCKET.payAfterSnap : POCKET.payAfterHeld);
  return {
    already,
    on,
    hush: people > 1 ? last - POCKET.hush : null,
    climb: last + POCKET.climb,
    verdict,
    blame: snapped ? verdict + POCKET.blame : null,
    pay,
    left: [],
    fact: null,
    end: pay + POCKET.look + (more ? POCKET.tally : 0),
  };
}

/* ------------------------------------------------------------------ */
/* The sign at the bridge                                              */
/* ------------------------------------------------------------------ */

/** Two digits and zeros, or a five: 95, 1,450, 2,900, 68,000. */
function signNumber(n: number): number {
  const step = 10 ** (Math.floor(Math.log10(n)) - 1);
  const by = n < 2 * 10 * step ? step / 2 : step;
  return Math.max(1, Math.round(Math.round(n / by) * by));
}

/**
 * How much the bridge can take, compared with a middling one. Every four
 * crossings use all four, in any order, and nobody is told which one is up.
 * Without this the heaviest thing would always be half of what the sign says,
 * and whoever noticed would never have to think about a cow again.
 */
export const GENEROSITY = [0.72, 0.87, 1.08, 1.33] as const;
/** Each is off by up to this much either way. */
export const WOBBLE = 0.06;

/**
 * The limit for five things from a pile, set by the heaviest. With four
 * people the bridge takes 1.4, 1.7, 2.1 or 2.6 of those. The numbers come out
 * of simulations and are tuned for four: there, no way of playing wins much
 * more often than another. In a crowd one person hardly matters, so bold play
 * wins more often than careful play, whatever the sign says. With two or
 * three, the bridge must at least hold the heaviest thing and a goose.
 */
export function thingsLimit(heaviest: number, people: number, already = 0, generosity = 1): number {
  const n = Math.max(2, people);
  const middling = Math.max(1.25 + 0.1 * n, 0.68 * n - 0.77);
  // What four people could just about even out, ten would never notice, or never survive.
  const spread = n < 4 ? n / 4 : 2 / Math.sqrt(n);
  return signNumber(heaviest * middling * generosity ** spread + already);
}

/** The roundest whole number that is at least `low` and still less than `high`. */
export function roundest(low: number, high: number): number {
  const lo = Math.ceil(low);
  for (let step = 10 ** Math.max(0, Math.ceil(Math.log10(Math.max(1, high)))); step >= 1; step /= 10) {
    for (const s of step >= 10 ? [step, step / 2] : [step]) {
      const n = Math.ceil(lo / s) * s;
      if (n < high) return n;
    }
  }
  return lo;
}

/** This share of all loads that people could put together should hold. More in a crowd, or nobody would ever score. */
const holds = (people: number) => Math.min(0.8, 0.16 + 0.07 * people);

/**
 * A limit for suitcases nobody has seen, so that some loads hold and some
 * don't. The first people own the suitcases, in the same order, and nobody
 * may carry their own: everybody picks at random over and over, and the limit
 * goes where a bit less than half of those loads still hold. The heaviest
 * suitcase always fits if everybody else goes light. Null if there is no such
 * limit, because there are fewer than three suitcases or they all weigh the
 * same.
 */
export function luggageLimit(weights: readonly number[], people: number, rng: Rng): number | null {
  const sorted = [...weights].sort((a, b) => a - b);
  const low = sorted[0];
  const high = sorted[sorted.length - 1];
  if (weights.length < 3 || people < weights.length || low === high) return null;
  const pick = (i: number): number => {
    if (i >= weights.length) return weights[Math.floor(rng() * weights.length)];
    const k = Math.floor(rng() * (weights.length - 1));
    return weights[k >= i ? k + 1 : k];
  };
  const loads = Array.from({ length: 400 }, () => {
    let sum = 0;
    for (let i = 0; i < people; i++) sum += pick(i);
    return sum;
  }).sort((a, b) => a - b);
  const load = (share: number) => loads[Math.floor(loads.length * share)];
  // Whoever owns the lightest has to take the next one up, and whoever owns the heaviest has to leave it.
  const least = (people - 2) * low + sorted[1] + high;
  const most = (people - 1) * high + sorted[sorted.length - 2];
  const at = clamp(load(holds(people)), Math.min(least, most - 1), most - 1);
  // One suitcase may outweigh all the others. Leave some room above it: it should be worth having,
  // and a silly number should neither sink everybody nor be worth a fortune.
  const from = Math.max(at, Math.min(Math.ceil(1.6 * high), load(0.85)));
  // Anywhere up to the next possible load is the same limit, so take the roundest number there is.
  const next = Math.min(loads.find((x) => x > from) ?? Infinity, most);
  return from < next ? roundest(from, next) : at;
}
