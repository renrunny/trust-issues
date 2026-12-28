/**
 * What happens to six things on a bar when everybody votes. Pure, so that the
 * rules, the screens and the simulations agree. Every number worth tuning is
 * at the top; tests/games/pineapple.test.ts fails if a change breaks the balance.
 *
 * A "card" is a number: the place of a thing on the bar, from 0. It keeps that
 * place for the whole topic, also after others have gone.
 */

import { pickOne, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

/** The last topic counts this many times. */
export const LAST_TIMES = 2;
/** So many are left when the voting stops and the last call begins. */
export const LAST_CALL = 2;
/** A tie takes this many, as long as that leaves enough for the last call. */
const TIE_TAKES = 2;

/** Things on the bar. With two of us nearly every round takes two of them, so there are more. */
export const cardsFor = (people: number): number => (people <= 2 ? 8 : 6);

/**
 * So many of the first coasters under one card and it tips over: both of two,
 * all three, three of four, four of six, five of eight. Without it whatever has
 * that many friends wins four times out of five or more, and that is one topic
 * in five that would be over before the first vote.
 */
export const tipsAt = (people: number): number => Math.max(2, Math.ceil(people / 2) + 1);

/**
 * What a coaster pays at the least, and what going over pays at last call. My
 * own coaster already counts for the side I'm on, so staying is right three
 * times out of four; with two points instead of four it was nearly always
 * right, and there was nothing to talk about.
 */
export const LEAST = 4;
/** What a coaster is worth that goes down while so many are standing: one point for each of them. */
export const worth = (standing: number): number => Math.max(LEAST, standing);

/** A card that is still standing after this many votes, from at least this many rounds, is worth a remark. */
export const STUBBORN_ROUNDS = 2;
export const stubbornAt = (people: number): number => Math.max(2, Math.ceil(people / 2) + 1);

/* Seconds in which people answer. */
/** The first coaster of a topic. The very first one of the game also has to be understood. */
export const PICK_SECONDS = 16;
export const FIRST_PICK_SECONDS = 28;
/** Long, because talking is the game. It ends as soon as everybody has voted. */
export const VOTE_SECONDS = 18;
export const FIRST_VOTE_SECONDS = 24;
export const CALL_SECONDS = 16;
/** Everybody has answered: a last chance to change your mind. */
export const SETTLE_SECONDS = 1.5;
/** Hands off, and whatever is still on its way counts. */
export const LOCK_SECONDS = 1.5;
/** The same when everybody had answered. */
export const SHORT_LOCK_SECONDS = 0.6;
/** Who was on what. The hub doubles it and adds "Carry on". */
export const TABLE_SECONDS = 9;
/** Nobody left to argue with: how long the bar waits. */
export const HOLD_SECONDS = 240;
/** The certificate stays up this long before the hub lists the places. */
export const CERTIFICATE_SECONDS = 6;
/** After so many misses in a row nobody waits for a phone. Not after one: whoever is busy arguing hasn't left. */
export const MISSES = 2;

/* ------------------------------------------------------------------ */
/* A vote                                                              */
/* ------------------------------------------------------------------ */

/**
 * "most": one had the most votes. "pair": two tied, and a tie takes two.
 * "towel": the bar towel had to choose among those tied, because there were too
 * many. "nobody": not one vote, and the towel takes one.
 */
export type How = "most" | "pair" | "towel" | "nobody";

export interface Fate {
  how: How;
  /** Votes for each card, by its place. */
  counts: number[];
  /** Everything that had the most votes. Empty if nobody voted. */
  tied: number[];
  /** What goes, from the left. */
  out: number[];
}

const inOrder = (cards: readonly number[]) => [...cards].sort((a, b) => a - b);

/** Most votes goes. A tie takes two, but two always stay for the last call. */
export function fate(votes: readonly number[], up: readonly number[], cards: number, rng: Rng): Fate {
  const counts = Array.from({ length: cards }, (_, i) => votes.filter((v) => v === i).length);
  const top = Math.max(...up.map((i) => counts[i]));
  if (top === 0) return { how: "nobody", counts, tied: [], out: shuffle(up, rng).slice(0, 1) };
  const tied = up.filter((i) => counts[i] === top);
  if (tied.length === 1) return { how: "most", counts, tied, out: tied };
  const room = Math.min(TIE_TAKES, up.length - LAST_CALL);
  if (tied.length <= room) return { how: "pair", counts, tied, out: tied };
  return { how: "towel", counts, tied, out: inOrder(shuffle(tied, rng).slice(0, room)) };
}

/**
 * In which order the votes land beside the cards, one by one: a first one for
 * everything that has any, then the second ones, and what has the most comes
 * last in every row. So the last vote to land is always one that does it, and
 * when the towel has to choose, the order doesn't tell what it will take.
 */
export function landing(counts: readonly number[], tied: readonly number[]): number[] {
  const order: number[] = [];
  for (let k = 1; k <= Math.max(...counts); k++) {
    const row = counts.flatMap((c, i) => (c >= k ? [i] : []));
    order.push(...row.filter((i) => !tied.includes(i)), ...row.filter((i) => tied.includes(i)));
  }
  return order;
}

/** When things happen after a vote, in seconds. The rules, and every phone, go by these. */
export interface OutTimes {
  /** Each vote lands. */
  votes: number[];
  /** Nothing moves. If the towel has to decide, it comes along the bar from here to `fall`. */
  hush: number;
  /** What goes, goes. Before this nobody may be told what. */
  fall: number;
  /** What was under it: coasters, face down. */
  under: number;
  /** They slide away. Before this nobody may be told whose they were, or where to. Null if there were none. */
  slide: number | null;
  end: number;
}

/** `under`: how many coasters there were. */
export function outTimes(votes: number, how: How, under: number): OutTimes {
  const gap = votes <= 1 ? 0 : Math.min(0.5, 1.9 / (votes - 1));
  const lands = Array.from({ length: votes }, (_, i) => 0.5 + i * gap);
  const hush = (lands.at(-1) ?? 0.3) + 0.6;
  const fall = hush + (how === "towel" || how === "nobody" ? 1.5 : how === "pair" ? 1.1 : 0.7);
  const shown = fall + 0.8;
  const slide = under ? shown + 1.6 : null;
  return { votes: lands, hush, fall, under: shown, slide, end: slide === null ? shown + 1.6 : slide + 1.1 };
}

/** The same for a card that tips over before anybody has voted. */
export const TIP_TIMES = { rock: 0.4, tip: 1.8, slide: 3.6, end: 4.7 } as const;

/* ------------------------------------------------------------------ */
/* Coasters                                                            */
/* ------------------------------------------------------------------ */

export interface Coaster {
  card: number;
  /** What it is worth if that card is the last one standing. */
  pays: number;
  /** How many cards had gone when it got there: 0 from the start. At last call all of them, so that nobody is later. */
  since: number;
}

const under = (coasters: readonly number[], card: number): number => coasters.filter((c) => c === card).length;

/** The card that has too many of the first coasters under it, or null. Only one can have that many. */
export function tipping(coasters: readonly number[], up: readonly number[], people: number): number | null {
  return up.find((i) => under(coasters, i) >= tipsAt(people)) ?? null;
}

/**
 * Where a coaster slides whose card has gone: anywhere, but never so that
 * something has too many again. Under the last two there may be any number, or
 * two people would know there that they can't be under the same one.
 * `coasters` are the ones that lie.
 */
export function slideTo(coasters: readonly number[], up: readonly number[], people: number, rng: Rng): number {
  const free = up.filter((i) => up.length <= LAST_CALL || under(coasters, i) + 1 < tipsAt(people));
  return pickOne(free.length ? free : up, rng);
}

/* ------------------------------------------------------------------ */
/* The last two                                                        */
/* ------------------------------------------------------------------ */

/**
 * "more": more coasters under it. "first": as many under both, and one was
 * under this one before any was under the other. "coin": nothing between them.
 * "empty": no coaster under either, and a coin has to do it.
 */
export type Reason = "more" | "first" | "coin" | "empty";

export interface Decision {
  winner: number;
  loser: number;
  why: Reason;
  /** Who was there first, when that decided it. From the left. */
  first: PlayerId[];
  /** In which order the coasters come out from under the two cards: in turns, always the left card first, so that the order tells nothing. */
  lift: { id: PlayerId; card: number }[];
  /** What everybody is paid, already multiplied. Whoever is under the wrong one gets nothing. */
  gained: Record<PlayerId, number>;
}

/** `coasters` has only the people who have one, in the order in which they sit. */
export function decide(coasters: Readonly<Record<PlayerId, Coaster>>, last: readonly number[], row: readonly PlayerId[], times: number, rng: Rng): Decision {
  const side = (card: number) => row.filter((id) => coasters[id]?.card === card);
  const [a, b] = last;
  const first = (card: number) => Math.min(...side(card).map((id) => coasters[id].since));
  const [na, nb] = [side(a).length, side(b).length];
  let winner: number;
  let why: Reason;
  if (na !== nb) {
    winner = na > nb ? a : b;
    why = "more";
  } else if (na > 0 && first(a) !== first(b)) {
    winner = first(a) < first(b) ? a : b;
    why = "first";
  } else {
    winner = rng() < 0.5 ? a : b;
    why = na ? "coin" : "empty";
  }
  const loser = winner === a ? b : a;
  const [left, right] = [side(a), side(b)];
  const lift = Array.from({ length: Math.max(na, nb) }, (_, i) => [...(left[i] ? [{ id: left[i], card: a }] : []), ...(right[i] ? [{ id: right[i], card: b }] : [])]).flat();
  return {
    winner,
    loser,
    why,
    first: why === "first" ? side(winner).filter((id) => coasters[id].since === first(winner)) : [],
    lift,
    gained: Object.fromEntries(row.map((id) => [id, coasters[id]?.card === winner ? coasters[id].pays * times : 0])),
  };
}

/** When things happen at the end of a topic, in seconds. */
export interface RulingTimes {
  /** A card lifts a shoe, and a coaster comes out from under it and shows its face. */
  lift: number[];
  hush: number;
  /** The coin goes up, or everybody looks at who was there first. Null when the coasters have settled it. */
  judge: number | null;
  /** The other one falls. */
  fall: number;
  /** "It is official." */
  official: number;
  points: number;
  end: number;
}

/** The laugh of the game: from one coaster to the next, so long that every face can be shouted at. */
export const LIFT_GAP = 1.4;

export function rulingTimes(d: Pick<Decision, "lift" | "why">): RulingTimes {
  const n = d.lift.length;
  const gap = Math.min(LIFT_GAP, 5 / Math.max(1, n - 1));
  // By the last one everybody knows whose it is. The news is which card lifts its shoe, so both take a moment longer.
  const lift = Array.from({ length: n }, (_, i) => 1 + i * gap + (i > 0 && i === n - 1 ? 0.4 : 0));
  const hush = (lift.at(-1) ?? 0) + LIFT_GAP + 0.1;
  const judge = d.why === "more" ? null : hush + 0.3;
  const fall = judge === null ? hush + 0.9 : judge + (d.why === "first" ? 1.6 : 2);
  // Long enough to stand there alone and not know what to do with one's feet.
  const official = fall + 1.7;
  const points = official + 1.7;
  return { lift, hush, judge, fall, official, points, end: points + 1.8 };
}
