/**
 * Try the Fish. Everybody sits at a table of two (or three): one is the waiter
 * and the others are guests. Of the three dishes on the menu one is the old
 * fish and one is the chef's best, and only the waiter knows which. The guest's
 * phone lies on the bar between them, so the waiter sees where the finger goes,
 * and the guest sees what that does to the waiter's face.
 *
 * A meal goes: seat, sell, lock, lift. "sell" and "lock" share one step(): once
 * time is up, orders that were on their way still count, and a phone whose
 * finger was on something sends that. All tables eat at the same time.
 *
 * What a finger touches stays on its own phone until it has ordered, and what
 * was ordered goes to nobody before the lids lift. The waiter has seen it
 * anyway. The screens say that somebody has read the note or has ordered, and
 * no more. The note itself goes to its waiter only.
 */

import { z } from "zod";
import { pickOne, randInt, shuffle } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table, type TableInfo } from "@/hub/contract";
import { names, pay, standings, zeros, type Scores } from "@/party/rules";
import {
  BILL_SECONDS,
  BOARD_SECONDS,
  fateOf,
  FIRST_SEAT_SECONDS,
  FIRST_SELL_SECONDS,
  HOLD_ON_SECONDS,
  improvised,
  LAND_SECONDS,
  LAST_ORDERS_SECONDS,
  LAST_TIMES,
  lastMeals,
  LATE_SECONDS,
  LIFT,
  LOOKS,
  looksOf,
  MEALS,
  MISSES,
  MISSES_OF_TWO,
  note,
  noTurns,
  OPEN_SECONDS,
  PAY,
  planned,
  SEAT_SECONDS,
  SECOND_SEAT_SECONDS,
  SELL_SECONDS,
  trailOf,
  walk,
  whereIs,
  type Dish,
  type Fate,
  type Kitchen,
  type Party,
  type Stay,
  type Trail,
  type Turns,
  type Where,
} from "./engine";
import { FINE, item, ITEMS, QUESTIONS, type Kind } from "./menu";
import { billOf, type Bill, type How, type Tally } from "./told";

/** A table for one meal. */
interface Setting extends Party, Kitchen {
  /** Ids of the three dishes, from the top. */
  menu: string[];
  ask: string;
  /** The same people sat together at the last meal, so that they only swap jobs. */
  again: boolean;
}

/** What one guest gets, worked out once when the lids come down. */
export interface Plate {
  guest: PlayerId;
  waiter: PlayerId;
  dish: Dish;
  fate: Fate;
  how: How;
  /** The kitchen's one line about it. */
  line: string;
  trail: Trail;
  /** The waiter never read the note and gets nothing for this. */
  unread: boolean;
  pays: { guest: number; waiter: number };
}

export interface State {
  phase: "seat" | "sell" | "lock" | "lift" | "board" | "hold" | "bill" | "over";
  /** From 1. */
  meal: number;
  meals: number;
  /** So many of them are the last round. */
  last: number;
  /** The row that the seating plan was made for, or null once somebody has left, gone away or arrived. */
  row: PlayerId[] | null;
  tables: Setting[];
  /** Seat: all the notes are read, and the menus are about to open. */
  open: boolean;
  /** Sell: somebody has ordered, and the clock has been shortened for the rest. */
  hurried: boolean;
  /** Sell: somebody pressed Skip. Whoever hasn't ordered gets nothing, and nobody earns anything by it. */
  cut: boolean;
  /** Waiters who have read their note. */
  read: PlayerId[];
  orders: Record<PlayerId, { path: Stay[]; late: boolean }>;
  plates: Plate[];
  /** Meals in a row in which a phone did nothing. */
  missed: Record<PlayerId, number>;
  gone: PlayerId[];
  turns: Record<PlayerId, Turns>;
  tally: Record<PlayerId, Tally>;
  scores: Scores;
  /** Still to come, and what has been used goes to the end: menus of three, questions by round, lines for dishes that are neither. */
  menus: string[][];
  asks: string[][];
  fine: string[];
}

export type Move =
  /** The waiter has had a look at the note. */
  | { type: "read" }
  /** Where the finger was, in order: the last one is the order. `late`: time ran out, and this is what it was on last. */
  | { type: "order"; path: [number, number][]; late?: boolean }
  /** Somebody who hadn't touched their phone for a while is back. */
  | { type: "back" };

