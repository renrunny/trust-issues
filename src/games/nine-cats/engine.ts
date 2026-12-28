/**
 * Nine Cats Between Us: how the count climbs, what a NO WAY is worth, in which
 * order the numbers turn over, and when things happen in the show. Pure, so
 * that the rules, the screens, the tests and the simulations agree.
 *
 * Every number that can be tuned is in this file.
 */

import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

/* ------------------------------------------------------------------ */
/* A game                                                              */
/* ------------------------------------------------------------------ */

/** Subjects in one game. */
export const ROUNDS = 8;
/** The last one counts this many times. Whoever leads before it wins nine games in ten if it counts once, eight at 2 and seven at 3. */
export const LAST_TIMES = 3;
export const timesOf = (n: number): number => (n >= ROUNDS ? LAST_TIMES : 1);
/** Subjects in reserve, for "Not this one". */
export const SPARES = 6;
/** So many people have to say "Not this one". Two people are asked nothing that one of them would rather not answer. */
export const nopesNeeded = (people: number): number => (people <= 2 ? 1 : 2);

/** Right: this much for whoever said NO WAY. */
export const RIGHT = 3;
/**
 * Wrong: this much for everybody else who is in it. At 2 it paid just as well
 * to enter a number and never say a word, with six people and more. And one
 * big lie earned twice as much.
 */
export const WRONG = 1;

/** Two thumbs this close together (seconds) said it together. */
export const TOGETHER = 0.1;

/* ------------------------------------------------------------------ */
/* The clocks, in seconds                                              */
/* ------------------------------------------------------------------ */

/** To enter your own number. The first one also has to explain the game. */
export const ASK_SECONDS = 15;
export const FIRST_ASK_SECONDS = 25;
/** This much more if you may go and look. */
export const LOOK_SECONDS = 10;
/** Everybody is in: a last chance to fix a slip of the thumb. */
export const SETTLE_SECONDS = 2;
/** For what is on its way when a clock runs out, or when somebody has said NO WAY. */
export const LOCK_SECONDS = 1.5;
/** Fewer than two numbers: the other one is in the restroom. This is how long the game holds its breath, once. */
export const PATIENCE_SECONDS = 240;
/** Somebody came back: the rest of the row may as well. */
export const BACK_SECONDS = 10;
/** The spotlight. Without a TV the hub doubles this and puts "Carry on" under it. */
export const STORY_SECONDS = 20;
/** Nobody has any: nothing to tell. */
export const NO_STORY_SECONDS = 8;
/** Whoever has missed this many numbers in a row isn't waited for until they enter one again. */
export const MISSES = 2;

/* ------------------------------------------------------------------ */
/* The climb                                                           */
/* ------------------------------------------------------------------ */

/** What the count is allowed to know: the subject and how many people are in it. Never anybody's number. */
export interface Pace {
  /** What one person usually has. */
  typ: number;
  /** How far people are apart (standard deviation). */
  spread: number;
  /** Nobody can have more. */
  most: number;
}

export interface Climb {
  /** The numbers the count goes through, going up. */
  claims: number[];
  /** When each of them appears, in seconds of the climb. */
  ticks: number[];
  /** When the last number has been up long enough. */
  end: number;
}

/** The first number appears after this many seconds. The first time there is also a button to explain. */
export const LEAD = 2.6;
export const FIRST_LEAD = 6.5;
/** The usual gap between two numbers, and how far a gap may stray from it (as a share). */
const GAP = 1.9;
const STRAY = 0.22;
/** Once in a climb the count hesitates for this much longer. */
const HESITATE = 1.1;
/** The count starts somewhere between these shares of the usual total, so that counting its steps tells nobody anything. */
const START_LOW = 0.2;
const START_HIGH = 0.45;
/** No climb has more numbers than this, and it only has fewer than SHORTEST if there can't be that many. */
export const LONGEST = 15;
const SHORTEST = 9;

