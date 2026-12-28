/**
 * Next Hat Pays Nine: the board, the coasters, the claims and the tab. Pure,
 * and everything there is to tune is at the top, so that the rules, the screens
 * and the simulations agree.
 *
 * All times are "bar time": seconds since the board went up, pauses taken out.
 * Nothing in here has to be called every minute. Prices, coasters and claims
 * follow from the time, so a row of dark phones misses nothing (see sweep()).
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Thing } from "./things";

/* ------------------------------------------------------------------ */
/* Numbers to tune                                                     */
/* ------------------------------------------------------------------ */

/**
 * What stands where. Three things about us and two about the room, and always
 * something likely that pays little beside something rare that pays a lot. Of
 * the next CHOICE things in the deck, "often" takes the likeliest and "rare"
 * the least likely. What happens is replaced by something of the same sort.
 */
export const BOARD: readonly { kind: Thing["kind"]; pick: "often" | "rare" }[] = [
  { kind: "us", pick: "often" },
  { kind: "room", pick: "often" },
  { kind: "us", pick: "often" },
  { kind: "us", pick: "often" },
  { kind: "room", pick: "rare" },
];
const CHOICE = 2;

/**
 * Each. With one each, everybody is paid once in a quarter of an hour instead
 * of twice, and between two people half the evenings end with nothing happening.
 */
export const COASTERS = 2;
/** A coaster counts this many seconds after it was put down. Until then it is still spinning. */
export const SPIN = 30;
/** So long, in seconds, somebody has to say that they saw it too. */
export const ANSWER = 40;
/** After a "nope", the same person can't say it again about the same thing for so long. */
export const HUSH = 30;
/** For whoever noticed something that nobody was on. */
const SPOTTER = 1;
/** The last call begins so long before the time that was agreed. All prices double, and the first hit closes the tab. */
export const LAST_BEFORE = 180;
/** If nothing happens, the last call is over after this. */
export const LAST = 300;
const LAST_TIMES = 2;
/** The board says so this long before it. */
export const LAST_WARNING = 60;
/** Nothing has happened for this long: the board says so. */
export const LULL = 240;

/** The cheapest and the dearest a thing can start. */
const START = { min: 1, max: 9 } as const;
/** Things that take longer or shorter than this, here and tonight, stay in the deck. In minutes. */
const WAIT = { min: 2, max: 45 } as const;

export type Busy = 0 | 1 | 2;
/** Quiet, normal, packed: how much longer it takes until other people do something. */
const CROWD = [2.2, 1, 0.6] as const;

/** Minutes until something happens, here and tonight. The more of us there are, the sooner one of us does it, and the later all of us do. */
export function waitOf(thing: Pick<Thing, "wait" | "kind" | "crowd" | "all">, busy: Busy, people: number): number {
  const others = Math.max(1, people - 1);
  if (thing.all) return (thing.wait * others) / 3;
  if (thing.kind === "us") return thing.wait * (3 / others) ** 0.4;
  return thing.wait * (thing.crowd ? CROWD[busy] : 1);
}

/**
 * What a thing starts with, from the minutes it takes: 1 up to 4 minutes, 2 up
 * to 6, 3 up to 8, 5 at 10, and 9 from 14 on. Much steeper than the minutes
 * themselves, because rare things often don't come before the evening is over;
 * otherwise sitting on whatever is cheapest would be as good as thinking.
 */
export const startOf = (wait: number): number => Math.min(START.max, Math.max(START.min, Math.round(0.1 * wait + 0.04 * wait * wait)));
/** The other way round: what the price it started with says about the minutes. For sensible computers. */
export const guessWait = (start: number): number => (start >= START.max ? 18 : (Math.sqrt(0.01 + 0.16 * start) - 0.1) / 0.08);

/* ------------------------------------------------------------------ */
/* What is on the bar                                                  */
/* ------------------------------------------------------------------ */

export interface Row {
  /** Every thing that goes up gets the next number, so that a tap can't hit whatever has just replaced it. */
  no: number;
  /** The thing (see things.ts). */
  id: string;
  /** The price it went up with. */
  start: number;
  /** When it went up. Can be a few seconds ahead: then it is still being written. */
  at: number;
}

export interface Coaster {
  by: PlayerId;
  /** The row's number. */
  no: number;
  /** When it was put there. It counts from `at + SPIN`. */
  at: number;
}

