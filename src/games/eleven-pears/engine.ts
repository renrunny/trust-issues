/**
 * Who shouts at whom, what a plate is worth, and when the TV lifts which lid.
 * Pure, so that the rules, the TV, the phones and the simulations agree.
 *
 * The words of this game: everybody is a GUEST (says an order) and a WAITER
 * (hears one) at the same moment. A TICKET is one order together with the four
 * plates its waiter has to choose from. A HELPING is one go at shouting it, and
 * a CALL is that go on the clock: usually everybody at once, sometimes in TURNS.
 */

import { randInt, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { AmountId, DishId, Lips, NumberTwins, Twins } from "./content";

export type Mode = "whisper" | "shout" | "opera" | "lips";
export type Helping = 1 | 2;

interface Plan {
  /** From 0. Two orders in each. */
  course: number;
  mode: Mode;
  /** Which kind of twins everybody gets, so that nobody has a harder plate than the others. */
  dish: Lips;
  number: Lips;
  /** Everybody has the same four plates to choose from. */
  special?: true;
  times: 1 | 2 | 3;
}

/**
 * The whole evening. In each course the first order can be read on the lips,
 * and the second is where the lips let you down. In the shout that is the
 * house special, halfway through. The very last one is worth the most and has
 * no second helping, so that it is one silent moment and not two.
 */
export const PLANS: readonly Plan[] = [
  { course: 0, mode: "whisper", dish: "tell", number: "tell", times: 1 },
  { course: 0, mode: "whisper", dish: "same", number: "tell", times: 1 },
  { course: 1, mode: "shout", dish: "tell", number: "same", times: 1 },
  { course: 1, mode: "shout", dish: "same", number: "tell", special: true, times: 1 },
  { course: 2, mode: "opera", dish: "tell", number: "same", times: 1 },
  { course: 2, mode: "opera", dish: "same", number: "tell", times: 1 },
  { course: 3, mode: "lips", dish: "tell", number: "tell", times: 2 },
  { course: 3, mode: "lips", dish: "same", number: "tell", times: 3 },
];

export const ORDERS = PLANS.length;
export const planOf = (n: number): Plan => PLANS[Math.min(ORDERS, Math.max(1, n)) - 1];
export const opensCourse = (n: number): boolean => n === 1 || planOf(n).course !== planOf(n - 1).course;
/** The last order gets one go and no second helping. */
export const hasSecond = (n: number): boolean => n < ORDERS;

/* ------------------------------------------------------------------ */
/* The ring                                                            */
/* ------------------------------------------------------------------ */

/** In a ring everybody orders from the next one, and the last from the first. */
export const waiterOf = (ring: readonly PlayerId[], guest: PlayerId): PlayerId => ring[(ring.indexOf(guest) + 1) % ring.length];
export const guestOf = (ring: readonly PlayerId[], waiter: PlayerId): PlayerId => ring[(ring.indexOf(waiter) + ring.length - 1) % ring.length];

/**
 * One ring through everybody, in which people order from those they have
 * ordered from least so far. The cheapest round trip, worked out exactly: ten
 * people are only 512 subsets.
 */
export function dealRing(ids: readonly PlayerId[], past: readonly (readonly PlayerId[])[], rng: Rng): PlayerId[] {
  const at = shuffle(ids, rng);
  const n = at.length;
  if (n < 3) return at;
  const cost = at.map((a) => at.map((b) => past.filter((r) => r.includes(a) && r.length > 1 && waiterOf(r, a) === b).length ** 2));

  // best[seen][last]: the cheapest way from person 0 through everybody in `seen` (persons 1..n-1) to `last`.
  const full = 2 ** (n - 1);
  const best = Array.from({ length: full }, () => new Array<number>(n).fill(Infinity));
  const from = Array.from({ length: full }, () => new Array<number>(n).fill(0));
  for (let v = 1; v < n; v++) best[1 << (v - 1)][v] = cost[0][v];
  for (let seen = 1; seen < full; seen++) {
    for (let last = 1; last < n; last++) {
      if (best[seen][last] === Infinity) continue;
      for (let next = 1; next < n; next++) {
        const bit = 1 << (next - 1);
        if (seen & bit) continue;
        const c = best[seen][last] + cost[last][next];
        if (c < best[seen | bit][next]) {
          best[seen | bit][next] = c;
          from[seen | bit][next] = last;
        }
      }
    }
  }
  let last = 1;
  for (let v = 2; v < n; v++) if (best[full - 1][v] + cost[v][0] < best[full - 1][last] + cost[last][0]) last = v;
  const ring: number[] = [];
  for (let seen = full - 1; seen > 0; ) {
    ring.unshift(last);
    const before = from[seen][last];
    seen &= ~(1 << (last - 1));
    last = before;
  }
  return [0, ...ring].map((i) => at[i]);
}

/* ------------------------------------------------------------------ */
/* Tickets                                                             */
/* ------------------------------------------------------------------ */

/** The four plates are the four combinations: plate i is nums[i % 2] of dishes[i >> 1]. */
export interface Ticket {
  nums: readonly [AmountId, AmountId];
  dishes: readonly [DishId, DishId];
  /** Which of the four was ordered. The one secret of this game. */
  is: number;
}

export interface Food {
  number: AmountId;
  dish: DishId;
}

export const plateOf = (t: Pick<Ticket, "nums" | "dishes">, i: number): Food => ({ number: t.nums[i % 2], dish: t.dishes[i >> 1] });

/**
 * Which guests share a menu, by their place in the ring. Two or three people
 * share each, so that while Gran is saying BEARS somebody else is saying PEARS;
 * at four that is the very person you are shouting at. They are always two
 * places apart, so they still cross each other when the table speaks in turns.
 * A guest never shares with their own waiter, which leaves the last person at
 * an odd table with a menu of their own.
 */
export function menuGroups(n: number): number[] {
  if (n < 4) return Array.from({ length: n }, (_, i) => i);
  const fours = Math.floor(n / 4);
  return Array.from({ length: n }, (_, i) => (n % 2 && i === n - 1 ? 2 * fours : 2 * Math.min(Math.floor(i / 4), fours - 1) + (i % 2)));
}

/** How many different menus an order takes. */
export const menusFor = (n: number, special: boolean): number => (special ? 1 : Math.max(0, ...menuGroups(n)) + 1);

/** Every order is one of its four plates by pure chance, whatever the others got: nothing to work out, only to hear. */
export function writeTickets(ring: readonly PlayerId[], special: boolean, dishes: readonly Twins[], numbers: readonly NumberTwins[], rng: Rng): Record<PlayerId, Ticket> {
  const groups = special ? ring.map(() => 0) : menuGroups(ring.length);
  const flip = <T,>(pair: readonly [T, T]): readonly [T, T] => (rng() < 0.5 ? pair : [pair[1], pair[0]]);
  return Object.fromEntries(
    ring.map((guest, i) => [guest, { nums: flip(numbers[groups[i] % numbers.length].pair), dishes: flip(dishes[groups[i] % dishes.length].pair), is: randInt(rng, 4) }]),
  );
}

/* ------------------------------------------------------------------ */
/* Who speaks when                                                     */
/* ------------------------------------------------------------------ */

/**
 * together: everybody on the same beat. This is the game.
 * halves: every other person in the ring first, then the rest. For a table that can't hear a thing.
 * lips: the same, and at an odd table the last person gets a turn of their own.
 *   Nobody can speak to one person and watch another one's mouth.
 */
type Split = "together" | "halves" | "lips";

/** The people of `speakers` (everybody, or in a second helping whoever is needed) in the order in which they speak. */
export function takeTurns(ring: readonly PlayerId[], speakers: readonly PlayerId[], split: Split): PlayerId[][] {
  const turn = (i: number) => (split === "together" ? 0 : split === "lips" && ring.length % 2 && i === ring.length - 1 ? 2 : i % 2);
  return [0, 1, 2].map((k) => ring.filter((id, i) => speakers.includes(id) && turn(i) === k)).filter((t) => t.length > 0);
}

/** Who has nothing to say and nobody to listen to. Only in a second helping, unless somebody left. */
export function fansOf(ring: readonly PlayerId[], turns: readonly (readonly PlayerId[])[]): PlayerId[] {
  const speakers = turns.flat();
  return ring.filter((id) => !speakers.includes(id) && !speakers.includes(guestOf(ring, id)));
}

/** How an order went: plates that came out perfect at the first go, of how many. */
export interface Heard {
  right: number;
  plates: number;
}

/** Below this share of perfect plates in two orders, people would do better tapping with their eyes shut. */
const LOST = 1 / 4;
/** And from here on they are fine again. */
const FOUND = 1 / 2;

/** Whether the table needs to speak in halves for a while. `was` holds in between. */
export function needsHalves(was: boolean, heard: readonly Heard[]): boolean {
  const two = heard.slice(-2);
  const plates = two.reduce((sum, h) => sum + h.plates, 0);
  if (two.length < 2 || !plates) return was;
  const share = two.reduce((sum, h) => sum + h.right, 0) / plates;
  return share < LOST ? true : share >= FOUND ? false : was;
}

/** With fewer people than this, everybody at once is never too much. */
const HALVES_FROM = 4;

/** The house special stays one great noise whatever happens: nobody is meant to hear much of it. */
export function splitOf(n: number, people: number, hard: boolean): Split {
  const { mode, special } = planOf(n);
  if (mode === "lips") return "lips";
  return hard && !special && people >= HALVES_FROM ? "halves" : "together";
}

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

export type Match = "both" | "number" | "dish" | "none";

export function matchOf(ticket: Pick<Ticket, "is">, plate: number): Match {
  const number = plate % 2 === ticket.is % 2;
  const dish = plate >> 1 === ticket.is >> 1;
  return number && dish ? "both" : number ? "number" : dish ? "dish" : "none";
}

/** A perfect plate on the first and on the second helping. */
export const PERFECT: Record<Helping, number> = { 1: 3, 2: 2 };
export const HALF = 1;

/**
 * What a plate is worth, to the guest and to the waiter alike. The same for
 * both, on purpose: mumbling costs you exactly what it costs the other one,
 * so it never helps, not even against whoever is in the lead.
 */
export const worth = (m: Match, helping: Helping, times: number): number => (m === "both" ? PERFECT[helping] : m === "none" ? 0 : HALF) * times;

export interface Served {
  plate: number;
  helping: Helping;
}

export interface Plate {
  guest: PlayerId;
  waiter: PlayerId;
  ordered: Food;
  /** Null if the waiter never brought anything. */
  served: Food | null;
  match: Match;
  /** For the waiter. The guest gets the same, unless their own phone never did a thing. */
  points: number;
}

/** How wrong a plate is. The wrong dish is funnier than the wrong number, and a different meal beats both. */
export const wrongness = (m: Match): number => ({ both: 0, dish: 1, number: 2, none: 3 })[m];

/** One thing that happens in the show. `plates` are positions in Result.plates. */
export interface Beat {
  /**
   * full: every plate in the room is perfect.
   * right: the perfect ones, all lids at once.
   * empty: nothing under the lid.
   * small: wrong, but there are too many to give each its moment.
   * wrong: one plate, alone, large. The funniest ones come last.
   */
  kind: "full" | "right" | "empty" | "small" | "wrong";
  plates: number[];
}

export interface Result {
  plates: Plate[];
  beats: Beat[];
  points: Record<PlayerId, number>;
  /** Never tapped anything, so nobody pays them for their voice either. */
  silent: PlayerId[];
}

/** So many wrong plates get the TV to themselves. */
const FEATURED = (n: number) => (n <= 4 ? 4 : 3);

/**
 * Works out an order, once, when the last lid is on. `asked` are the people who
 * tapped "hear it again" at some point: if they then ran out of time, they have
 * no plate, but they did take part, so their own order is still paid for.
 */
export function settle(
  ring: readonly PlayerId[],
  tickets: Readonly<Record<PlayerId, Ticket>>,
  served: Readonly<Record<PlayerId, Served>>,
  asked: readonly PlayerId[],
  times: number,
  rng: Rng,
): Result {
  const took = (id: PlayerId) => served[id] !== undefined || asked.includes(id);
  const plates = ring.map((guest): Plate => {
    const waiter = waiterOf(ring, guest);
    const t = tickets[guest];
    const s = served[waiter];
    const match = s ? matchOf(t, s.plate) : "none";
    return { guest, waiter, ordered: plateOf(t, t.is), served: s ? plateOf(t, s.plate) : null, match, points: s ? worth(match, s.helping, times) : 0 };
  });

  const points: Record<PlayerId, number> = Object.fromEntries(ring.map((id) => [id, 0]));
  for (const p of plates) {
    points[p.waiter] += p.points;
    if (took(p.guest)) points[p.guest] += p.points;
  }

  const which = (ok: (p: Plate) => boolean) => shuffle(plates.map((_, i) => i).filter((i) => ok(plates[i])), rng);
  const right = which((p) => p.match === "both");
  const empty = which((p) => p.served === null);
  const wrong = which((p) => p.served !== null && p.match !== "both").sort((a, b) => wrongness(plates[a].match) - wrongness(plates[b].match));
  const small = wrong.splice(0, Math.max(0, wrong.length - FEATURED(ring.length)));

  const beats: Beat[] = [];
  if (right.length && right.length === plates.length) beats.push({ kind: "full", plates: right });
  else if (right.length) beats.push({ kind: "right", plates: right });
  if (empty.length) beats.push({ kind: "empty", plates: empty });
  if (small.length) beats.push({ kind: "small", plates: small });
  beats.push(...wrong.map((i): Beat => ({ kind: "wrong", plates: [i] })));
  return { plates, beats, points, silent: ring.filter((id) => !took(id)) };
}

/* ------------------------------------------------------------------ */
/* Time. The TV plays by the same numbers as the rules' clocks.        */
/* ------------------------------------------------------------------ */

/** Between two drum beats, in seconds. */
export const BEAT = 0.75;

/** The card that opens a course. Before the first one, three lines say what this is about. */
interface CourseTimes {
  lines: number[];
  card: number;
  end: number;
}

export function courseTimes(n: number): CourseTimes {
  // When a game begins, the hub covers the table with a picture of the box for two seconds.
  return n === 1 ? { lines: [2.2, 5.5, 8.8], card: 11.8, end: 15.8 } : { lines: [], card: 0.2, end: 4.4 };
}

/** One helping: read, drum, drum, drum, everybody speaks, and that's that. In turns, one more drum calls in the next ones. */
interface CallTimes {
  /** Every beat of the drum: three before the first turn, one before each of the others. Phones hide the order at the first. */
  drums: number[];
  /** When each turn speaks, and when its time is over. Usually there is only one. */
  turns: { say: number; hush: number }[];
  /** The fourth beat: the first words. */
  say: number;
  /** The last words are over. After this nothing counts and nothing is heard. */
  hush: number;
  end: number;
}

/** How long two words take: up to six syllables, and people shout more slowly than they talk. Too short to say it twice. */
const AIR: Record<Mode, number> = { whisper: 1.8, shout: 1.8, opera: 3, lips: 2.1 };
/** Beats from one turn to the next: the words, and a drum of their own for the others to come in on. */
const APART: Record<Mode, number> = { whisper: 4, shout: 4, opera: 5, lips: 4 };

export function callTimes(n: number, helping: Helping, turns = 1): CallTimes {
  const { mode, special } = planOf(n);
  const read = helping === 2 ? 2.4 : n === 1 ? 7 : n === 2 || special ? 5.5 : 4.5;
  const first = read + 3 * BEAT;
  const says = Array.from({ length: Math.max(1, turns) }, (_, k) => first + k * APART[mode] * BEAT);
  const hush = says[says.length - 1] + AIR[mode];
  return {
    drums: [read, read + BEAT, read + 2 * BEAT, ...says.slice(1).map((say) => say - BEAT)],
    turns: says.map((say) => ({ say, hush: say + AIR[mode] })),
    say: first,
    hush,
    end: hush + 0.7,
  };
}

/** A Skip this soon after a picture has come up was meant for the one before. Nobody has read an order or found a plate by then, and no lid is up. */
export const EARLY = { call: 1.5, pick: 1, show: 0.9 } as const;

/** Everybody has answered: long enough to correct a slip of the thumb. */
export const SETTLE_SECONDS = 1.5;
export const LOCK_SECONDS = 1;
export const pickSeconds = (n: number, helping: Helping): number => (helping === 2 ? 7 : n === 1 ? 11 : 8);

/** From the start of a "wrong" beat: first the order is read out, then the lid goes up. */
export const LID = 1;
/** Before the last lid of all, the hand lies on the knob for a moment longer, and nothing plays. */
const HOLD = 0.6;
/** Lids that go up together don't wait for anybody. */
const TOGETHER = 0.3;
const SHOW_START = 0.6;
/** The last wrong plate stays, with a word from the kitchen. */
const NOTE = 1.5;
/** Long enough to say "I SAID SEVENTEEN" to somebody's face before the phones want something again. */
const POINTS_SECONDS = 2.6;

const LENGTH: Record<Beat["kind"], (n: number) => number> = {
  full: () => 3,
  right: () => 1.7,
  empty: () => 1.6,
  small: () => 2,
  // The lid, a second of nothing, the slow turn of a head, and the look at the end of it.
  wrong: (n) => (n <= 2 ? 3.4 : 3.1),
};

interface ShowTimes {
  /** When each beat begins. */
  at: number[];
  /** When its lids go up. */
  lids: number[];
  /** When the kitchen's remark appears under the last wrong plate. Null if there is none. */
  note: number | null;
  points: number;
  end: number;
}

export function showTimes(beats: readonly Pick<Beat, "kind">[]): ShowTimes {
  const round = (x: number) => Math.round(x * 100) / 100;
  let t = SHOW_START;
  const lids: number[] = [];
  const at = beats.map((b, i) => {
    const now = round(t);
    const hold = b.kind === "wrong" && i === beats.length - 1 ? HOLD : 0;
    lids.push(round(t + hold + (b.kind === "wrong" ? LID : TOGETHER)));
    t += hold + LENGTH[b.kind](beats.filter((x) => x.kind === b.kind).length);
    return now;
  });
  const note = beats.at(-1)?.kind === "wrong" ? round(t - 0.4) : null;
  const points = round(note === null ? t : t + NOTE);
  return { at, lids, note, points, end: round(points + POINTS_SECONDS) };
}