export interface View {
  phase: State["phase"];
  meal: number;
  meals: number;
  /** This is the last round, and everything counts `times`. */
  last: boolean;
  times: number;
  /** Who sits with whom, and what is on their menu. */
  tables: { waiter: PlayerId; guests: PlayerId[]; again: boolean; menu: { id: string; name: string; kind: Kind }[]; ask: string }[];
  /** Seat: the menus open in a moment. */
  open: boolean;
  /** Waiters who have read their note, and guests who have ordered. */
  read: PlayerId[];
  ordered: PlayerId[];
  /** Hasn't touched their phone for two meals (with two people: for one), and gets no table until they do. */
  away: PlayerId[];
  scores: Scores;
  /** On my own phone. */
  mine?: {
    /** Null: no table for this meal, because I was away or have only just arrived. */
    job: "waiter" | "guest" | null;
    /** Mine, in `tables`. */
    table: number | null;
    /** Where the others at my table are, as I see it. */
    where: Record<PlayerId, Where>;
    away: boolean;
    /** Only for a waiter, and only to be shown while a thumb is on it. */
    note: Kitchen | null;
    /** Only for a guest. */
    order: Dish | null;
  };
  /** Once the lids lift. */
  show: { plates: Plate[]; kitchens: Kitchen[] } | null;
  bill: (Bill & { tally: Record<PlayerId, Tally> }) | null;
}

const isLast = (s: State, meal = s.meal) => meal > s.meals - s.last;
const timesOf = (s: State) => (isLast(s) ? LAST_TIMES : 1);
/** So many meals somebody may miss before nobody waits for them any more. */
const patience = (s: State) => (Object.keys(s.scores).filter((id) => !s.gone.includes(id)).length > 2 ? MISSES : MISSES_OF_TWO);
const isAway = (s: State, id: PlayerId) => !s.gone.includes(id) && (s.missed[id] ?? 0) >= patience(s);
/** Everybody who has not left, in the order they sit. */
const inRoom = (s: State, seats: readonly Seat[]) => seats.map((x) => x.id).filter((id) => !s.gone.includes(id));
/** Everybody who gets a table. */
const here = (s: State, seats: readonly Seat[]) => inRoom(s, seats).filter((id) => !isAway(s, id));
const guests = (s: State) => s.tables.flatMap((t) => t.guests);
/** Somebody is left at this table to sell to. */
const busy = (s: State, t: Setting) => t.guests.some((id) => !s.gone.includes(id) || s.orders[id]);
const reading = (s: State) => s.tables.filter((t) => busy(s, t)).map((t) => t.waiter).filter((id) => !s.gone.includes(id) && !s.read.includes(id));
const choosing = (s: State) => guests(s).filter((id) => !s.gone.includes(id) && !s.orders[id]);

/** Takes the next one and puts it at the back of the pile. */
function next<T>(pile: T[]): T {
  const x = pile.shift()!;
  pile.push(x);
  return x;
}

/** Menus of three dishes of different kinds, those first that nobody has seen for longest. */
export function drawMenus(table: Pick<Table, "rng" | "seen">): string[][] {
  const pile = shuffle(ITEMS, table.rng).sort((a, b) => (table.seen[a.id] ?? 0) - (table.seen[b.id] ?? 0));
  const menus: string[][] = [];
  while (pile.length >= 3) {
    const menu = [pile.shift()!];
    while (menu.length < 3) {
      const at = pile.findIndex((x) => menu.every((m) => m.kind !== x.kind));
      menu.push(...pile.splice(Math.max(0, at), 1));
    }
    menus.push(menu.map((x) => x.id));
  }
  return menus;
}

/** Shows people to their tables. */
function seat(s: State, table: Table): State {
  const row = here(s, table.seats);
  const stools = inRoom(s, table.seats);
  if (row.length < 2) return row.length < stools.length && stools.length > 1 ? holdOn(s, table) : bill(s, table);
  if (s.row && (s.row.length !== row.length || !s.row.every((id) => row.includes(id)))) s.row = null;
  const parties = s.row ? planned(s.row, s.meal) : improvised(row, stools, s.turns, timesOf(s));
  const before = s.tables.map((t) => [t.waiter, ...t.guests].sort().join());
  note(s.turns, parties, timesOf(s));
  s.phase = "seat";
  s.open = false;
  s.hurried = false;
  s.cut = false;
  s.read = [];
  s.orders = {};
  s.plates = [];
  const pile = s.asks[isLast(s) ? 2 : s.meal * 3 <= s.meals ? 0 : 1];
  s.tables = parties.map((p) => {
    const menu = next(s.menus);
    table.markSeen(menu);
    const old = randInt(table.rng, 3) as Dish;
    const best = ((old + 1 + randInt(table.rng, 2)) % 3) as Dish;
    return { ...p, menu, old, best, ask: next(pile), again: before.includes([p.waiter, ...p.guests].sort().join()) };
  });
  table.timer(s.meal === 1 ? FIRST_SEAT_SECONDS : s.meal === 2 ? SECOND_SEAT_SECONDS : SEAT_SECONDS);
  return s;
}

