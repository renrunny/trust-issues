/**
 * How the court works: who stands up when, what a right match is worth and how
 * long each moment lasts. Pure and without a single order in it, so that the
 * TV and the phones can use it too.
 */

import type { PlayerId } from "@/hub/contract";

/** Orders on the TV at a time. */
export const BOARD_SIZE = 6;
/** With this many people who may bring something, they stand up two at a time. */
export const PAIRS_FROM = 6;
/** With fewer exhibits than this there is nothing to vote about. */
export const VOTE_FROM = 3;

/** All in seconds, before the hub stretches them for a relaxed table. Everything a clock in the rules is set to. */
export const SECONDS = {
  /** Running. The first time people also have to find out what this is. */
  fetchFirst: 50,
  fetch: 45,
  /** However hard the others bang the gavel, a run is never shorter than this. */
  fair: 30,
  /** The end of a run belongs to whoever is still running: with this much left, a bang of the gavel is only loud. */
  rush: 4,
  /** Everybody has said "I'm back": time to sit down. */
  backSettle: 1.5,
  /** The court sits down and the first six orders turn over. */
  docket: 7,
  /** Matching one exhibit, ... */
  look: 18,
  /** ... with a new board to read first (the first board is up during the docket, so it needs less), ... */
  newBoard: 6,
  firstBoard: 3,
  /** ... and with a second exhibit. */
  second: 8,
  /** Everybody has answered: a last chance to change your mind. */
  settle: 1.5,
  /** Only sleeping phones and people who are still running around are missing. */
  sleepers: 6,
  /** Hands off, but taps on their way still count. */
  lock: 1,
  /** Explaining. With the stamp before it, a juror waits no more than 20 seconds for the next question. */
  defend: 11,
  defendPair: 8,
  /** The first objection to an exhibit: one question, one answer. */
  question: 5,
  vote: 16,
  /** Whoever hasn't voted is called by name, and has at least this long from then on. */
  chase: 8,
} as const;

/** On every phone during a run, and on the TV during the first one. */
export const SAFETY = "No real weapons. Nothing alive, sharp, breakable or private.";

/** How often everybody who is back may bang the gavel. Each bang takes a second off the clock of those who aren't. */
export const KNOCKS = 5;
/** What late evidence costs whoever brings it. Never more than the exhibit earns. */
export const LATE_FEE = 1;

/**
 * How many people share one board. Never more than four: with six orders on it
 * there have to be a few that nobody had.
 */
export function sittingSizes(people: number): number[] {
  const out: number[] = [];
  for (let left = people; left > 0; ) {
    const n = left <= 4 ? left : left === 5 ? 3 : 4;
    out.push(n);
    left -= n;
  }
  return out;
}

/** Who stands up together: one person with an exhibit, or two. */
export interface Stand {
  /** Which board is up. */
  board: number;
  who: PlayerId[];
}

/** Everybody who brought something, in the order they stand up: one at a time, or two. */
export function lineUp(sittings: readonly (readonly PlayerId[])[], brought: readonly PlayerId[], pairs: boolean): Stand[] {
  const at = pairs ? 2 : 1;
  return sittings.flatMap((sitting, board) => {
    const who = sitting.filter((id) => brought.includes(id));
    return Array.from({ length: Math.ceil(who.length / at) }, (_, i) => ({ board, who: who.slice(i * at, i * at + at) }));
  });
}

/**
 * Late evidence goes to the end of the line of its own board, or up with
 * whoever would have stood there alone. Nobody who has been called yet
 * (up to and including `turn`) is moved.
 */
export function squeezeIn(line: readonly Stand[], turn: number, board: number, who: PlayerId, pairs: boolean): Stand[] {
  const after = line.findIndex((x, i) => i > turn && x.board > board);
  const at = after < 0 ? line.length : after;
  const last = line[at - 1];
  if (pairs && at - 1 > turn && last.board === board && last.who.length === 1) return line.map((x) => (x === last ? { board, who: [...x.who, who] } : x));
  return [...line.slice(0, at), { board, who: [who] }, ...line.slice(at)];
}

