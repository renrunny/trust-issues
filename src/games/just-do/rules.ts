/**
 * What Did I Just Do? Everybody has a secret habit and is paid whenever one of
 * the others does it. It runs under a normal conversation.
 *
 * A game goes: pick, talk (from last call on with `last`), lock, show, page.
 *
 * - "talk" is one long step(). A tap is never out of date in it. Its clock is
 *   cut into short pieces (see PULSE), so nobody may read the time left from
 *   the clock: the second of the game is `from` plus the playhead, and all the
 *   seconds in the state and in the views are seconds of the game.
 * - Nobody knows when the bell will ring, and neither does the state: it is
 *   tossed for while last call goes on. So there is nothing to give away, and
 *   no last second to wait for with a guess that is ready.
 * - "lock" is the breath after the bell. Taps that were on their way count, and
 *   a question that is still open gets its answer.
 * - Payments, guesses and piles are public. Which habit somebody has and what
 *   they were offered is only in their own view.
 */

import { z } from "zod";
import { randInt } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Table, type TableInfo } from "@/hub/contract";
import { names, standings, type Scores } from "@/party/rules";
import { rowOf } from "@/party/row";
import { habitOf, HABITS, outText } from "./content";
import {
  ASK_SECONDS,
  bellRings,
  drawDeck,
  DRY,
  halfOf,
  LAST_WORD,
  LOCK_SECONDS,
  LOCKED_OUT,
  MINUTES,
  nextPulse,
  offerFrom,
  PAGE_SECONDS,
  paysNow,
  PICK_SECONDS,
  putBack,
  REST,
  showTimes,
  talkSeconds,
  watchOf,
  WRONG,
  type Deck,
} from "./engine";
import { headline } from "./told";

/** Who did it and how often, the most often first. */
export type Times = [PlayerId, number][];

/** A habit in words. */
export interface Words {
  text: string;
  note: string | null;
}

export interface Offered extends Words {
  /** What it pays right now, last call included. */
  pays: number;
}

/** Something everybody may know. `n` goes up each time, `at` is the second of the game. `H` is a habit, by id in the state and in words on a screen. */
type NewsOf<H> = { n: number; at: number } & (
  | { type: "paid"; who: PlayerId; by: PlayerId; points: number; /** `by` has done this habit before. */ again: boolean }
  | { type: "caught"; who: PlayerId; by: PlayerId; took: number; habit: H; times: Times }
  | { type: "wrong"; who: PlayerId; by: PlayerId; points: number }
  /** Nobody answered "Did they get it?" */
  | { type: "silent"; who: PlayerId; by: PlayerId }
  | { type: "swapped"; who: PlayerId; habit: H; times: Times }
  | { type: "last" }
);
export type News = NewsOf<Words>;

/** "Did they get it?" `by` is saying it out loud, `who` has the answer on their phone. */
export interface Ask {
  n: number;
  who: PlayerId;
  by: PlayerId;
  until: number;
}

/** One newspaper in the show at the end. */
interface PaperOf<H> {
  who: PlayerId;
  habit: H;
  times: Times;
  /** How long they had had it, in seconds. */
  age: number;
}
export type Paper = PaperOf<Words>;

interface Person {
  /** Three to choose from, by id. Null while they have a habit. */
  offer: string[] | null;
  habit: string | null;
  /** When they chose it, and when it was chosen or last paid. */
  since: number;
  paidAt: number;
  /** Until when the phone rests. */
  rest: number;
  /** How often each of the others has done it. */
  times: Record<PlayerId, number>;
  /** Whom I guessed wrong, and until when I can't guess them again. */
  locks: Record<PlayerId, number>;
}

export interface State {
  phase: "pick" | "talk" | "lock" | "show" | "page" | "over";
  /** Last call: everything pays double, and the bell may ring. Stays true after it. */
  last: boolean;
  /** The second of the game at which the running clock was started. */
  from: number;
  /** When last call begins, and when it really began. */
  talk: number;
  lastFrom: number | null;
  /** Lock: there was a question open when the bell rang, and it is being waited for. */
  held: boolean;
  /** Who is here, in the order of the stools. */
  row: PlayerId[];
  people: Record<PlayerId, Person>;
  piles: Scores;
  /** Peanuts that others were paid for what this person did. */
  made: Scores;
  asks: Ask[];
  news: NewsOf<string>[];
  /** The number of the last news or question. */
  n: number;
  deck: Deck;
  papers: PaperOf<string>[];
}