/** Everybody who is a waiter has read: the menus open. */
function opening(s: State, table: Table): State {
  if (s.phase !== "seat" || s.open || reading(s).length) return s;
  s.open = true;
  table.timer(OPEN_SECONDS, { steady: true });
  return s;
}

function sell(s: State, table: Table): State {
  s.phase = "sell";
  table.timer(s.meal === 1 ? FIRST_SELL_SECONDS : SELL_SECONDS);
  return served(s, table);
}

/** Everybody has ordered? Then the lids come down. */
function served(s: State, table: Table): State {
  if (s.phase === "sell" && !choosing(s).length) lock(s, table, LAND_SECONDS);
  return s;
}

function lock(s: State, table: Table, seconds: number): State {
  s.phase = "lock";
  table.timer(seconds, { steady: true });
  return s;
}

function lift(s: State, table: Table): State {
  s.phase = "lift";
  s.plates = s.tables.flatMap((t) =>
    t.guests.flatMap((guest): Plate[] => {
      const order = s.orders[guest];
      // Whoever left without ordering gets no plate, and neither does whoever was interrupted.
      if (!order && (s.cut || s.gone.includes(guest))) return [];
      const dish = order ? order.path[order.path.length - 1][0] : t.old;
      const fate = fateOf(dish, t);
      const food = item(t.menu[dish]);
      const unread = !s.read.includes(t.waiter);
      return [
        {
          guest,
          waiter: t.waiter,
          dish,
          fate,
          how: !order ? "kitchen" : order.late ? "late" : "ordered",
          line: fate === "fine" ? next(s.fine) : food[fate],
          trail: trailOf(order?.path ?? [], t),
          unread,
          // A phone that does nothing earns nothing.
          pays: { guest: order ? PAY[fate].guest * timesOf(s) : 0, waiter: unread ? 0 : PAY[fate].waiter * timesOf(s) },
        },
      ];
    }),
  );
  const missed = (id: PlayerId, did: boolean) => {
    if (did) s.missed[id] = 0;
    // A meal that somebody skipped says nothing about anybody.
    else if (!s.cut) s.missed[id] = (s.missed[id] ?? 0) + 1;
  };
  for (const t of s.tables) {
    if (busy(s, t)) missed(t.waiter, s.read.includes(t.waiter));
    for (const g of t.guests) missed(g, !!s.orders[g]);
  }
  // No plate at all, no lid to lift.
  if (!s.plates.length) return clear(s, table);
  table.timer(LIFT.end, { steady: true });
  return s;
}

/** The plates have been seen: the points and the bill, and on to the next meal. */
function clear(s: State, table: Table): State {
  for (const p of s.plates) {
    pay(s.scores, { [p.guest]: p.pays.guest });
    pay(s.scores, { [p.waiter]: p.pays.waiter });
    if (p.fate === "old") {
      s.tally[p.guest].ate++;
      if (!p.unread) s.tally[p.waiter].sold++;
    }
    if (p.fate === "best") s.tally[p.guest].best++;
  }
  if (s.meal >= s.meals) return bill(s, table);
  s.meal++;
  if (!isLast(s, s.meal - 1) && isLast(s) && inRoom(s, table.seats).length > 1) {
    s.phase = "board";
    table.timer(BOARD_SECONDS);
    return s;
  }
  return seat(s, table);
}

/** Nobody left to serve, but somebody is only away: the kitchen keeps it warm. */
function holdOn(s: State, table: Table): State {
  s.phase = "hold";
  table.timer(HOLD_ON_SECONDS);
  return s;
}

function bill(s: State, table: Table): State {
  s.phase = "bill";
  table.timer(BILL_SECONDS);
  return s;
}

/** So long the winner holds up the fish before the phones list the places, in seconds: somebody always looks up late. */
const BOW_SECONDS = 4.5;

