/**
 * The climb: which number is showing at which second, when it blows, how a hum
 * rises, and what letting go is worth. Pure, so that the rules, the TV, the
 * phones and the simulations all agree. Holds no questions and no answers.
 *
 * In the code a blown fuse is called a "bang".
 *
 * Four things could give the answer away by accident, so:
 *
 * - The counter follows the same curve for every question, t to the power
 *   CURVE; only the size of its steps differs. On a straight line anybody could
 *   tell the answer to within a factor of 2.75 (22 s / 8 s) from how fast the
 *   drums turn. On this curve it is a factor of 5, and the last seconds are
 *   the fastest, which is where the nerve is.
 * - The hum rises with the SECONDS, never with how much of the way is done.
 *   Otherwise the bang would always come on the same note. What the last one
 *   humming earns goes by seconds too.
 * - On a dark question the lights go out at a fixed second. "A third of the way
 *   up" would let everybody multiply by three.
 * - Every climb is as long as it likes, whatever the others were. When each
 *   length came once, somebody who had been counting knew the last one.
 */

import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { clamp, zeros, type Scores } from "@/party/rules";

export const QUESTIONS = 7;
/** On these the counter goes black. Everybody knows the answer; nobody can see the number. */
export const DARK: readonly number[] = [4, 6];
export type Times = 1 | 2 | 3;
/** What the last question counts. The lines in words.ts follow by themselves; the last line of howto in meta.ts has to be changed by hand. */
export const LAST_TIMES: Times = 3;
export const timesOf = (n: number): Times => (n >= QUESTIONS ? LAST_TIMES : 1);

/** The bang comes somewhere in here, in seconds. */
export const SHORTEST = 8;
export const LONGEST = 22;
/** The first climb is never longer than this, so that the first bang comes early in the evening. */
export const FIRST_LONGEST = 14;
/** How the counter speeds up. */
export const CURVE = 1.6;
/** After the bang the TV rolls on for this long as if it hadn't noticed. */
export const BREATH = 1.2;
/** And for this long if a phone that was still humming hasn't said yet how it ended. */
export const PATIENCE = 2.5;
/** Until this second of the climb a thumb can still land. */
export const BOARDING = 2;
/** On a dark question the counter goes black at this second. */
export const LIGHTS_OUT = 4;
/** A thumb that is back this fast never left. For the phone, in ms. */
export const SLIP_MS = 250;

/** Extra for the highest safe number. */
export const BEST_BONUS = 2;
/** The last one still humming earns this for every full second alone, for as many as ALONE_MAX seconds. */
export const ALONE_POINTS = 3;
export const ALONE_MAX = 5;
export const GUESS_POINTS = 2;

/* ------------------------------------------------------------------ */
/* The counter                                                         */
/* ------------------------------------------------------------------ */

/** Turns an answer and a bang time into the one number the curve needs. */
export const scaleOf = (truth: number, bangAt: number): number => (truth + 1) / bangAt ** CURVE;

/** What the counter shows `t` seconds into the climb. The answer is the last number it shows before the bang. */
export const numberAt = (scale: number, t: number): number => Math.floor(scale * Math.max(0, t) ** CURVE + 1e-9);

/** When the counter first shows `n`. */
export const timeOf = (scale: number, n: number): number => (n / scale) ** (1 / CURVE);

/** The number somebody who let go at second `t` gets. Safe is always at most the answer. */
export const stoppedAt = (scale: number, bangAt: number, t: number): number => Math.min(numberAt(scale, t), Math.round(scale * bangAt ** CURVE) - 1);

/** How long each climb takes. Six of them say nothing about the seventh. */
export function planClimbs(rng: Rng): number[] {
  return Array.from({ length: QUESTIONS }, (_, i) => Math.round((SHORTEST + rng() * ((i ? LONGEST : FIRST_LONGEST) - SHORTEST)) * 100) / 100);
}

/* ------------------------------------------------------------------ */
/* Everybody has let go: the rest of the way, quickly                   */
/* ------------------------------------------------------------------ */

/** How long the counter takes from second `from` of the climb to the answer once nobody is holding any more. */
export function coastSeconds(from: number, bangAt: number): number {
  const left = Math.max(0, bangAt - from);
  return Math.max(0.6, left <= 2 ? left : 2 + (left - 2) * 0.15);
}

/**
 * Which second of the climb the counter shows, `t` seconds into the coast. It
 * starts at the speed it had, so a TV that hears about it late doesn't jump,
 * and then it races. Stops dead on the answer.
 */
export function coastTime(from: number, bangAt: number, t: number): number {
  const whole = coastSeconds(from, bangAt);
  const extra = Math.max(0, bangAt - from - whole);
  return Math.min(bangAt - 1e-6, from + t + extra * Math.min(1, t / whole) ** 3);
}

/* ------------------------------------------------------------------ */
/* The hum                                                             */
/* ------------------------------------------------------------------ */