export type Move =
  /** One of my three. */
  | { type: "take"; n: number }
  /** They have just done my habit. */
  | { type: "saw"; who: string }
  /** I am saying their habit to their face. */
  | { type: "guess"; who: string }
  /** Did they get it? `n` is the question's. */
  | { type: "verdict"; n: number; yes: boolean }
  /** My habit is a dud: three new ones, please. */
  | { type: "swap" };

/** What everybody can see of one person. */
export interface Seen {
  pile: number;
  /** False while they are choosing one. */
  habit: boolean;
  /** How often this habit has paid so far. A habit that hasn't paid yet can't be guessed. */
  paid: number;
}

export interface Mine {
  offer: Offered[] | null;
  /** Show it only while a thumb is down. */
  habit: (Offered & { times: Times }) | null;
  /** Whom I'm paid for, from the left. */
  watch: PlayerId[];
  /** Until when my phone rests after a payment. */
  rest: number;
  /** Until when I can't guess somebody again. Only those where it isn't over. */
  locks: Record<PlayerId, number>;
  /** From when on I may swap a habit that doesn't pay. */
  swapFrom: number;
}

export interface View {
  phase: State["phase"];
  last: boolean;
  /** The second of the game is `from` plus the playhead. */
  from: number;
  /** When last call begins. */
  talk: number;
  held: boolean;
  row: PlayerId[];
  people: Record<PlayerId, Seen>;
  asks: Ask[];
  /** The latest few, oldest first. */
  news: News[];
  /** From the show on, lowest pile first. */
  papers: Paper[];
  /** From the show on. */
  made: Scores | null;
  mine?: Mine;
}

/** So much news is kept. A phone that was away only needs the latest. */
const NEWS_KEPT = 6;
/** Whoever presses Skip ends the piece of clock this much too early. */
const SKIPPED = 1.5;

const clockAt = (s: Pick<State, "from">, table: Pick<TableInfo, "clock">): number => s.from + (table.clock?.elapsed ?? 0);
const wordsOf = (id: string): Words => ({ text: habitOf(id).text, note: habitOf(id).note ?? null });
/** A habit that is out, for everybody but its owner. A tip that was written for the owner is of no use to them. */
const outOf = (id: string, owner: string): Words => ({ text: outText(habitOf(id), owner), note: habitOf(id).kind === "you" ? null : (habitOf(id).note ?? null) });
const paidOf = (p: Person): number => Object.values(p.times).reduce((a, b) => a + b, 0);
const timesOf = (p: Person): Times => Object.entries(p.times).sort((a, b) => b[1] - a[1]);
const nameIn = (table: Pick<Table, "seats">) => (id: PlayerId) => names([id], table.seats);

function report(s: State, news: Record<string, unknown> & { type: News["type"] }, at: number): void {
  s.news = [...s.news, { n: ++s.n, at: Math.round(at * 100) / 100, ...news } as NewsOf<string>].slice(-NEWS_KEPT);
}

/** Three new habits. Whatever they had before is out of the game. */
function offer(s: State, id: PlayerId): void {
  const p = s.people[id];
  p.habit = null;
  p.times = {};
  p.offer = offerFrom(s.deck, habitOf, s.row.length);
}

function seat(s: State, id: PlayerId, pile: number): void {
  s.people[id] = { offer: null, habit: null, since: 0, paidAt: 0, rest: 0, times: {}, locks: {} };
  s.piles[id] = pile;
  s.made[id] = 0;
  offer(s, id);
}

/** Questions that nobody has answered in time go away and cost nobody anything. */
function tidy(s: State, at: number): void {
  for (const ask of s.asks.filter((a) => a.until <= at)) report(s, { type: "silent", who: ask.who, by: ask.by }, at);
  s.asks = s.asks.filter((a) => a.until > at);
}

function talk(s: State, table: Table): State {
  s.phase = "talk";
  s.from = 0;
  table.timer(nextPulse(0, s.talk, null), { steady: true });
  return s;
}

