/**
 * Who competes, who won, what it pays and how long every show takes. Pure and
 * safe on every screen: the TV plays by the same numbers as the rules.
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";

export const ROUNDS = 6;
/** The TV shows this many contests before anybody fetches anything. */
export const KNOWN = 4;
/** The surprise: a matter of taste, and everybody picks an object for the next person in line. */
export const SWAP = 5;
const WIN = 3;
const BACKED = 1;
/** From this many people on, two share one pile: more than six things on a rug is a yard sale. */
export const PAIRS_FROM = 7;
/** With more sides than this, "one after the other" takes longer than anybody wants to watch. */
export const MAX_TURNS = 4;

export const timesOf = (round: number): 1 | 2 => (round === ROUNDS ? 2 : 1);

/* ------------------------------------------------------------------ */
/* Seconds                                                             */
/* ------------------------------------------------------------------ */

export const DASH_SECONDS = 45;
/** Everybody is back: time to sit down. */
export const SIT_SECONDS = 3;

/**
 * Before the first contest people are still out of breath. The next three have
 * been on the wall since the dash, so only finding a shoe takes time. The
 * fifth is news with a new rule, and the last needs no thinking at all.
 */
export function thinkSeconds(round: number, needs: boolean): number {
  if (round === 1) return 11;
  if (round <= KNOWN) return needs ? 8 : 5;
  return round === SWAP ? 10 : 6;
}

export const BACK_SECONDS = 10;
/** Nobody has voted enough by the end of the contest: a question of its own, just this once. */
export const JUDGE_SECONDS = 12;
/** Notice the phone, pick a kind, type a name with one thumb. It ends as soon as they have, and the others have a shoe to fetch. */
export const NAME_SECONDS = 14;
/** Everybody has answered: a last chance to change your mind. */
export const SETTLE_SECONDS = 1.5;
/** More than half have said who won. The rest have this long. */
export const LAST_VOTES_SECONDS = 4;
/** Somebody has to answer again, because the one they picked has left. */
export const AGAIN_SECONDS = 6;
export const LOCK_SECONDS = 1;

/** The longest a contest may take, voting included. A rematch has fewer in it and nothing to look for. */
export function doSeconds(turns: boolean, among: number, rematch: boolean): number {
  if (!rematch) return 40;
  return 20 + (turns ? 5 * Math.max(0, among - 2) : 0);
}

/** From here on the phones offer the vote, so that nobody ends a contest before it began, or before the last one has had a turn. */
export const voteAfter = (turns: boolean, among: number): number => (turns ? Math.max(4, 3 * among) : 4);

/** When the TV makes it harder. A rematch starts where the first try left off. */
export const callTimes = (rematch: boolean): readonly [number, number, number] => (rematch ? [5, 9, 13] : [12, 19, 26]);

/** The opening, in seconds: the four known contests, the question mark pair, the safety line, off you go. */
export const BRIEF = { cards: [0.7, 1.9, 3.1, 4.3], surprise: 5.5, safety: 6.6, end: 10.4 } as const;

/** Drum: three, two, one, up. After "up" everybody looks at everybody. */
export const RAISE = { three: 0.6, two: 1.5, one: 2.4, up: 3.3, end: 5.6 } as const;
/** In the swap there is one beat more: a look at what is coming, and then it changes hands. */
export const RAISE_SWAP = { ...RAISE, hand: 5, end: 7.5 } as const;

/** The last contest is announced once everything everybody has left is up. Then they keep one. */
export const REVEAL = { drum: 0.2, title: 1.3, how: 2.3, keep: 3.8, end: 8 } as const;

export const PLAQUE = { hang: 0.4, straighten: 1.1, name: 1.5, note: 2.3, crooked: 3.8, end: 4.5 } as const;

export interface ResultTimes {
  /** When each vote lands. */
  votes: number[];
  verdict: number;
  /** Null if there is nothing to hand out. */
  points: number | null;
  end: number;
}

