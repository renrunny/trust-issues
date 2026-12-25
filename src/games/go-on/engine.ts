/**
 * What a talk was worth, who talks next, and how long every show takes. Pure
 * and safe on every screen: the TV and the phones play by the same numbers as
 * the rules.
 */

import { randInt, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Scores } from "@/party/rules";

/* ------------------------------------------------------------------ */
/* What it pays                                                        */
/* ------------------------------------------------------------------ */

/** Nobody talks longer than this, and nobody bets on more. */
export const LIMIT = 60;

/** A bet this many seconds off, or fewer, is a very good bet. */
export const CLOSE = 3;
export const CLOSE_PAYS = 5;
/** This many or fewer is still a good one. Anything further off has missed. */
export const NEAR = 7;
export const NEAR_PAYS = 3;
/** If everybody has missed, whoever was the least wrong gets this. */
export const LEAST_PAYS = 2;

/** The talker gets a point for every ten seconds, unless the hook got them. */
export const timePays = (seconds: number): number => Math.floor(seconds / 10);

/** What each missed bet pays the talker: 2 with three people betting, 1 for a crowd. */
export const missPays = (couch: number): number => (couch <= 1 ? 2 : Math.max(1, 5 - couch));

/**
 * How a talk ended: the thumb went up; the hook came; the couch said there was
 * nothing more to hear; the talker's phone was gone; the host pressed Skip; or
 * it never began.
 */
export type End = "lift" | "hook" | "couch" | "line" | "skip" | "silent";

export interface Bet {
  id: PlayerId;
  bet: number;
  /** Seconds the talk went on after their bet. Below zero: it ended before. */
  off: number;
  /** "void": the talk was cut short before this bet could be decided. */
  how: "close" | "near" | "miss" | "void";
  /** A miss can pay too: see LEAST_PAYS. */
  pays: number;
}

export interface Outcome {
  talker: PlayerId;
  /** Whole seconds, the way a stopwatch shows them. */
  seconds: number;
  end: End;
  times: 1 | 2;
  /** In the order in which the TV drops the flags: the furthest off first, the best one last. */
  bets: Bet[];
  /** Whoever was closest among those who are paid. */
  best: PlayerId[];
  /** What the talker gets for the time, and for the bets that missed. */
  time: number;
  fooled: number;
  /** For everybody who won something or had a chance to. */
  points: Scores;
}

function judge(off: number, end: End): Bet["how"] {
  if (end === "silent") return "void";
  // The couch ended it: that never pays the couch, or somebody would end it to save a bet.
  if (end === "couch") return "miss";
  // Nobody's doing. Only what was lost already stays lost.
  if (end === "line" || end === "skip") return off > NEAR ? "miss" : "void";
  return Math.abs(off) <= CLOSE ? "close" : Math.abs(off) <= NEAR ? "near" : "miss";
}

/** `couch` is how many people could have bet, whether they did or not. */
export function outcome(a: { talker: PlayerId; seconds: number; end: End; bets: Readonly<Record<PlayerId, number>>; couch: number; times?: 1 | 2 }): Outcome {
  const { talker, seconds, end } = a;
  const times = a.times ?? 1;
  const ids = Object.keys(a.bets).filter((id) => id !== talker);
  const bets = ids.map((id): Bet => {
    const off = seconds - a.bets[id];
    const how = judge(off, end);
    return { id, bet: a.bets[id], off, how, pays: (how === "close" ? CLOSE_PAYS : how === "near" ? NEAR_PAYS : 0) * times };
  });
  const far = (b: Bet) => Math.abs(b.off);
  bets.sort((x, y) => far(y) - far(x) || x.bet - y.bet || (x.id < y.id ? -1 : 1));
  if ((end === "lift" || end === "hook") && bets.every((b) => b.how === "miss")) {
    for (const b of bets) if (far(b) === far(bets[bets.length - 1])) b.pays = LEAST_PAYS * times;
  }
  const paid = bets.filter((b) => b.pays > 0);
  const least = Math.min(...paid.map(far));
  const time = end === "hook" || end === "silent" ? 0 : timePays(seconds) * times;
  const fooled = bets.filter((b) => b.how === "miss").length * missPays(a.couch) * times;
  return {
    talker,
    seconds,
    end,
    times,
    bets,
    best: paid.filter((b) => far(b) === least).map((b) => b.id),
    time,
    fooled,
    points: { [talker]: time + fooled, ...Object.fromEntries(bets.map((b) => [b.id, b.pays])) },
  };
}

/** Where the running clock stands for somebody with this bet. For their own phone only. */
export function standing(bet: number, t: number): "early" | "near" | "close" | "gone" {
  const off = Math.floor(t) - bet;
  if (off < -NEAR) return "early";
  if (off > NEAR) return "gone";
  return Math.abs(off) <= CLOSE ? "close" : "near";
}

/* ------------------------------------------------------------------ */
/* The hook                                                            */
/* ------------------------------------------------------------------ */

/** It comes at a different second every time, never before this one and never after LIMIT. */
export const HOOK_FROM = 35;
/** For this long before it strikes, everybody can see it coming. Everybody but the talker. */
export const HOOK_LEAD = 15;
/**
 * Every screen is sent the running clock, the talker's phone too, so the clock
 * of a talk can't simply end when the hook comes. It ends every few seconds,
 * hook or no hook, and is started again.
 */
export const HOOK_STEP = 5;

export const drawHook = (rng: Rng): number => HOOK_FROM + randInt(rng, LIMIT - HOOK_FROM + 1);

/** How long the first clock of a talk runs, in seconds after thumb down. The hook comes this late or a number of steps later. */
export const firstStretch = (hook: number): number => HOOK_FROM + ((hook - HOOK_FROM) % HOOK_STEP) + BREATH;

