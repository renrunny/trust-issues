/**
 * Exhibit A. Everybody gets a secret order ("a terrible weapon"), runs, and
 * comes back with a real thing. One after the other they hold it up without a
 * word while the rest pick the order it was for. The judge stamps the right
 * one, and whoever wasn't understood by everybody has to explain themselves.
 * After every round the room votes for Exhibit A.
 *
 * A round goes: fetch, docket, then for each exhibit look, lock, stamp and
 * (maybe) defend, and at the end vote, lock and verdict. "lock" is one second
 * in which nothing can be changed on screen any more but taps that were
 * already on their way still count, which is why it shares its step() with the
 * moment before it.
 *
 * Nobody is ever locked out: whoever comes back after the court has started
 * goes to the end of the line and pays a point for it. Without that point it
 * would pay to stay out, read the board, and only then choose an object.
 */

import { z } from "zod";
import { pickOne, shuffle, type Rng } from "@/game/rng";
import { defineRules, refuse, type PlayerId, type Results, type Table, type TableInfo } from "@/hub/contract";
import { names, pay, present, standings, zeros, type Scores } from "@/party/rules";
import { JUDGE, type Occasion } from "./content/judge";
import { aboutOf, drawDeck, idOf, nameCards, orderOf, type Deal } from "./deck";
import {
  count,
  KNOCKS,
  letterOf,
  lineUp,
  lookSeconds,
  PAIRS_FROM,
  prizeFor,
  rule,
  SECONDS,
  sittingSizes,
  speakerOf,
  squeezeIn,
  stampTimes,
  verdictTimes,
  VOTE_FROM,
  type Ruling,
  type Stand,
  type Verdict,
} from "./engine";

export type Phase = "fetch" | "docket" | "look" | "stamp" | "defend" | "vote" | "lock" | "verdict" | "over";

/** A round's favorite, for the shelf at the end. */
export interface Kept {
  round: number;
  id: PlayerId;
  card: string;
}

/**
 * Where it says "card" below, it is an order's id, and in the last round an
 * order with a person (see cardFor in deck.ts).
 */
export interface State {
  phase: Phase;
  /** What "lock" came after. */
  from: "fetch" | "look" | "vote";
  round: number;
  rounds: number;
  /** Everybody who hasn't left. */
  here: PlayerId[];
  deck: Deal[][];

  /* The clock. The hub stretches every clock for a relaxed table, so whoever restarts one has to know by how much. */
  /** What we last asked the hub for. */
  asked: number;
  /** 1, or more at a relaxed table. Null until a clock has told us. */
  pace: number | null;
  /** How long this run had been going when its clock was last restarted. */
  ran: number;
  /** The clock has been cut short, because everybody is done (2), or everybody who can be reached (1). */
  hurried: 0 | 1 | 2;

  /* This round. */
  /** Who shares a board with whom, in the order in which they'll stand up. */
  sittings: PlayerId[][];
  /** The cards on each sitting's board, as the TV lists them. */
  boards: string[][];
  orders: Record<PlayerId, string>;
  spares: Record<PlayerId, string>;
  back: PlayerId[];
  /** How often each has banged the gavel, and how many seconds that took off this run. */
  knocks: Record<PlayerId, number>;
  taken: number;
  /** The court sat down in front of nothing, and then somebody came after all: it sits down once more. */
  reopened: boolean;
  /** Still running around, as far as anybody knows, though the court has started. */
  out: PlayerId[];
  /** Came back after the court had started. */
  late: PlayerId[];
  letters: Record<PlayerId, string>;
  /** People stand up two at a time. */
  pairs: boolean;
  line: Stand[];
  turn: number;
  /** Cards that have been stamped, and whose they were. */
  solved: Record<string, PlayerId>;
  /** Who has used up their objection. */
  objected: PlayerId[];
  votes: Record<PlayerId, PlayerId>;
  /** Whom everybody voted for last time. */
  lastVotes: Record<PlayerId, PlayerId>;
  /** The judge has asked them by name for their vote. */
  called: PlayerId[];
  verdict: Verdict | null;

  /* The exhibit (or two) on the stand. */
  matches: Record<PlayerId, Record<PlayerId, string>>;
  ruling: Ruling | null;
  speaker: PlayerId | null;
  objections: Objection[];

  /** How often each has had to explain themselves. */
  spoke: Record<PlayerId, number>;
  kept: Kept[];
  /** All votes each has had. Settles a tie at the end. */
  liked: Record<PlayerId, number>;
  /** Right matches in the whole game, and how many there could have been. */
  hits: number;
  tries: number;
  says: { line: string; who: PlayerId[] };
  /** Lines the judge has used up, as "occasion:number". */
  said: string[];
  scores: Scores;
}

export type Move =
  | { type: "back" }
  | { type: "swap" }
  | { type: "knock" }
  | { type: "match"; of: PlayerId; order: string }
  | { type: "object" }
  /** `answered`: whether this phone had heard that somebody has a question. */
  | { type: "rest"; answered?: boolean }
  /** "I've got nothing. Let me judge." */
  | { type: "judge" }
  | { type: "vote"; for: PlayerId };