const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
/** The step on that list nearest to `x`, by ratio. */
const niceStep = (x: number): number => STEPS.reduce((best, s) => (Math.abs(Math.log(s / x)) < Math.abs(Math.log(best / x)) ? s : best));
const cents = (x: number): number => Math.round(x * 100) / 100;

/** The numbers of one climb: steps of about a sixth, in round numbers, to well past what is likely. */
export function ladder({ typ, spread, most }: Pace, people: number, rng: Rng): number[] {
  const usual = typ * people;
  const low = Math.max(1, usual * (START_LOW + rng() * (START_HIGH - START_LOW)));
  const top = Math.max(usual * 2.2, usual + 3 * spread * Math.sqrt(people), low + SHORTEST - 1) * (1 + rng() * 0.2);
  const growth = Math.max(0.12, (top / low) ** (1 / (LONGEST - 3)) - 1);
  const start = niceStep(Math.max(1, low * growth));
  const claims = [Math.max(1, Math.round(low / start) * start)];
  // The first number that nobody could reach is always the last.
  while (claims.length < LONGEST && claims[claims.length - 1] < top && claims[claims.length - 1] <= most * people) {
    const at = claims[claims.length - 1];
    const step = niceStep(Math.max(1, at * growth));
    const next = (Math.floor(at / step) + 1) * step;
    // 12, 14, 20 and not 12, 14, 15, 20: the count never takes a smaller step than the one before.
    claims.push(next - at < at - (claims[claims.length - 2] ?? at) ? next + step : next);
  }
  return claims;
}

/**
 * From this number on somebody has either had quite a life, or a slip of the
 * thumb, or is making it up. Nobody is stopped: the button that sends it says
 * "I can explain", and if it is the highest, the others hear about that. About
 * one honest number in a hundred is up there. Null if nobody can have that many.
 */
export function wildFrom({ typ, spread, most }: Pace): number | null {
  const n = Math.ceil(typ + 4 * spread);
  return n > most ? null : n;
}

/** When the numbers appear. The rhythm is a little uneven, and once it hesitates. By chance alone. */
export function planClimb(pace: Pace, people: number, rng: Rng, lead = LEAD): Climb {
  const claims = ladder(pace, people, rng);
  const pause = 2 + Math.floor(rng() * Math.max(1, claims.length - 3));
  const ticks = [lead];
  for (let i = 1; i < claims.length; i++) ticks.push(cents(ticks[i - 1] + GAP * (1 - STRAY + 2 * STRAY * rng()) + (i === pause ? HESITATE : 0)));
  return { claims, ticks, end: cents(ticks[ticks.length - 1] + GAP + 0.6) };
}

/** Which number is up at second `t`: its place in `claims`, or -1 before the first. */
export function rungAt(climb: Pick<Climb, "ticks">, t: number): number {
  let i = -1;
  while (i + 1 < climb.ticks.length && climb.ticks[i + 1] <= t) i++;
  return i;
}

/* ------------------------------------------------------------------ */
/* What came of it                                                     */
/* ------------------------------------------------------------------ */

/**
 * right   somebody said NO WAY, and there were fewer
 * wrong   somebody said NO WAY, and there were that many, or more
 * silent  nobody said a word, and nobody gets anything
 */
export type Verdict = "right" | "wrong" | "silent";

export interface Outcome {
  /** Everybody's number, in the order in which they turn over: the smallest first, and from the left where they are equal. */
  rows: { id: PlayerId; n: number }[];
  /** The total after each of them. */
  sums: number[];
  total: number;
  /** The number the count was stopped at, or ended with. */
  claim: number;
  /** Who said NO WAY. More than one if they said it together, nobody if nobody did. */
  callers: PlayerId[];
  /** Who hit it as well, and how many seconds too late, the fastest first. */
  beaten: { id: PlayerId; by: number }[];
  verdict: Verdict;
  /** The row that brought the total up to the claim. Null if it never got there. */
  crossed: number | null;
  /** Who has the most. Everybody who shares it, and nobody if it is zero. */
  most: PlayerId[];
  /** For everybody in it, zeros included. */
  gained: Record<PlayerId, number>;
}