/** The pitch in Hz for `drone().set()`, `t` seconds into the climb. An octave every ten seconds. `key` is the seat's own (see view.voices). */
export const humAt = (t: number, key = 1): number => 150 * key * 2 ** (Math.max(0, t) / 10);

/* ------------------------------------------------------------------ */
/* The last one humming                                                */
/* ------------------------------------------------------------------ */

export interface Solo {
  id: PlayerId;
  /** The second of the climb from which nobody else was humming. */
  since: number;
  /** When they let go themselves. Null while they are at it. */
  until: number | null;
}

/**
 * Who has the room to themselves, if anybody. `ends` has a time for everybody
 * who has let go or walked out; `on` is everybody who started. Nobody is alone
 * before BOARDING, because until then more thumbs can land.
 */
export function soloOf(on: readonly PlayerId[], ends: Readonly<Record<PlayerId, number>>): Solo | null {
  const end = (id: PlayerId) => ends[id] ?? Infinity;
  const [last, second] = on.slice().sort((a, b) => end(b) - end(a));
  if (last === undefined) return null;
  const since = Math.max(BOARDING, second === undefined ? 0 : end(second));
  return end(last) > since ? { id: last, since, until: ends[last] ?? null } : null;
}

/** Full seconds alone, `t` seconds into the climb, as far as they are paid for. */
export const aloneSeconds = (since: number, t: number): number => clamp(Math.floor(t - since + 1e-9), 0, ALONE_MAX);

/** A quarter of a second of mercy and the way through the network: the TV hears this late, at worst, that somebody has let go. */
export const NEWS_LAG = 1;

/**
 * How many seconds the last one's card on the TV shows at second `t` of the
 * climb. It counts a second behind and stops at the bang, so it only ever
 * shows what is certain and never has to take a point back.
 */
export const cardSeconds = ({ since, until }: Solo, t: number, bangAt: number): number => aloneSeconds(since, Math.min(until ?? t - NEWS_LAG, bangAt));

/* ------------------------------------------------------------------ */
/* What it is worth                                                    */
/* ------------------------------------------------------------------ */

export interface Row {
  id: PlayerId;
  /** The number they let go at. Null if they went bang or never got on. */
  n: number | null;
  bang: boolean;
  /** Everything they get for this question. */
  points: number;
  /** Points for how far they got, already multiplied where that applies. */
  reach: number;
  /** Full seconds as the last one humming. After a bang these are the ones that went up in smoke. */
  alone: number;
  /** What those seconds pay, already multiplied. 0 after a bang. */
  solo: number;
  /** The highest safe number, or one of them. */
  best: boolean;
  /** Who they said would blow a fuse, and whether that was right. */
  guess: PlayerId | null;
  right: boolean;
}

export interface Outcome {
  truth: number;
  times: Times;
  /** Lowest number first, then whoever went bang, then empty seats. The order of the show. */
  rows: Row[];
  gained: Scores;
}

export interface Round {
  truth: number;
  scale: number;
  bangAt: number;
  times: Times;
  /** Everyone at the table, in seat order. */
  ids: readonly PlayerId[];
  /** Who hummed. */
  on: readonly PlayerId[];
  /** When each of them let go, in seconds. Anyone on without a time held through the bang. */
  stops: Readonly<Record<PlayerId, number>>;
  /** Somebody who walked out of the game while humming, and when. They get no row, but nobody was alone before that. */
  quits?: Readonly<Record<PlayerId, number>>;
  guesses: Readonly<Record<PlayerId, PlayerId>>;
}

export function outcome(r: Round): Outcome {
  const n = (id: PlayerId): number | null => (r.on.includes(id) && r.stops[id] !== undefined && r.stops[id] < r.bangAt ? stoppedAt(r.scale, r.bangAt, r.stops[id]) : null);
  const bang = (id: PlayerId) => r.on.includes(id) && n(id) === null;
  const top = Math.max(0, ...r.ids.map((id) => n(id) ?? 0));
  const quits = r.quits ?? {};
  const solo = soloOf([...r.on, ...Object.keys(quits)], { ...r.stops, ...quits });
  const rows = r.ids.map((id): Row => {
    const at = n(id);
    const reach = at === null ? 0 : Math.floor((10 * at) / r.truth) * r.times;
    const alone = solo?.id === id ? aloneSeconds(solo.since, Math.min(solo.until ?? r.bangAt, r.bangAt)) : 0;
    const paid = at === null ? 0 : alone * ALONE_POINTS * r.times;
    const best = at !== null && at > 0 && at === top;
    const guess = r.guesses[id] ?? null;
    const right = guess !== null && bang(guess);
    return { id, n: at, bang: bang(id), reach, alone, solo: paid, best, guess, right, points: reach + paid + (best ? BEST_BONUS * r.times : 0) + (right ? GUESS_POINTS * r.times : 0) };
  });
  const place = (x: Row) => (x.n !== null ? x.n : x.bang ? 1e12 : 1e13);
  const show = rows.slice().sort((a, b) => place(a) - place(b));
  return { truth: r.truth, times: r.times, rows: show, gained: { ...zeros(r.ids.map((id) => ({ id }))), ...Object.fromEntries(rows.map((x) => [x.id, x.points])) } };
}