export interface Objection {
  by: PlayerId;
  reply: string;
  /** They may ask one question, and the speaker has to answer it. Only the first one to each exhibit. */
  sustained: boolean;
}

export interface OrderView {
  id: string;
  text: string;
  /** In the last round: the person in the text. */
  about?: PlayerId;
  /** Whose it turned out to be, once it has been stamped. */
  by?: PlayerId;
}

export interface ExhibitView {
  id: PlayerId;
  /** "B", "C", ... */
  letter: string;
  /** Brought in after the court had started. */
  late?: true;
}

export interface View {
  phase: Phase;
  /** During "lock": what has just closed. */
  from: "fetch" | "look" | "vote";
  round: number;
  rounds: number;
  /** What a right match is worth, to both sides: 1, and 2 in the last round. */
  times: number;
  /** What Exhibit A wins in every round. */
  prize: number;
  /** The one line of text on the TV. */
  says: string;
  /** Who has done what this moment asks for: is back, has matched everything, has voted. */
  in: PlayerId[];
  scores: Scores;
  /** During the run: how often each has banged the gavel ... */
  knocks: Record<PlayerId, number>;
  /** ... and how many seconds that took off the clock. Fewer than bangs, because the end of a run can't be hurried ... */
  taken: number;
  /** ... which is when the clock shows no more than this. */
  tooLate: number;
  /** After the run: who is still out there and may still come. */
  out: PlayerId[];
  /** From the docket on: everybody with an exhibit, in the order they stand up. */
  exhibits: ExhibitView[];
  /** Six orders, from the docket until the last exhibit has been explained. In the last round the two names for an order are next to each other. */
  board: OrderView[];
  /** On the stand now: one person, or two. Empty when nobody is. */
  stand: PlayerId[];
  /** While it is being stamped (play it by stampTimes(cases.length)), and still there while somebody explains. */
  stamp?: Ruling & { /** Orders on this board that nobody brought anything for; only with its last stamp. */ nobodys: string[] };
  /** Who has to explain. */
  speaker: PlayerId | null;
  objections: Objection[];
  /** What everybody had been asked for, once this round's stamps are done. */
  lineup?: (ExhibitView & { text: string })[];
  /** During the vote: whom the judge has just asked for their vote by name. */
  called: PlayerId[];
  /** The vote, opened. Play it by verdictTimes(votes.length, winners.length). */
  verdict?: Verdict;
  /** Every Exhibit A so far. */
  kept: { round: number; id: PlayerId; text: string }[];
  /** Only on a player's own phone. */
  mine?: {
    order: string;
    /** In the last round: the person in it. */
    about: PlayerId | null;
    canSwap: boolean;
    back: boolean;
    /** The court has started without me, and "I'm back" still works. */
    canReturn: boolean;
    /** Bangs of the gavel I have left. 0 when it can't hurry anybody any more. */
    knocks: number;
    /** Whose exhibit to match now, or null when there is nothing (left) to match. */
    ask: PlayerId | null;
    /** Exhibit to order, for what is on the stand now. Can be changed until hands are off. */
    picks: Record<PlayerId, string>;
    /** My own order, if it is on this board. It can't be anybody else's. */
    own: string | null;
    /** I haven't used this round's objection. */
    canObject: boolean;
    vote: PlayerId | null;
    /** Whom I can't vote for this time, because I did last time. */
    barred: PlayerId | null;
  };
}

/* ------------------------------------------------------------------ */
/* Small things                                                        */
/* ------------------------------------------------------------------ */

const timesOf = (s: State) => (s.round === s.rounds ? 2 : 1);
/** The moment we are in, "lock" counting as the one before it. */
const momentOf = (s: State) => (s.phase === "lock" ? s.from : s.phase);
/** Two people can only score together, so nothing sets them against each other. */
const isTeam = (table: Pick<TableInfo, "seats">) => table.seats.length === 2;

/** Lets the judge say something it hasn't said yet tonight. */
function line(s: State, about: Occasion, rng: Rng): string {
  const lines: readonly string[] = JUDGE[about];
  const all = lines.map((_, i) => `${about}:${i}`);
  let left = all.filter((k) => !s.said.includes(k));
  if (!left.length) {
    s.said = s.said.filter((k) => !all.includes(k));
    left = all;
  }
  const key = pickOne(left, rng);
  s.said.push(key);
  return lines[all.indexOf(key)];
}

function say(s: State, table: Table, about: Occasion, who: PlayerId[] = []): void {
  s.says = { line: line(s, about, table.rng), who };
}

