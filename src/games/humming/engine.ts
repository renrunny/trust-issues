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
  /** Smoke clears around whoever blew a fuse. */
  bang: number;
  /** One tag per row of the outcome, in its order. */
  rows: number[];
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

/** When things happen in the result, in seconds. The TV plays by the same numbers. */
export function showTimes(o: Outcome, hasNote: boolean): Show {
  const truth = 0.15;
  const bang = 0.9;
  const played = o.rows.filter((r) => r.n !== null || r.bang).length;
  if (!played) return { truth, bang: truth, rows: o.rows.map(() => 1), solo: 1, best: 1, guess: 1, note: 1.6, end: 5 };
  const first = o.rows.some((r) => r.bang) ? 1.9 : 1.1;
  const gap = Math.min(0.55, 2.8 / o.rows.length);
  const rows = o.rows.map((_, i) => first + i * gap);
  const solo = rows[rows.length - 1] + (o.rows.some((r) => r.solo) ? 0.7 : 0);
  const best = solo + 0.6;
  const guess = o.rows.some((r) => r.right) ? best + 0.8 : best;
  const note = hasNote ? guess + 0.9 : guess;
  return { truth, bang, rows, solo, best, guess, note, end: note + (hasNote ? 3.1 : 2) };
}
