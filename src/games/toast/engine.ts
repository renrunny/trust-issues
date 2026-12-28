/**
 * Who pops up where, for how long, and what a poke is worth. Pure, so that the
 * rules, the phones and the simulations agree. The numbers to tune are at the
 * top, and tests/games/toast.test.ts plays a few hundred rounds with them.
 *
 * Words used here: a "runaway" is one of the players' own characters on its
 * way through a toaster. Its "owner" is the player it belongs to. The "phone"
 * it pops up on is the phone of the player with that id, usually somebody else.
 */

import { pickOne, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Scores } from "@/party/rules";

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

export const ROUNDS = 3;
export type Times = 1 | 2;
/** The last round counts double. Nobody has to work that out, because it is what the runaways show: 4, 6, 8, 10. */
export const timesOf = (round: number): Times => (round < ROUNDS ? 1 : 2);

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
const HOT_SECONDS = 1;

/**
 * How long runaways stay once they show a number, as shares of all of them.
 * Dealt like cards, so that over a round luck is the same for everybody. Nobody
 * loses a 2 to it. One in five is gone before the 4, three in five before the 5.
 * Not longer: poking somebody else's pays them 2, and leaving it alone has to be
 * about as good. While its owner is busy with another one it brings in 2.2 on
 * average. With stays of nearly 5 seconds it was over 3, since every owner got
 * around to it in the end, and there was no reason to leave anything alone.
 */
const STAYS: readonly { share: number; from: number; to: number }[] = [
  { share: 0.2, from: 1.3, to: 2 },
  { share: 0.4, from: 2.2, to: 3 },
  { share: 0.4, from: 3.2, to: 4 },
];

/** So many of yours are out at a time: one in round one, and from then on two, never both on one phone. You have one hand. */
export const AT_ONCE: readonly number[] = [1, 2, 2];
/** So often in a round, and then come the last ones. */
export const WAVES = 5;
/** Runaways per player in a round, the last ones included. */
export const eachOf = (round: number): number => AT_ONCE[Math.min(round, ROUNDS) - 1] * (WAVES + 1);

/**
 * The very first one of the game is the lesson: one each, all on somebody
 * else's phone, all in the same instant, and nothing else until they are gone.
 * They stay long enough to be seen climbing to 5, and leave together. Every
 * phone gets exactly one, so that everybody has a stranger in front of them and
 * their own next door.
 */
const FIRST_STAY = 4;
/** And then a moment to say "wait, what?" */
export const FIRST_BREATH = 0.7;

/** The last ones: every toaster goes quiet, and then everybody's pop up in the same instant. Seconds after the count-in. */
export const LAST_AT = 30;
/** Nothing is out for this long before them: half a second of silence in the dark, and then the stampede. */
export const QUIET_SECONDS = 1.6;
/** They stay hot for longer: long enough for every hand along the bar to be in the air. */
export const LAST_HOT_SECONDS = 2;
/** Once they show a number. They all leave together, too: before the 4 one time in eight, before the 5 every other time. */
const LAST_STAY = { from: 1.7, to: 4.1 } as const;

/** After the last thing has happened on a phone, the picture stays for this long before the phone says that it is done. With RACKS_UP that is the laugh. */
export const HOLD_SECONDS = 0.7;
/** The whole live stretch, in seconds of its clock. */
export const RUN_SECONDS = COUNT_IN + LAST_AT + LAST_HOT_SECONDS + LAST_STAY.to + HOLD_SECONDS + 0.8;

/** Slots on one phone: two across and three down, counted like words on a page. */
export const SPOTS = 6;
/** Not more than this many on one phone at a time. */
export const CROWD = 4;
/** Of a player's runaways, about this many turn up on the player's own phone. With two people it is half, as soon as there are two at a time. */
const AT_HOME = 0.2;

/** Before it pops up, a runaway dashes from its owner's phone to where it is going. This is how you know which way to reach. */
export const DASH_SECONDS = 0.9;
/** And before that it gets up on its owner's plate and crouches. */
export const CROUCH_SECONDS = 0.2;
/**
 * Between two waves of one player. Yours never set off before the ones before
 * them have left: an owner who saw them go would know that it is high time.
 */