/** Exhibits are B, C, D and so on. A has to be earned. */
export const letterOf = (i: number): string => String.fromCharCode(66 + i);

/** Exhibit, then juror, then the order they picked. */
type Matches = Readonly<Record<PlayerId, Readonly<Record<PlayerId, string>>>>;

export interface Case {
  id: PlayerId;
  /** What they had really been asked for. */
  order: string;
  picks: Record<PlayerId, string>;
  right: PlayerId[];
  /** How many could have got it right. */
  of: number;
  /** What coming late cost them here, already taken off. 0 for everybody who was on time. */
  fee: number;
}

export interface Ruling {
  cases: Case[];
  points: Record<PlayerId, number>;
}

/**
 * Every right match is a point for the juror and a point for whoever brought
 * the thing. `jury` is everybody who could have matched.
 */
export function rule(
  who: readonly PlayerId[],
  orders: Readonly<Record<PlayerId, string>>,
  matches: Matches,
  { times = 1, jury = [], late = [] }: { times?: number; jury?: readonly PlayerId[]; late?: readonly PlayerId[] } = {},
): Ruling {
  const points: Record<PlayerId, number> = {};
  const add = (id: PlayerId, n: number) => (points[id] = (points[id] ?? 0) + n);
  const cases = who.map((id) => {
    const picks = { ...matches[id] };
    const right = Object.keys(picks).filter((j) => picks[j] === orders[id]);
    const earned = right.length * times;
    const fee = late.includes(id) ? Math.min(LATE_FEE, earned) : 0;
    add(id, earned - fee);
    for (const j of right) add(j, times);
    // Somebody may have matched it and then left.
    const of = new Set([...jury, ...Object.keys(picks)].filter((j) => j !== id)).size;
    return { id, order: orders[id], picks, right, of, fee };
  });
  return { cases, points };
}

/**
 * Who has to explain, once everybody has seen the stamp: the one whom the
 * fewest understood, and nobody if there is nothing left to explain. `spoke`
 * counts how often each had to already.
 */
export function speakerOf(cases: readonly Case[], spoke: Readonly<Record<PlayerId, number>>): PlayerId | null {
  const missed = cases.filter((c) => Object.keys(c.picks).length > 0 && c.right.length < c.of);
  return missed.sort((a, b) => a.right.length / a.of - b.right.length / b.of || (spoke[a.id] ?? 0) - (spoke[b.id] ?? 0))[0]?.id ?? null;
}

export interface Verdict {
  /** In the order in which the TV drops them. The last one is for a winner, if there is one. */
  votes: { by: PlayerId; for: PlayerId }[];
  counts: Record<PlayerId, number>;
  /** Nobody, if everybody who got votes forgot to vote. */
  winners: PlayerId[];
  /** Got votes and gave none, so they can't be Exhibit A. */
  silent: PlayerId[];
  points: Record<PlayerId, number>;
}

/** What Exhibit A wins: about as much as an exhibit that everybody understood. Never doubled, or it would pay to agree on votes. */
export const prizeFor = (people: number): number => (people >= 8 ? 7 : people >= 6 ? 5 : people >= 4 ? 3 : 2);

/**
 * Whoever has the most votes becomes Exhibit A and wins the prize. A tie makes
 * several of them. Somebody who doesn't vote can't win it, or keeping quiet
 * would be the clever thing to do.
 */