/* ------------------------------------------------------------------ */
/* Who talks, and when it is enough                                    */
/* ------------------------------------------------------------------ */

/** Everybody talks twice, but a crowd only once. */
export const roundsFor = (people: number): 1 | 2 => (people >= 8 ? 1 : 2);

/** A game should be over after nine minutes. */
const BUDGET = 540;
/** Everything around a talk: choosing, betting, getting up, the flags. */
export const AROUND = 32;
const TYPICAL = 30;

/** How many of the people still waiting to talk again there is time for. The last word always happens. */
export function roomFor(waiting: number, spent: number): number {
  return Math.min(waiting, Math.max(1, Math.floor((BUDGET - spent) / (AROUND + TYPICAL))));
}

/** The most points first, so that the last word belongs to whoever is last. Ties are drawn. */
export function leaderFirst(ids: readonly PlayerId[], scores: Readonly<Scores>, rng: Rng): PlayerId[] {
  return shuffle(ids, rng).sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
}

/**
 * How many of the people on the couch have to say that it's over: all of them,
 * so that nobody loses a good bet to the other two. One may be missing in a
 * crowd. When the talker's phone is gone, more than half will do.
 */
export const couchNeeds = (couch: number, line = true): number => (!line ? Math.floor(couch / 2) + 1 : couch <= 3 ? Math.max(1, couch) : couch - 1);

/* ------------------------------------------------------------------ */
/* Seconds                                                             */
/* ------------------------------------------------------------------ */

/** The first turn also has to explain itself. */
export const pickSeconds = (first: boolean): number => (first ? 15 : 8);
export const betSeconds = (first: boolean): number => (first ? 18 : 10);
/** Once only so many answers are missing: one, or two in a crowd... */
export const lastFew = (couch: number): number => Math.max(1, Math.floor(couch / 4));
/** ...the clock is cut to this, but nobody ever has less than this since the question went up. */
export const LAST_FEW_SECONDS = 3;
export const LAST_FEW_FROM = { pick: 5, bet: 8 } as const;
/** From "you may begin" to thumb down. */
export const stageSeconds = (first: boolean): number => (first ? 18 : 12);
/** No thumb by then, and the TV says what everybody is waiting for. */
export const IDLE_FROM = 6;
/** After something shorter than a second, which was a tap and not a speech. */
export const AGAIN_SECONDS = 8;
/** This many taps, and they had nothing to say. */
export const TRIES = 3;
/** Taps that were on their way when the time ran out still count. */
export const LOCK_SECONDS = 1.5;
/** Everybody is in: only a beat. */
export const BEAT_SECONDS = 0.8;
/** A thumb that went up just before the hook counts too: half a second to be sure it is up, the rest for the trip. */
export const BREATH = 2;
/** From this second of the talk on, the couch can say that it's over. */
export const COUCH_AFTER = 10;
/** For the first seconds the couch only listens. Then its phones offer something to say. */
export const CARD_FROM = 8;

/**
 * How long a thumb may be off, in ms, before the phone believes it. Longer at
 * the start, when somebody may have tapped instead of held, or wanted to point
 * at something. `held` is how many seconds it had been down.
 */
export const liftMs = (held: number): number => (held < 5 ? 1500 : 500);
/** No thumb on the pad after a pause or a reload: this long to put it back, in seconds. */
export const BACK_SECONDS = 4;

/** The hook has a show of its own: it tightens until `pull`, they are out of sight at `gone`, and come back in on foot. */
export const HOOKED = { pull: 0.5, gone: 1.2, back: 2.2, home: 3 } as const;

interface RevealTimes {
  /** The clock stops. If the TV has run on too far, the paper springs back now, like a tape measure. Or the hook pulls. */
  stop: number;
  /** The paper is torn off or cut, and the number is the true one. */
  tear: number;
  /** One for every flag, in the order of `bets`. The last one keeps everybody waiting a little. */
  flags: number[];
  /** The line, the best bettor waves. */
  verdict: number;
  /** Points. Null if there are none to hand out. */
  points: number | null;
  /** The talker's come one after the other: for the time, then for each bet that missed. */
  time: number;
  misses: number[];
  end: number;
}

export function revealTimes(o: Pick<Outcome, "bets" | "end">): RevealTimes {
  // The paper goes back in two jerks, then somebody clears their throat (see show.ts).
  if (o.end === "silent") return { stop: 0.3, tear: 1.1, flags: [], verdict: 2.7, points: null, time: 2.7, misses: [], end: 4.7 };
  const stop = o.end === "hook" ? HOOKED.pull : 0.3;
  const first = o.end === "hook" ? HOOKED.home + 0.5 : o.end === "lift" ? 1.3 : 2.2;
  const n = o.bets.length;
  const gap = Math.min(0.85, 3 / Math.max(1, n));
  const flags = o.bets.map((_, i) => first + i * gap + (n > 1 && i === n - 1 ? 0.45 : 0));
  const verdict = (flags.at(-1) ?? first - 0.6) + 0.7;
  const points = verdict + 1.2;
  const missed = o.bets.filter((b) => b.how === "miss").length;
  return {
    stop,
    tear: o.end === "hook" ? stop : stop + 0.35,
    flags,
    verdict,
    points,
    time: points + 0.5,
    misses: Array.from({ length: missed }, (_, i) => points + 0.95 + i * Math.min(0.24, 0.6 / missed)),
    end: points + 2.2,
  };
}

/** The standings between the rounds, then who gets the last word. */
export const BREAK = { board: 0.3, line: 2.6, end: 7 } as const;