/** "It happened", waiting for somebody else to say so too. One at a time on each row, and one at a time from each person. */
export interface Claim {
  no: number;
  by: PlayerId;
  at: number;
  /** What it pays, and whose coasters counted, at that very moment. In seat order. */
  price: number;
  on: PlayerId[];
  /** Whose coasters lay on it and didn't count yet, because they were still spinning. */
  early: PlayerId[];
  /** Who has said nope so far. */
  nope: PlayerId[];
}

/** One line of the tab: something that really happened. */
export interface Hit {
  /** From 1. */
  n: number;
  no: number;
  id: string;
  /** Where on the board it was, from 0. */
  row: number;
  price: number;
  /** Whose coasters counted, in seat order. Empty: nobody's, and whoever noticed gets SPOTTER. */
  on: PlayerId[];
  /** Whose were still spinning. */
  early: PlayerId[];
  /** What each of them got (or the one who noticed). */
  each: number;
  by: PlayerId;
  witness: PlayerId;
  /** When it happened, and how long it had been on the board, in seconds. */
  at: number;
  age: number;
  /** During the last call, so the price is the doubled one. */
  last: boolean;
  /** It ended the game. */
  closes: boolean;
  /** When every phone plays the show for it (see HIT). */
  show: number;
}

/** The last claim that came to nothing. */
export interface Miss {
  why: "nope" | "ignored" | "back";
  id: string;
  by: PlayerId;
  /** Who said nope. */
  nope: PlayerId[];
  at: number;
}

export interface Bar {
  rows: Row[];
  /** Those that lie on something. The others are in their owners' hands. */
  coasters: Coaster[];
  claims: Claim[];
  hits: Hit[];
  miss: Miss | null;
  /** Who has been told nope about which row, and when. */
  hushed: { id: PlayerId; no: number; at: number }[];
  /** How often everybody has said nope tonight. */
  nopes: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  /** What is still to come. Never shown to anybody. */
  deck: Record<Thing["kind"], string[]>;
  /** The highest number a row has. */
  no: number;
  /** When the last call begins, and when it is over: as planned, or once the tab is closed as it really was. */
  last: number;
  end: number;
  /** What the prices go by: how busy it is, and how many of us there were when the board went up. */
  busy: Busy;
  people: number;
}

export type Lookup = (id: string) => Thing;

/* ------------------------------------------------------------------ */
/* The shows                                                           */
/* ------------------------------------------------------------------ */

/** From the "yep" until all phones begin the show together. */
export const HIT_LEAD = 1.2;
/** When things happen in it, in seconds from `hit.show`. The bang at 0 runs along the bar: on each phone it comes a little later than on the one to its left (GUST at most, see shows.ts). */
export const HIT = {
  /** The line is struck through. */
  strike: 0.6,
  /** The price jumps off the board. It is up in the air at `up`, for as long as it takes to read it and to want it. */
  jump: 1.2,
  up: 1.5,
  /** A crack goes through it, and it breaks into as many pieces as there are coasters on it. */
  crack: 1.95,
  split: 2.15,
  /** The pieces land, and the scores go up. A little later it sinks in. */
  land: 2.5,
  sink: 2.85,
  words: 3,
  /** The eraser goes over the row, once the words have been read, and the new thing is written. */
  wipe: 5.7,
  chalk: 6.2,
  end: 7.4,
} as const;
export const GUST = 0.12;
/** After the hit that closes the tab: the lights go up, before the tab is printed. */
export const CLOSING = 1.8;

export interface TabTimes {
  /** Each line of the tab. */
  lines: number[];
  /** The remarks under it, one after the other. */
  notes: number[];
  /** Who got how much, and the winner. */
  totals: number;
  end: number;
}

/** When things are printed, in seconds. */
export function tabTimes(lines: number, notes: number): TabTimes {
  const gap = lines <= 6 ? 0.6 : 3.6 / lines;
  const list = Array.from({ length: lines }, (_, i) => 0.8 + i * gap);
  const after = (list.at(-1) ?? 0.2) + 0.9;
  const more = Array.from({ length: notes }, (_, i) => after + i * 1.4);
  const totals = (more.at(-1) ?? after - 1.4) + 1.6;
  return { lines: list, notes: more, totals, end: Math.max(8, totals + 5) };
}

/* ------------------------------------------------------------------ */
/* Looking at the board                                                */
/* ------------------------------------------------------------------ */

