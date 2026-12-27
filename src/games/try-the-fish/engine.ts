/**
 * Try the Fish: who serves whom, what a dish is worth, and how long everything
 * takes. Pure, so that the rules, the phones and the simulations agree. All
 * numbers to tune are in the first part of this file.
 */

import type { PlayerId } from "@/hub/contract";

/* ------------------------------------------------------------------ */
/* Numbers to tune                                                     */
/* ------------------------------------------------------------------ */

/** What a dish turns out to be. */
export type Fate = "old" | "best" | "fine";

/**
 * What a dish pays the two sides. The old fish and the chef's best mirror each
 * other, and that is on purpose: if a table earned more together with one than
 * with the other, two people who simply tell each other the truth all night
 * (or feed each other fish) would beat everybody who plays. The point each for
 * dinner belongs to it: with nothing for dinner such friends win more than
 * their share, and with four people or more every third or fourth evening ends
 * level. See PLANS for the other half of the fairness.
 */
export const PAY: Readonly<Record<Fate, { guest: number; waiter: number }>> = {
  old: { guest: 0, waiter: 3 },
  best: { guest: 3, waiter: 0 },
  fine: { guest: 1, waiter: 1 },
};

/** In the last round, in which everybody does both jobs once more, everything counts this often. */
export const LAST_TIMES = 2;

/**
 * So many different dishes the finger has to have been on before one can be ordered. The one that is ordered counts.
 * So a first touch never orders by itself, not even that of a hand that is only pushing the phone over.
 */
export const LOOKS = 2;
/** From here on a finger has rested on a dish and hasn't only slid across it, in ms. A tap always counts: see stay(). */
export const REST_MS = 300;
/**
 * How long a finger has to stay on a dish to order it. Longer than it takes to
 * point, say "This one?" and look at a face, or the question orders the dish.
 * If such a look takes 1.7 seconds (a guess), a hold of two would do that at
 * every third plate and one of three at every tenth. Watch it on a real evening.
 */
export const HOLD_SECONDS = 3;

/** The waiter reads the kitchen's note. The clock only matters when somebody isn't reading. */
export const SEAT_SECONDS = 7;
export const FIRST_SEAT_SECONDS = 15;
/** The jobs have been swapped for the first time, so everybody is told again. */
export const SECOND_SEAT_SECONDS = 10;
/** All notes read: a breath to arrange the face, and the menus open. */
export const OPEN_SECONDS = 1.2;
/** To talk and to order. With everything at its longest, nine meals of three people take seven minutes; a normal game takes five. */
export const SELL_SECONDS = 24;
export const FIRST_SELL_SECONDS = 36;
/** Once somebody has ordered, nobody makes them wait longer than this. */
export const LAST_ORDERS_SECONDS = 12;
/** Time is up: an order that was on its way still counts, and phones send what the finger was on last. */
export const LATE_SECONDS = 1.5;
/** Everybody has ordered: the lids come down. */
export const LAND_SECONDS = 0.7;
/** The scores before the last round. A reading picture, so the hub gives it twice this and a "Carry on". */
export const BOARD_SECONDS = 7;
/** Who ate and who sold the most. Also a reading picture. */
export const BILL_SECONDS = 9;
/** Too few people left to play while somebody is away: so long the kitchen keeps it warm, once for each time. Long enough for a trip to the restroom with a line. */
export const HOLD_ON_SECONDS = 240;
/** After so many meals in a row in which a phone did nothing, its owner isn't given a table until they are back. */
export const MISSES = 2;
/** With two people there is nobody else to play with, so one meal alone is enough. */
export const MISSES_OF_TWO = 1;

/** When things happen after the lids have come down, in seconds. All phones play this at the same instant. */
export const LIFT = {
  /** The lid trembles from here. */
  shake: 0.3,
  /** It is off. The dish is there, in steam, and says nothing yet. */
  lid: 1.5,
  /** The steam is gone, and it shows what it is: the fish opens an eye, the best one shines, or nothing at all happens. */
  fate: 2.5,
  /** The kitchen's one line about it. */
  reason: 3.3,
  /** The other two dishes say what they were, and where the finger had been. */
  others: 4.7,
  /** The points go to their owners. */
  points: 6,
  end: 8.2,
} as const;

/** How many meals a game has. As many as it takes for everybody to have had the same chances. */
export const MEALS: Readonly<Record<number, number>> = { 2: 8, 3: 9, 4: 8, 5: 8, 6: 7, 7: 7, 8: 7 };
/** The last so many meals are the last round. Three people need three meals until each has been the waiter. */
export const lastMeals = (people: number): number => (people === 3 ? 3 : 2);