/** What the judge says, with the names filled in. */
function fill(line: string, who: readonly PlayerId[], table: Pick<TableInfo, "seats">): string {
  const all = who.length > 3 ? "some of you" : names(who, table.seats);
  const out = line.replaceAll("{names}", all).replaceAll("{name}", names(who.slice(0, 1), table.seats));
  // "some of you" can start a sentence in the middle of a line too.
  return out.replace(/(^|[.?] )(\S)/g, (_, stop: string, first: string) => stop + first.toUpperCase());
}

function text(card: string, table: Pick<TableInfo, "seats">): string {
  const about = aboutOf(card);
  return (orderOf(card)?.text ?? "").replaceAll("{name}", about ? names([about], table.seats) : "");
}

const onStand = (s: State): PlayerId[] => (s.line[s.turn]?.who ?? []).filter((id) => s.here.includes(id));
const boardUp = (s: State): string[] => s.boards[s.line[s.turn]?.board ?? 0] ?? [];
const exhibitors = (s: State): PlayerId[] => s.line.flatMap((x) => x.who);
const fresh = (s: State): boolean => s.turn >= 0 && s.line[s.turn]?.board !== s.line[s.turn - 1]?.board;

/** Whoever isn't on the stand. Two people who stand there together have their hands full. */
function jury(s: State): PlayerId[] {
  const up = onStand(s);
  const rest = s.here.filter((id) => !up.includes(id));
  return rest.length ? rest : up.length > 1 ? up : [];
}

/** The exhibits this juror still has to match. */
const open = (s: State, me: PlayerId): PlayerId[] => (jury(s).includes(me) ? onStand(s).filter((id) => id !== me && s.matches[id]?.[me] === undefined) : []);
/** Whom this juror can vote for. Nobody who has left: the prize would go to somebody who isn't there. */
const choices = (s: State, me: PlayerId): PlayerId[] => exhibitors(s).filter((id) => id !== me && s.here.includes(id));
/** Everybody who could vote for somebody. */
const voters = (s: State): PlayerId[] => s.here.filter((id) => choices(s, id).length > 0);

/** Never for the same person twice in a row, unless that would leave no choice. */
function barred(s: State, me: PlayerId): PlayerId | null {
  const last = s.lastVotes[me];
  const others = choices(s, me);
  return last && others.length > 2 && others.includes(last) ? last : null;
}

function missing(s: State): PlayerId[] {
  const at = momentOf(s);
  if (at === "fetch") return s.here.filter((id) => s.orders[id] !== undefined && !s.back.includes(id));
  if (at === "look") return jury(s).filter((id) => open(s, id).length > 0);
  if (at === "vote") return voters(s).filter((id) => s.votes[id] === undefined);
  return [];
}

/** The court has started without them, but the last exhibit on their board hasn't been stamped yet. */
function canReturn(s: State, me: PlayerId): boolean {
  if (s.orders[me] === undefined || s.back.includes(me)) return false;
  const at = momentOf(s);
  if (at === "docket") return true;
  if (at !== "look" && at !== "stamp" && at !== "defend") return false;
  const mine = s.sittings.findIndex((x) => x.includes(me));
  const now = s.line[s.turn].board;
  return now < mine || (now === mine && (at === "look" || s.line.some((x, i) => i > s.turn && x.board === mine)));
}

/** Who is still running around, as far as anybody knows, and may still come. */
const stillOut = (s: State): PlayerId[] => s.out.filter((id) => canReturn(s, id));

/* ------------------------------------------------------------------ */
/* The clock                                                           */
/* ------------------------------------------------------------------ */

/** The hub's normal and relaxed pace. */
const PACES = [1, 1.5];

/** Finds out how much the hub stretches our clocks. Extra time from the host doesn't fool it: see the test. */
function learnPace(s: State, table: Table): void {
  if (!table.clock || table.clock.steady) return;
  const pace = table.clock.total / s.asked;
  s.pace = PACES.find((p) => Math.abs(p - pace) < 0.002) ?? s.pace;
}

/** Everything about clocks is in unstretched seconds from here on. */
const elapsed = (s: State, table: Pick<TableInfo, "clock">) => (table.clock?.elapsed ?? 0) / (s.pace ?? 1);
const left = (s: State, table: Pick<TableInfo, "clock">) => (table.clock ? table.clock.total / (s.pace ?? 1) - elapsed(s, table) : 0);

function run(s: State, table: Table, seconds: number): void {
  s.ran += elapsed(s, table);
  s.asked = seconds;
  // Everybody is listening to whoever explains their thing.
  table.timer(seconds, { quiet: s.phase === "defend" });
}

/** Cuts the clock short, never the other way round. */
function cut(s: State, table: Table, seconds: number): void {
  // Before we know the pace, only when it is sure to be a cut.
  if (left(s, table) > seconds * (s.pace === null ? 2 : 1)) run(s, table, seconds);
}

/** Could another bang of the gavel take a second off this run? */
const canHurry = (s: State, table: Pick<TableInfo, "clock">): boolean =>
  s.pace !== null && s.ran + elapsed(s, table) + left(s, table) - 1 > SECONDS.fair - 0.01;

