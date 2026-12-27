/**
 * Next Hat Pays Nine. Five things that might happen, on the board behind the
 * bar, each with a price that climbs for as long as it doesn't. Everybody puts
 * two coasters on things, and then they talk, look at the door, and try to get
 * each other to yawn.
 *
 * look: how busy is it here? The board is filled to match.
 * play: a quarter of an hour on one steady clock. The hub isn't asked for a
 *   timer per minute or per claim: everything follows from the time that has
 *   passed (engine.ts, sweep()), so it makes no difference whether anybody's
 *   phone was awake to see it.
 * close: the tab is closed. Taps that were on their way still count, and so do
 *   claims that somebody still has to answer. That is this game's "lock", and it
 *   keeps the step() of the stretch before it.
 * tab: everything that happened, printed out.
 *
 * Nothing is secret here except the deck, so nobody is ever asked at the same
 * time as somebody else, and waiting() is empty while the board is up, unless a
 * claim is waiting for one single person.
 */

import { z } from "zod";
import { pickOne, type Rng } from "@/game/rng";
import { defineRules, refuse, type ClockInfo, type PlayerId, type Seat, type Table, type TableInfo } from "@/hub/contract";
import { names, present, standings, zeros, type Scores } from "@/party/rules";
import {
  answer,
  claim,
  CLOSING,
  dropDenied,
  guessWait,
  HIT,
  HUSH,
  inHand,
  LAST,
  onRow,
  openBar,
  pileOf,
  priceOf,
  put,
  roomFor,
  settled,
  shareOf,
  shut,
  sweep,
  takeBack,
  tabTimes,
  walkOut,
  ANSWER,
  type Bar,
  type Busy,
  type Claim,
  type Coaster,
  type Hit,
  type Miss,
  type Row,
  type Trouble,
} from "./engine";
import { THINGS, type Thing } from "./things";
import { tabOf, troubleLine, type Tab } from "./told";

const LOOK_SECONDS = 15;
/** Everybody has said how busy it is: a moment to change your mind. */
const SETTLE_SECONDS = 1.2;
/** For taps that were on their way when time was up. */
const GRACE = 2;

/** On the first board wherever it can happen: it is on the box. */
const FIRST: Record<string, string> = { bar: "hat", restaurant: "hat", home: "the-word-hat" };

const BY_ID: Readonly<Record<string, Thing>> = Object.fromEntries(THINGS.map((t) => [t.id, t]));
const look = (id: string): Thing => BY_ID[id];

export interface State {
  phase: "look" | "play" | "close" | "tab" | "over";
  /** Everybody who has a seat, in the order they sit. */
  people: PlayerId[];
  /** Everything that could go up here, on top what this room hasn't had for longest. */
  pile: string[];
  votes: Record<PlayerId, Busy>;
  settling: boolean;
  /** Null until the board goes up. */
  bar: Bar | null;
  /** Bar time at which the running clock was started. */
  base: number;
  /** Somebody pressed Skip, so the last call came early. */
  hurried: boolean;
  /** How it ended. */
  ended: "hit" | "time" | "alone" | null;
  gone: PlayerId[];
  /** Came in later and hasn't put a coaster down yet. */
  late: PlayerId[];
  tab: Tab | null;
}

export type Move =
  /** How busy it is here. Can be changed until the board goes up. */
  | { type: "busy"; how: Busy }
  /** A coaster of mine onto row `no`: the one from row `from`, or one from my hand. */
  | { type: "put"; no: number; from?: number }
  /** It happened. If somebody has said so already, this is the "yep" to it. */
  | { type: "happened"; no: number }
  | { type: "answer"; no: number; saw: boolean }
  /** I was wrong about that. */
  | { type: "back"; no: number };

/** A thing on the board. The price is priceOf(row, t, view.last). */
export interface RowView extends Row {
  text: string;
  tag: string;
  kind: Thing["kind"];
  joint: boolean;
  /** Everybody's coasters on it, in seat order. One counts from `at + SPIN`. */
  on: Coaster[];
  /** Somebody says it happened, and somebody else has to say so too, before `until`. */
  claim: (Claim & { until: number }) | null;
  /** Who has just been told nope about it, and when they may say it again. */
  hush: Record<PlayerId, number>;
}

export type HitView = Hit & { text: string; tag: string; kind: Thing["kind"] };