export function resultTimes(o: Pick<Outcome, "ballots" | "kind" | "behind" | "flop">): ResultTimes {
  // When all agree there is nothing to count: everything lands at once.
  const agreed = o.kind === "win" && !o.behind && new Set(o.ballots.map((b) => b.on)).size <= 1;
  const gap = agreed ? 0 : Math.min(0.45, 2.2 / Math.max(1, o.ballots.length));
  const votes = o.ballots.map((_, i) => 0.5 + i * gap);
  // Level again: everybody looks at the scoreboard before the museum speaks.
  const verdict = (votes.at(-1) ?? 0.2) + (agreed ? 0.4 : o.behind ? 1.3 : 0.8);
  if (o.kind !== "win" && o.kind !== "split") return { votes, verdict, points: null, end: verdict + 2.4 };
  // The crowd turning round to look at its favorite is worth waiting for.
  const points = verdict + (o.flop ? 2.5 : o.behind ? 1.5 : 1.2);
  return { votes, verdict, points, end: points + 1.7 };
}

/* ------------------------------------------------------------------ */
/* Sides                                                               */
/* ------------------------------------------------------------------ */

/** One pile, one object at a time. Usually one person. Its id is its first member's. */
export interface Side {
  id: PlayerId;
  who: PlayerId[];
}

export function makeSides(ids: readonly PlayerId[], rng: Rng): Side[] {
  if (ids.length < PAIRS_FROM) return ids.map((id) => ({ id, who: [id] }));
  const mixed = shuffle(ids, rng);
  const n = Math.floor(ids.length / 2);
  return Array.from({ length: n }, (_, i) => ids.filter((id) => mixed.indexOf(id) % n === i))
    .sort((a, b) => ids.indexOf(a[0]) - ids.indexOf(b[0]))
    .map((who) => ({ id: who[0], who }));
}

/** These sides in the order of their seats: how they stand on the TV and how they are listed on every phone, in every contest. */
export const seated = (sides: readonly Side[], ids: readonly PlayerId[]): PlayerId[] => sides.map((s) => s.id).filter((id) => ids.includes(id));

export const sideOf = (sides: readonly Side[], id: PlayerId): Side | undefined => sides.find((s) => s.who.includes(id));

/** Who picks for whom in the swap: everybody for the next one in line, the last one for the first. From receiver to giver. */
export function ring(lineup: readonly PlayerId[]): Record<PlayerId, PlayerId> {
  if (lineup.length < 2) return {};
  return Object.fromEntries(lineup.map((id, i) => [lineup[(i + 1) % lineup.length], id]));
}

/** The people who have nothing in this contest. */
export const outsiders = (here: readonly PlayerId[], sides: readonly Side[], among: readonly PlayerId[]): PlayerId[] =>
  here.filter((id) => !among.includes(sideOf(sides, id)?.id ?? ""));

/**
 * Who votes on the winner. First time round: everybody. After a rematch only
 * the ones who weren't in it, if there are any: two people holding a potato
 * and a remote, both looking at Mom.
 */
export function juryOf(here: readonly PlayerId[], sides: readonly Side[], among: readonly PlayerId[], rematch: boolean): PlayerId[] {
  const outside = rematch ? outsiders(here, sides, among) : [];
  return outside.length ? outside : [...here];
}

/* ------------------------------------------------------------------ */
/* The verdict                                                         */
/* ------------------------------------------------------------------ */

/** One tap is not a verdict. After a tie it is: the whole room can see that it's one to nothing. */
export const votesNeeded = (rematch: boolean): number => (rematch ? 1 : 2);

export interface Outcome {
  /** "tie" means: once more. "split": level to the end, on points as well. "void": hardly anybody voted. */
  kind: "win" | "tie" | "split" | "void";
  /** The winner, or the ones who are level. */
  top: PlayerId[];
  /** The votes were level to the end, so the museum sided with whoever had fewer points. */
  behind: boolean;
  /** Votes per side. */
  count: Record<PlayerId, number>;
  /** In the order in which the TV drops them: lost causes first. */
  ballots: { by: PlayerId; on: PlayerId }[];
  /** Backed a winner beforehand. */
  right: PlayerId[];
  /** The one side that at least half of the backers, and at least two of them, believed in. */
  favorite: PlayerId | null;
  /** That side has clearly lost. */
  flop: boolean;
  /** Won without a single backer from outside. */
  upset: boolean;
  /** The whole winning side, if none of their phones was touched in this contest. Naming the object wakes them up and earns each of them `claim`. */
  asleep: PlayerId[];
  claim: number;
  points: Record<PlayerId, number>;
}

