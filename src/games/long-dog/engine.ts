/**
 * One dog across all phones: what he walks into, when it is under whose legs,
 * what a thumb does about it, and what that costs in treats. Pure, so that the
 * rules, the phones, the bot and the simulations agree to the millisecond.
 *
 * The dog stands on a row of phones. PLACE 0 has the head, the last place has
 * the tail, and everybody has one pair of legs. When he walks, everything in
 * his way comes under the head first and is under the next pair of legs one
 * STEP later. So what the legs before mine do is what mine will do in a moment.
 *
 * One step is one bar of music, cut into eight. Everything stands on one of
 * those eighths, so the whole row taps in one rhythm, like a round.
 *
 * All times are seconds since the walk began, as usePlayhead() tells them.
 */

import { pickOne, randInt, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

/* ------------------------------------------------------------------ */
/* Numbers to tune                                                     */
/* ------------------------------------------------------------------ */

/** The bar, the street, the front yard. */
export const STRETCHES = 3;
/** Seconds from one pair of legs to the next. Shorter is faster. Never below 1.6: see LEGS_AT. */
export const STEPS: readonly number[] = [1.8, 1.7, 1.6];
/**
 * Where a pair of legs stands on its phone, measured from the edge at which
 * things come in, as a share of the phone's width. Times STEPS that is how long
 * everybody can see what is coming without looking at anybody else's phone:
 * 1.35 seconds at first and 1.2 at the end.
 */
export const LEGS_AT = 0.75;
/** He stands still for this long, so that everybody can see where they are. */
export const GO = 2.5;
/** How long he walks until the cat has reached his tail: with two, and more for everybody else. */
const WALK = 27;
const WALK_EACH = 0.8;
/** The last ordinary thing is this many eighths ahead of the cat. With more people more, so that by the middle of the dog she is alone. */
const HUSH = 12;
const HUSH_EACH = 3;

/** A thumb that lands this close to the moment, before or after, clears something on the ground. */
export const WINDOW = 0.25;
/** For something overhead the thumb has to be down at least this long before it, because he hangs in the air a moment before he drops. More than WINDOW, or one early press would do for everything. */
export const FLOP = 0.3;
/** His legs stay up for this long after a tap. For the picture. */
export const HANG = 0.36;
/** A tap for nothing ties his paws in a knot. They are free again after this, or when the next thing has gone by. */
export const KNOT = 0.9;
/**
 * Legs whose owner lets this many things in a row come and go without touching
 * the phone fall asleep. As many as SLEEPER costs: otherwise it would be
 * cheaper to say "ready" and look away than to play.
 */
export const IDLE = 4;
/** On all phones but the first, the dark yard shows only eyes until this long before the moment. */
export const REVEAL = 0.75;

/** What one trip costs. */
export const TRIP = 1;
/** What it costs to wake the cat. The same in every stretch, so that nobody has to be told more than once. */
export const CAT = 5;
/**
 * How many treats a sausage is worth when it reaches his mouth. More than it
 * costs a row that agrees who stands still, about nothing to a row that
 * doesn't, and the end of a row that can't afford the trips.
 */
export const SAUSAGE = 3;
/** What sleepwalking legs cost at the start of a stretch: more than legs that try. They never take the last treat. */
export const SLEEPER = 4;
/** Treats in the bag at the start: few enough that everybody can feel one go. */
export const bagFor = (people: number, patient = false): number => (5 + 2 * people) * (patient ? 2 : 1);
/**
 * Between two stretches somebody kind sees to it that there is as much in the
 * bag as the last one has cost, and a bit more. So the yard is about as close
 * for a clumsy row as for a steady one. With a fixed amount instead, a row that
 * has never played would win three games in ten with two people and none with
 * eight. More than FILL times the first bag never fits in: tapping at
 * everything mustn't get anybody home.
 */
export const refillFor = (people: number, cost: number, patient = false): number =>
  Math.min(Math.ceil(FILL * bagFor(people, patient)), cost + Math.max(0, people - 1) + (patient ? 2 + people : 0));
const FILL = 1.5;
/** This much of what absent legs have cost comes back between two stretches. */
const FORGIVEN = SLEEPER / 2;
/** Before the yard the last treat lasts. So nobody gets sent home before they have seen all of it, and he only ever sits down close to his door. */
export const floorOf = (stretch: number): number => (stretch < STRETCHES ? 1 : 0);

/** The sausage passes each phone in half a step. That is how long nobody may hop there. */
export const slideOf = (step: number): number => step / 2;
/** He smells it this long before it lands on his rump. */
export const SNIFF = 4;
/** A thumb this close to the edge of the slide does it no harm. */
const EDGE = 0.05;
/** How many sausages there are in each stretch: for up to four people, and for more. In the yard one is enough, the dark is what is new there. */
const SAUSAGES: readonly (readonly [number, number])[] = [
  [0, 0],
  [2, 1],
  [1, 1],
];
/**
 * How many people have to trip for one sausage: each of these is as likely as
 * the others. Never more than the sausage is worth.
 */
const pricesFor = (people: number): readonly number[] => (people <= 1 ? [1] : people === 2 ? [1, 2, 2, 2] : people <= 4 ? [1, 2, 3] : [1, 1, 2, 3]);

/** From the gate to his door. */
export const FEET = 40;

/* ------------------------------------------------------------------ */
/* What there is                                                       */
/* ------------------------------------------------------------------ */

/** On the ground: tap. Overhead: hold. The cat is on the ground, comes last and comes alone. */
export type Kind = "low" | "high" | "cat";

const LOWS = [["peanuts", "coasters", "elbow"], ["puddle", "newspaper", "hose"], ["raccoon", "frog", "possum"]] as const;
const HIGHS = [["tray", "lamp"], ["umbrella", "awning"], ["owl", "bat"]] as const;
export type What = (typeof LOWS)[number][number] | (typeof HIGHS)[number][number] | "cat";

export interface Thing {
  /** When it is under the head's legs. Below GO: the dog is already standing over it, and only the legs behind it will meet it. */
  at: number;
  kind: Kind;
  what: What;
}

/** It lands on his rump and slides along his back to his mouth, against the traffic. */
interface Sausage {
  /** When it lands: it comes onto the last phone at that moment. */
  at: number;
  /** The places at which something is on the ground at the same time, the one nearest the tail first. */
  price: number[];
}

export interface Plan {
  /** From 1. */
  stretch: number;
  /** How many pairs of legs. */
  n: number;
  /** Which way he walks. "left": the head is on the leftmost phone and things come in from the left. */
  dir: "left" | "right";
  step: number;
  /** Only the head can see what it is until it is close. */
  dark: boolean;
  /** In the order in which they come. The cat is the last. */
  things: Thing[];
  sausages: Sausage[];
  /** The cat has gone by under the last pair of legs, one way or the other. */
  end: number;
}

const ms = (t: number): number => Math.round(t * 1000) / 1000;

/** He keeps walking the same way for a whole game, and everybody copies the same legs. The next game goes the other way, so that whoever was last is first. */
export const dirOf = (game: number): Plan["dir"] => (game % 2 ? "left" : "right");

/** Everybody from the head to the tail. `row` is from the left end of the bar to the right. */
export const legsFrom = (row: readonly PlayerId[], dir: Plan["dir"]): PlayerId[] => (dir === "left" ? row.slice() : row.slice().reverse());

/** When a thing is under these legs. */
export const momentOf = (p: Pick<Plan, "step">, thing: Pick<Thing, "at">, place: number): number => ms(thing.at + place * p.step);

/** Do these legs meet it at all? He starts out standing over some of it, and what is behind you is behind you. */
export const meets = (p: Pick<Plan, "step">, thing: Pick<Thing, "at">, place: number): boolean => momentOf(p, thing, place) > GO;

/** When a sausage slides onto this phone. It leaves it slideOf(step) later. */
export const slideAt = (p: Pick<Plan, "step" | "n">, sausage: Pick<Sausage, "at">, place: number): number => ms(sausage.at + (p.n - 1 - place) * slideOf(p.step));

/** When it is in his mouth. */
export const mouthAt = (p: Pick<Plan, "step" | "n">, sausage: Pick<Sausage, "at">): number => ms(sausage.at + p.n * slideOf(p.step));

/**
 * How far a thing still is from these legs, in widths of a phone: 0 is right
 * under them, 1 is one phone away, below 0 it has gone by. On the glass that
 * is LEGS_AT - away() from the edge at which things come in. He stands still
 * until GO, and everything with him.
 */
export const away = (p: Pick<Plan, "step">, thing: Pick<Thing, "at">, place: number, t: number): number => (momentOf(p, thing, place) - Math.max(GO, t)) / p.step;

/* ------------------------------------------------------------------ */
/* Planning a stretch                                                  */
/* ------------------------------------------------------------------ */

interface Spot {
  /** In eighths from the moment he starts walking, at the head. */
  x: number;
  kind: "low" | "high";
}

/**
 * Two bars of what is in the way, in eighths: o on the ground, ^ overhead.
 * Never closer than three eighths, so that no thumb can mean two things, and
 * never closer than four before something overhead.
 */
const PHRASES: readonly { calm: readonly string[]; busy: readonly string[] }[] = [
  { calm: ["o.......o...o...", "o.......^.......", "o...o...^......."], busy: ["o...o...o.......", "o...o.......^...", "o.....o.....^...", "^.......o...o..."] },
  { calm: ["o...o.......^...", "o.......o...^...", "^.......o...o..."], busy: ["o..o..o.....^...", "o.....o...o.....", "o...o...^.....o.", "^.....o..o......"] },
  { calm: ["o...o...^.......", "^.....o.....^...", "o.....^.....o..."], busy: ["o..o..o...^.....", "o...^.....o..o..", "^.....o..o..o...", "o..o....^.....o."] },
];
/** With so few the bars are full from the start: there is nobody else to watch. */
const FULL = 3;
/**
 * One bar of what lies under the dog before he starts. Nothing on the second,
 * third or fourth eighth: that would be right in front of somebody's legs.
 */
const UNDER: readonly string[] = ["o.......", "o...o...", "....o...", "o.....o.", "....^..."];
/** What fits between two people who have the sausage, in eighths from the moment the first of them got it. */
const BETWEEN: readonly Spot[][] = [
  [{ x: 6, kind: "low" }, { x: 10, kind: "low" }],
  [{ x: 7, kind: "low" }, { x: 10, kind: "low" }],
  [{ x: 6, kind: "low" }, { x: 9, kind: "low" }],
  [{ x: 8, kind: "high" }],
];
/** One of these is always fair, if nothing else is. */
const BETWEEN_ELSE: readonly Spot[][] = [6, 8, 10].map((x) => [{ x, kind: "low" }]);

const parse = (phrase: string, from: number): Spot[] => [...phrase].flatMap((c, i) => (c === "." ? [] : [{ x: from + i, kind: c === "o" ? ("low" as const) : ("high" as const) }]));
/** Not right in front of somebody's paws when he starts. */
const fair = ({ x }: Spot): boolean => x >= 8 || (((x % 8) + 8) % 8) % 7 === 0 || (((x % 8) + 8) % 8) >= 4;

/** Everything that will happen in one stretch, for `n` pairs of legs. */
export function planStretch(stretch: number, n: number, dir: Plan["dir"], rng: Rng): Plan {
  const step = STEPS[stretch - 1];
  const eighth = step / 8;
  const cat = Math.round((WALK + WALK_EACH * Math.max(0, n - 2) - GO) / eighth) - 8 * (n - 1);
  const until = cat - Math.max(HUSH, HUSH_EACH * (n - 1));

  const { calm, busy } = PHRASES[stretch - 1];
  // The first one has something overhead in it, so that everybody has met both kinds before the first cat. And his very first is a hop.
  const a = pickOne((n <= FULL ? busy : calm).filter((x) => x.includes("^") && (stretch > 1 || x.startsWith("o"))), rng);
  const b = pickOne(busy, rng);
  const c = pickOne([...calm, ...busy].filter((x) => x !== a && x !== b), rng);
  const verse = [a, a, b, a, b, c, a, b];
  let all: Spot[] = [];
  // Under the dog: something between any two pairs of legs. In the first stretch nothing overhead before everybody has hopped.
  for (let gap = n - 1; gap >= 1; gap--) all.push(...parse(pickOne(stretch > 1 ? UNDER : UNDER.slice(0, 3), rng), -8 * gap));
  for (let bar = 0; 8 + 16 * bar <= until; bar++) all.push(...parse(verse[bar % verse.length], 8 + 16 * bar));

  const sausages: Sausage[] = [];
  const dear = new Set<Spot>();
  const length = 12 * n;
  const count = SAUSAGES[stretch - 1][n <= 4 ? 0 : 1];
  // The first may land when he has been walking for a bit, and the last must be eaten before the cat comes.
  const from = 10 - 8 * (n - 1);
  const room = Math.floor((cat - 6 - from) / Math.max(1, count));
  for (let i = 0; i < count; i++) {
    const x0 = from + i * room + randInt(rng, Math.max(1, room - length - 4));
    // It is on somebody's phone for four eighths out of twelve. Nothing else is there then, and nothing just before or after.
    all = all.filter((t) => t.x < x0 - 2 || t.x > x0 + length - 7);
    for (let j = 0; j < n - 1; j++) {
      const fits = [BETWEEN, BETWEEN_ELSE].map((list) => list.map((spots) => spots.map((t) => ({ ...t, x: x0 + 12 * j + t.x }))).filter((spots) => spots.every(fair)));
      all.push(...pickOne(fits.find((list) => list.length)!, rng));
    }
    // Except for whoever has to choose.
    const spots = Array.from({ length: n }, (_, j): Spot => ({ x: x0 + 12 * j + 2, kind: "low" })).filter((t) => fair(t) && t.x <= until + 2);
    const chosen = shuffle(spots, rng).slice(0, pickOne(pricesFor(n), rng)).sort((p, q) => p.x - q.x);
    all.push(...chosen);
    for (const t of chosen) dear.add(t);
    sausages.push({ at: ms(GO + (x0 + 8 * (n - 1)) * eighth), price: chosen.map((t) => n - 1 - (t.x - x0 - 2) / 12) });
  }
  // Where two of these pieces meet, two things can be so close that one thumb can't mean either. The one that somebody has to choose about stays.
  all = all.filter((t) => fair(t) && (t.x <= until || dear.has(t))).sort((p, q) => p.x - q.x);
  const tight = (p: Spot, q: Spot): boolean => q !== p && Math.abs(q.x - p.x) < (p.kind === "high" || q.kind === "high" ? 4 : 3);
  for (let i = 1; i < all.length; ) {
    if (!tight(all[i - 1], all[i])) i++;
    else {
      all.splice(dear.has(all[i]) ? i - 1 : i, 1);
      i = Math.max(1, i - 1);
    }
  }

  // Things that follow each other look different where that is possible.
  let before: What | null = null;
  const things = all.map((t): Thing => {
    const names: readonly What[] = t.kind === "low" ? LOWS[stretch - 1] : HIGHS[stretch - 1];
    before = pickOne(names.filter((w) => w !== before), rng);
    return { at: ms(GO + t.x * eighth), kind: t.kind, what: before };
  });
  things.push({ at: ms(GO + cat * eighth), kind: "cat", what: "cat" });
  return { stretch, n, dir, step, dark: stretch === 3, things, sausages, end: ms(GO + (cat + 8 * (n - 1)) * eighth + WINDOW) };
}

/* ------------------------------------------------------------------ */
/* Thumbs                                                              */
/* ------------------------------------------------------------------ */

/** A thumb on the glass, in seconds of the walk. Null while it is still there. */
export interface Press {
  down: number;
  up: number | null;
}

/** What became of one thing under one pair of legs. "asleep": they sleepwalked over it. "free": the game was paused, and nobody could have done it. */
type Fate = "over" | "trip" | "asleep" | "free";

export interface Walked {
  /** One for each thing that these legs have had, in order: its place in plan.things, and what became of it. */
  fates: { k: number; fate: Fate }[];
  /** Which sausages were hopped off here. */
  drops: number[];
  /** They are asleep now. */
  asleep: boolean;
  /** Until when his paws are in a knot. */
  knot: number;
}

export interface Look {
  /** Their owner said "ready" before he set off. Otherwise they are asleep until the first touch. */
  awake: boolean;
  /** What comes in these stretches of time costs nothing: pauses, and PAUSE_GRACE after them. Not a dark phone: that is somebody looking away. */
  free?: readonly (readonly [number, number])[];
  /** This phone has only been watching since then. What came before is not judged at all. */
  since?: number;
}

/** When it is certain what became of a thing: the last moment at which a thumb could still have helped. */
export const settledAt = (moment: number): number => moment + WINDOW;

/**
 * What one pair of legs has done so far. Everything that has settled by second
 * `now` is in it. Always the whole stretch from the beginning, so that a phone
 * can call it before every picture and never has to remember anything but the
 * thumbs.
 *
 * - A thumb that lands within WINDOW of something on the ground clears it.
 * - A thumb that is down from FLOP before something overhead until it is there
 *   clears that. The same thumb may do both.
 * - A thumb that does neither ties his paws in a knot: until it is out,
 *   nothing that lands counts, and every new one ties it again.
 */
export function judge(plan: Plan, place: number, presses: readonly Press[], now: number, look: Look): Walked {
  const since = look.since ?? 0;
  const free = (t: number) => !!look.free?.some(([a, b]) => t >= a && t <= b);
  const mine = plan.things.map((thing, k) => ({ k, kind: thing.kind, at: momentOf(plan, thing, place) })).filter((t) => t.at > GO && t.at > since);
  const cleared = new Set<number>();
  let knot = -1;
  for (const p of presses) {
    if (p.down > now) break;
    const next = mine.find((t) => settledAt(t.at) > p.down);
    const tied = Math.min(p.down + KNOT, next ? settledAt(next.at) : Infinity);
    if (p.down < knot) {
      knot = Math.max(knot, tied);
      continue;
    }
    const up = p.up ?? Infinity;
    const did = mine.filter((t) => (t.kind === "high" ? p.down <= t.at - FLOP && up >= t.at : Math.abs(p.down - t.at) <= WINDOW));
    for (const t of did) cleared.add(t.k);
    // Somebody who is still holding may be waiting for something overhead.
    if (!did.length && p.up !== null) knot = tied;
  }

  const fates: Walked["fates"] = [];
  let asleep = !look.awake;
  let idle = 0;
  let before = -1;
  const touched = (from: number, to: number) => presses.some((p) => p.down <= to && (p.up ?? Infinity) > from);
  for (const t of mine) {
    if (settledAt(t.at) > now) break;
    const here = touched(before, settledAt(t.at));
    before = settledAt(t.at);
    // The touch that wakes them needn't do anything else.
    const slept = asleep;
    if (here) {
      asleep = false;
      idle = 0;
    }
    if (cleared.has(t.k) && !asleep) fates.push({ k: t.k, fate: "over" });
    else if (slept) fates.push({ k: t.k, fate: "asleep" });
    else if (free(t.at)) fates.push({ k: t.k, fate: "free" });
    else {
      fates.push({ k: t.k, fate: "trip" });
      if (!here && ++idle >= IDLE) asleep = true;
    }
  }
  if (touched(before, now)) asleep = false;

  const drops = plan.sausages.flatMap((s, i) => {
    const [a, b] = [slideAt(plan, s, place) + EDGE, slideAt(plan, s, place) + slideOf(plan.step) - EDGE];
    return a > since && presses.some((p) => p.down >= a && p.down <= Math.min(b, now) && !free(p.down)) ? [i] : [];
  });
  return { fates, drops, asleep, knot: knot > now ? knot : -1 };
}

/* ------------------------------------------------------------------ */
/* What it costs                                                       */
/* ------------------------------------------------------------------ */

/** What the server knows about one pair of legs. */
export interface Legs {
  /** Everything up to this second has been reported. */
  until: number;
  trips: number[];
  drops: number[];
  /** There has been a thumb on this phone in this stretch. */
  touched: boolean;
}

export type Event =
  | { type: "trip"; at: number; who: PlayerId; k: number; cost: number }
  /** Somebody hopped while it was on their phone. */
  | { type: "drop"; at: number; who: PlayerId; sausage: number }
  | { type: "eat"; at: number; sausage: number; gain: number };

export interface Tally {
  /** What is left in the bag. Never below 0. */
  bag: number;
  /** In the order in which it happened, up to the moment at which the bag was empty. */
  events: Event[];
  /** When the bag was empty, and what emptied it. */
  empty: { at: number; who: PlayerId; k: number } | null;
}

/**
 * What a stretch has cost by second `now`. Worked out from the beginning every
 * time, by when things happened and not by when we heard of them, so it makes
 * no difference in which order the news comes in.
 */
export function tally(plan: Plan, legs: readonly PlayerId[], done: Readonly<Record<PlayerId, Legs>>, bag: number, now: number): Tally {
  const all: Event[] = [];
  legs.forEach((who, place) => {
    for (const k of done[who]?.trips ?? []) all.push({ type: "trip", at: momentOf(plan, plan.things[k], place), who, k, cost: plan.things[k].kind === "cat" ? CAT : TRIP });
  });
  plan.sausages.forEach((s, i) => {
    // The first to hop on its way up his back. Nobody after them ever had it.
    const place = legs.map((_, p) => p).reverse().find((p) => done[legs[p]]?.drops.includes(i));
    if (place !== undefined) all.push({ type: "drop", at: slideAt(plan, s, place), who: legs[place], sausage: i });
    else if (mouthAt(plan, s) <= now) all.push({ type: "eat", at: mouthAt(plan, s), sausage: i, gain: SAUSAGE });
  });
  all.sort((a, b) => a.at - b.at);
  const out: Tally = { bag, events: [], empty: null };
  let awake = false;
  for (const e of all) {
    if (e.type === "trip" && plan.things[e.k].kind === "cat") {
      // Once she is awake she is gone, and nobody can wake her again.
      if (awake) continue;
      awake = true;
    }
    out.events.push(e);
    if (e.type === "eat") out.bag += e.gain;
    if (e.type === "trip") out.bag = Math.max(floorOf(plan.stretch), out.bag - e.cost);
    if (out.bag <= 0 && e.type === "trip") {
      out.bag = 0;
      out.empty = { at: e.at, who: e.who, k: e.k };
      break;
    }
  }
  return out;
}

/** Whether anybody who tripped here did it for a sausage: the thing stood where the sausage was. Its place in plan.sausages, or null. */
export function paidFor(plan: Plan, k: number, place: number): number | null {
  if (plan.things[k].kind !== "low") return null;
  const at = momentOf(plan, plan.things[k], place);
  const i = plan.sausages.findIndex((s) => at > slideAt(plan, s, place) && at < slideAt(plan, s, place) + slideOf(plan.step));
  return i < 0 ? null : i;
}

/**
 * What a stretch has cost, for refillFor(). `fees`: what sleeping legs have
 * cost. Of those, and of legs that missed IDLE things in a row, only FORGIVEN
 * counts: with somebody in the restroom he still gets home about every second
 * time, but nobody helps him by staying there.
 */
export function costOf(plan: Plan, legs: readonly PlayerId[], events: readonly Event[], fees: number): number {
  let cost = 0;
  let away = fees;
  legs.forEach((who, place) => {
    let row = 0;
    let sum = 0;
    const over = () => {
      if (row < IDLE) cost += sum;
      else away += sum;
      row = sum = 0;
    };
    plan.things.forEach((t, k) => {
      if (!meets(plan, t, place)) return;
      const trip = events.find((e) => e.type === "trip" && e.who === who && e.k === k);
      if (trip?.type !== "trip") return over();
      row++;
      sum += trip.cost;
    });
    over();
  });
  return cost + Math.min(FORGIVEN, away);
}

/** How far it still is to his door at second `t` of the last stretch, in feet. Never quite nothing. */
export const feetLeft = (plan: Pick<Plan, "end">, t: number): number => Math.max(1, Math.round(FEET * (1 - Math.max(0, t - GO) / (plan.end - GO))));

/* ------------------------------------------------------------------ */
/* For the phones                                                      */
/* ------------------------------------------------------------------ */

/** How much of what comes under these legs is still open after second `until`. */
export const unheard = (plan: Plan, place: number, until: number): number => plan.things.filter((t) => meets(plan, t, place) && settledAt(momentOf(plan, t, place)) > until).length;

/** When these legs have nothing more to do in this stretch: the cat has gone by. */
export const doneAt = (plan: Plan, place: number): number => settledAt(momentOf(plan, plan.things[plan.things.length - 1], place));

/** Where a sausage is on his back, in phones from the head end of the row: `n` when it lands on his rump, 0 in his mouth. */
export const slidTo = (plan: Pick<Plan, "step" | "n">, sausage: Pick<Sausage, "at">, t: number): number => plan.n - (t - sausage.at) / slideOf(plan.step);

/** From here on there is only the cat, phone after phone: the last thing before her has gone by. In the yard the porch light comes on. */
export function lightAt(plan: Plan, place: number): number {
  const before = plan.things.filter((t) => t.kind !== "cat" && meets(plan, t, place)).pop();
  return before ? settledAt(momentOf(plan, before, place)) : GO;
}

/**
 * What is new says on itself what to do about it, by its place in plan.things.
 * In the first stretch that is the first two things of each kind and the cat,
 * in the second whatever lies under these legs together with a sausage.
 */
export function lessons(plan: Plan, place: number): Record<number, "tap" | "hold" | "trip"> {
  const out: Record<number, "tap" | "hold" | "trip"> = {};
  const left = { low: 2, high: 2, cat: 1 };
  plan.things.forEach((t, k) => {
    if (!meets(plan, t, place)) return;
    if (plan.stretch === 1 && left[t.kind]-- > 0) out[k] = t.kind === "high" ? "hold" : "tap";
    if (plan.stretch === 2 && paidFor(plan, k, place) !== null) out[k] = "trip";
  });
  return out;
}

/** A phone on which nothing goes wrong still says so this often, in seconds. With trips, eight phones send about three times a second. */
const SIGN_OF_LIFE = 5;

/**
 * What a phone has to tell the server at second `now`, or null if that can
 * wait. `told` is the last message that has arrived. Call it a few times a
 * second, send what it gives as { type: "legs", ...it }, and keep it as `told`
 * when the answer is ok. A trip or a dropped sausage goes out at once, and so
 * does the last thing.
 */
export function newsFrom(plan: Plan, place: number, presses: readonly Press[], now: number, look: Look, told: Legs | null): Legs | null {
  const it = judge(plan, place, presses, now, look);
  const trips = it.fates.filter((f) => f.fate === "trip").map((f) => f.k);
  const fresh = trips.some((k) => !told?.trips.includes(k)) || it.drops.some((i) => !told?.drops.includes(i));
  const over = now >= doneAt(plan, place) && (told?.until ?? 0) < doneAt(plan, place);
  if (!fresh && !over && now - (told?.until ?? 0) < SIGN_OF_LIFE) return null;
  // Everybody has said everything.
  if (!fresh && told && told.until >= doneAt(plan, place)) return null;
  return { until: now, trips, drops: it.drops, touched: presses.some((p) => p.down <= now) };
}

/** After the last thing the walk goes on for this long, so that the usual news still finds it. */
export const HOMESTRETCH = 1.4;
/** After a pause what comes in the first moments costs nothing: pass it to judge() as `free`. */
export const PAUSE_GRACE = 1.5;

/* ------------------------------------------------------------------ */
/* The shows in between, in seconds of their own clock                 */
/* ------------------------------------------------------------------ */

/** While he rests: told.restLines() one after the other, the first at `first` and the next one `each` later. If the last pair of legs has just woken the cat he stands there until `fright`, and only then lies down. */
export const REST_SHOW = { first: 0.3, each: 1.7, fright: 2.2 } as const;
/** Then the pads come. Nobody sets off before that. */
export const restReady = (lines: number): number => REST_SHOW.first + REST_SHOW.each * lines;
/** Home. Everybody breathes out and cheers, the whole dog goes in at the door from `in` to `gone`, the windows with him asleep behind them, the words. */
export const HOME_SHOW = { cheer: 0.7, in: 1.3, gone: 4, windows: 4.4, line: 5.2, end: 8 } as const;
/** The same if the last pair of legs has woken the cat. Nobody else has seen that yet, so it comes first. */
export const HOME_LATE = { ...HOME_SHOW, in: 2.4, gone: 4.9, windows: 5.2, line: 5.8 } as const;
/** His knees give, until `wobble` all of them. He sits down, from the tail to the head, between `sit` and `down`. Then he sighs, and then the words. */
export const SAT_SHOW = { wobble: 0.3, sit: 1, down: 2.6, sigh: 3, line: 3.6, end: 6.5 } as const;
/** And if it was the cat who has cost him the last treats. */
export const SAT_LATE = { ...SAT_SHOW, wobble: 1.7, sit: 2, down: 3.5, sigh: 3.9, line: 4.4 } as const;
/** Nobody has touched him. */
export const ASLEEP_SHOW = { yawn: 0.3, down: 1.4, line: 2, end: 5 } as const;

/** When something that runs along the row from `from` to `to` is on this phone. The first place gets `from`, the last `to`. */
export const alongRow = (from: number, to: number, place: number, n: number): number => from + ((to - from) * place) / Math.max(1, n - 1);