export interface View {
  phase: State["phase"];
  /** Look: who has answered. */
  in: PlayerId[];
  /** What the board goes by. Null until it is up. */
  busy: Busy | null;
  /** Bar time is this plus the playhead, in play and close. */
  base: number;
  /** Bar time of the last call, and of its end if nothing happens. */
  last: number;
  end: number;
  hurried: boolean;
  /** So many people fit on one thing. */
  room: number;
  rows: RowView[];
  hits: HitView[];
  miss: (Miss & { tag: string }) | null;
  scores: Scores;
  /** Came in later: with their first coaster they get as many points as whoever has least. */
  late: PlayerId[];
  /** Null while the board is up. */
  ended: State["ended"];
  /** Tab and over. */
  tab: Tab | null;
  /** On my own phone: what I said about how busy it is. */
  vote?: Busy;
}

const timeOf = (s: State, clock: ClockInfo | null): number => s.base + (clock?.elapsed ?? 0);
const placeOf = (table: Pick<Table, "options">): string => String(table.options.where ?? "bar");
/** Whose nope is waited for. A phone that is asleep doesn't keep a claim open. */
const awake = (seats: readonly Seat[]) => seats.filter((x) => !x.gone && x.connected).map((x) => x.id);

/** Starts another steady clock without losing the time. */
function run(s: State, seconds: number, t: number, table: Table): void {
  s.base = t;
  table.timer(Math.max(0.3, seconds), { steady: true });
}

/** Writes down which things have been up, so that this room doesn't get them again soon. */
function remember(bar: Bar, before: readonly string[], table: Table): void {
  const fresh = bar.rows.map((r) => r.id).filter((id) => !before.includes(id));
  if (fresh.length) table.markSeen(fresh);
}

/** Once everybody has said how busy it is. Steady, so that nobody can add to it. */
function ready(s: State, table: Table): void {
  const people = present(table.seats);
  if (s.settling || !people.length || people.some((id) => s.votes[id] === undefined)) return;
  s.settling = true;
  table.timer(SETTLE_SECONDS, { steady: true });
}

function open(s: State, table: Table): State {
  const votes = Object.values(s.votes);
  const busy = (votes.length ? Math.round(votes.reduce((a: number, b) => a + b, 0) / votes.length) : 1) as Busy;
  const people = present(table.seats);
  s.bar = openBar({ pile: s.pile, people, busy, seconds: Number(table.options.minutes ?? 15) * 60, first: FIRST[placeOf(table)], look, scores: zeros(table.seats) });
  s.pile = [];
  s.phase = "play";
  remember(s.bar, [], table);
  run(s, s.bar.end, 0, table);
  return people.length < 2 ? close(s, "alone", 0, table) : s;
}

/** It is over. Whatever is still being said gets its answer, and the show for the last hit is played to its end. */
function close(s: State, ended: State["ended"], t: number, table: Table): State {
  const bar = s.bar!;
  s.phase = "close";
  s.ended = ended;
  shut(bar, t);
  run(s, closing(bar, t), t, table);
  return s;
}

/** How long the tab still has to wait, at bar time `t`. */
function closing(bar: Bar, t: number): number {
  const show = bar.hits.length ? bar.hits.at(-1)!.show + HIT.end + CLOSING - t : 0;
  return Math.max(bar.end + GRACE - t, show, ...bar.claims.map((c) => c.at + ANSWER - t));
}

function print(s: State, table: Table): State {
  const bar = s.bar!;
  s.phase = "tab";
  s.base = bar.end;
  s.tab = tabOf({ hits: bar.hits.map(tagged), rows: bar.rows.map(tagged), nopes: bar.nopes, t: bar.end, last: bar.last, name: (id) => names([id], table.seats) });
  // There is something to read, so this is an ordinary clock: the hub shows it for twice as long, with "Carry on".
  table.timer(tabTimes(s.tab.lines.length, s.tab.notes.length).end);
  return s;
}

/** Somebody who came in later puts a first coaster down, and starts level with whoever has least. A phone that nobody touches gets nothing. */
function welcome(s: State, me: PlayerId): void {
  const { scores } = s.bar!;
  s.late = s.late.filter((id) => id !== me);
  const others = s.people.filter((id) => id !== me && !s.gone.includes(id) && !s.late.includes(id));
  scores[me] = Math.max(scores[me], others.length ? Math.min(...others.map((id) => scores[id])) : 0);
}

const tagged = <T extends { id: string }>(x: T): T & { tag: string } => ({ ...x, tag: look(x.id).tag });

/** Who could still answer this claim. */
const couldAnswer = (c: Claim, people: readonly PlayerId[]) => people.filter((id) => id !== c.by && !c.nope.includes(id));