function lastCall(s: State, table: Table): State {
  s.last = true;
  s.lastFrom = s.from;
  report(s, { type: "last" }, s.from);
  table.timer(nextPulse(s.from, s.talk, 0), { steady: true });
  return s;
}

/** The bell. `from` is already the second at which it rang. */
function bell(s: State, table: Table): State {
  s.phase = "lock";
  s.held = false;
  table.timer(LOCK_SECONDS, { steady: true });
  return s;
}

function show(s: State, table: Table): State {
  s.from = clockAt(s, table);
  s.phase = "show";
  s.held = false;
  s.asks = [];
  s.papers = s.row
    .filter((id) => s.people[id].habit !== null)
    .sort((a, b) => s.piles[a] - s.piles[b])
    .map((who) => {
      const p = s.people[who];
      return { who, habit: p.habit!, times: timesOf(p), age: Math.max(0, Math.round(s.from - p.since)) };
    });
  if (!s.papers.length) return page(s, table);
  table.timer(showTimes(s.papers.length).end, { steady: true });
  return s;
}

function page(s: State, table: Table): State {
  s.phase = "page";
  table.timer(PAGE_SECONDS);
  return s;
}

/** Talking is over when fewer than two people are left to do it. */
const alone = (s: State) => s.row.length < 2;