/** Equal points go to whoever sold more old fish. If that is equal as well, they share it. */
function ending(s: State, seats: readonly Seat[]): Results {
  const plain = { ...standings(s.scores, seats), after: BOW_SECONDS };
  if (plain.together) return plain;
  const sold = (id: PlayerId) => s.tally[id]?.sold ?? 0;
  const places = plain.places
    .map((p) => ({ ...p, place: p.place + plain.places.filter((o) => o.score === p.score && sold(o.id) > sold(p.id)).length }))
    .sort((a, b) => a.place - b.place);
  const first = places.filter((p) => p.place === 1);
  const level = plain.places.filter((p) => p.place === 1);
  if (first.length !== 1 || level.length === 1) return { ...plain, places };
  return { ...plain, places, headline: `Level at ${first[0].score}, but ${names([first[0].id], seats)} sold more fish.` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("read") }),
    // Generous: a finger that can't make up its mind goes back and forth a hundred times, and its order still counts.
    z.object({ type: z.literal("order"), path: z.array(z.tuple([z.number().int().min(0).max(2), z.number().min(0).max(1e7)])).min(1).max(500), late: z.boolean().optional() }),
    z.object({ type: z.literal("back") }),
  ]),

  start(table) {
    const ids = table.seats.filter((x) => !x.gone).map((x) => x.id);
    const people = Math.min(8, Math.max(2, ids.length));
    return seat(
      {
        phase: "seat",
        meal: 1,
        meals: MEALS[people],
        last: lastMeals(people),
        // The plan reads the same from the other end of the bar.
        row: table.rng() < 0.5 ? ids : ids.slice().reverse(),
        tables: [],
        open: false,
        hurried: false,
        cut: false,
        read: [],
        orders: {},
        plates: [],
        missed: {},
        gone: table.seats.filter((x) => x.gone).map((x) => x.id),
        turns: Object.fromEntries(table.seats.map((x) => [x.id, noTurns()])),
        tally: Object.fromEntries(table.seats.map((x) => [x.id, { ate: 0, sold: 0, best: 0 }])),
        scores: zeros(table.seats),
        menus: drawMenus(table),
        asks: QUESTIONS.map((q) => shuffle(q, table.rng)),
        fine: shuffle(FINE, table.rng),
      },
      table,
    );
  },

  move(s, me, move, table) {
    if (move.type === "back") {
      if (!isAway(s, me)) return s;
      s.missed[me] = 0;
      return s.phase === "hold" && here(s, table.seats).length > 1 ? seat(s, table) : s;
    }
    if (move.type === "read") {
      if (!s.tables.some((t) => t.waiter === me)) return refuse("There's no note for you this time.");
      if ((s.phase === "seat" || s.phase === "sell" || s.phase === "lock") && !s.read.includes(me)) s.read.push(me);
      return opening(s, table);
    }
    if (!guests(s).includes(me)) return refuse("You're not ordering this time.");
    if (s.phase === "seat") return refuse("The menu isn't open yet.");
    if (s.phase !== "sell" && s.phase !== "lock") return refuse("The kitchen is closed.");
    // Time ran out on the phone while its order was on the way.
    if (s.orders[me]) return move.late ? s : refuse("You've ordered. The kitchen is on it.");
    if (move.late && s.cut) return s;
    const path = walk(move.path as Stay[]);
    if (move.late) {
      if (s.phase === "sell" && table.clock && table.clock.total - table.clock.elapsed > LATE_SECONDS) return refuse("There's still time.");
    } else if (looksOf(path) < LOOKS) return refuse("Touch another dish before you order.");
    s.orders[me] = { path, late: !!move.late };
    if (s.phase === "sell" && !s.hurried && choosing(s).length) {
      s.hurried = true;
      if (table.clock && table.clock.total - table.clock.elapsed > LAST_ORDERS_SECONDS) table.timer(LAST_ORDERS_SECONDS);
    }
    return served(s, table);
  },

  roster(s, table) {
    const were = s.gone;
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    // Sat down again after having left.
    for (const id of were) if (!s.gone.includes(id)) s.missed[id] = 0;
    const known = Object.keys(s.scores);
    for (const { id } of table.seats) {
      if (known.includes(id)) continue;
      // Somebody new starts with what the last one has, and is owed no more dishes than the others.
      const others = known.filter((o) => !s.gone.includes(o));
      const mean = (of: (t: Turns) => number) => Math.round(others.reduce((n, o) => n + of(s.turns[o]), 0) / Math.max(1, others.length));
      s.scores[id] = others.length ? Math.min(...others.map((o) => s.scores[o])) : 0;
      s.turns[id] = { ...noTurns(), ate: mean((t) => t.ate), served: mean((t) => t.served) };
      s.tally[id] = { ate: 0, sold: 0, best: 0 };
    }
    // The last picture and the bill are for whoever is left. Anything else needs two.
    if (s.phase === "lift" || s.phase === "bill" || s.phase === "over") return s;
    if (inRoom(s, table.seats).length < 2) return bill(s, table);
    if (s.phase === "hold") return here(s, table.seats).length > 1 ? seat(s, table) : s;
    return served(opening(s, table), table);
  },

  timeout(s, table) {
    if (s.phase === "seat") return sell(s, table);
    if (s.phase === "sell") {
      // Time left on the clock means that somebody pressed Skip.
      s.cut = !!table.clock && table.clock.total - table.clock.elapsed > LATE_SECONDS;
      return lock(s, table, s.cut ? LAND_SECONDS : LATE_SECONDS);
    }
    if (s.phase === "lock") return lift(s, table);
    if (s.phase === "lift") return clear(s, table);
    if (s.phase === "board") return seat(s, table);
    if (s.phase === "hold") return bill(s, table);
    s.phase = "over";
    return s;
  },

  /** A lid that lifts makes no sense from its middle. Nobody can do anything while it does. */
  rewind: (s, table) => (s.phase === "lift" && table.clock && table.clock.elapsed < LIFT.points ? table.clock.elapsed : 0),

  view(s, me, table: TableInfo) {
    const shown = s.phase === "lift";
    const ended = s.phase === "bill" || s.phase === "over";
    const at = me ? s.tables.findIndex((t) => t.waiter === me || t.guests.includes(me)) : -1;
    const mine = s.tables[at];
    const eating = s.phase === "seat" || s.phase === "sell" || s.phase === "lock" || shown;
    const stools = inRoom(s, table.seats);
    return {
      phase: s.phase,
      meal: s.meal,
      meals: s.meals,
      last: isLast(s),
      times: timesOf(s),
      tables: eating
        ? s.tables.map((t) => ({
            waiter: t.waiter,
            guests: t.guests,
            again: t.again,
            menu: t.menu.map((id) => {
              const { name, kind } = item(id);
              return { id, name, kind };
            }),
            ask: t.ask,
          }))
        : [],
      open: s.phase === "seat" && s.open,
      read: eating ? s.read : [],
      ordered: eating ? guests(s).filter((id) => s.orders[id]) : [],
      away: inRoom(s, table.seats).filter((id) => isAway(s, id)),
      scores: s.scores,
      ...(me
        ? {
            mine: {
              job: !eating || !mine ? null : mine.waiter === me ? ("waiter" as const) : ("guest" as const),
              table: eating && mine ? at : null,
              where: eating && mine ? Object.fromEntries([mine.waiter, ...mine.guests].filter((id) => id !== me).map((id) => [id, whereIs(stools, me, id)])) : {},
              away: isAway(s, me),
              note: eating && mine?.waiter === me ? { old: mine.old, best: mine.best } : null,
              order: eating ? (s.orders[me]?.path.at(-1)?.[0] ?? null) : null,
            },
          }
        : {}),
      show: shown ? { plates: s.plates, kitchens: s.tables.map(({ old, best }) => ({ old, best })) } : null,
      bill: ended ? { ...billOf(s.tally, table.seats.map((x) => x.id)), tally: s.tally } : null,
    };
  },

  step: (s) => (s.phase === "lock" ? `sell:${s.meal}` : s.phase === "bill" || s.phase === "over" ? s.phase : `${s.phase}:${s.meal}`),

  waiting(s) {
    if (s.phase === "seat") return reading(s);
    if (s.phase === "sell") return choosing(s);
    if (s.phase === "hold") return Object.keys(s.scores).filter((id) => isAway(s, id));
    return [];
  },

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? ending(s, seats) : null),

  /** Looks at two or three dishes, sometimes twice, and takes one of them. There is no face to read here, so it is a guess. */
  bot(view, _me, rng) {
    const { mine } = view;
    if (mine?.away) return { type: "back" };
    if (view.phase === "seat" && mine?.job === "waiter") return { type: "read" };
    if (view.phase !== "sell" || mine?.job !== "guest" || mine.order !== null) return null;
    const path: [number, number][] = shuffle([0, 1, 2], rng)
      .slice(0, rng() < 0.7 ? 3 : 2)
      .map((dish) => [dish, 500 + randInt(rng, 2500)]);
    if (rng() < 0.4) path.push([pickOne(path.slice(0, -1), rng)[0], 600]);
    path[path.length - 1][1] += 2000;
    return { type: "order", path };
  },
});