const GAP_SECONDS = DASH_SECONDS + CROUCH_SECONDS + 0.2;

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
  /** It walks off for nothing. Never show this, not even in a hint. */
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
  const twins = AT_ONCE[Math.min(round, ROUNDS) - 1];
  const lesson = round === 1;
  const room = LAST_AT - QUIET_SECONDS;

  /** Where everybody's first one goes: nobody's stays at home, and no two meet. */
  const lessonOn = (): PlayerId[] => {
    const on: PlayerId[] = [];
    for (const owner of row) {
      const can = reachOf(row, owner).filter((id) => id !== owner && !on.includes(id));
      if (!can.length) return lessonOn();
      on.push(pickOne(can, rng));
    }
    return on;
  };
  const first = lesson ? lessonOn() : [];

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
        (home ? (last || born === COUNT_IN ? 5 : count(phone) >= AT_HOME * (yours.length + 1) ? 3 : 0.5) : count(phone) / (yours.length + 1)) +
        busy * 2.5 +
        rng() * 1.2
      );
    };
    const phone =
      lesson && born === COUNT_IN
        ? first[row.indexOf(owner)]
        : reachOf(row, owner)
            .map((id) => ({ id, cost: cost(id) }))
            .sort((a, b) => a.cost - b.cost)[0].id;
    const taken = out.filter((r) => r.phone === phone && r.leaves + 0.5 > born && r.born < leaves + 0.5).map((r) => r.spot);
    const spots = shuffle(Array.from({ length: SPOTS }, (_, i) => i), rng);
    const spot = spots.find((s) => !taken.includes(s)) ?? spots[0];
    out.push({ n: 0, owner, phone, spot, born: round2(born), open: round2(open), leaves: round2(leaves), times: timesOf(round), ...(last ? { last: true as const } : {}) });
  };

  /** One player's waves: how long each of them stays, and when. */
  const wavesOf = (): { born: number; stays: number[] }[] => {
    const stays = lesson ? [FIRST_STAY, ...dealStays((WAVES - 1) * twins, rng)] : dealStays(WAVES * twins, rng);
    const waves = Array.from({ length: WAVES }, (_, i) => stays.slice(i * twins, (i + 1) * twins));
    const breath = lesson ? FIRST_BREATH : 0;
    const needs = waves.reduce((sum, w) => sum + HOT_SECONDS + Math.max(...w), breath + (WAVES - 1) * GAP_SECONDS);
    // Hardly ever: too many long ones to fit.
    if (needs > room) return wavesOf();
    // The seconds left over go between the waves, unevenly, so that nobody can count along.
    const shares = waves.map(() => 0.3 + rng());
    const second = (room - needs) / shares.reduce((a, b) => a + b, 0);
    let at = COUNT_IN;
    return waves.map((w, i) => {
      const born = at;
      at += HOT_SECONDS + Math.max(...w) + GAP_SECONDS + shares[i] * second + (i ? 0 : breath);
      return { born, stays: w };
    });
  };

  const births = row.flatMap((owner) => wavesOf().flatMap((w) => w.stays.map((stay) => ({ owner, stay, born: w.born }))));
  births.sort((a, b) => a.born - b.born);
  for (const b of births) add(b.owner, b.born, HOT_SECONDS, b.stay, false);

  const stay = LAST_STAY.from + rng() * (LAST_STAY.to - LAST_STAY.from);
  for (let i = 0; i < twins; i++) for (const owner of shuffle(row, rng)) add(owner, COUNT_IN + LAST_AT, LAST_HOT_SECONDS, stay, true);
  return out.map((r, n) => ({ ...r, n }));
}

/** One practice runaway comes this long after the other. */
export const WARM_UP_SECONDS = 7;
/**
 * While the others are still putting their phones down: your own character, on
 * your own phone, to find out what it does. The k-th, in seconds since you put
 * yours down. It counts for nothing, and nobody is told about it. It stays out
 * of the top toaster, because the words hang there.
 */
export function warmUp(me: PlayerId, k: number): Runaway {
  const born = 0.5 + k * WARM_UP_SECONDS;
  return { n: -1 - k, owner: me, phone: me, spot: [2, 5, 3, 4][k % 4], born, open: born + HOT_SECONDS, leaves: born + HOT_SECONDS + FIRST_STAY, times: 1 };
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
  /** The number it showed in the end: when it was poked, or when it walked off. */
  shown: number;
  /** What its numbers were multiplied by. */
  times: Times;
  last?: true;
  /** It paid nothing because the phone it was on went quiet before it had left. Somebody may have poked it, but nobody will ever know. */
  lost?: true;
}