/** What a row pays at bar time `t`: one more for every full minute, and all of it doubled during the last call. */
export function priceOf(row: Pick<Row, "start" | "at">, t: number, last: number): number {
  return (row.start + Math.max(0, Math.floor((t - row.at) / 60))) * (t >= last ? LAST_TIMES : 1);
}

/** Every moment until `end` at which this row's price goes up. */
export const risesOf = (row: Pick<Row, "at">, end: number): number[] => Array.from({ length: Math.max(0, Math.floor((end - row.at) / 60)) }, (_, k) => row.at + (k + 1) * 60);

/** Shared, and rounded up. */
export const shareOf = (price: number, coasters: number): number => Math.ceil(price / Math.max(1, coasters));

/** So many people fit on one thing: somebody always has to stay off it, or who would do it? With two of us it is taken by one, so nobody can hide behind the other. */
export const roomFor = (people: number): number => Math.max(1, people - 1);

/** Seconds until a coaster counts. 0: it does. */
export const spinLeft = (c: Pick<Coaster, "at">, t: number): number => Math.max(0, c.at + SPIN - t);

const rowOf = (bar: Pick<Bar, "rows">, no: number): Row | undefined => bar.rows.find((r) => r.no === no);

/** Everybody with a coaster on this row, spinning or not. */
export function onRow(bar: Pick<Bar, "coasters">, no: number, people: readonly PlayerId[]): PlayerId[] {
  return people.filter((id) => bar.coasters.some((c) => c.by === id && c.no === no));
}

/** Whose coasters on it count right now. */
function countingOn(bar: Pick<Bar, "coasters">, no: number, people: readonly PlayerId[], t: number): PlayerId[] {
  return people.filter((id) => bar.coasters.some((c) => c.by === id && c.no === no && spinLeft(c, t) === 0));
}

/** How many coasters somebody still has in their hand. */
export const inHand = (bar: Pick<Bar, "coasters">, me: PlayerId): number => Math.max(0, COASTERS - bar.coasters.filter((c) => c.by === me).length);

/* ------------------------------------------------------------------ */
/* What a screen draws while a show is on                              */
/* ------------------------------------------------------------------ */

/** What stands in place `i` at bar time `t`: until it has been wiped off, still the thing that has just happened. */
export function standing<R, H extends Pick<Hit, "row" | "show">>(i: number, rows: readonly R[], hits: readonly H[], t: number): R | H {
  return hits.find((h) => h.row === i && t < h.show + HIT.wipe) ?? rows[i];
}

/** The scores as far as the pieces have landed at bar time `t`. */
export function shownScores(scores: Readonly<Record<PlayerId, number>>, hits: readonly Pick<Hit, "on" | "by" | "each" | "show">[], t: number): Record<PlayerId, number> {
  const out = { ...scores };
  for (const h of hits) if (t < h.show + HIT.land) for (const id of h.on.length ? h.on : [h.by]) out[id] -= h.each;
  return out;
}

/* ------------------------------------------------------------------ */
/* Writing on the board                                                */
/* ------------------------------------------------------------------ */

/** The whole pile, shuffled, with what this room hasn't had for longest on top. */
export function pileOf(things: readonly Thing[], where: string, seen: Readonly<Record<string, number>>, rng: Rng): string[] {
  return shuffle(things.filter((t) => t.where.includes(where)), rng)
    .map((t, i) => ({ id: t.id, seen: seen[t.id] ?? 0, i }))
    .sort((a, b) => a.seen - b.seen || a.i - b.i)
    .map(({ id }) => id);
}

/** What of the pile can really happen tonight, in the same order. */
export function deckOf(pile: readonly string[], busy: Busy, people: number, look: Lookup): Bar["deck"] {
  const of = (kind: Thing["kind"]) =>
    pile.filter((id) => {
      const wait = waitOf(look(id), busy, people);
      return look(id).kind === kind && wait >= WAIT.min && wait <= WAIT.max;
    });
  return { us: of("us"), room: of("room") };
}

