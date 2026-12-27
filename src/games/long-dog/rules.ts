/**
 * One Long Dog. One dachshund lies across all the phones on the bar, everybody
 * is one pair of his legs, and he has to get home before his bag of treats is
 * empty. Everybody wins or loses together.
 *
 * A game goes: lay, then three times walk, (lock), and rest in between, end.
 *
 * - "lay" and "rest": everybody taps their legs, and he stands up. Nobody waits
 *   long for a phone that is asleep: its legs sleepwalk, for a price.
 * - "walk" is a timeline. The whole plan is there when it starts, every phone
 *   plays it from the shared clock and judges its own thumb with judge() from
 *   engine.ts. It sends what went wrong as soon as it does, and otherwise a
 *   sign of life now and then, always for the whole stretch so far. So nothing
 *   is lost if a message is, and it makes no difference in which order they come.
 * - "lock" only comes if somebody's news is still missing when he has arrived.
 *   It shares its step() with the walk. What arrives in it stays hidden until
 *   it is over, so that all phones learn at the same moment how it went.
 * - Skip means "go on now". While he lies there, everybody whose phone is awake
 *   counts as ready. While he walks, what he hasn't met yet costs nothing, but
 *   nobody gets home that way.
 *
 * There are no secrets in this game. The phones lie side by side.
 */