/**
 * Who serves whom, meal by meal, by stools from the left. "2>13 5>4": the
 * second is the waiter of the first and the third, and the fifth of the fourth.
 *
 * Found by a search (and checked in the tests): over a game everybody orders
 * and sells the same number of dishes, last round counted double, give or take
 * one. Nobody is served from further away than two stools, with one exception:
 * four people have only two ways to make pairs, and for the second one the two
 * at the ends of a bar have to meet. That is one round, and the waiter walks.
 */
export const PLANS: Readonly<Record<number, readonly string[]>> = {
  2: ["1>2", "2>1", "1>2", "2>1", "1>2", "2>1", "1>2", "2>1"],
  3: ["2>13", "3>12", "1>23", "2>13", "3>12", "1>23", "2>13", "3>12", "1>23"],
  4: ["1>2 4>3", "2>1 3>4", "1>2 4>3", "2>1 3>4", "2>3 4>1", "3>2 1>4", "1>2 4>3", "2>1 3>4"],
  5: ["2>1 4>35", "1>2 5>34", "2>1 3>45", "1>2 4>35", "2>1 5>34", "3>12 4>5", "1>23 5>4", "2>13 4>5"],
  6: ["1>2 3>4 5>6", "2>1 4>3 6>5", "2>13 5>46", "3>12 4>56", "1>23 6>45", "1>2 3>4 5>6", "2>1 4>3 6>5"],
  7: ["1>2 4>35 7>6", "2>13 5>4 6>7", "3>12 4>5 7>6", "1>23 5>4 6>7", "2>1 3>4 7>56", "1>2 4>3 6>57", "2>1 3>4 5>67"],
  8: ["2>1 3>4 6>5 8>7", "1>2 4>35 7>68", "3>12 5>4 6>78", "2>13 4>5 8>67", "1>23 5>46 7>8", "2>1 3>4 6>5 8>7", "1>2 4>3 5>6 7>8"],
};

/* ------------------------------------------------------------------ */
/* Who serves whom                                                     */
/* ------------------------------------------------------------------ */

/** A waiter and one guest, or two. */
export interface Party {
  waiter: PlayerId;
  guests: PlayerId[];
}

/** What somebody has done so far, for a fair seating when the row has changed. A meal in the last round counts twice in `ate` and `served`. */
export interface Turns {
  /** Dishes ordered, and dishes served to others. */
  ate: number;
  served: number;
  /** The job of the last meal, and how often in a row by now. */
  job: "waiter" | "guest" | null;
  run: number;
  /** How many meals with each of the others. */
  met: Record<PlayerId, number>;
}

export const noTurns = (): Turns => ({ ate: 0, served: 0, job: null, run: 0, met: {} });

/** A line of the plan, for these people. */
export function planned(row: readonly PlayerId[], meal: number): Party[] {
  return PLANS[row.length][meal - 1].split(" ").map((t) => {
    const [waiter, guests] = t.split(">");
    return { waiter: row[+waiter - 1], guests: [...guests].map((g) => row[+g - 1]) };
  });
}

/** Every way to cut a row into tables of two and three, by position. */
function cuts(n: number, from = 0): number[][][] {
  if (from === n) return [[]];
  return [2, 3].filter((k) => from + k <= n).flatMap((k) => cuts(n, from + k).map((rest) => [Array.from({ length: k }, (_, i) => from + i), ...rest]));
}

/** Every way to seat these people: all cuts, with everybody at a table as its waiter once. */
export function seatings(row: readonly PlayerId[]): Party[][] {
  const all = cuts(row.length);
  if (row.length === 4) all.push([[1, 2], [0, 3]]);
  return all.flatMap((tables) =>
    tables.reduce<Party[][]>((done, t) => done.flatMap((d) => t.map((w) => [...d, { waiter: row[w], guests: t.filter((x) => x !== w).map((x) => row[x]) }])), [[]]),
  );
}

/**
 * Somebody left, went away or arrived, so the plan is no use any more: the
 * seating that makes up best for what everybody has had until now. `stools` is
 * the whole row, empty stools included, to know how far apart people are.
 */
