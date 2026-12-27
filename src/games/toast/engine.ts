/**
 * Who pops up where, for how long, and what a poke is worth. Pure, so that the
 * rules, the phones and the simulations agree. The numbers to tune are at the
 * top, and tests/games/toast.test.ts plays a few hundred rounds with them.
 *
 * Words used here: a "runaway" is one of the players' own characters on its
 * way through a toaster. Its "owner" is the player it belongs to. The "phone"
 * it pops up on is the phone of the player with that id, usually somebody else.
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Scores } from "@/party/rules";

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

export const ROUNDS = 3;
export type Times = 1 | 2 | 4;
/**
 * The last round counts double, and the very last ones of the game double once
 * more. Nobody has to work that out, because it is what the runaways show: 4,
 * 6, 8, 10, and in the end 8, 12, 16, 20. The number on it is what it pays.
 */
export const timesOf = (round: number, last = false): Times => (round < ROUNDS ? 1 : last ? 4 : 2);

/** "3, 2, 1". By the end of it the plan has reached every phone, on a bad signal too. */
export const COUNT_IN = 3.6;

/** The first number a runaway shows. */
export const BOTTOM = 2;
/** It climbs to this, and stays there. */
export const TOP = 5;
/** Every number is up this long. */
export const NUMBER_SECONDS = 1;
/**
 * At first only its head is out of the slot. It has no number yet and is too
 * hot to poke. Without this, poking everybody else's on sight would cost
 * nothing, and hardly any runaway would get beyond its first number.
 */
export const HOT_SECONDS = 1;

/**
 * How long runaways stay once they show a number, as shares of all of them.
 * Dealt like cards, so that over a round luck is the same for everybody. Nobody
 * loses a 2 to it. Waiting for the 4 fails one time in seven and waiting for
 * the 5 one time in three, so on average they are worth the same.
 */
export const STAYS: readonly { share: number; from: number; to: number }[] = [
  { share: 0.14, from: 1.3, to: 2 },
  { share: 0.17, from: 2.3, to: 3 },
  { share: 0.69, from: 3.25, to: 4.8 },
];

/** Runaways per player in each round, the last ones included. In round one there is mostly one of yours out at a time, later there are two. */
export const EACH: readonly number[] = [9, 14, 15];

/** The last ones: every toaster goes quiet, and then everybody's pop up in the same instant. Seconds after the count-in. */
export const LAST_AT = 28.6;
/** So many each, never both on one phone, so that one hand can't sit on both. */
export const LAST_EACH = 2;
/** Nothing is out for this long before them. */
export const QUIET_SECONDS = 1.1;
/** They stay hot for longer: long enough for every hand along the bar to be in the air. */
export const LAST_HOT_SECONDS = 2;
/** Once they show a number. They all leave together, too. */
export const LAST_STAY = { from: 2.35, to: 4.3 } as const;

/** The whole live stretch, in seconds of its clock. */
export const RUN_SECONDS = COUNT_IN + LAST_AT + LAST_HOT_SECONDS + LAST_STAY.to + 0.1;

/** Slots on one phone: two across and three down, counted like words on a page. */
export const SPOTS = 6;
/** Not more than this many on one phone at a time. */
export const CROWD = 4;
/** Of a player's runaways, about this many turn up on the player's own phone. With two people it is nearer to half. */
const AT_HOME = 0.2;

/** Before it pops up, a runaway dashes from its owner's phone to where it is going. This is how you know which way to reach. */
export const DASH_SECONDS = 0.9;

/* ------------------------------------------------------------------ */
/* One runaway                                                         */
/* ------------------------------------------------------------------ */

/** Times are seconds of the round's clock, count-in included. */
export interface Runaway {
  /** Its number in the plan, unique in a round. */
  n: number;
  owner: PlayerId;
  phone: PlayerId;
  /** 0 to 5: top left, top right, middle left and so on. */
  spot: number;
  /** Its head comes out of the slot. Too hot to poke. */
  born: number;
  /** It shows its first number and can be poked. */
  open: number;
  /** It hops off for nothing. Never show this, not even in a hint. */
  leaves: number;
  /** Its numbers are multiplied by this. numberAt() has done that already. */
  times: Times;
  /** One of the last ones, which come all at once. */
  last?: true;
}