import { z } from "zod";
import { seededRng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { fairTime, present } from "@/party/rules";
import { rowOf } from "@/party/row";
import { anybody, dreamer, thumbs } from "./bot";
import {
  ASLEEP_SHOW,
  bagFor,
  costOf,
  dirOf,
  doneAt,
  feetLeft,
  floorOf,
  HOME_SHOW,
  HOMESTRETCH,
  IDLE,
  legsFrom,
  meets,
  momentOf,
  newsFrom,
  paidFor,
  planStretch,
  refillFor,
  restReady,
  SAT_SHOW,
  settledAt,
  slideAt,
  SLEEPER,
  STRETCHES,
  tally,
  unheard,
  type Event,
  type Legs,
  type Plan,
  type Tally,
} from "./engine";
import { headline, restLines, type Ending, type Tale } from "./told";

/** Putting eight phones in a row takes a moment. */
const LAY_SECONDS = 45;
const REST_SECONDS = 30;
/** Everybody is ready: at least so long from the last thumb to the start. The pads come after restReady(), so nobody has missed anything by then. */
const GO_SECONDS = 1.5;
/** So often he lies there with nobody touching him before he falls asleep for good. */
const NAPS = 5;
/** For news that is still on its way when he has arrived. */
const LOCK_SECONDS = 2;
/** A sausage in his mouth is counted this much later: somebody may have hopped it off, and their phone may be slow. */
const SWALLOW = 0.9;
const END = { home: HOME_SHOW.end, sat: SAT_SHOW.end, asleep: ASLEEP_SHOW.end };

export interface State {
  phase: "lay" | "walk" | "lock" | "rest" | "end" | "over";
  /** The one he is on, or the next one while he rests. From 1. */
  stretch: number;
  ready: PlayerId[];
  /** Everybody is ready and the short clock is running. */
  going: boolean;
  /** How often a clock has run out with nobody ready. */
  naps: number;
  /** How many times in a row somebody wasn't ready. After two nobody waits for them. */
  missed: Record<PlayerId, number>;
  everybody: PlayerId[];
  gone: PlayerId[];
  /** Twice as many treats, for a first walk. */
  patient: boolean;
  /** The treats: at the start of the stretch while he walks, otherwise now. */
  bag: number;
  /** How many people that bag was meant for. */
  fed: number;
  plan: Plan | null;
  /** Whose legs are where, from the head to the tail. */
  legs: PlayerId[];
  sleepers: PlayerId[];
  fee: number;
  done: Record<PlayerId, Legs>;
  /** What has arrived in the lock. */
  late: Record<PlayerId, Legs>;
  tales: Tale[];
  end: Ending | null;
}

export type Move =
  /** Somebody taps their legs, before he sets off. */
  | { type: "ready" }
  /**
   * What has become of everything under my legs up to second `until` of the
   * walk: judge()'s trips and drops, for the whole stretch so far. `touched`:
   * there has been a thumb on this phone in this stretch.
   */
  | { type: "legs"; until: number; trips: number[]; drops: number[]; touched: boolean };

export interface View {
  phase: State["phase"];
  /** Which stretch, from 1, and how many there are. While he rests: the next one. */
  stretch: number;
  of: number;
  /** Who has tapped their legs (lay and rest), and whether he is about to get up. */
  ready: PlayerId[];
  going: boolean;
  /** Treats in the bag right now, as far as the news goes. */
  bag: number;
  /** From the head to the tail. While he lies there: how it will be when he gets up. */
  legs: PlayerId[];
  /** Which way he walks, all game long. "left": the head is on the leftmost phone. */
  dir: "left" | "right";
  /** Walk and lock: everything that comes, to be played from usePlayhead(). Null otherwise. */
  plan: Plan | null;
  /** Walk and lock: everything that has gone wrong or right so far, in the order in which it happened. */
  events: Event[];
  /** Whose legs started this stretch asleep, and what that cost. */
  sleepers: PlayerId[];
  fee: number;
  /** Rest: how the last stretch went. */
  tale: Tale | null;
  /** End and over. */
  end: Ending | null;
  /** On my own phone. */
  mine?: {
    /** My place, 0 is the head. Null if I came too late for this stretch. */
    place: number | null;
    ready: boolean;
    /** What the server has heard of my legs. A phone that has lost its memory goes on from `until`. Null if nothing. */
    heard: Legs | null;
  };
}

const lean = (s: State): PlayerId[] => s.legs.filter((id) => !s.gone.includes(id));
const news = (s: State, id: PlayerId): Legs | undefined => s.late[id] ?? s.done[id];
/** Whose last news is still missing. */
const missing = (s: State): PlayerId[] => (s.plan ? lean(s).filter((id) => (news(s, id)?.until ?? 0) < doneAt(s.plan!, s.legs.indexOf(id))) : []);
/** And of those, whose phone is awake, so that it may still come. */
const coming = (s: State, table: Pick<Table, "seats">): PlayerId[] => missing(s).filter((id) => table.seats.some((x) => x.id === id && x.connected));
/** Who hasn't tapped their legs yet, of those anybody waits for. */
const unready = (s: State, table: Pick<Table, "seats">): PlayerId[] => table.seats.filter((x) => !x.gone && x.connected && !s.ready.includes(x.id) && (s.missed[x.id] ?? 0) < 2).map((x) => x.id);
/** The clock hasn't run out: somebody pressed Skip. */
const skipped = (table: Pick<Table, "clock">): boolean => !!table.clock && table.clock.elapsed < table.clock.total - 0.5;

/**
 * What the walk has cost by second `now`, as far as anybody knows. A sausage
 * counts a moment after it has got to his mouth, but at once if the bag would
 * be empty without it: nobody sits down on a full stomach.
 */
function known(s: State, now: number): Tally {
  const t = tally(s.plan!, s.legs, s.done, s.bag, now - SWALLOW);
  return t.empty ? tally(s.plan!, s.legs, s.done, s.bag, now) : t;
}

/** Everybody whose phone is awake is ready: off he goes. */
function hurry(s: State, table: Table): State {
  if ((s.phase !== "lay" && s.phase !== "rest") || s.going || !s.ready.length || unready(s, table).length) return s;
  s.going = true;
  const shown = s.phase === "rest" ? restReady(restLines(s.tales[s.tales.length - 1], (id) => id).length) - (table.clock?.elapsed ?? 0) : 0;
  table.timer(Math.max(GO_SECONDS, shown), { steady: true });
  return s;
}

function setOff(s: State, table: Table): State {
  const row = rowOf(table.seats);
  if (!s.ready.length) {
    if (++s.naps >= NAPS || !row.length) return finish(s, "asleep", null, table);
    table.timer(s.phase === "lay" ? LAY_SECONDS : REST_SECONDS);
    return s;
  }
  // Somebody has joined: they bring treats.
  s.bag += Math.max(0, bagFor(row.length, s.patient) - bagFor(s.fed, s.patient));
  s.fed = Math.max(s.fed, row.length);
  s.plan = planStretch(s.stretch, row.length, dirOf(table.gameNo), table.rng);
  s.legs = legsFrom(row, s.plan.dir);
  s.sleepers = s.legs.filter((id) => !s.ready.includes(id));
  for (const id of row) s.missed[id] = s.ready.includes(id) ? 0 : (s.missed[id] ?? 0) + 1;
  const before = s.bag;
  s.bag = Math.max(1, s.bag - s.sleepers.length * SLEEPER);
  s.fee = before - s.bag;
  s.done = {};
  s.late = {};
  s.naps = 0;
  s.going = false;
  s.phase = "walk";
  table.timer(s.plan.end + HOMESTRETCH, { steady: true });
  return s;
}

/**
 * He has arrived, and everything is known that ever will be. What nobody has
 * told us about happened in somebody's sleep, for the usual price: a phone in
 * a pocket must not be better than a thumb that tries. One lost message is not
 * enough for that. In the yard those treats can be the last ones, and then he
 * sits down one foot from his door.
 */
function arrive(s: State, table: Table): State {
  const plan = s.plan!;
  Object.assign(s.done, s.late);
  s.late = {};
  if (!Object.values(s.done).some((d) => d.touched)) return finish(s, "asleep", null, table);
  const t = tally(plan, s.legs, s.done, s.bag, plan.end);
  const dozed = t.empty ? [] : lean(s).filter((id) => !s.sleepers.includes(id) && unheard(plan, s.legs.indexOf(id), s.done[id]?.until ?? 0) >= IDLE);
  const left = Math.max(floorOf(s.stretch), t.bag - dozed.length * SLEEPER);
  tell(s, t.events, left, dozed, t.bag - left);
  if (t.empty) return finish(s, "sat", t.empty, table);
  if (left <= 0) return finish(s, "sat", { at: plan.end }, table);
  s.bag = left;
  return s.stretch >= STRETCHES ? finish(s, "home", null, table) : lieDown(s, t.events, table);
}

/** Skip in the middle of a walk. In the yard that is where it ends. */
function cut(s: State, table: Table): State {
  const now = table.clock!.elapsed;
  const t = known(s, now);
  tell(s, t.events, t.bag);
  if (t.empty) return finish(s, "sat", t.empty, table);
  s.bag = t.bag;
  return s.stretch >= STRETCHES ? finish(s, "sat", { at: now, skipped: true }, table) : lieDown(s, t.events, table);
}

/** Between two stretches. */
function lieDown(s: State, events: readonly Event[], table: Table): State {
  const tale = s.tales[s.tales.length - 1];
  tale.after = s.bag = Math.max(s.bag, refillFor(lean(s).length, costOf(s.plan!, s.legs, events, tale.fee + tale.dozedFee), s.patient));
  s.stretch++;
  s.phase = "rest";
  s.ready = [];
  table.timer(REST_SECONDS);
  return s;
}

/** Writes down how a stretch went. */
function tell(s: State, events: readonly Event[], left: number, dozed: PlayerId[] = [], dozedFee = 0): void {
  const plan = s.plan!;
  const trips = events.flatMap((e) => (e.type === "trip" ? [e] : []));
  const cat = trips.find((e) => plan.things[e.k].kind === "cat");
  // Whoever tripped so that a sausage could get past did it for him, and hears nothing about it afterwards.
  const kind = new Set<Event>();
  const sausages = events.flatMap((e) => {
    if (e.type === "trip") return [];
    const paid = trips.filter((x) => (e.type === "eat" || x.at < e.at) && paidFor(plan, x.k, s.legs.indexOf(x.who)) === e.sausage);
    paid.forEach((x) => kind.add(x));
    return [{ by: e.type === "drop" ? e.who : null, paid: paid.map((x) => x.who) }];
  });
  s.tales.push({
    stretch: s.stretch,
    legs: s.legs,
    trips: trips.filter((e) => e !== cat && !kind.has(e)).map((e) => ({ who: e.who, what: plan.things[e.k].what })),
    woke: cat?.who ?? null,
    sausages,
    sleepers: s.sleepers,
    fee: s.fee,
    dozed,
    dozedFee,
    before: s.bag,
    left,
    after: left,
  });
}

/** `stop`: when he sat down, and what under whose legs was one too many, if it was a thing. */
function finish(s: State, how: Ending["how"], stop: { at: number; who?: PlayerId; k?: number; skipped?: boolean } | null, table: Table): State {
  const all = s.tales;
  const sum = (f: (t: Tale) => number) => all.reduce((n, t) => n + f(t), 0);
  s.end = {
    how,
    feet: stop && s.plan ? feetLeft(s.plan, stop.at) : 0,
    treats: how === "home" ? s.bag : 0,
    sausages: { eaten: sum((t) => t.sausages.filter((x) => x.by === null).length), of: sum((t) => t.sausages.length) },
    last: stop?.who !== undefined && stop.k !== undefined && s.plan ? { who: stop.who, what: s.plan.things[stop.k].what } : null,
    skipped: !!stop?.skipped,
  };
  if (how === "sat" && !stop?.skipped) s.bag = 0;
  s.phase = "end";
  s.going = false;
  table.timer(END[how], { steady: true });
  return s;
}

/** Keeps what we knew, and adds what is new. A phone that has been reloaded has forgotten its first half. */
function add(old: Legs | undefined, it: Legs): Legs {
  const both = (a: readonly number[] = [], b: readonly number[]) => [...new Set([...a, ...b])].sort((x, y) => x - y);
  return { until: Math.max(old?.until ?? 0, it.until), trips: both(old?.trips, it.trips), drops: both(old?.drops, it.drops), touched: !!old?.touched || it.touched };
}

function report(s: State, me: PlayerId, move: Extract<Move, { type: "legs" }>, table: Table): State {
  const plan = s.plan!;
  const place = s.legs.indexOf(me);
  const now = s.phase === "lock" ? plan.end + HOMESTRETCH : (table.clock?.elapsed ?? 0);
  // Nobody can have tripped over something that is still to come.
  const until = fairTime(move.until, now, { behind: plan.end + HOMESTRETCH });
  const it: Legs = {
    until,
    trips: move.trips.filter((k) => plan.things[k] && meets(plan, plan.things[k], place) && settledAt(momentOf(plan, plan.things[k], place)) <= until + 0.01),
    drops: move.drops.filter((i) => plan.sausages[i] && slideAt(plan, plan.sausages[i], place) <= until),
    touched: move.touched,
  };
  if (it.touched) s.missed[me] = 0;
  if (s.phase === "lock") s.late[me] = add(news(s, me), it);
  else s.done[me] = add(s.done[me], it);
  if (s.phase === "walk") {
    const t = known(s, now);
    if (t.empty) {
      tell(s, t.events, 0);
      return finish(s, "sat", t.empty, table);
    }
  }
  return settle(s, table);
}

/** Nothing is missing any more, and the cat has gone by the last pair of legs. */
function settle(s: State, table: Table): State {
  if (s.phase !== "walk" && s.phase !== "lock") return s;
  const over = s.phase === "lock" || (table.clock?.elapsed ?? 0) >= s.plan!.end;
  return over && !coming(s, table).length ? arrive(s, table) : s;
}

const indexes = z.array(z.number().int().min(0).max(200)).max(200);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [z.object({ type: z.literal("ready") }), z.object({ type: z.literal("legs"), until: z.number().min(0).max(120), trips: indexes, drops: indexes, touched: z.boolean() })]),

  start(table) {
    table.timer(LAY_SECONDS);
    const people = present(table.seats).length;
    const patient = table.options.patient === true;
    return {
      phase: "lay",
      stretch: 1,
      ready: [],
      going: false,
      naps: 0,
      missed: {},
      everybody: table.seats.map((x) => x.id),
      gone: table.seats.filter((x) => x.gone).map((x) => x.id),
      patient,
      bag: bagFor(people, patient),
      fed: people,
      plan: null,
      legs: [],
      sleepers: [],
      fee: 0,
      done: {},
      late: {},
      tales: [],
      end: null,
    };
  },

  move(s, me, move, table) {
    if (move.type === "ready") {
      if (s.phase !== "lay" && s.phase !== "rest") return refuse("He's already walking.");
      if (!s.ready.includes(me)) s.ready.push(me);
      s.missed[me] = 0;
      return hurry(s, table);
    }
    if (s.phase !== "walk" && s.phase !== "lock") return refuse("He isn't walking right now.");
    if (!s.legs.includes(me)) return refuse("You get your legs at the next stop.");
    return report(s, me, move, table);
  },

  timeout(s, table) {
    if (s.phase === "lay" || s.phase === "rest") {
      if (skipped(table)) s.ready.push(...unready(s, table));
      return setOff(s, table);
    }
    if (s.phase === "walk") {
      if (skipped(table) && table.clock!.elapsed < s.plan!.end) return cut(s, table);
      if (!coming(s, table).length) return arrive(s, table);
      s.phase = "lock";
      table.timer(LOCK_SECONDS, { steady: true });
      return s;
    }
    if (s.phase === "lock") return arrive(s, table);
    s.phase = "over";
    return s;
  },

  roster(s, table) {
    s.everybody = table.seats.map((x) => x.id);
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    s.ready = s.ready.filter((id) => !s.gone.includes(id));
    // The last one who was ready has left, or somebody has just sat down: everybody gets their time back.
    if (s.going && (s.phase === "lay" || s.phase === "rest") && (!s.ready.length || unready(s, table).length)) {
      s.going = false;
      table.timer(REST_SECONDS);
    }
    return settle(hurry(s, table), table);
  },

  view(s, me, table) {
    const walking = s.phase === "walk" || s.phase === "lock";
    const resting = s.phase === "lay" || s.phase === "rest";
    const t = !walking || !s.plan ? null : s.phase === "lock" ? tally(s.plan, s.legs, s.done, s.bag, s.plan.end) : known(s, table.clock?.elapsed ?? 0);
    const dir = dirOf(table.gameNo);
    const legs = resting ? legsFrom(rowOf(table.seats), dir) : s.legs;
    const place = me ? legs.indexOf(me) : -1;
    return {
      phase: s.phase,
      stretch: s.stretch,
      of: STRETCHES,
      ready: s.ready,
      going: s.going,
      bag: t ? t.bag : s.bag,
      legs,
      dir,
      plan: walking ? s.plan : null,
      events: t ? t.events : [],
      sleepers: walking ? s.sleepers : [],
      fee: walking ? s.fee : 0,
      tale: s.phase === "rest" || s.phase === "end" || s.phase === "over" ? (s.tales[s.tales.length - 1] ?? null) : null,
      end: s.end,
      ...(me ? { mine: { place: place < 0 ? null : place, ready: s.ready.includes(me), heard: walking ? (news(s, me) ?? null) : null } } : {}),
    };
  },

  // The lock is part of the walk: news that comes in it still counts.
  step: (s) => (s.phase === "walk" || s.phase === "lock" ? `walk:${s.stretch}` : s.phase === "rest" ? `rest:${s.stretch}` : s.phase),

  /**
   * Nobody while he walks: the hub buzzes a phone whose turn it is, and here
   * it is everybody's, all the time. In the lock it is whoever hasn't been
   * heard of.
   */
  waiting(s) {
    if (s.phase === "lay" || s.phase === "rest") return s.everybody.filter((id) => !s.gone.includes(id) && !s.ready.includes(id) && (s.missed[id] ?? 0) < 2);
    return s.phase === "lock" ? missing(s) : [];
  },

  results(s, seats) {
    if (s.phase !== "over" || !s.end) return null;
    return { places: seats.map((x) => ({ id: x.id, place: 1 })), headline: headline(s.end), together: s.end.how === "home" ? "won" : "lost" };
  },

  bot(view, me, _rng, table) {
    if (view.phase === "lay" || view.phase === "rest") return view.mine?.ready ? null : { type: "ready" };
    const { plan, mine } = view;
    if (!plan || !mine || mine.place === null) return null;
    // In the walk everything up to now, in the lock all of it.
    const now = view.phase === "walk" ? (table.clock?.elapsed ?? 0) : plan.end + HOMESTRETCH;
    // The same person all evening, and the same thumbs however often it is asked.
    const die = seededRng(seedOf(`${me}:${table.gameNo}`));
    const who = die() < 0.12 ? dreamer(die) : anybody(die);
    const presses = thumbs(plan, mine.place, who, view.bag, seededRng(seedOf(`${me}:${table.gameNo}:${plan.stretch}:${plan.end}:${plan.things.map((t) => t.what).join()}`)));
    const it = newsFrom(plan, mine.place, presses, now, { awake: !view.sleepers.includes(me) }, mine.heard);
    return it && { type: "legs", ...it };
  },
});

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