/** The judge asks for a vote by name. */
function chase(s: State, table: Table, who: PlayerId[]): void {
  s.called = who;
  say(s, table, "chase", who);
}

/**
 * There is no point in waiting for the whole clock once nobody is missing, or
 * nobody who could answer. Runners are different: their clock is only ever cut
 * by the others, with the gavel.
 */
function hurryUp(s: State, table: Table): void {
  if (s.phase === "lock") return;
  const late = missing(s);
  if (!late.length) {
    if (s.hurried < 2) cut(s, table, s.phase === "fetch" ? SECONDS.backSettle : SECONDS.settle);
    if (s.hurried < 2 && s.phase === "fetch") say(s, table, "allBack");
    s.hurried = 2;
  } else if (s.hurried < 1) {
    if (s.phase === "fetch") {
      if (late.length > 1 || s.here.length < 3) return;
      s.hurried = 1;
      say(s, table, "lastOne", late);
    } else if (!late.some((id) => !stillOut(s).includes(id) && table.seats.find((x) => x.id === id)?.connected)) {
      s.hurried = 1;
      cut(s, table, SECONDS.sleepers);
    } else if (s.phase === "vote" && late.length === 1 && s.here.length > 2) {
      s.hurried = 1;
      chase(s, table, late);
      if (left(s, table) < SECONDS.chase) run(s, table, SECONDS.chase);
    }
  }
}

/* ------------------------------------------------------------------ */
/* The moments of a round                                              */
/* ------------------------------------------------------------------ */

function fetch(s: State, table: Table): State {
  s.phase = "fetch";
  s.from = "fetch";
  s.here = present(table.seats);
  const last = s.round === s.rounds;
  s.hurried = 0;
  s.sittings = [];
  s.boards = [];
  s.orders = {};
  s.spares = {};
  s.back = [];
  s.knocks = {};
  s.taken = 0;
  s.reopened = false;
  s.out = [];
  s.late = [];
  s.letters = {};
  s.pairs = false;
  s.line = [];
  s.turn = -1;
  s.solved = {};
  s.objected = [];
  s.lastVotes = s.votes;
  s.votes = {};
  s.called = [];
  s.verdict = null;
  s.matches = {};
  s.ruling = null;
  s.speaker = null;
  s.objections = [];

  const people = shuffle(s.here, table.rng);
  // Somebody who has just left is still good enough for a name, if there would only be one.
  const room = people.length > 1 ? people : table.seats.map((x) => x.id);
  const named: Record<PlayerId, number> = {};
  let at = 0;
  sittingSizes(people.length).forEach((size, i) => {
    const deal = s.deck[s.round - 1][i];
    const who = people.slice(at, at + size);
    at += size;
    if (last) {
      // It gets easier to be understood as the board empties. In the last round that is for those who need it.
      who.sort((a, b) => s.scores[b] - s.scores[a]);
      const cards = nameCards(deal.orders, who, room, named, table.rng);
      Object.assign(s.orders, cards.orders);
      Object.assign(s.spares, cards.spares);
      s.boards.push(cards.board);
    } else {
      const slots = shuffle(deal.orders.map((_, k) => k), table.rng);
      who.forEach((id, k) => {
        s.orders[id] = deal.orders[slots[k]];
        if (deal.spares[slots[k]]) s.spares[id] = deal.spares[slots[k]];
      });
      s.boards.push(shuffle(deal.orders, table.rng));
    }
    s.sittings.push(who);
  });
  say(s, table, last ? "fetchLast" : s.round === 1 ? "fetchFirst" : "fetch");
  run(s, table, s.round === 1 ? SECONDS.fetchFirst : SECONDS.fetch);
  s.ran = 0;
  return s;
}

function lock(s: State, table: Table, from: State["from"]): State {
  s.phase = "lock";
  s.from = from;
  table.timer(SECONDS.lock, { steady: true });
  return s;
}

/** What the judge says when everybody sits down. It has to stay true when somebody comes in late. */
function opening(s: State, table: Table): void {
  if (!s.line.length) say(s, table, "docketNobody");
  else if (s.round === s.rounds) say(s, table, Object.keys(s.orders).length > 2 ? "docketLast" : "docketLastTwo");
  else if (s.out.length) say(s, table, "docketMissing", s.out);
  else say(s, table, s.round === 1 ? "docketFirst" : "docket");
}

function docket(s: State, table: Table): State {
  s.phase = "docket";
  const brought = s.back.filter((id) => s.here.includes(id));
  s.out = s.here.filter((id) => canReturn(s, id));
  // Counting those who may still come, or one slow runner would have a big room stand up one by one.
  s.pairs = brought.length + s.out.length >= PAIRS_FROM;
  s.line = lineUp(s.sittings, brought, s.pairs);
  exhibitors(s).forEach((id, i) => (s.letters[id] = letterOf(i)));
  opening(s, table);
  table.markSeen(s.boards.flat().map(idOf));
  table.timer(SECONDS.docket, { steady: true });
  return s;
}