/* ------------------------------------------------------------------ */
/* The show after it                                                   */
/* ------------------------------------------------------------------ */

export interface Show {
  /** The counter drops back onto the answer. */
  truth: number;
  /** One for everybody who blew a fuse, one shortly after the other. Empty if nobody did. */
  pops: number[];
  /** Until now only whoever blew a fuse was in the light, and nobody said a word. The same as `truth` if nobody did. */
  laugh: number;
  /** One tag per row of the outcome, in its order. A blown fuse has nothing to show and shares the last of them. */
  rows: number[];
  /** The line that says how it went. Never before the picture has. */
  line: number;
  /** What the last one humming gets for it. The same as the last row if there is nothing to pay. */
  solo: number;
  /** The extra for the best. */
  best: number;
  /** Two for whoever called the bang. The same as `best` if nobody did. */
  guess: number;
  /** The dry line about the answer. The same as `guess` if there is none. */
  note: number;
  end: number;
}

/** The first fuse. The room has had time to read the number, and to see who is reading it too. */
const FIRST_POP = 1.15;
/** From one fuse to the next when several blow, and what all of them together may take. */
const NEXT_POP = 0.22;
const ALL_POPS = 0.9;
/** After the last pop everybody just looks for this long. */
const STARE = 2;
/** Somebody hummed alone and got away with it: until now they are alone in the light, and it could still have gone wrong. */
const PHEW = 1.9;

/**
 * On phones alone. The news that it is over reaches one phone in half a second
 * and the next in a whole one, and everybody has to see the first beat, so the
 * show starts that much later and the counter rolls on until it does. And the
 * words get longer, because people look at whoever blew a fuse first.
 */
export const POCKET_LEAD = 0.9;
const POCKET_READ = 0.9;
const POCKET_STAY = 1.4;

/** When things happen in the result, in seconds. The TV plays by the same numbers. */
export function showTimes(o: Outcome, hasNote: boolean, pocket = false): Show {
  const show = timesOnTv(o, hasNote);
  if (!pocket) return show;
  const later = (t: number) => t + POCKET_LEAD;
  const read = hasNote ? POCKET_READ : 0;
  return {
    truth: later(show.truth),
    pops: show.pops.map(later),
    laugh: later(show.laugh),
    rows: show.rows.map(later),
    line: later(show.line),
    solo: later(show.solo),
    best: later(show.best),
    guess: later(show.guess),
    note: later(show.note) + read,
    end: later(show.end) + read + POCKET_STAY,
  };
}

function timesOnTv(o: Outcome, hasNote: boolean): Show {
  const truth = 0.15;
  const blown = o.rows.filter((r) => r.bang).length;
  const safe = o.rows.filter((r) => r.n !== null).length;
  if (!blown && !safe) return { truth, pops: [], laugh: truth, rows: o.rows.map(() => 1), line: 1, solo: 1, best: 1, guess: 1, note: 1.6, end: 5 };
  // Whoever is alone at the end either gets away with it or blows a fuse, so this never goes with a pop.
  const alone = o.rows.some((r) => r.solo);
  const pops = Array.from({ length: blown }, (_, i) => FIRST_POP + i * Math.min(NEXT_POP, ALL_POPS / Math.max(1, blown - 1)));
  const laugh = blown ? pops[blown - 1] + STARE : truth;
  const first = blown ? laugh + 0.2 : alone ? PHEW : 1.1;
  // What the pops have taken, the points give back.
  const gap = blown ? Math.min(0.4, (1.6 - (pops[blown - 1] - pops[0])) / Math.max(1, safe)) : Math.min(0.55, 2.8 / safe);
  const rows = o.rows.map((_, i) => first + Math.max(0, Math.min(i, safe - 1)) * gap);
  const solo = rows[rows.length - 1] + (alone ? 0.7 : 0);
  const best = solo + (o.rows.some((r) => r.best) ? 0.6 : 0);
  const guess = o.rows.some((r) => r.right) ? best + 0.8 : best;
  // After the smoke, with the cheer, or with the wreath, whichever of them it is about.
  const line = blown ? first : alone && !o.rows.some((r) => r.n === o.truth) ? solo : best;
  const note = hasNote ? Math.max(guess + (alone ? 1.3 : 0.9), line + 1.5) : guess;
  return { truth, pops, laugh, rows, line, solo, best, guess, note, end: hasNote ? note + 2.6 : Math.max(guess + 2, line + 2.4) };
}