/** Takes the next thing for row `i` out of the deck. Never two of the same sort on one board. */
function draw(bar: Bar, i: number, others: readonly Row[], look: Lookup): string {
  const { kind, pick } = BOARD[i];
  const deck = bar.deck[kind];
  const likes = others.map((r) => look(r.id).like).filter((x) => x !== undefined);
  const free = deck.filter((id) => !others.some((r) => r.id === id) && !likes.some((l) => l === look(id).like));
  const wait = (id: string) => waitOf(look(id), bar.busy, bar.people);
  const best = (free.length ? free : deck).slice(0, CHOICE).reduce((a, b) => ((pick === "rare" ? wait(b) > wait(a) : wait(b) < wait(a)) ? b : a));
  // It goes to the bottom of the pile, so the deck never runs out.
  bar.deck[kind] = [...deck.filter((id) => id !== best), best];
  return best;
}

function write(bar: Bar, id: string, at: number, look: Lookup): Row {
  return { no: ++bar.no, id, start: startOf(waitOf(look(id), bar.busy, bar.people)), at };
}

/** The first board. `first` is on it whatever the deck says, if it can happen here at all. */
export function openBar(args: { pile: readonly string[]; people: readonly PlayerId[]; busy: Busy; seconds: number; first?: string; look: Lookup; scores: Record<PlayerId, number> }): Bar {
  const { pile, people, busy, seconds, first, look, scores } = args;
  const deck = deckOf(pile, busy, people.length, look);
  const last = seconds - LAST_BEFORE;
  const bar: Bar = { rows: [], coasters: [], claims: [], hits: [], miss: null, hushed: [], nopes: {}, scores, deck, no: 0, last, end: last + LAST, busy, people: people.length };
  const rows: (Row | null)[] = BOARD.map(() => null);
  // The one that is sure to be there goes up before the others, so that they are chosen to go with it.
  const sure = first !== undefined && (deck.us.includes(first) || deck.room.includes(first)) ? look(first) : null;
  if (sure) {
    rows[BOARD.findIndex((b) => b.kind === sure.kind)] = write(bar, sure.id, 0, look);
    bar.deck[sure.kind] = [...bar.deck[sure.kind].filter((id) => id !== sure.id), sure.id];
  }
  for (let i = 0; i < rows.length; i++) rows[i] ??= write(bar, draw(bar, i, rows.filter((r) => r !== null), look), 0, look);
  bar.rows = rows.filter((r) => r !== null);
  return bar;
}

/** Something new goes up. Coasters on the old thing go back to their owners. */
function replace(bar: Bar, no: number, at: number, look: Lookup): void {
  const i = bar.rows.findIndex((r) => r.no === no);
  if (i < 0) return;
  bar.coasters = bar.coasters.filter((c) => c.no !== no);
  bar.rows[i] = write(bar, draw(bar, i, bar.rows.filter((r) => r.no !== no), look), at, look);
}

function drop(bar: Bar, claim: Claim, why: Miss["why"], at: number): void {
  const row = rowOf(bar, claim.no);
  bar.claims = bar.claims.filter((c) => c !== claim);
  if (row) bar.miss = { why, id: row.id, by: claim.by, nope: claim.nope, at };
}

/**
 * Drops the claims that nobody has answered by `t`. Call it before anything
 * else. The same bar and the same time always give the same answer, so a view
 * may do it on its own copy.
 */
export function sweep(bar: Bar, t: number): Bar {
  for (const c of [...bar.claims]) if (t >= c.at + ANSWER) drop(bar, c, "ignored", c.at + ANSWER);
  bar.hushed = bar.hushed.filter((h) => t < h.at + HUSH);
  return bar;
}

/* ------------------------------------------------------------------ */
/* What people do                                                      */
/* ------------------------------------------------------------------ */

/** Why something can't be done right now. */
export type Trouble =
  /** That thing isn't there any more. */
  | "gone"
  /** Nobody is waiting for my answer any more. */
  | "over"
  /** It hasn't been written yet. */
  | "new"
  /** Somebody has said that it happened, and that has to be answered first. */
  | "claimed"
  /** Everybody else is on it. */
  | "full"
  /** My coaster is there already. */
  | "there"
  /** I have a claim open already. */
  | "busy"
  /** They have just told me nope. */
  | "hushed"
  /** I can't confirm my own. */
  | "own";

/**
 * Puts a coaster of mine on a row: the one from row `from`, or else one from my
 * hand. If I have none there and don't say which, the one that has been out for
 * longest moves.
 */