/** The next exhibit, or the vote, or the next round. */
function nextUp(s: State, table: Table): State {
  s.turn++;
  while (s.turn < s.line.length && !onStand(s).length) s.turn++;
  s.matches = {};
  s.ruling = null;
  s.speaker = null;
  s.objections = [];
  s.hurried = 0;
  if (s.turn >= s.line.length) return exhibitors(s).filter((id) => s.here.includes(id)).length >= VOTE_FROM ? vote(s, table) : endRound(s, table);
  s.phase = "look";
  s.from = "look";
  const who = onStand(s);
  say(s, table, who.length > 1 ? "lookPair" : s.late.includes(who[0]) && !isTeam(table) ? "lookLate" : "look", who);
  run(s, table, lookSeconds(who.length, s.turn === 0 ? "first" : fresh(s) ? "new" : "known"));
  return s;
}

function stamp(s: State, table: Table): State {
  const who = onStand(s);
  if (!who.length) return nextUp(s, table);
  s.phase = "stamp";
  s.ruling = rule(who, s.orders, s.matches, { times: timesOf(s), jury: jury(s), late: isTeam(table) ? [] : s.late });
  for (const c of s.ruling.cases) {
    s.hits += c.right.length;
    s.tries += c.of;
  }
  const [first] = s.ruling.cases;
  say(s, table, who.length > 1 ? "pair" : !first.right.length ? "nobody" : first.right.length < first.of ? "some" : first.of > 1 ? "everybody" : "onlyJuror", who);
  table.timer(stampTimes(who.length).end, { steady: true });
  return s;
}

/** The TV has shown the stamp: hand out the points, and let somebody explain if there is anything to explain. */
function stamped(s: State, table: Table): State {
  const cases = s.ruling?.cases ?? [];
  pay(s.scores, s.ruling?.points ?? {});
  for (const c of cases) s.solved[c.order] = c.id;
  const speaker = speakerOf(cases.filter((c) => s.here.includes(c.id)), s.spoke);
  if (!speaker) return nextUp(s, table);
  s.phase = "defend";
  s.speaker = speaker;
  s.spoke[speaker] = (s.spoke[speaker] ?? 0) + 1;
  say(s, table, cases.length > 1 ? "defendPair" : cases[0].right.length ? "defend" : "defendNobody", [speaker]);
  run(s, table, cases.length > 1 ? SECONDS.defendPair : SECONDS.defend);
  return s;
}

function vote(s: State, table: Table): State {
  s.phase = "vote";
  s.from = "vote";
  // Whoever has gone home took their thing with them. From here on the list stays as it is, because the TV has it up.
  s.line = s.line.map((x) => ({ ...x, who: x.who.filter((id) => s.here.includes(id)) }));
  say(s, table, "vote");
  run(s, table, SECONDS.vote);
  return s;
}

function verdict(s: State, table: Table): State {
  const votes = shuffle(Object.entries(s.votes), table.rng).map(([by, to]) => ({ by, for: to }));
  if (!votes.length) return endRound(s, table);
  const v = count(votes, prizeFor(table.seats.length));
  for (const [id, n] of Object.entries(v.counts)) s.liked[id] = (s.liked[id] ?? 0) + n;
  s.phase = "verdict";
  s.verdict = v;
  for (const id of v.winners) s.kept.push({ round: s.round, id, card: s.orders[id] });
  // If everybody with votes forgot to vote, they should at least hear about it.
  if (!v.winners.length) say(s, table, "unclaimed", v.silent);
  else say(s, table, v.winners.length === 1 ? "winner" : v.winners.length === 2 ? "tie" : "crowd", v.winners);
  table.timer(verdictTimes(v.votes.length, v.winners.length).end, { steady: true });
  return s;
}

function endRound(s: State, table: Table): State {
  if (s.round >= s.rounds) {
    s.phase = "over";
    say(s, table, "over");
    table.timer(null);
    return s;
  }
  s.round++;
  return fetch(s, table);
}

/**
 * Points decide, and between equal points the votes of the whole game. Two
 * people can only score together, so they win or lose as a team.
 */