export function count(votes: readonly { by: PlayerId; for: PlayerId }[], prize: number): Verdict {
  const counts: Record<PlayerId, number> = {};
  for (const v of votes) counts[v.for] = (counts[v.for] ?? 0) + 1;
  const silent = Object.keys(counts).filter((id) => !votes.some((v) => v.by === id));
  const valid = Object.keys(counts).filter((id) => !silent.includes(id));
  const most = Math.max(0, ...valid.map((id) => counts[id]));
  const winners = valid.filter((id) => counts[id] === most);
  const order = [...votes];
  const last = order.findLastIndex((v) => winners.includes(v.for));
  if (last >= 0) order.push(...order.splice(last, 1));
  return { votes: order, counts, winners, silent, points: Object.fromEntries(winners.map((id) => [id, prize])) };
}

/* ------------------------------------------------------------------ */
/* When things happen on the TV                                        */
/* ------------------------------------------------------------------ */

/** The stamp show. Everything in seconds from its start. */
const STAMP = {
  /** The jury hops onto the orders they picked. */
  picks: 0.4,
  /** From there to the stamp: a second to see who picked what, and then the shadow. The longest moment of the evening. */
  hold: 2.5,
  /** The same for the second exhibit of a pair. By then everybody knows how it works. */
  again: 1.7,
  /** From the stamp to the points. Until then only the faces move. */
  points: 1.2,
  /** From the points to the end. */
  rest: 2,
  between: 0.5,
} as const;

export function stampTimes(cases: number): { cases: { picks: number; stamp: number; points: number }[]; end: number } {
  const out: { picks: number; stamp: number; points: number }[] = [];
  let at: number = STAMP.picks;
  for (let i = 0; i < cases; i++) {
    const stamp = at + (i ? STAMP.again : STAMP.hold);
    const points = stamp + STAMP.points;
    out.push({ picks: at, stamp, points });
    at = points + STAMP.between;
  }
  return { cases: out, end: (out.at(-1)?.points ?? 0) + STAMP.rest };
}

/** The vote is opened: one gavel knock for each. */
const COUNT = {
  first: 0.7,
  gap: (n: number) => Math.min(0.6, 3.6 / Math.max(1, n)),
  /** From the last vote to the stamp that makes somebody Exhibit A. */
  hold: 1.4,
  /** From one of several winners to the next. */
  tie: (winners: number) => Math.min(0.4, 1.2 / Math.max(1, winners - 1)),
  /** After the last stamp nothing moves until the winner lifts the glass case. */
  still: 0.8,
  /** From there to the points. */
  points: 0.4,
  /** To enjoy it. */
  rest: 3,
} as const;

/** `winner` is the first stamp, `hits` are all of them. Nobody gets one if everybody with votes forgot to vote. */
export function verdictTimes(votes: number, winners = 1): { votes: number[]; winner: number; hits: number[]; lift: number; points: number; end: number } {
  const at = Array.from({ length: votes }, (_, i) => COUNT.first + i * COUNT.gap(votes));
  const winner = (at.at(-1) ?? 0) + COUNT.hold;
  const hits = Array.from({ length: winners }, (_, i) => winner + i * COUNT.tie(winners));
  const lift = (hits.at(-1) ?? winner) + COUNT.still;
  const points = lift + COUNT.points;
  return { votes: at, winner, hits, lift, points, end: points + COUNT.rest };
}

/** How long the jury has. */
export function lookSeconds(exhibits: number, board: "first" | "new" | "known"): number {
  return SECONDS.look + (board === "first" ? SECONDS.firstBoard : board === "new" ? SECONDS.newBoard : 0) + (exhibits > 1 ? SECONDS.second : 0);
}

/* ------------------------------------------------------------------ */
/* The judge                                                           */
/* ------------------------------------------------------------------ */

/** Who could be the judge, by their place in the cast: the pigeon if possible, then the others who look tired enough. */
const JUDGES = [13, 4, 21, 31, 15, 5, 29, 26, 6, 18, 8] as const;

/** Nobody can be both the judge and at the table, so it is the first one that nobody is playing as. */
export function judgeFor(avatars: readonly number[]): number {
  return JUDGES.find((j) => !avatars.includes(j)) ?? JUDGES[0];
}