export function improvised(row: readonly PlayerId[], stools: readonly PlayerId[], turns: Readonly<Record<PlayerId, Turns>>, times: number): Party[] {
  const cost = (parties: readonly Party[]): number => {
    let c = 0;
    const share: number[] = [];
    for (const { waiter, guests } of parties) {
      const w = turns[waiter];
      share.push(w.ate + w.served + times * guests.length);
      c += (w.ate - w.served - times * guests.length) ** 2 + (w.job === "waiter" ? 3 * w.run : 0);
      for (const g of guests) {
        const t = turns[g];
        share.push(t.ate + t.served + times);
        c += (t.ate + times - t.served) ** 2 + (t.job === "guest" && t.run >= 2 ? 1 : 0) + (t.met[waiter] ?? 0);
        c += 1.5 * (Math.abs(stools.indexOf(waiter) - stools.indexOf(g)) - 1);
      }
    }
    const mean = share.reduce((a, b) => a + b, 0) / share.length;
    return c + 3 * share.reduce((a, b) => a + (b - mean) ** 2, 0);
  };
  const all = seatings(row).map((parties) => ({ parties, c: cost(parties) }));
  return all.reduce((a, b) => (b.c < a.c ? b : a)).parties;
}

/** Writes a meal down. `times`: 2 in the last round. */
export function note(turns: Record<PlayerId, Turns>, parties: readonly Party[], times: number): void {
  const job = (id: PlayerId, what: "waiter" | "guest") => {
    const t = turns[id];
    t.run = t.job === what ? t.run + 1 : 1;
    t.job = what;
  };
  for (const { waiter, guests } of parties) {
    turns[waiter].served += times * guests.length;
    job(waiter, "waiter");
    for (const g of guests) {
      turns[g].ate += times;
      job(g, "guest");
      turns[g].met[waiter] = (turns[g].met[waiter] ?? 0) + 1;
      turns[waiter].met[g] = (turns[waiter].met[g] ?? 0) + 1;
    }
  }
}

/** Where somebody sits, seen from me. "far": not beside me at a straight bar, though at a round table they may be. */
export type Where = "left" | "right" | "left2" | "right2" | "far";

export function whereIs(stools: readonly PlayerId[], me: PlayerId, them: PlayerId): Where {
  const d = stools.indexOf(them) - stools.indexOf(me);
  return Math.abs(d) > 2 ? "far" : d === 1 ? "right" : d === -1 ? "left" : d > 0 ? "right2" : "left2";
}

/* ------------------------------------------------------------------ */
/* What was ordered                                                    */
/* ------------------------------------------------------------------ */

/** Which of the three dishes, from the top. */
export type Dish = 0 | 1 | 2;
/** One stay of the finger: on which dish, and for how many ms. */
export type Stay = [dish: Dish, ms: number];

/**
 * What a phone writes down when a finger leaves a dish. Whoever comes down on
 * a dish or goes up from it meant that dish, however quick the tap was. Only
 * `slid`, in from another dish and out to another one, has to last to count.
 */
export const stay = (dish: Dish, ms: number, slid: boolean): Stay => [dish, slid ? ms : Math.max(ms, REST_MS)];

export interface Kitchen {
  old: Dish;
  best: Dish;
}

export const fateOf = (dish: Dish, k: Kitchen): Fate => (dish === k.old ? "old" : dish === k.best ? "best" : "fine");

/** The finger's way without the dishes it only slid across, and with two stays on the same dish made one. The last one is what was ordered and always stays. */
export function walk(path: readonly Stay[]): Stay[] {
  const out: Stay[] = [];
  path.forEach(([dish, ms], i) => {
    if (ms < REST_MS && i < path.length - 1) return;
    const last = out.at(-1);
    if (last?.[0] === dish) last[1] += ms;
    else out.push([dish, ms]);
  });
  return out;
}

/** How many different dishes the finger has rested on. */
export const looksOf = (path: readonly Stay[]): number => new Set(walk(path).map(([d]) => d)).size;

/** What there is to tell about a finger once it is known what was what. */
export interface Trail {
  /** Rested on them at some point (what was ordered included). */
  old: boolean;
  best: boolean;
  /** Was on the dish that was ordered, left it for another, and came back to it. */
  back: boolean;
  /** How long the finger was on each dish altogether, in ms. */
  ms: [number, number, number];
}

export function trailOf(path: readonly Stay[], k: Kitchen): Trail {
  const stays = walk(path);
  const on = (dish: Dish) => stays.some(([d]) => d === dish);
  const ms: [number, number, number] = [0, 0, 0];
  for (const [d, t] of stays) ms[d] += t;
  const order = stays.at(-1)?.[0];
  return { old: on(k.old), best: on(k.best), back: stays.slice(0, -1).some(([d]) => d === order), ms };
}