function finish(s: State, seats: Table["seats"]): Results {
  const score = (id: PlayerId) => s.scores[id] ?? 0;
  const top = Math.max(...seats.map((x) => score(x.id)));
  if (top <= 0) return standings(s.scores, seats);
  if (seats.length === 2) return standings(s.scores, seats, `${names(seats.map((x) => x.id), seats)} got ${s.hits} of ${s.tries} right. ${s.hits * 2 > s.tries ? "Case closed." : "The court suggests talking more."}`);
  const beats = (a: PlayerId, b: PlayerId) => score(a) > score(b) || (score(a) === score(b) && (s.liked[a] ?? 0) > (s.liked[b] ?? 0));
  const places = seats.map((x) => ({ id: x.id, score: score(x.id), place: 1 + seats.filter((o) => beats(o.id, x.id)).length })).sort((a, b) => a.place - b.place);
  const best = places.filter((p) => p.place === 1).map((p) => p.id);
  const level = seats.filter((x) => score(x.id) === top).map((x) => x.id);
  const headline =
    level.length > best.length
      ? `${names(level, seats)} have ${top} each. The jury liked ${names(best, seats)} more.`
      : best.length > 1
        ? `Hung jury: ${names(best, seats)} share it with ${top}`
        : `${names(best, seats)} wins the case with ${top}`;
  return { places, headline };
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function comeBack(s: State, me: PlayerId, table: Table) {
  if (s.orders[me] === undefined) return refuse("You're in for the next round.");
  if (s.back.includes(me)) return refuse("You're already back.");
  if (momentOf(s) === "fetch") {
    s.back.push(me);
    hurryUp(s, table);
    return s;
  }
  if (!canReturn(s, me)) return refuse("The last exhibit has been stamped. You're in for the next round.");
  s.back.push(me);
  s.late.push(me);
  s.out = s.out.filter((id) => id !== me);
  if (s.phase === "docket" && !s.line.length) {
    // The court has just heard that there is nothing at all, and nobody has seen a board yet.
    s.reopened = true;
    return docket(s, table);
  }
  s.letters[me] = letterOf(Object.keys(s.letters).length);
  s.line = squeezeIn(s.line, s.turn, s.sittings.findIndex((x) => x.includes(me)), me, s.pairs);
  // "No sign of" somebody who is just coming in would be a lie. The last round's line is a rule, so that one stays.
  if (s.phase === "docket" && s.round < s.rounds) opening(s, table);
  return s;
}

function swap(s: State, me: PlayerId, table: Table) {
  if (momentOf(s) !== "fetch") return refuse("The court is already in session.");
  if (s.orders[me] === undefined) return refuse("You're in for the next round.");
  if (s.back.includes(me)) return refuse("You're already back.");
  const spare = s.spares[me];
  if (!spare) return refuse("You only get to swap once.");
  const old = s.orders[me];
  s.orders[me] = spare;
  s.boards = s.boards.map((b) => b.map((card) => (card === old ? spare : card)));
  delete s.spares[me];
  table.markSeen([idOf(old)]);
  return s;
}

function knock(s: State, me: PlayerId, table: Table) {
  if (s.phase !== "fetch" || !missing(s).length) return refuse("Everybody is back. Put the gavel down.");
  if (!s.back.includes(me)) return refuse("Fetch something first.");
  if ((s.knocks[me] ?? 0) >= KNOCKS || isTeam(table)) return refuse("The judge wants the gavel back.");
  if (!canHurry(s, table)) return refuse("The judge says that is enough.");
  s.knocks[me] = (s.knocks[me] ?? 0) + 1;
  if (left(s, table) > SECONDS.rush) {
    run(s, table, left(s, table) - 1);
    s.taken++;
  }
  return s;
}

function match(s: State, me: PlayerId, of: PlayerId, card: string, table: Table) {
  if (momentOf(s) !== "look") return refuse("Too late. The jury has decided.");
  if (of === me) return refuse("You know what you were asked for.");
  if (!onStand(s).includes(of)) return refuse("They aren't up right now.");
  if (!jury(s).includes(me)) return refuse("You're up. Just hold it still.");
  if (!boardUp(s).includes(card)) return refuse("That isn't on the board.");
  if (s.solved[card]) return refuse("That one has been stamped.");
  if (s.orders[me] === card) return refuse("That one is yours.");
  // No two people have the same order. Whoever gives one person the other one's order swaps the two.
  const before = s.matches[of]?.[me];
  const other = onStand(s).find((x) => x !== of && s.matches[x]?.[me] === card);
  if (other && before) s.matches[other][me] = before;
  else if (other) delete s.matches[other][me];
  (s.matches[of] ??= {})[me] = card;
  // Whoever judges is here, with an exhibit or without.
  s.out = s.out.filter((id) => id !== me);
  hurryUp(s, table);
  return s;
}

function object(s: State, me: PlayerId, table: Table) {
  if (s.phase !== "defend") return refuse("Not now. Even the judge is quiet.");
  if (s.speaker === me) return refuse("You can't object to yourself.");
  if (s.objected.includes(me)) return refuse("You've had your objection.");
  s.objected.push(me);
  const sustained = !s.objections.length;
  s.objections.push({ by: me, reply: fill(line(s, sustained ? "sustained" : "overruled", table.rng), [me], table), sustained });
  if (sustained) run(s, table, left(s, table) + SECONDS.question);
  return s;
}

/* ------------------------------------------------------------------ */

const id = z.string().max(24);

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("back") }),
    z.object({ type: z.literal("swap") }),
    z.object({ type: z.literal("knock") }),
    z.object({ type: z.literal("match"), of: id, order: z.string().max(60) }),
    z.object({ type: z.literal("object") }),
    z.object({ type: z.literal("rest"), answered: z.boolean().optional() }),
    z.object({ type: z.literal("judge") }),
    z.object({ type: z.literal("vote"), for: id }),
  ]),

  start(table) {
    const rounds = Number(table.options.rounds ?? 2);
    return fetch(
      {
        phase: "fetch",
        from: "fetch",
        round: 1,
        rounds,
        here: [],
        deck: drawDeck(rounds, sittingSizes(table.seats.length).length, table.options.kids === true, table.seen, table.rng),
        asked: 0,
        pace: null,
        ran: 0,
        hurried: 0,
        sittings: [],
        boards: [],
        orders: {},
        spares: {},
        back: [],
        knocks: {},
        taken: 0,
        reopened: false,
        out: [],
        late: [],
        letters: {},
        pairs: false,
        line: [],
        turn: -1,
        solved: {},
        objected: [],
        votes: {},
        lastVotes: {},
        called: [],
        verdict: null,
        matches: {},
        ruling: null,
        speaker: null,
        objections: [],
        spoke: {},
        kept: [],
        liked: {},
        hits: 0,
        tries: 0,
        says: { line: "", who: [] },
        said: [],
        scores: zeros(table.seats),
      },
      table,
    );
  },

  move(s, me, move, table) {
    learnPace(s, table);
    switch (move.type) {
      case "back":
        return comeBack(s, me, table);
      case "swap":
        return swap(s, me, table);
      case "knock":
        return knock(s, me, table);
      case "match":
        return match(s, me, move.of, move.order, table);
      case "object":
        return object(s, me, table);
      case "rest":
        if (s.phase !== "defend" || s.speaker !== me) return refuse("Nobody asked you to explain anything.");
        // Somebody spoke up while this tap was on its way.
        if (s.objections.length && move.answered === false) return refuse(`${names([s.objections[0].by], table.seats)} has a question first.`);
        return nextUp(s, table);
      case "judge":
        s.out = s.out.filter((id) => id !== me);
        return s;
      case "vote":
        if (momentOf(s) !== "vote") return refuse("The vote is closed.");
        if (move.for === me) return refuse("Nice try. Somebody else's.");
        if (!exhibitors(s).includes(move.for)) return refuse("They didn't bring anything.");
        if (!choices(s, me).includes(move.for)) return refuse("They have left. Somebody else.");
        if (barred(s, me) === move.for) return refuse("Not twice in a row. Somebody else this time.");
        s.votes[me] = move.for;
        hurryUp(s, table);
        return s;
    }
  },

  timeout(s, table) {
    learnPace(s, table);
    switch (s.phase) {
      case "fetch":
        return missing(s).length ? lock(s, table, "fetch") : docket(s, table);
      case "docket":
        return nextUp(s, table);
      case "look":
        return lock(s, table, "look");
      case "stamp":
        return stamped(s, table);
      case "defend":
        return nextUp(s, table);
      case "vote": {
        // Whoever forgot is called once before the vote closes. Not if the host is skipping, or if nobody voted at all.
        const awake = missing(s).filter((x) => table.seats.find((seat) => seat.id === x)?.connected);
        if (!s.called.length && awake.length && Object.keys(s.votes).length && left(s, table) < 0.5) {
          chase(s, table, awake);
          run(s, table, SECONDS.chase);
          return s;
        }
        return lock(s, table, "vote");
      }
      case "lock":
        return s.from === "fetch" ? docket(s, table) : s.from === "look" ? stamp(s, table) : verdict(s, table);
      case "verdict":
        pay(s.scores, s.verdict?.points ?? {});
        return endRound(s, table);
      case "over":
        return s;
    }
  },

  roster(s, table) {
    learnPace(s, table);
    s.here = present(table.seats);
    s.out = s.out.filter((id) => s.here.includes(id));
    // Votes for somebody who has left go back to whoever gave them, with time to vote again. With hands off it is too late for that: they would only look as if they hadn't voted.
    const stay = Object.entries(s.votes).filter(([, to]) => s.here.includes(to));
    if (s.phase === "vote" && stay.length < Object.keys(s.votes).length) {
      s.votes = Object.fromEntries(stay);
      s.hurried = 0;
      s.called = [];
      say(s, table, "vote");
      if (left(s, table) < SECONDS.chase) run(s, table, SECONDS.chase);
    }
    if (s.phase === "look" && !onStand(s).length) return nextUp(s, table);
    if (s.phase === "defend" && s.speaker && !s.here.includes(s.speaker)) return nextUp(s, table);
    if (s.phase === "fetch" || s.phase === "look" || s.phase === "vote") hurryUp(s, table);
    return s;
  },

  view(s, me, table) {
    const at = momentOf(s);
    const up = at === "look" || at === "stamp" || at === "defend";
    const stand = up ? onStand(s) : [];
    const board = up ? boardUp(s) : at === "docket" && s.line.length ? s.boards[s.line[0].board] : [];
    const more = s.line.some((x, i) => i > s.turn && x.board === s.line[s.turn]?.board && x.who.some((id) => s.here.includes(id)));
    const nobodys = more ? [] : board.filter((o) => !s.solved[o] && !s.ruling?.cases.some((c) => c.order === o));
    const shown: ExhibitView[] = exhibitors(s).map((x) => ({ id: x, letter: s.letters[x], ...(s.late.includes(x) ? { late: true as const } : {}) }));
    const late = missing(s);
    const asked = at === "look" ? jury(s) : at === "vote" ? voters(s) : at === "fetch" ? s.here.filter((x) => s.orders[x] !== undefined) : [];
    return {
      phase: s.phase,
      from: s.from,
      round: s.round,
      rounds: s.rounds,
      times: timesOf(s),
      prize: prizeFor(table.seats.length),
      says: fill(s.says.line, s.says.who, table),
      in: asked.filter((x) => !late.includes(x)),
      scores: s.scores,
      knocks: s.knocks,
      taken: s.taken,
      tooLate: SECONDS.rush * (s.pace ?? 1),
      out: stillOut(s),
      exhibits: shown,
      board: board.map((o) => {
        const about = aboutOf(o);
        return { id: o, text: text(o, table), ...(about ? { about } : {}), ...(s.solved[o] ? { by: s.solved[o] } : {}) };
      }),
      stand,
      ...(s.ruling && (s.phase === "stamp" || s.phase === "defend") ? { stamp: { ...s.ruling, nobodys } } : {}),
      speaker: s.speaker,
      objections: s.objections,
      ...(at === "vote" || at === "verdict" ? { lineup: shown.map((x) => ({ ...x, text: text(s.orders[x.id], table) })) } : {}),
      called: s.called,
      ...(s.phase === "verdict" && s.verdict ? { verdict: s.verdict } : {}),
      kept: s.kept.map((k) => ({ round: k.round, id: k.id, text: text(k.card, table) })),
      ...(me && s.scores[me] !== undefined
        ? {
            mine: {
              order: s.orders[me] ? text(s.orders[me], table) : "",
              about: s.orders[me] ? aboutOf(s.orders[me]) : null,
              canSwap: at === "fetch" && s.spares[me] !== undefined && !s.back.includes(me),
              back: s.back.includes(me),
              canReturn: canReturn(s, me),
              knocks: s.phase === "fetch" && s.back.includes(me) && !isTeam(table) && late.length > 0 && canHurry(s, table) ? KNOCKS - (s.knocks[me] ?? 0) : 0,
              ask: at === "look" ? (open(s, me)[0] ?? null) : null,
              picks: Object.fromEntries(stand.filter((x) => s.matches[x]?.[me] !== undefined).map((x) => [x, s.matches[x][me]])),
              own: board.includes(s.orders[me]) ? s.orders[me] : null,
              canObject: !s.objected.includes(me),
              vote: s.votes[me] ?? null,
              barred: at === "vote" ? barred(s, me) : null,
            },
          }
        : {}),
    };
  },

  step(s) {
    const at = momentOf(s);
    if (at === "look" || at === "stamp" || at === "defend") return `${at}:${s.round}:${s.turn}`;
    return at === "docket" && s.reopened ? `docket:${s.round}:again` : `${at}:${s.round}`;
  },

  waiting(s) {
    if (s.phase === "defend") return s.speaker ? [s.speaker] : [];
    return s.phase === "lock" ? [] : missing(s);
  },

  scores: (s) => s.scores,

  results(s, seats) {
    return s.phase === "over" ? finish(s, seats) : null;
  },

  bot(view, me, rng, table) {
    const mine = view.mine;
    if (!mine) return null;
    if (view.phase === "fetch") return mine.back || !mine.order ? null : { type: "back" };
    if (view.phase === "look" && mine.ask) {
      // It can't see what they are holding either. Something still open that isn't its own or about them, and never the same for two people.
      const left = view.board.filter((o) => !o.by && o.id !== mine.own && !Object.values(mine.picks).includes(o.id));
      const other = left.filter((o) => o.about !== mine.ask);
      const from = other.length ? other : left;
      return from.length ? { type: "match", of: mine.ask, order: pickOne(from, rng).id } : null;
    }
    if (view.phase === "defend") return view.speaker === me ? { type: "rest" } : null;
    if (view.phase === "vote" && !mine.vote) {
      const others = view.exhibits.map((x) => x.id).filter((x) => x !== me && x !== mine.barred && !table.seats.find((seat) => seat.id === x)?.gone);
      if (!others.length) return null;
      // Mostly for whoever it liked, sometimes for whoever could use it.
      const least = Math.min(...others.map((x) => view.scores[x] ?? 0));
      const behind = others.filter((x) => (view.scores[x] ?? 0) === least);
      return { type: "vote", for: pickOne(rng() < 0.3 ? behind : others, rng) };
    }
    return null;
  },
});