/** As long as nobody has poked it. A finger does something only while it is "out". */
export function stateAt(r: Pick<Runaway, "born" | "open" | "leaves">, t: number): "away" | "hot" | "out" {
  return t < r.born || t >= r.leaves ? "away" : t < r.open ? "hot" : "out";
}

type Climb = Pick<Runaway, "open" | "leaves" | "times">;
/** The number on it, which is what a poke pays its owner. 0 while there is none to see. */
export function numberAt(r: Climb, t: number): number {
  return t < r.open || t >= r.leaves ? 0 : Math.min(TOP, BOTTOM + Math.floor((t - r.open) / NUMBER_SECONDS)) * r.times;
}

/** The last number it shows before it leaves. */
export const lastNumber = (r: Climb): number => Math.min(TOP, BOTTOM + Math.floor((r.leaves - r.open - 1e-6) / NUMBER_SECONDS)) * r.times;

/* ------------------------------------------------------------------ */
/* The plan of a round                                                 */
/* ------------------------------------------------------------------ */

/** The phones an arm can reach: your own, the ones beside it, and from the end of the row also the second one along. */
export function reachOf(row: readonly PlayerId[], id: PlayerId): PlayerId[] {
  const at = row.indexOf(id);
  if (at < 0) return [];
  const far = at === 0 ? 2 : at === row.length - 1 ? at - 2 : -1;
  return row.filter((_, i) => Math.abs(i - at) <= 1 || i === far);
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

/** `n` stays, spread over the whole table above and shuffled. */
export function dealStays(n: number, rng: Rng): number[] {
  const start = rng();
  const out = Array.from({ length: n }, (_, i) => {
    let u = (i + start) / n;
    const kind = STAYS.find((s) => (u -= s.share) < 0) ?? STAYS[STAYS.length - 1];
    return kind.from + rng() * (kind.to - kind.from);
  });
  return shuffle(out, rng);
}

/**
 * Everything that will happen in a round. `row` is everybody who plays it, in
 * the order their phones lie on the bar.
 */
export function plan(row: readonly PlayerId[], round: number, rng: Rng): Runaway[] {
  const out: Runaway[] = [];
  const each = EACH[Math.min(round, EACH.length) - 1] - LAST_EACH;
  const quiet = COUNT_IN + LAST_AT - QUIET_SECONDS;
  const longest = HOT_SECONDS + STAYS[STAYS.length - 1].to;
  const gap = (quiet - COUNT_IN - longest * 0.65) / each;

  const add = (owner: PlayerId, born: number, hot: number, stay: number, last: boolean) => {
    const [open, leaves] = [born + hot, born + hot + stay];
    const yours = out.filter((r) => r.owner === owner);
    const count = (phone: PlayerId) => yours.filter((r) => r.phone === phone).length;
    /** The lower, the better. What matters most: never two of yours on one phone at a time, because one hand could guard both. */
    const cost = (phone: PlayerId): number => {
      const there = out.filter((r) => r.phone === phone && r.leaves > born && r.born < leaves);
      const home = phone === owner;
      /** How busy this phone has been: 1 is the same as the others. Without it the ends of the bar would get half as many as the middle. */
      const busy = (out.filter((r) => r.phone === phone).length * row.length) / Math.max(row.length, out.length);
      return (
        (there.some((r) => r.owner === owner) ? 8 : 0) +
        (there.length >= CROWD ? 20 : there.length * 0.8) +
        (home ? (last || !yours.length ? 5 : count(phone) >= AT_HOME * (yours.length + 1) ? 3 : 0.5) : count(phone) / (yours.length + 1)) +
        busy * 2.5 +
        rng() * 1.2
      );
    };
    const phone = reachOf(row, owner)
      .map((id) => ({ id, cost: cost(id) }))
      .sort((a, b) => a.cost - b.cost)[0].id;
    const taken = out.filter((r) => r.phone === phone && r.leaves + 0.5 > born && r.born < leaves + 0.5).map((r) => r.spot);
    const spots = shuffle(Array.from({ length: SPOTS }, (_, i) => i), rng);
    const spot = spots.find((s) => !taken.includes(s)) ?? spots[0];
    out.push({ n: 0, owner, phone, spot, born: round2(born), open: round2(open), leaves: round2(leaves), times: timesOf(round, last), ...(last ? { last: true as const } : {}) });
  };

  const births = row.flatMap((owner) => {
    const stays = dealStays(each, rng);
    // The very first one of the game waits for its owner to understand what is going on.
    if (round === 1) stays.unshift(stays.splice(stays.indexOf(Math.max(...stays)), 1)[0]);
    return stays.map((stay, i) => {
      const born = COUNT_IN + (i ? (i + (rng() - 0.5) * 0.7) * gap : 0);
      return { owner, stay, born: Math.min(born, quiet - HOT_SECONDS - stay) };
    });
  });
  births.sort((a, b) => a.born - b.born);
  for (const b of births) add(b.owner, b.born, HOT_SECONDS, b.stay, false);

  const stay = LAST_STAY.from + rng() * (LAST_STAY.to - LAST_STAY.from);
  for (let i = 0; i < LAST_EACH; i++) for (const owner of shuffle(row, rng)) add(owner, COUNT_IN + LAST_AT, LAST_HOT_SECONDS, stay, true);
  return out.map((r, n) => ({ ...r, n }));
}

/* ------------------------------------------------------------------ */
/* Dashes: which way did it go                                         */
/* ------------------------------------------------------------------ */

/** One stretch of a dash, as seen on one phone: from the owner's place at the bottom edge or over an edge, to an edge or into a slot. */
export interface Dash {
  n: number;
  owner: PlayerId;
  from: "home" | "left" | "right";
  to: "left" | "right" | "slot";
  /** The slot it dives into, if this is where it stays. */
  spot: number | null;
  start: number;
  end: number;
}

/** The part of everybody's dashes that crosses this phone, by the clock. Phones side by side show one run between them. */
export function dashesOn(all: readonly Runaway[], row: readonly PlayerId[], phone: PlayerId): Dash[] {
  const here = row.indexOf(phone);
  if (here < 0) return [];
  return all.flatMap((r) => {
    const [a, b] = [row.indexOf(r.owner), row.indexOf(r.phone)];
    const way = Math.sign(b - a);
    const legs = Math.abs(b - a) + 1;
    const leg = way ? (here - a) * way : here === a ? 0 : -1;
    if (leg < 0 || leg >= legs) return [];
    const each = DASH_SECONDS / legs;
    const start = r.born - DASH_SECONDS + leg * each;
    const out = way > 0 ? "right" : "left";
    const back = way > 0 ? "left" : "right";
    const stays = leg === legs - 1;
    return [{ n: r.n, owner: r.owner, from: leg === 0 ? "home" : back, to: stays ? "slot" : out, spot: stays ? r.spot : null, start: round2(start), end: round2(start + each) } satisfies Dash];
  });
}

/* ------------------------------------------------------------------ */
/* What it came to                                                     */
/* ------------------------------------------------------------------ */

/** What became of one runaway. The numbers are the ones it showed. */
export interface Paid {
  phone: PlayerId;
  /** What it paid its owner. 0: it got away. */
  paid: number;
  /** The number it showed in the end: when it was poked, or when it hopped off. */
  shown: number;
  /** What its numbers were multiplied by. */
  times: Times;
  last?: true;
  /** It got away because the phone it was on was never heard from. */
  lost?: true;
}

export interface Tally {
  round: number;
  /** Who played this round, left to right. */
  row: PlayerId[];
  /** Everybody's runaways, in the order they popped up. All lists are equally long, the last ones are at the end. */
  racks: Record<PlayerId, Paid[]>;
  /** What the round was worth to them. */
  won: Scores;
  /** The standings before it and after it, for everybody at the table. */
  before: Scores;
  after: Scores;
}

/** `pokes`: when each runaway was poked, by its number in the plan. `heard`: the phones that have reported at all. */
export function tallyUp(args: { all: readonly Runaway[]; row: readonly PlayerId[]; round: number; pokes: Readonly<Record<string, number>>; heard: readonly PlayerId[]; scores: Readonly<Scores> }): Tally {
  const { all, row, round, pokes, heard, scores } = args;
  const racks = Object.fromEntries(
    row.map((id) => [
      id,
      all
        .filter((r) => r.owner === id)
        .map((r): Paid => {
          const at = pokes[r.n];
          const paid = at === undefined ? 0 : numberAt(r, at);
          return { phone: r.phone, paid, shown: paid || lastNumber(r), times: r.times, ...(r.last ? { last: true as const } : {}), ...(heard.includes(r.phone) ? {} : { lost: true as const }) };
        }),
    ]),
  );
  const won = Object.fromEntries(row.map((id) => [id, racks[id].reduce((sum, p) => sum + p.paid, 0)]));
  return { round, row: [...row], racks, won, before: { ...scores }, after: Object.fromEntries(Object.entries(scores).map(([id, n]) => [id, n + (won[id] ?? 0)])) };
}

/** Whoever has the most points, unless that is everybody. Their runaways wear a crown, so that the others know whose to poke. */
export function leaders(scores: Readonly<Scores>, row: readonly PlayerId[]): PlayerId[] {
  const best = Math.max(...row.map((id) => scores[id] ?? 0));
  const top = row.filter((id) => (scores[id] ?? 0) === best);
  return best > 0 && top.length < row.length ? top : [];
}

/* ------------------------------------------------------------------ */
/* The show after a round                                              */
/* ------------------------------------------------------------------ */

/** Seconds since the tally came up. Everybody's racks fill at the same time, one slice each per beat, so it is a race. */
export interface ShowTimes {
  /** When the slices land that came one by one. slices[k] is the k-th of everybody. */
  slices: number[];
  /** Nothing moves from here until the last ones land. */
  hush: number;
  /** The last ones, one beat each. */
  last: number[];
  /** The totals have stopped. After the last round: the crown lands on the winner. */
  total: number;
  /** The sentences about the round. */
  line: number;
  /** Rounds one and two: the button for the next round comes up. */
  button: number;
  /** After the last round: the hub takes over. */
  end: number;
}

export function showTimes(round: number): ShowTimes {
  const final = round >= ROUNDS;
  const n = EACH[Math.min(round, EACH.length) - 1] - LAST_EACH;
  const beat = final ? 0.24 : 0.12;
  const slices = Array.from({ length: n }, (_, i) => 0.7 + i * beat);
  const hush = slices[n - 1] + 0.3;
  const last = Array.from({ length: LAST_EACH }, (_, i) => hush + (final ? 1.2 + i * 1.1 : 0.4 + i * 0.3));
  const total = last[LAST_EACH - 1] + (final ? 1.3 : 0.4);
  const line = total + (final ? 1 : 0.4);
  return { slices, hush, last, total, line, button: line + 0.8, end: line + 4.5 };
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

/**
 * When a phone sends in what was poked on it, in seconds of the round's clock:
 * twice on the way, in case it dies, and once at the very end. A phone on which
 * nothing is left sends its last report at once. Every report holds all pokes
 * so far, so that a lost one doesn't matter. `at` is the place in the row, and
 * keeps eight phones from talking at the same time.
 */
export const reportTimes = (at: number): number[] => [COUNT_IN + 10 + at * 0.9, COUNT_IN + 20 + at * 0.9, RUN_SECONDS + at * 0.08].map(round2);