/** A sensible person, who sees nothing of the bar they sit in. So it says now and then that something has happened, and believes the others most of the time. */
function bot(view: View, me: PlayerId, rng: Rng, table: TableInfo): Move | null {
  if (view.phase === "look") return view.vote === undefined ? { type: "busy", how: pickOne([0, 1, 1, 2] as const, rng) } : null;
  if (view.phase !== "play" && view.phase !== "close") return null;
  const t = view.base + (table.clock?.elapsed ?? 0);
  const ask = view.rows.find((r) => r.claim && r.claim.by !== me && !r.claim.nope.includes(me));
  if (ask) return { type: "answer", no: ask.no, saw: rng() < 0.85 };
  if (view.phase === "close") return null;

  /** What it pays me per minute of waiting, as far as the board tells. */
  const worth = (r: RowView) => {
    const others = r.on.filter((c) => c.by !== me).length;
    return shareOf(priceOf(r, t, view.last), others + 1) / (guessWait(r.start) + Math.max(0, t - r.at) / 180);
  };
  const best = (rows: readonly RowView[], sign = 1) => rows.reduce<RowView | null>((a, r) => (!a || sign * worth(r) > sign * worth(a) ? r : a), null);
  const mine = view.rows.filter((r) => r.on.some((c) => c.by === me));
  const free = best(view.rows.filter((r) => !mine.includes(r) && !r.claim && r.on.length < view.room));
  if (free && inHand({ coasters: view.rows.flatMap((r) => r.on) }, me) > 0) return { type: "put", no: free.no };
  if (rng() < 0.12 && !view.rows.some((r) => r.claim?.by === me)) {
    const up = view.rows.filter((r) => r.at <= t && !r.claim && !(t < r.hush[me]));
    if (up.length) return { type: "happened", no: pickOne(up, rng).no };
  }
  const worst = best(mine, -1);
  if (free && worst && view.end - t > 45 && worth(free) > 1.5 * worth(worst)) return { type: "put", no: free.no, from: worst.no };
  return null;
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("busy"), how: z.union([z.literal(0), z.literal(1), z.literal(2)]) }),
    z.object({ type: z.literal("put"), no: z.number().int().min(1).max(9999), from: z.number().int().min(1).max(9999).optional() }),
    z.object({ type: z.literal("happened"), no: z.number().int().min(1).max(9999) }),
    z.object({ type: z.literal("answer"), no: z.number().int().min(1).max(9999), saw: z.boolean() }),
    z.object({ type: z.literal("back"), no: z.number().int().min(1).max(9999) }),
  ]),

  start(table) {
    table.timer(LOOK_SECONDS);
    return {
      phase: "look",
      people: table.seats.map((x) => x.id),
      // What this room has had lately is only told now. The board goes up a little later.
      pile: pileOf(THINGS, placeOf(table)[0], table.seen, table.rng),
      votes: {},
      settling: false,
      bar: null,
      base: 0,
      hurried: false,
      ended: null,
      gone: table.seats.filter((x) => x.gone).map((x) => x.id),
      late: [],
      tab: null,
    };
  },

  move(s, me, move, table) {
    if (move.type === "busy") {
      if (s.phase !== "look") return refuse("The board is up already.");
      s.votes[me] = move.how;
      ready(s, table);
      return s;
    }
    const { bar } = s;
    if (!bar || (s.phase !== "play" && s.phase !== "close")) return refuse(s.phase === "look" ? "The board isn't up yet." : "Too late. The tab is closed.");
    const t = timeOf(s, table.clock);
    const people = present(table.seats);
    const before = bar.rows.map((r) => r.id);
    const closed = s.phase === "close";
    sweep(bar, t);

    let trouble: Trouble | null = null;
    if (move.type === "put") {
      if (closed) return refuse("Too late. The tab is closed.");
      trouble = put(bar, me, move.no, move.from, people, t);
      if (!trouble && s.late.includes(me)) welcome(s, me);
    } else if (move.type === "happened") {
      const said = bar.claims.find((c) => c.no === move.no);
      // A whole row that shouts "hat" also taps it, and only the first two are needed.
      if (settled(bar, move.no)) return s;
      if (said && said.by !== me) trouble = answer(bar, me, move.no, true, awake(table.seats), t, look);
      else if (said) trouble = "own";
      // Only what was tapped before the time was up, and only if it wasn't a hit that ended it.
      else if (closed && (s.ended !== "time" || t > bar.end + GRACE)) return refuse("Too late. The tab is closed.");
      else trouble = claim(bar, me, move.no, people, Math.min(t, bar.end));
    } else if (move.type === "answer") trouble = answer(bar, me, move.no, move.saw, awake(table.seats), t, look);
    else takeBack(bar, me, move.no, t);

    if (trouble) return refuse(troubleLine(trouble, "no" in move ? onRow(bar, move.no, people.filter((id) => id !== me)).map((id) => names([id], table.seats)) : []));
    remember(bar, before, table);
    if (closed) {
      if (bar.hits.at(-1)?.closes) s.ended = "hit";
      run(s, closing(bar, t), t, table);
    } else if (bar.hits.at(-1)?.closes) close(s, "hit", t, table);
    return s;
  },

  roster(s, table) {
    const was = s.gone;
    s.gone = table.seats.filter((x) => x.gone).map((x) => x.id);
    const { bar } = s;
    const fresh = table.seats.map((x) => x.id).filter((id) => !s.people.includes(id));
    s.people.push(...fresh);
    if (s.phase === "look") {
      ready(s, table);
      return s;
    }
    if (!bar || s.phase === "tab" || s.phase === "over") return s;
    for (const id of fresh) bar.scores[id] = 0;
    s.late.push(...fresh);
    const t = timeOf(s, table.clock);
    sweep(bar, t);
    walkOut(bar, s.gone.filter((id) => !was.includes(id)));
    dropDenied(bar, awake(table.seats), t);
    // One person can't have anything confirmed.
    if (present(table.seats).length < 2) {
      bar.claims = [];
      if (s.phase === "play") return close(s, "alone", t, table);
    }
    if (s.phase === "close") run(s, closing(bar, t), t, table);
    return s;
  },

  timeout(s, table) {
    if (s.phase === "look") return open(s, table);
    if (s.phase === "play") {
      const bar = s.bar!;
      const t = timeOf(s, table.clock);
      const skipped = !!table.clock && table.clock.total - table.clock.elapsed > 0.5;
      sweep(bar, t);
      if (skipped && !s.hurried && t < bar.last + GRACE) {
        // Skip means "we have to go": the last call is now. Also if it began a moment before the thumb came down.
        bar.last = Math.min(bar.last, t);
        bar.end = t + LAST;
        s.hurried = true;
        run(s, LAST, t, table);
        return s;
      }
      return close(s, "time", t, table);
    }
    if (s.phase === "close") {
      sweep(s.bar!, timeOf(s, table.clock));
      return print(s, table);
    }
    s.phase = "over";
    return s;
  },

  view(s, me, table) {
    const bar = s.bar;
    const mine = me && s.votes[me] !== undefined && s.phase === "look" ? { vote: s.votes[me] } : {};
    const common = { phase: s.phase, in: s.phase === "look" ? Object.keys(s.votes) : [], base: s.base, hurried: s.hurried, late: s.late, ended: s.ended, tab: s.tab, ...mine };
    const people = present(table.seats);
    if (!bar) return { ...common, busy: null, last: 0, end: 0, room: roomFor(people.length), rows: [], hits: [], miss: null, scores: zeros(table.seats) };
    // This is a copy, so it can be brought up to date without anybody having tapped anything.
    if (s.phase === "play" || s.phase === "close") sweep(bar, timeOf(s, table.clock));
    const order = table.seats.map((x) => x.id);
    return {
      ...common,
      busy: bar.busy,
      last: bar.last,
      end: bar.end,
      room: roomFor(people.length),
      rows: bar.rows.map((r) => {
        const { text, tag, kind, joint } = look(r.id);
        const c = bar.claims.find((x) => x.no === r.no);
        const on = bar.coasters.filter((x) => x.no === r.no).sort((a, b) => order.indexOf(a.by) - order.indexOf(b.by));
        return { ...r, text, tag, kind, joint: !!joint, on, claim: c ? { ...c, until: c.at + ANSWER } : null, hush: Object.fromEntries(bar.hushed.filter((h) => h.no === r.no).map((h) => [h.id, h.at + HUSH])) };
      }),
      hits: bar.hits.map((h) => ({ ...tagged(h), text: look(h.id).text, kind: look(h.id).kind })),
      miss: bar.miss ? tagged(bar.miss) : null,
      scores: bar.scores,
    };
  },

  // The stretch and its close share a label, so that no tap is lost at the end. A Skip changes it, or a second one that was meant for the same moment would end the game.
  step: (s) => (s.phase === "play" || s.phase === "close" ? (s.hurried ? "play:last" : "play") : s.phase),

  waiting(s) {
    if (s.phase === "look") return s.settling ? [] : s.people.filter((id) => s.votes[id] === undefined && !s.gone.includes(id));
    if (!s.bar || (s.phase !== "play" && s.phase !== "close")) return [];
    // With two of us the other one's phone buzzes. With more, anybody can answer, and nobody is the one who has to.
    const asked = [...new Set(s.bar.claims.flatMap((c) => couldAnswer(c, s.people.filter((id) => !s.gone.includes(id)))))];
    return asked.length === 1 ? asked : [];
  },

  // No scores(): the hub would put them at the top of the phones three seconds before the pieces have landed. They are in the view (see shownScores).

  results: (s, seats) => (s.phase === "over" ? standings(s.bar?.scores ?? zeros(seats), seats) : null),

  bot,
});