export interface Tally {
  round: number;
  /** Who played this round, left to right. */
  row: PlayerId[];
  /** Everybody's runaways, in the order they popped up, the last ones at the end. All equally long, except after a round that was cut short or that somebody left. */
  racks: Record<PlayerId, Paid[]>;
  /** The round was stopped halfway. Whatever was still out, or hadn't come yet, isn't on the racks. */
  cut: boolean;
  /** What the round was worth to them. */
  won: Scores;
  /** The standings before it and after it, for everybody at the table. */
  before: Scores;
  after: Scores;
}

/** A phone that has sent its last report has been heard up to here, which is later than anything. */
export const HEARD_ALL = 999;

/**
 * `pokes`: when each runaway was poked, by its number in the plan. `heard`: up
 * to which second each phone has told us what was poked on it. `end`: the
 * second at which the round was over. `gone`: those who have left the room.
 * Their runaways vanished, and count as neither here nor there.
 */
export function tallyUp(args: { all: readonly Runaway[]; row: readonly PlayerId[]; round: number; pokes: Readonly<Record<string, number>>; heard: Readonly<Record<PlayerId, number>>; end: number; gone?: readonly PlayerId[]; scores: Readonly<Scores> }): Tally {
  const { all, row, round, pokes, heard, end, gone = [], scores } = args;
  const open = (r: Runaway) => pokes[r.n] === undefined && (r.leaves > end || gone.includes(r.owner));
  const racks = Object.fromEntries(
    row.map((id) => [
      id,
      all
        .filter((r) => r.owner === id && !open(r))
        .map((r): Paid => {
          const at = pokes[r.n];
          const paid = at === undefined ? 0 : numberAt(r, at);
          return { phone: r.phone, paid, shown: paid || lastNumber(r), times: r.times, ...(r.last ? { last: true as const } : {}), ...(paid || (heard[r.phone] ?? 0) >= r.leaves ? {} : { lost: true as const }) };
        }),
    ]),
  );
  const won = Object.fromEntries(row.map((id) => [id, racks[id].reduce((sum, p) => sum + p.paid, 0)]));
  const cut = all.some((r) => open(r) && !gone.includes(r.owner));
  return { round, row: [...row], racks, cut, won, before: { ...scores }, after: Object.fromEntries(Object.entries(scores).map(([id, n]) => [id, n + (won[id] ?? 0)])) };
}

/** Whoever has the most points, unless that is everybody. The crowns on the racks. */
export function leaders(scores: Readonly<Scores>, row: readonly PlayerId[]): PlayerId[] {
  const best = Math.max(...row.map((id) => scores[id] ?? 0));
  const top = row.filter((id) => (scores[id] ?? 0) === best);
  return best > 0 && top.length < row.length ? top : [];
}

/* ------------------------------------------------------------------ */
/* The show after a round                                              */
/* ------------------------------------------------------------------ */

/** The racks have slid in. By then nearly every phone has heard of them, so that it is the same second for all. */
export const RACKS_UP = 1.1;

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
  const twins = AT_ONCE[Math.min(round, ROUNDS) - 1];
  const n = twins * WAVES;
  const beat = final ? 0.24 : 0.12;
  const slices = Array.from({ length: n }, (_, i) => RACKS_UP + 0.2 + i * beat);
  const hush = slices[n - 1] + 0.3;
  const last = Array.from({ length: twins }, (_, i) => hush + (final ? 1.2 + i * 1.1 : 0.4 + i * 0.3));
  const total = last[twins - 1] + (final ? 1.3 : 0.4);
  const line = total + (final ? 1 : 0.4);
  return { slices, hush, last, total, line, button: line + 0.8, end: line + 4.5 };
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

/**
 * When a phone sends in what was poked on it, in seconds of the round's clock:
 * twice on the way, in case it dies, and once after the last ones have left
 * and people have seen it. A phone on which everything has been poked sends its
 * last report HOLD_SECONDS after that and doesn't wait. Every report holds all
 * pokes so far, so that a lost one doesn't matter. `at` is the place in the
 * row, and keeps eight phones from talking at the same time.
 */
export const reportTimes = (all: readonly Runaway[], at: number): number[] => [COUNT_IN + 10 + at * 0.9, COUNT_IN + 20 + at * 0.9, Math.max(...all.map((r) => r.leaves)) + HOLD_SECONDS + at * 0.1].map(round2);
/** When the last ones leave, for a phone that has none of them and only knows when to report. */
export const lastLeave = (reports: readonly number[], at: number): number => round2(reports[2] - HOLD_SECONDS - at * 0.1);