export function outcome(args: {
  /** Everybody who is in it, from the left end of the row. */
  ids: readonly PlayerId[];
  numbers: Readonly<Record<PlayerId, number>>;
  climb: Climb;
  /** When each NO WAY was said, in seconds of the climb. */
  calls: Readonly<Record<PlayerId, number>>;
  /** Where the count was when it ended without one. */
  ended: number;
  times: number;
}): Outcome {
  const { ids, numbers, climb, calls, times } = args;
  const rows = ids.map((id) => ({ id, n: numbers[id] })).sort((a, b) => a.n - b.n);
  let total = 0;
  const sums = rows.map((r) => (total += r.n));

  const hits = ids.filter((id) => calls[id] !== undefined).map((id) => ({ id, at: calls[id] }));
  const first = Math.min(...hits.map((h) => h.at));
  // Hundredths, so that a tenth of a second is a tenth of a second.
  const callers = hits.filter((h) => cents(h.at - first) <= TOGETHER).map((h) => h.id);
  const beaten = hits
    .filter((h) => !callers.includes(h.id))
    .map((h) => ({ id: h.id, by: cents(h.at - first) }))
    .sort((a, b) => a.by - b.by);
  const rung = Math.max(0, rungAt(climb, callers.length ? first : args.ended));
  const claim = climb.claims[rung];

  const verdict: Verdict = !callers.length ? "silent" : total < claim ? "right" : "wrong";
  const pay = (id: PlayerId): number => {
    if (verdict === "silent") return 0;
    return callers.includes(id) ? (verdict === "right" ? RIGHT : 0) : verdict === "wrong" ? WRONG : 0;
  };
  const best = rows.length ? rows[rows.length - 1].n : 0;
  const at = sums.findIndex((n) => n >= claim);
  return {
    rows,
    sums,
    total,
    claim,
    callers,
    beaten,
    verdict,
    crossed: at < 0 ? null : at,
    most: best > 0 ? ids.filter((id) => numbers[id] === best) : [],
    gained: Object.fromEntries(ids.map((id) => [id, pay(id) * times])),
  };
}

/* ------------------------------------------------------------------ */
/* The show                                                            */
/* ------------------------------------------------------------------ */

/** When things happen in the show, in seconds. The rules and all phones go by these. */
export interface ShowTimes {
  /** Who said it, and at which number. */
  caller: number;
  /** Each number turns over, in the order of `rows`. */
  turns: number[];
  /** Everything holds its breath before the last one. */
  hush: number;
  /** Right or wrong. */
  verdict: number;
  points: number;
  end: number;
}

/** What the phones get: what came of it, when to show it, and whether the highest number needs more explaining than usual. */
export interface Shown extends Outcome {
  times: ShowTimes;
  /** 0, or how many times one and the same person has now had the most with a wild number. See wildFrom(). */
  wild: number;
}

/** How long the last blind stays down once everything else is still. Time enough to look up at whoever it belongs to. */
export const HUSH = 1.5;

export function showTimes({ rows }: Pick<Outcome, "rows">): ShowTimes {
  // Not at once: half a second later the last phone has heard of it, too.
  const caller = 0.6;
  const gap = rows.length <= 3 ? 1.5 : rows.length <= 4 ? 1.3 : rows.length <= 6 ? 1.1 : 0.95;
  const turns: number[] = [];
  let t = 2.8;
  rows.forEach((r, i) => {
    if (i > 0 && i === rows.length - 1) t += HUSH;
    turns.push(cents(t));
    // Zero, zero, zero. They go quickly, and that is the joke.
    t += r.n === 0 ? Math.min(gap, 0.75) : gap;
  });
  const last = turns[turns.length - 1] ?? t;
  const verdict = cents(last + 1.6);
  return { caller, turns, hush: cents(last - HUSH), verdict, points: cents(verdict + 1.7), end: cents(verdict + 3.9) };
}