/** A number that depends on the moment and the person and on nothing else. For computers, whose taps are public. */
function toss(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("take"), n: z.number().int().min(0).max(2) }),
    z.object({ type: z.literal("saw"), who: z.string().max(12) }),
    z.object({ type: z.literal("guess"), who: z.string().max(12) }),
    z.object({ type: z.literal("verdict"), n: z.number().int().min(0).max(1e6), yes: z.boolean() }),
    z.object({ type: z.literal("swap") }),
  ]),

  start(table) {
    const s: State = {
      phase: "pick",
      last: false,
      from: 0,
      talk: talkSeconds(Number(table.options.minutes) || MINUTES[1]),
      lastFrom: null,
      held: false,
      row: rowOf(table.seats),
      people: {},
      piles: {},
      made: {},
      asks: [],
      news: [],
      n: 0,
      deck: drawDeck(HABITS, table.rng, table.seen),
      papers: [],
    };
    for (const x of table.seats) seat(s, x.id, 0);
    table.timer(PICK_SECONDS);
    return s;
  },

  move(s, me, move, table) {
    const p = s.people[me];
    const at = clockAt(s, table);
    const name = nameIn(table);
    // The bell has rung, and what was on its way has arrived.
    const late = s.phase === "lock" && s.held;
    if (!p || !s.row.includes(me)) return refuse("You're not in this one.");

    if (move.type === "take") {
      if (s.phase !== "pick" && s.phase !== "talk") return refuse("Too late for a new habit. The bell has rung.");
      const id = p.offer?.[move.n];
      if (!p.offer) return refuse("You already have a habit. Hold to look at it.");
      if (id === undefined) return refuse("Take one of the three.");
      for (const other of p.offer) if (other !== id) putBack(s.deck, habitOf(other));
      p.offer = null;
      p.habit = id;
      p.since = p.paidAt = p.rest = s.phase === "pick" ? 0 : at;
      p.times = {};
      table.markSeen([id]);
      if (s.phase === "pick" && s.row.every((o) => s.people[o].habit)) return talk(s, table);
      return s;
    }

    if (s.phase === "pick") return refuse("Wait until everybody has a habit.");
    if (s.phase !== "talk" && s.phase !== "lock") return refuse("The bell has rung.");

    if (move.type === "verdict") {
      const ask = s.asks.find((a) => a.n === move.n && a.who === me);
      if (!ask || !p.habit) return refuse("That question is gone.");
      s.asks = s.asks.filter((a) => a !== ask);
      if (move.yes) {
        const took = halfOf(s.piles[me]);
        s.piles[me] -= took;
        s.piles[ask.by] += took;
        report(s, { type: "caught", who: me, by: ask.by, took, habit: p.habit, times: timesOf(p) }, at);
        offer(s, me);
      } else {
        // Whoever has less than that gives what they have.
        const points = Math.min(WRONG, s.piles[ask.by]);
        s.piles[ask.by] -= points;
        s.piles[me] += points;
        s.people[ask.by].locks[me] = at + LOCKED_OUT;
        report(s, { type: "wrong", who: me, by: ask.by, points }, at);
      }
      return s.phase === "lock" && s.held && !s.asks.length ? show(s, table) : s;
    }

    if (late) return refuse("The bell has rung.");

    if (move.type === "saw") {
      if (!p.habit) return refuse("Choose a habit first.");
      if (!watchOf(s.row, me).includes(move.who)) return refuse(move.who === me ? "Your own don't count." : "You're only paid for the people beside you.");
      if (at < p.rest) return refuse("Not so fast. You've just been paid.");
      const { often } = habitOf(p.habit);
      const points = paysNow(often, s.last);
      s.piles[me] += points;
      s.made[move.who] += points;
      p.times[move.who] = (p.times[move.who] ?? 0) + 1;
      p.paidAt = at;
      p.rest = at + REST;
      report(s, { type: "paid", who: me, by: move.who, points, again: p.times[move.who] > 1 }, at);
      return s;
    }

    if (move.type === "guess") {
      const { who } = move;
      const them = s.people[who];
      if (who === me) return refuse("You know yours already.");
      if (!them || !s.row.includes(who)) return refuse("They're not here.");
      if (!them.habit) return refuse(`${name(who)} is choosing a new habit right now.`);
      if (!paidOf(them)) return refuse(`${name(who)}'s habit hasn't paid yet. There's nothing to go on.`);
      if ((p.locks[who] ?? 0) > at) return refuse(`You were wrong about ${name(who)} a moment ago. Give it two minutes.`);
      const open = s.asks.find((a) => a.until > at && (a.who === who || a.by === me));
      if (open) return refuse(open.by === me ? "One guess at a time." : `${name(open.by)} is asking ${name(who)} right now.`);
      s.asks = s.asks.filter((a) => a.who !== who && a.by !== me);
      s.asks.push({ n: ++s.n, who, by: me, until: at + ASK_SECONDS });
      return s;
    }

    // Swapping a habit that doesn't pay.
    if (s.phase === "lock") return refuse("The bell has rung.");
    if (!p.habit) return refuse("Take one of the three.");
    if (s.asks.some((a) => a.who === me)) return refuse("Answer first. Did they get it?");
    if (at - p.paidAt < DRY) return refuse("Give it a little longer.");
    report(s, { type: "swapped", who: me, habit: p.habit, times: timesOf(p) }, at);
    offer(s, me);
    return s;
  },

  timeout(s, table) {
    const ran = table.clock;
    if (s.phase === "pick") return alone(s) ? show(s, table) : talk(s, table);
    if (s.phase === "talk") {
      const skipped = !!ran && ran.elapsed < ran.total - SKIPPED;
      s.from = clockAt(s, table);
      tidy(s, s.from);
      if (s.lastFrom === null) {
        if (skipped || s.from >= s.talk - 0.5) return lastCall(s, table);
      } else if (skipped || bellRings(s.from - s.lastFrom, table.rng)) return bell(s, table);
      table.timer(nextPulse(s.from, s.talk, s.lastFrom === null ? null : s.from - s.lastFrom), { steady: true });
      return s;
    }
    if (s.phase === "lock") {
      if (s.held || !s.asks.length) return show(s, table);
      s.held = true;
      s.from = clockAt(s, table);
      for (const ask of s.asks) ask.until = s.from + LAST_WORD;
      table.timer(LAST_WORD, { steady: true });
      return s;
    }
    if (s.phase === "show") return page(s, table);
    if (s.phase === "page") s.phase = "over";
    return s;
  },

  roster(s, table) {
    s.row = rowOf(table.seats);
    // Whoever comes late starts level with the smallest pile, so they are neither ahead nor out of it.
    const others = s.row.filter((id) => s.people[id]);
    for (const id of s.row) if (!s.people[id]) seat(s, id, others.length ? Math.min(...others.map((o) => s.piles[o])) : 0);
    s.asks = s.asks.filter((a) => s.row.includes(a.who) && s.row.includes(a.by));
    if (s.phase === "pick" && !alone(s) && s.row.every((id) => s.people[id].habit)) return talk(s, table);
    if (s.phase === "pick" && alone(s)) return show(s, table);
    if (s.phase === "talk" && alone(s)) {
      s.from = clockAt(s, table);
      return bell(s, table);
    }
    if (s.phase === "lock" && s.held && !s.asks.length) return show(s, table);
    return s;
  },

  view(s, me, table) {
    const at = clockAt(s, table);
    const out = s.phase === "show" || s.phase === "page" || s.phase === "over";
    const p = me === null ? undefined : s.people[me];
    const read = (id: string, owner: PlayerId): Words => (owner === me ? wordsOf(id) : outOf(id, names([owner], table.seats)));
    const offered = (id: string): Offered => ({ ...wordsOf(id), pays: paysNow(habitOf(id).often, s.last) });
    return {
      phase: s.phase,
      last: s.last,
      from: s.from,
      talk: s.talk,
      held: s.held,
      row: s.row,
      people: Object.fromEntries(Object.entries(s.people).map(([id, x]) => [id, { pile: s.piles[id], habit: x.habit !== null, paid: paidOf(x) }])),
      asks: s.asks,
      news: s.news.map((x): News => (x.type === "caught" || x.type === "swapped" ? { ...x, habit: read(x.habit, x.who) } : x)),
      papers: out ? s.papers.map((x) => ({ ...x, habit: read(x.habit, x.who) })) : [],
      made: out ? s.made : null,
      ...(me !== null && p
        ? {
            mine: {
              offer: p.offer?.map(offered) ?? null,
              habit: p.habit === null ? null : { ...offered(p.habit), times: timesOf(p) },
              watch: watchOf(s.row, me),
              rest: p.rest,
              locks: Object.fromEntries(Object.entries(p.locks).filter(([, until]) => until > at)),
              swapFrom: p.paidAt + DRY,
            },
          }
        : {}),
    };
  },

  step: (s) => (s.phase === "lock" ? "talk" : s.phase),

  /** Nobody is waited for while people talk, except for what they have been asked: choose a habit, get it to pay once, "did they get it?" */
  waiting(s) {
    if (s.phase === "pick") return s.row.filter((id) => !s.people[id].habit);
    if (s.phase === "talk") return s.row.filter((id) => !s.people[id].habit || !paidOf(s.people[id]) || s.asks.some((a) => a.who === id));
    if (s.phase === "lock" && s.held) return s.row.filter((id) => s.asks.some((a) => a.who === id));
    return [];
  },

  scores: (s) => s.piles,

  results(s, seats) {
    return s.phase === "over" ? standings(s.piles, seats, headline(s.piles, (id) => names([id], seats))) : null;
  },

  /**
   * Choosing a habit is a secret, so the computer rolls for it. Everything else
   * it does is seen by all, so that depends only on the moment and the person.
   */
  bot(view, me, rng, table) {
    const { mine } = view;
    if (!mine) return null;
    if (view.phase === "pick" || view.phase === "talk") if (mine.offer?.length) return { type: "take", n: randInt(rng, mine.offer.length) };
    if (view.phase !== "talk" && view.phase !== "lock") return null;
    const at = clockAt(view, table);
    const ask = view.asks.find((a) => a.who === me);
    if (ask) return { type: "verdict", n: ask.n, yes: toss(`yes:${ask.n}:${ask.by}`) < 0.55 };
    if (view.phase === "lock" || !mine.habit) return null;
    const now = Math.floor(at / 10);
    // Three payments are enough to have an idea.
    const known = view.row.filter((id) => id !== me && view.people[id].habit && view.people[id].paid >= 3 && mine.locks[id] === undefined && !view.asks.some((a) => a.who === id || a.by === me));
    if (known.length && toss(`guess:${me}:${now}`) < 0.12) return { type: "guess", who: known[Math.floor(toss(`whom:${me}:${now}`) * known.length)] };
    if (at < mine.rest || !mine.watch.length || (view.people[me].paid > 0 && toss(`saw:${me}:${now}`) > 0.3)) return null;
    return { type: "saw", who: mine.watch[Math.floor(toss(`did:${me}:${now}`) * mine.watch.length)] };
  },
});