export function put(bar: Bar, me: PlayerId, no: number, from: number | undefined, people: readonly PlayerId[], t: number): Trouble | null {
  if (!rowOf(bar, no)) return "gone";
  if (bar.claims.some((c) => c.no === no)) return "claimed";
  if (bar.coasters.some((c) => c.by === me && c.no === no)) return "there";
  if (onRow(bar, no, people).length >= roomFor(people.length)) return "full";
  const mine = bar.coasters.filter((c) => c.by === me).sort((a, b) => a.at - b.at);
  const old = mine.find((c) => c.no === from) ?? (inHand(bar, me) ? undefined : mine[0]);
  bar.coasters = [...bar.coasters.filter((c) => c !== old), { by: me, no, at: t }];
  return null;
}

/** "It happened." What it pays and to whom is settled now; whether it did is up to somebody else. */
export function claim(bar: Bar, me: PlayerId, no: number, people: readonly PlayerId[], t: number): Trouble | null {
  const row = rowOf(bar, no);
  if (!row) return "gone";
  if (t < row.at) return "new";
  if (bar.claims.some((c) => c.no === no)) return "claimed";
  if (bar.claims.some((c) => c.by === me)) return "busy";
  if (bar.hushed.some((h) => h.id === me && h.no === no)) return "hushed";
  const on = countingOn(bar, no, people, t);
  bar.claims.push({ no, by: me, at: t, price: priceOf(row, t, bar.last), on, early: onRow(bar, no, people).filter((id) => !on.includes(id)), nope: [] });
  return null;
}

/** I was wrong about that. If it has been settled in the meantime, there is nothing to take back. */
export function takeBack(bar: Bar, me: PlayerId, no: number, t: number): void {
  const mine = bar.claims.find((c) => c.no === no && c.by === me);
  if (mine) drop(bar, mine, "back", t);
}

/** This thing has happened, and somebody has said so already. Whoever says it again is right, and changes nothing. */
export const settled = (bar: Pick<Bar, "hits">, no: number): boolean => bar.hits.some((h) => h.no === no);

/** "Yep": one is enough. "Nope" only settles it once everybody who is `awake` has said so. */
export function answer(bar: Bar, me: PlayerId, no: number, saw: boolean, awake: readonly PlayerId[], t: number, look: Lookup): Trouble | null {
  const c = bar.claims.find((x) => x.no === no);
  if (!c) return saw && !settled(bar, no) ? "over" : null;
  if (c.by === me) return "own";
  if (saw) {
    bar.claims = bar.claims.filter((x) => x !== c);
    settle(bar, c, me, t, look);
  } else if (!c.nope.includes(me)) {
    c.nope.push(me);
    bar.nopes[me] = (bar.nopes[me] ?? 0) + 1;
    dropDenied(bar, awake, t);
  }
  return null;
}

/** Drops every claim that everybody else who is awake has said nope to. Also when somebody leaves who hadn't. */
export function dropDenied(bar: Bar, awake: readonly PlayerId[], t: number): void {
  for (const c of [...bar.claims]) {
    if (!c.nope.length || !awake.every((id) => id === c.by || c.nope.includes(id))) continue;
    bar.hushed.push({ id: c.by, no: c.no, at: t });
    drop(bar, c, "nope", t);
  }
}

function settle(bar: Bar, c: Claim, witness: PlayerId, t: number, look: Lookup): void {
  const row = rowOf(bar, c.no)!;
  const last = c.at >= bar.last;
  const each = c.on.length ? shareOf(c.price, c.on.length) : SPOTTER;
  // Two things at once: the second show waits for the first.
  const show = Math.max(t + HIT_LEAD, (bar.hits.at(-1)?.show ?? -Infinity) + HIT.end);
  bar.hits.push({
    n: bar.hits.length + 1,
    no: c.no,
    id: row.id,
    row: bar.rows.indexOf(row),
    price: c.price,
    on: c.on,
    early: c.early,
    each,
    by: c.by,
    witness,
    at: c.at,
    age: c.at - row.at,
    last,
    closes: last && c.on.length > 0,
    show,
  });
  for (const id of c.on.length ? c.on : [c.by]) bar.scores[id] = (bar.scores[id] ?? 0) + each;
  replace(bar, c.no, show + HIT.chalk, look);
}

/** Nothing on the board changes any more. */
export function shut(bar: Bar, t: number): void {
  bar.end = Math.min(bar.end, t);
}

/** Somebody has left, and takes their coasters along. */
export function walkOut(bar: Bar, gone: readonly PlayerId[]): void {
  bar.coasters = bar.coasters.filter((c) => !gone.includes(c.by));
}