export interface Poll {
  sides: readonly Side[];
  /** Who could be voted for. */
  among: readonly PlayerId[];
  /** Who was asked. The first time that is everybody. */
  jury: readonly PlayerId[];
  backs: Readonly<Record<PlayerId, PlayerId>>;
  votes: Readonly<Record<PlayerId, PlayerId>>;
  /** Everybody whose phone did something in this contest. */
  tapped: readonly PlayerId[];
  rematch: boolean;
  times: number;
  /** Points per side before this contest, as everybody can read them on the TV. For the last tie-break. */
  standing: Readonly<Record<PlayerId, number>>;
}

export function judge(p: Poll): Outcome {
  const count: Record<PlayerId, number> = Object.fromEntries(p.among.map((id) => [id, 0]));
  const ballots = Object.entries(p.votes)
    .filter(([, on]) => count[on] !== undefined)
    .map(([by, on]) => ({ by, on }));
  for (const b of ballots) count[b.on]++;
  ballots.sort((a, b) => count[a.on] - count[b.on] || p.among.indexOf(a.on) - p.among.indexOf(b.on) || (a.by < b.by ? -1 : 1));

  const enough = ballots.length >= votesNeeded(p.rematch);
  const most = Math.max(0, ...Object.values(count));
  // Nobody bothered to vote on the rematch: then everybody who was level still is.
  const level = enough ? p.among.filter((id) => count[id] === most) : p.rematch ? [...p.among] : [];
  // Two people who are level, and nobody else to ask: a rematch would end the same way.
  const helps = !p.rematch && (level.length > 2 || outsiders(p.jury, p.sides, level).length > 0);

  let kind: Outcome["kind"];
  let top = level;
  let behind = false;
  if (level.length === 0) kind = "void";
  else if (level.length === 1) kind = "win";
  else if (helps) kind = "tie";
  else {
    const points = (id: PlayerId) => p.standing[id] ?? 0;
    const last = level.filter((id) => level.every((o) => points(id) <= points(o)));
    behind = last.length === 1;
    kind = behind ? "win" : "split";
    if (behind) top = last;
  }

  const backers = (id: PlayerId) => Object.values(p.backs).filter((on) => on === id).length;
  const all = Object.keys(p.backs).length;
  const favorite = p.sides.map((s) => s.id).find((id) => backers(id) >= 2 && backers(id) * 2 >= all && p.sides.every((o) => o.id === id || backers(o.id) < backers(id))) ?? null;
  const paid = kind === "win" || kind === "split";
  const right = paid ? Object.keys(p.backs).filter((id) => top.includes(p.backs[id])) : [];
  const winners = paid ? p.sides.filter((s) => top.includes(s.id)).flatMap((s) => s.who) : [];
  // In a pair one of them is down on the rug and the other one has the phone.
  const asleep = winners.filter((id) => !sideOf(p.sides, id)!.who.some((x) => p.tapped.includes(x)));

  const points: Record<PlayerId, number> = {};
  const each = Math.ceil((WIN * p.times) / Math.max(1, top.length));
  for (const id of winners) if (!asleep.includes(id)) points[id] = each;
  for (const id of right) points[id] = (points[id] ?? 0) + BACKED * p.times;

  return {
    kind,
    top,
    behind,
    count,
    ballots,
    right,
    favorite,
    flop: kind === "win" && !behind && favorite !== null && favorite !== top[0],
    upset: kind === "win" && !right.some((id) => sideOf(p.sides, id)?.id !== top[0]),
    asleep,
    claim: asleep.length ? each : 0,
    points,
  };
}
