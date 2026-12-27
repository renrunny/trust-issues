/**
 * Who Brought the Cow? Everybody secretly picks one thing to carry over an old
 * rope bridge that can only hold so much. If it holds, you score the share of
 * the limit that your thing took up. If it snaps, only the person with the
 * lightest thing scores.
 *
 * A crossing goes: pick, lock, show. The fourth has a step before it, pack,
 * where everybody types a true number, and then the things in the pile are
 * people's own suitcases, and you carry somebody else's. "lock" is one second
 * in which screens take no more answers but taps that were already on their
 * way still count, which is why it shares its step() with the moment before.
 *
 * On phones alone there is one more picture after each crossing, which stays up
 * until everybody has seen enough of it: the "tally", with what was left behind
 * and how everybody stands.
 *
 * What nobody may know before the show: any weight, whether the bridge is
 * going to hold, how much it takes compared with the heaviest thing, and what
 * the others picked. See view().
 */

import { z } from "zod";
import { pickOne, shuffle, type Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table } from "@/hub/contract";
import { allIn, clamp, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { choose, guess, madeUp } from "./bot";
import { CROSSINGS, GENEROSITY, LAST_TIMES, LUGGAGE_CROSSING, luggageLimit, pocketTimes, SALVAGE, showTimes, thingsLimit, trip, WOBBLE, type Carrier, type ShowTimes, type Trip } from "./engine";
import { units } from "./lines";
import { BIG, OCCUPIED, pile, PILES, PLAIN, STRING, type Pile } from "./piles";
import { mostOf, question, QUESTIONS, sureAbove } from "./questions";
import { kin, thing, type Look } from "./things";

/** Long enough to argue about a cow, short enough to stop while it's still an argument. */
const FIRST_PICK_SECONDS = 30;
const PICK_SECONDS = 24;
/** However fast the thumbs are, people get this long to talk: the talking is the game. */
const FIRST_TALK_SECONDS = 15;
const TALK_SECONDS = 12;
/** Some of these numbers have to be looked for. The clock is cut short anyway once everybody is in. */
const PACK_SECONDS = 25;
/** Everybody is in: a last chance to change your mind, and to be talked out of it. */
const SETTLE_SECONDS = 4;
/** The last one to pack is the slowest one here, and may have to type it again. */
const PACK_SETTLE_SECONDS = 5;
const LOCK_SECONDS = 1;
/** Without a TV: the hub doubles this, and puts a button under it. */
const TALLY_SECONDS = 7;
/** And so long the phones look at whoever won before the hub lists the places. */
const EVENING_SECONDS = 6.5;
/** Before these crossings the TV may say what somebody keeps doing, if they have done it this often. */
const GOSSIP: Record<number, number> = { 3: 2, 5: 2, 6: 3 };
/** Nobody has played this in this house yet? Then it opens with this pile. */
const FIRST_EVER = PLAIN[0];

type Habit = "heaviest" | "lightest";

export interface State {
  phase: "pack" | "pick" | "lock" | "show" | "tally" | "over";
  /** What "lock" came after. Old answers stop counting when this or the crossing changes. */
  from: "pack" | "pick";
  crossing: number;
  /** Piles for all six crossings, how much each bridge can take, and the question for the fourth. Drawn at the start. */
  plan: string[];
  generosity: number[];
  question: string | null;
  /** What people typed; null is "rather not say". Only for the luggage crossing. */
  bags: Record<PlayerId, number | null>;
  /** The things in the pile are suitcases, and their ids are their owners'. */
  luggage: boolean;
  /** People were asked for a number, but there weren't enough different ones to make a crossing of. */
  noBags: boolean;
  /** Shuffled, so that the order gives nothing away. */
  pile: string[];
  /** Two of them, for the TV to ask about. */
  versus: [string, string] | null;
  limit: number;
  picks: Record<PlayerId, string>;
  /** Everyone is in, and the last clock has started. */
  settling: boolean;
  /** How long people had been talking when it did. */
  talked: number;
  trip: Trip | null;
  times: ShowTimes | null;
  /** How often each person was the only one with the heaviest or the lightest thing. */
  habits: Record<Habit, Record<PlayerId, number>>;
  gossip: { who: PlayerId; habit: Habit; times: number } | null;
  /** What the TV has said already, so that it never says it twice. */
  told: string[];
  /** Has left the game. What they carry still counts; nobody waits for them. */
  gone: PlayerId[];
  scores: Scores;
  /** There is no TV. */
  pocket?: true;
}

export type Move =
  /** Carry this thing (an id from view.pile). Can be changed until people step on the bridge. */
  | { type: "take"; what: string }
  /** The number for my suitcase, or null for "rather not say". Above question.sureAbove it needs `sure`. */
  | { type: "pack"; n: number | null; sure?: boolean };

export interface PileItem {
  id: string;
  /** "a cow". Empty for a suitcase: write the owner's name instead. */
  name: string;
  look: Look | "suitcase";
  /** Whose suitcase it is. */
  owner?: PlayerId;
}

export interface View {
  phase: State["phase"];
  /** What the second of "hands off" came after. */
  from: State["from"];
  crossing: number;
  crossings: number;
  /** Everything scores this many times as much: 3 on the last crossing. */
  times: number;
  /** What the lightest scores if the bridge snaps, `times` included. */
  salvage: number;
  /** Which bridge to draw. */
  kind: "plain" | "string" | "passenger" | "luggage" | "big";
  /** In no particular order. Empty while people are packing. On a phone, without its owner's suitcase. */
  pile: PileItem[];
  /** What the sign says. Null while people are packing. */
  limit: { n: number; unit: readonly [one: string, many: string] } | null;
  /** Already on the bridge: named, not weighed. */
  passenger: { id: string; name: string; look: Look; many: boolean } | null;
  /** While packing, and during the luggage crossing that follows. The scale stops at `most`; above `sureAbove` ask again. */
  question: { id: string; ask: string; unit: readonly [one: string, many: string]; most: number; sureAbove: number } | null;
  /** They asked for a number and didn't get enough: this is an ordinary crossing instead. */
  noBags: boolean;
  /** Who has answered (packed, or picked). Never what. */
  in: PlayerId[];
  /** How long people had been talking when the running clock started: 0, or more once everybody is in. */
  talked: number;
  scores: Scores;
  /** For the TV only: two things for the room to compare. See lines.ts. */
  versus?: readonly [string, string];
  /** For the TV only: what somebody keeps doing. See lines.ts. */
  gossip?: NonNullable<State["gossip"]>;
  /** On my own phone: what I picked. */
  mine?: string;
  /** On my own phone: what I typed. Null is "rather not say", missing is nothing yet. */
  bag?: number | null;
  /** The show, once people are on the bridge. */
  show?: {
    trip: Trip;
    times: ShowTimes;
    /** What everything in the pile weighs, carried or not. */
    weights: Record<string, number>;
    /** What nobody carried, lightest first. */
    left: string[];
    /** "A cow: 1,500 pounds", and why. Null on the luggage crossing, or if nobody went. */
    fact: { name: string; weight: number; why: string } | null;
  };
}

const POUNDS = ["pound", "pounds"] as const;
const timesOf = (crossing: number) => (crossing === CROSSINGS ? LAST_TIMES : 1);
const wantsLuggage = (s: State) => s.crossing === LUGGAGE_CROSSING && s.question !== null;

/* ------------------------------------------------------------------ */
/* The plan for the evening                                            */
/* ------------------------------------------------------------------ */

/** Longest not seen first, and in no order among those never seen. */
function fresh<T extends { id: string }>(all: readonly T[], seen: Table["seen"], rng: Rng): T[] {
  return shuffle(all, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
}

const members = (p: Pile): string[] => [...p.things, ...(p.passenger ? [p.passenger] : [])].map(kin);
const hasCow = (p: Pile): boolean => members(p).includes("cow");

/** Six piles without the same thing twice, and with exactly one cow somewhere: the title is a promise. */
function makePlan({ rng, seen }: Table): string[] {
  const used = new Set<string>();
  const cow = seen[FIRST_EVER.id] === undefined ? FIRST_EVER : fresh(PILES.filter(hasCow), seen, rng)[0];
  for (const id of members(cow)) used.add(id);
  let placed = false;
  const draw = (from: readonly Pile[]): Pile => {
    if (!placed && from.includes(cow)) {
      placed = true;
      return cow;
    }
    const all = fresh(from, seen, rng);
    const p = all.find((x) => !members(x).some((id) => used.has(id))) ?? all[0];
    for (const id of members(p)) used.add(id);
    return p;
  };
  // Two crossings with somebody on the bridge already: the bigger one second. They are drawn first, because
  // six things that nobody has met tonight are the hardest to find.
  const occupied = [draw(OCCUPIED), draw(OCCUPIED)].sort((a, b) => thing(a.things[4]).pounds - thing(b.things[4]).pounds);
  const last = draw(BIG);
  const first = draw(PLAIN);
  const string = draw(STRING);
  const spare = draw(PLAIN);
  return [first, string, occupied[0], spare, occupied[1], last].map((p) => p.id);
}

/** All four kinds of bridge in the first four crossings, and two of them again. */
function makeBridges(rng: Rng): number[] {
  return [...shuffle(GENEROSITY, rng), ...shuffle(GENEROSITY, rng)].slice(0, CROSSINGS).map((g) => g * (1 - WOBBLE + 2 * WOBBLE * rng()));
}

/* ------------------------------------------------------------------ */
/* Turning the pages                                                   */
/* ------------------------------------------------------------------ */

function clear(s: State): State {
  s.settling = false;
  s.talked = 0;
  s.picks = {};
  s.trip = null;
  s.times = null;
  s.pile = [];
  s.versus = null;
  s.gossip = null;
  s.luggage = false;
  s.noBags = false;
  return s;
}

function openPack(s: State, table: Table): State {
  clear(s);
  s.phase = s.from = "pack";
  table.markSeen([s.question!]);
  table.timer(PACK_SECONDS);
  return s;
}

function openPick(s: State, table: Table): State {
  const { rng } = table;
  clear(s);
  s.phase = s.from = "pick";
  const here = present(table.seats);
  if (wantsLuggage(s)) {
    // Suitcase owners first: that is how luggageLimit() knows what each of them may not carry.
    const owners = here.filter((id) => typeof s.bags[id] === "number");
    const limit = luggageLimit(owners.map((id) => s.bags[id]!), here.length, rng);
    if (limit !== null) {
      s.luggage = true;
      s.pile = shuffle(owners, rng);
      s.limit = limit;
      // Two that differ, or there would be no answer. Not the first two that do: the TV would show whose are the same.
      s.versus = pickOne(owners.flatMap((a) => owners.filter((b) => s.bags[a] !== s.bags[b]).map((b): [string, string] => [a, b])), rng);
    } else s.noBags = true;
  }
  if (!s.luggage) {
    const p = pile(s.plan[s.crossing - 1]);
    s.pile = shuffle(p.things, rng);
    s.limit = thingsLimit(thing(p.things[4]).pounds, here.length, p.passenger ? thing(p.passenger).pounds : 0, s.generosity[s.crossing - 1]);
    // Neighbours in weight, but never the lightest: nobody needs to ask about the goose. Which neighbours is chance.
    const i = pickOne([1, 2, 3], rng);
    s.versus = rng() < 0.5 ? [p.things[i], p.things[i + 1]] : [p.things[i + 1], p.things[i]];
    table.markSeen([p.id]);
    s.gossip = gossipFor(s, here);
  }
  table.timer(s.crossing === 1 ? FIRST_PICK_SECONDS : PICK_SECONDS);
  return s;
}

function openCrossing(s: State, table: Table): State {
  // Two people would only have each other's suitcase to carry. Don't ask them to pack.
  if (s.crossing === LUGGAGE_CROSSING && present(table.seats).length < 3) s.question = null;
  return wantsLuggage(s) ? openPack(s, table) : openPick(s, table);
}

function lock(s: State, table: Table): State {
  s.phase = "lock";
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

const weightOf = (s: State, what: string): number => (s.luggage ? (s.bags[what] ?? 0) : thing(what).pounds);

/** Somebody can only be on the bridge already on a crossing with things. */
const passengerOf = (s: State): string | null => (s.luggage || s.from === "pack" ? null : (pile(s.plan[s.crossing - 1]).passenger ?? null));

const leftBehind = (s: State): string[] => s.pile.filter((id) => !Object.values(s.picks).includes(id)).sort((a, b) => weightOf(s, a) - weightOf(s, b));

function openShow(s: State, table: Table): State {
  s.phase = "show";
  const carriers = table.seats.filter((x) => s.picks[x.id] !== undefined).map((x): Carrier => ({ id: x.id, what: s.picks[x.id], weight: weightOf(s, s.picks[x.id]) }));
  const passenger = passengerOf(s);
  s.trip = trip(carriers, s.limit, passenger ? thing(passenger).pounds : 0, timesOf(s.crossing));
  const more = timesOf(s.crossing) > 1;
  const { walk, snapped } = s.trip;
  s.times = table.pocket
    ? pocketTimes({ again: walk.map((w, i) => walk[i - 1]?.what === w.what), passenger: passenger !== null, snapped, more })
    : showTimes({ people: carriers.length, passenger: passenger !== null, snapped, left: leftBehind(s).length, luggage: s.luggage, more });
  table.timer(s.times.end, { steady: true });
  return s;
}

/** Everybody who is here has answered: the rest of the talking time, at least a few seconds, and off they go. */
function settle(s: State, table: Table): State {
  if ((s.phase !== "pack" && s.phase !== "pick") || s.settling || !allIn(table.seats, s.phase === "pack" ? s.bags : s.picks)) return s;
  s.settling = true;
  const gone = table.clock?.elapsed ?? 0;
  const talk = s.crossing === 1 ? FIRST_TALK_SECONDS : TALK_SECONDS;
  const seconds = s.phase === "pack" ? PACK_SETTLE_SECONDS : Math.max(SETTLE_SECONDS, talk - gone);
  if (!table.clock || table.clock.total - gone > seconds) {
    s.talked = gone;
    // Nobody is asked anything any more, and the hub would take that for a picture to read: twice as long, with a button to get rid of it.
    if (table.pocket && s.phase === "pick") table.timer(seconds, { steady: true });
    else table.timer(seconds);
  }
  return s;
}

/** On to the next crossing, if there is one. */
function carryOn(s: State, table: Table): State {
  if (s.crossing < CROSSINGS) {
    s.crossing++;
    return openCrossing(s, table);
  }
  s.phase = "over";
  return s;
}

/* ------------------------------------------------------------------ */
/* What the TV has to say                                              */
/* ------------------------------------------------------------------ */

/** After a show: who had the heaviest or the lightest thing to themselves? Everybody saw it, so it's no secret. */
function remember(s: State): void {
  const walk = s.trip?.walk ?? [];
  if (walk.length < 2) return;
  const count = (habit: Habit, at: number, next: number) => {
    if (walk[at].weight !== walk[next].weight) s.habits[habit][walk[at].id] = (s.habits[habit][walk[at].id] ?? 0) + 1;
  };
  count("lightest", 0, 1);
  count("heaviest", walk.length - 1, walk.length - 2);
}

/** The strongest habit in the room that hasn't been mentioned yet. */
function gossipFor(s: State, here: readonly PlayerId[]): State["gossip"] {
  const often = GOSSIP[s.crossing];
  if (!often) return null;
  const all = (["heaviest", "lightest"] as const).flatMap((habit) => here.map((who) => ({ who, habit, times: s.habits[habit][who] ?? 0 })));
  const key = (g: (typeof all)[number]) => `${g.who}:${g.habit}:${g.habit === "heaviest" ? g.times : ""}`;
  const [best] = all.filter((g) => g.times >= often && !s.told.includes(key(g))).sort((a, b) => b.times - a.times);
  if (!best) return null;
  s.told.push(key(best));
  return best;
}

/**
 * The thing somebody is about to argue over: one that most people get wrong,
 * carried or not. Else whatever was on the bridge already, else the thing that
 * broke it, which is also the heaviest.
 */
function factOf(s: State): NonNullable<View["show"]>["fact"] {
  if (s.luggage || !s.trip?.walk.length) return null;
  const carried = s.trip.walk.map((w) => w.what);
  const odd = (ids: readonly string[]) => ids.filter((id) => thing(id).odd).at(-1);
  const x = thing(odd(carried) ?? odd(leftBehind(s)) ?? passengerOf(s) ?? carried[carried.length - 1]);
  return { name: x.name, weight: x.pounds, why: x.why };
}

function kindOf(s: State): View["kind"] {
  if (s.luggage || s.from === "pack") return "luggage";
  if (s.crossing === CROSSINGS) return "big";
  if (s.crossing === 2) return "string";
  return passengerOf(s) ? "passenger" : "plain";
}

const goneFrom = (table: Table): PlayerId[] => table.seats.filter((x) => x.gone).map((x) => x.id);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("take"), what: z.string().max(24) }),
    z.object({ type: z.literal("pack"), n: z.number().int().nullable(), sure: z.boolean().optional() }),
  ]),

  start(table) {
    const s: State = {
      phase: "pick",
      from: "pick",
      crossing: 1,
      plan: makePlan(table),
      generosity: makeBridges(table.rng),
      question: table.options.luggage === false ? null : fresh(QUESTIONS, table.seen, table.rng)[0].id,
      bags: {},
      luggage: false,
      noBags: false,
      pile: [],
      versus: null,
      limit: 0,
      picks: {},
      settling: false,
      talked: 0,
      trip: null,
      times: null,
      habits: { heaviest: {}, lightest: {} },
      gossip: null,
      told: [],
      gone: goneFrom(table),
      scores: zeros(table.seats),
      ...(table.pocket ? { pocket: true } : {}),
    };
    return openCrossing(s, table);
  },

  move(s, me, move, table) {
    if (s.phase !== "pack" && s.phase !== "pick" && s.phase !== "lock") return refuse("Too late. They're on the bridge.");
    if (move.type === "pack") {
      if (s.from !== "pack") return refuse("The suitcases are shut.");
      const q = question(s.question!);
      const n = move.n === null ? null : clamp(move.n, 0, mostOf(q));
      if (n !== null && n > sureAbove(q) && !move.sure) return refuse(`${units(n, q.unit)}. Is that right?`);
      s.bags[me] = n;
    } else {
      if (s.from !== "pick") return refuse("Type your number first.");
      if (s.luggage && move.what === me) return refuse("That one is yours. Carry somebody else's.");
      if (!s.pile.includes(move.what)) return refuse("That isn't here to carry.");
      s.picks[me] = move.what;
    }
    return settle(s, table);
  },

  timeout(s, table) {
    if (s.phase === "pack" || s.phase === "pick") return lock(s, table);
    if (s.phase === "lock") return s.from === "pack" ? openPick(s, table) : openShow(s, table);
    if (s.phase === "show") {
      pay(s.scores, s.trip?.points ?? {});
      remember(s);
      if (!table.pocket) return carryOn(s, table);
      s.phase = "tally";
      table.timer(TALLY_SECONDS);
      return s;
    }
    return s.phase === "over" ? s : carryOn(s, table);
  },

  roster(s, table) {
    s.gone = goneFrom(table);
    // If the last one everybody was waiting for has gone home, don't sit there.
    return settle(s, table);
  },

  view(s, me) {
    const packing = s.from === "pack";
    const open = s.phase === "show" || s.phase === "tally" || s.phase === "over";
    const passenger = passengerOf(s);
    const q = wantsLuggage(s) && (packing || s.luggage) ? question(s.question!) : null;
    return {
      phase: s.phase,
      from: s.from,
      crossing: s.crossing,
      crossings: CROSSINGS,
      times: timesOf(s.crossing),
      salvage: SALVAGE * timesOf(s.crossing),
      kind: kindOf(s),
      pile: s.pile.filter((id) => !s.luggage || id !== me).map((id): PileItem => (s.luggage ? { id, name: "", look: "suitcase", owner: id } : { id, name: thing(id).name, look: thing(id).look })),
      limit: packing ? null : { n: s.limit, unit: s.luggage && q ? q.unit : POUNDS },
      passenger: passenger ? { id: passenger, name: thing(passenger).name, look: thing(passenger).look, many: "many" in thing(passenger) } : null,
      question: q ? { id: q.id, ask: q.ask, unit: q.unit, most: mostOf(q), sureAbove: sureAbove(q) } : null,
      noBags: s.noBags,
      in: Object.keys(packing ? s.bags : s.picks),
      talked: s.talked,
      scores: s.scores,
      ...(me ? { mine: s.picks[me], bag: s.bags[me] } : { ...(s.versus ? { versus: s.versus } : {}), ...(s.gossip ? { gossip: s.gossip } : {}) }),
      ...(open && s.trip && s.times
        ? { show: { trip: s.trip, times: s.times, weights: Object.fromEntries(s.pile.map((id) => [id, weightOf(s, id)])), left: leftBehind(s), fact: factOf(s) } }
        : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? `${s.from}:${s.crossing}` : `${s.phase}:${s.crossing}`),

  waiting(s) {
    const done = s.phase === "pack" ? s.bags : s.phase === "pick" ? s.picks : null;
    return done ? Object.keys(s.scores).filter((id) => done[id] === undefined && !s.gone.includes(id)) : [];
  },

  scores: (s) => s.scores,

  results: (s, seats) => (s.phase === "over" ? { ...standings(s.scores, seats), ...(s.pocket ? { after: EVENING_SECONDS } : {}) } : null),

  bot(view, me, rng, table) {
    if (view.phase === "pack") {
      if (view.bag !== undefined || !view.question) return null;
      return { type: "pack", n: madeUp(question(view.question.id).usual, rng), sure: true };
    }
    if (view.phase !== "pick" || view.mine !== undefined || !view.limit) return null;
    const { pile: items, limit } = view;
    // On the luggage crossing it has no idea what the others typed, so it imagines something.
    const usual = view.question ? question(view.question.id).usual : null;
    const weights = items.map((x) => (usual ? madeUp(usual, rng) : guess(thing(x.id).pounds, rng)));
    const already = view.passenger ? guess(thing(view.passenger.id).pounds, rng) : 0;
    return { type: "take", what: items[choose(weights, limit.n, already, present(table.seats).length, rng)].id };
  },
});
