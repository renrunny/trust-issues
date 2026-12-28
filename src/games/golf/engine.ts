/**
 * Golf: the table. Cards, turns and holes, and what is said about them.
 * Whether a move is allowed is in rules.ts, what a card counts in count.ts,
 * and what a screen may see in view.ts.
 */

import { pack, rankName, rankOf, shuffled, type Card } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { aCard, downIn, EACH, inWords, isPair, PLACES, pointsOf, several, totalOf, type Grid } from "./count";

/** The cards go round. */
const DEAL_SECONDS = 1.6;
/** Everybody's first two are turned up, all together. */
const OPEN_SECONDS = 2.5;
/** Somebody has all six open, and everybody gets to hear it. */
const LAST_SECONDS = 2.2;
/** The rest is turned up and lies on the table. */
const REVEAL_SECONDS = 3.5;
/** The hole is added up. */
const SCORE_SECONDS = 8;

/** Cards everybody turns up before the first turn. */
export const FIRST = 2;
/** So many times round the table without anybody having all six open, and the hole ends anyway. */
export const MOST_ROUNDS = 12;

/** The last thing that happened on the table, for moving cards about. */
export interface Happening {
  /** Goes up with each one. */
  n: number;
  /**
   * "deal": six cards each. "open": everybody's first two are turned up.
   * "draw": `who` took a card from the stock. "take": the one from the
   * discards. "put": it went in place `at`. "turn": it was thrown away, and the
   * card in place `at` turned up instead. "last": `who` has all six open.
   * "reveal": the rest is turned up.
   */
  kind: "deal" | "open" | "draw" | "take" | "put" | "turn" | "last" | "reveal";
  /** Whose doing it was. For "deal", the dealer. Null for "open" and "reveal". */
  who: PlayerId | null;
  /** The place in front of them. Null unless something lies there now that didn't before. */
  at: number | null;
  /** The card everybody saw arrive: taken from the discards, put down, or turned up. */
  card: Card | null;
  /** The card that went on the discards. */
  out: Card | null;
  /** `out` lay face down until now, so even its owner didn't know what they were giving away. */
  blind: boolean;
  /** It made a pair in its column. */
  pair: boolean;
}

/** One finished hole. */
export interface HoleRecord {
  /** Everybody's six cards, all open. */
  grids: Record<PlayerId, Card[]>;
  /** Who had all six open first. Null if nobody did in time. */
  closer: PlayerId | null;
  points: Record<PlayerId, number>;
}

export interface State extends Talk {
  /**
   * "deal": cards go round. "flip": everybody picks two cards to turn up, at
   * once and in secret. "open": those are turned up. "draw": `turn` takes a
   * card. "place": `turn` has one in their hand and does something with it.
   * "last": somebody has all six open. "reveal": all the rest is turned up.
   * "score": the hole is added up. "over": the match is finished.
   */
  phase: "deal" | "flip" | "open" | "draw" | "place" | "last" | "reveal" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** How many holes the match has. */
  holes: number;
  /** The hole being played, from 1. */
  hole: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is. Until the first turn: who will start. */
  turn: PlayerId;
  /** Finished turns in this hole. */
  turns: number;
  /** Face down, top card last. Nobody ever sees these. */
  stock: Card[];
  /** Face up, top card last. */
  pile: Card[];
  /** Everybody's six cards. Nobody sees the ones that aren't `up`, their owner included. */
  grids: Record<PlayerId, Card[]>;
  /** Which of those lie face up. */
  up: Record<PlayerId, boolean[]>;
  /** Which two somebody wants to turn up. Secret until everybody has said so. */
  picks: Record<PlayerId, number[]>;
  /** The card in `turn`'s hand, from the stock or from the discards. */
  drawn: { card: Card; from: "stock" | "pile" } | null;
  /** Who had all six open first. */
  closer: PlayerId | null;
  /** After that: who still has a last turn, in order. */
  left: PlayerId[];
  /** Places turned up only when the hole was over. */
  hidden: Record<PlayerId, number[]>;
  last: Happening;
  /** Every finished hole of the match. */
  sheet: HoleRecord[];
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** One pack is enough for four. */
export const packsFor = (players: number): 1 | 2 => (players > 4 ? 2 : 1);

/** What lies in front of somebody, as everybody sees it: null for a card that lies face down. */
export const gridOf = (s: State, id: PlayerId): Grid => s.grids[id].map((c, i) => (s.up[id][i] ? c : null));

/** The player to the left of the dealer starts. */
export const starterOf = (s: State): PlayerId => nextSeat(s.order, s.dealer);

/** The game is waiting for one player, whose turn it is. */
export const isTurn = (s: State): boolean => s.phase === "draw" || s.phase === "place";

/** Who has yet to pick two cards, while everybody does. */
export const undecided = (s: State): PlayerId[] => (s.phase === "flip" ? s.order.filter((id) => !s.picks[id]) : []);

/** Who comes after `turn`. Null if this is the last turn of the hole. */
export function afterTurn(s: State): PlayerId | null {
  if (s.closer) return s.left[1] ?? null;
  return s.turns + 1 === MOST_ROUNDS * s.order.length ? null : nextSeat(s.order, s.turn);
}

/** How often the turn has gone round the table in this hole, this round included. */
export const roundOf = (s: State): number => Math.min(MOST_ROUNDS, Math.floor(s.turns / s.order.length) + 1);

/** Everybody's points from the finished holes. */
export function scoresOf(s: State): Record<PlayerId, number> {
  return Object.fromEntries(s.order.map((id) => [id, s.sheet.reduce((sum, hole) => sum + hole.points[id], 0)]));
}

/** "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  return ids.length <= 1 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

/** With more people a hole takes longer. This way a match is about ten minutes for any table. */
export const usualHoles = (players: number): number => (players <= 4 ? 4 : players <= 6 ? 3 : 2);

export function newMatch(order: PlayerId[], dealer: PlayerId, holes: number, table: Table): State {
  const s: State = {
    phase: "deal",
    order,
    holes,
    hole: 1,
    beat: 0,
    dealer,
    turn: dealer,
    turns: 0,
    stock: [],
    pile: [],
    grids: {},
    up: {},
    picks: {},
    drawn: null,
    closer: null,
    left: [],
    hidden: {},
    last: { n: 0, kind: "deal", who: dealer, at: null, card: null, out: null, blind: false, pair: false },
    sheet: [],
    news: [],
  };
  return deal(s, table);
}

/** Something moved on the table, and that is a new moment. */
function happen(s: State, kind: Happening["kind"], who: PlayerId | null, more: Partial<Happening> = {}): void {
  s.beat++;
  s.last = { at: null, card: null, out: null, blind: false, pair: false, ...more, n: s.beat, kind, who };
}

function deal(s: State, table: Table): State {
  const cards = shuffled(pack({ packs: packsFor(s.order.length) }), table.rng);
  s.grids = Object.fromEntries(s.order.map((id) => [id, cards.splice(0, EACH)]));
  s.up = Object.fromEntries(s.order.map((id) => [id, PLACES.map(() => false)]));
  s.pile = [cards.pop()!];
  s.stock = cards;
  s.picks = {};
  s.hidden = {};
  s.drawn = null;
  s.closer = null;
  s.left = [];
  s.turns = 0;
  s.turn = starterOf(s);
  s.phase = "deal";
  happen(s, "deal", s.dealer);
  const which = s.holes === 1 ? "" : s.hole === s.holes ? " This is the last hole." : ` This is hole ${s.hole}.`;
  tell(s, `${by(s.dealer)} deals six cards each, face down.${which}`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/** The deal has been watched. Everybody picks two cards. */
export function askFlips(s: State, table: Table): State {
  s.phase = "flip";
  s.beat++;
  turnClock(table);
  return s;
}

/**
 * `who` wants to turn up these two, which has been checked. They may think
 * again for as long as somebody else is still thinking, and nothing is turned
 * up until the last one has answered.
 */
export function flip(s: State, who: PlayerId, at: readonly number[], table: Table): State {
  s.picks[who] = [...at].sort((a, b) => a - b);
  if (undecided(s).length) return s;
  for (const id of s.order) for (const i of s.picks[id]) s.up[id][i] = true;
  s.phase = "open";
  happen(s, "open", null);
  tell(s, openLine(s), { sound: "reveal" });
  table.timer(OPEN_SECONDS);
  return s;
}

/** The two everybody turned up, in a sentence: only what is worth hearing. */
function openLine(s: State): string {
  const start = `${by(starterOf(s))} starts.`;
  const lucky = s.order.filter((id) => s.picks[id].every((i) => isPair(gridOf(s, id), i % 3)));
  if (lucky.length) return `${names(lucky)} ${lucky.length === 1 ? "turns" : "turn"} up a pair. ${start}`;
  const totals = s.order.map((id) => ({ id, total: totalOf(gridOf(s, id)) }));
  const worst = totals.filter((x) => x.total === 20);
  if (worst.length === 1) return `${by(worst[0].id)} turns up 20 points. ${start}`;
  return `Everybody turns up two. ${start}`;
}

/** The first two have been seen, and the first turn begins. */
export const begin = (s: State, table: Table): State => ask(s, starterOf(s), table);

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

function ask(s: State, who: PlayerId, table: Table): State {
  if (!s.closer && s.turns === (MOST_ROUNDS - 1) * s.order.length) tell(s, "Last time round. After this all cards are turned up.");
  // Done between turns, so that there is always a card to draw.
  if (!s.stock.length) turnOver(s, table);
  s.turn = who;
  s.phase = "draw";
  s.beat++;
  turnClock(table);
  return s;
}

/** The discards become the new stock, all but the top one. */
function turnOver(s: State, table: Table): void {
  s.stock = shuffled(s.pile.slice(0, -1), table.rng);
  s.pile = s.pile.slice(-1);
  tell(s, "The stock is used up, so the discards are shuffled and go round again.", { sound: "shuffle" });
}

/** Whoever's turn it is takes a card. From the stock, only they see it. */
export function draw(s: State, from: "stock" | "pile", table: Table): State {
  const who = s.turn;
  const card = s[from].pop()!;
  s.drawn = { card, from };
  s.phase = "place";
  if (from === "pile") {
    happen(s, "take", who, { card });
    tell(s, `${by(who)} takes the ${rankName(rankOf(card))}.`, { sound: "draw", who });
  } else {
    happen(s, "draw", who);
    tell(s, `${by(who)} draws from the stock.`, { sound: "draw", who });
  }
  turnClock(table);
  return s;
}

/** The card in their hand goes in place `at`, and the one that lay there on the discards. */
export function put(s: State, at: number, table: Table): State {
  const who = s.turn;
  const { card } = s.drawn!;
  const out = s.grids[who][at];
  const blind = !s.up[who][at];
  s.grids[who][at] = card;
  s.up[who][at] = true;
  s.pile.push(out);
  s.drawn = null;
  const pair = isPair(gridOf(s, who), at % 3);
  happen(s, "put", who, { at, card, out, blind, pair });
  tell(s, putLine(who, card, out, blind, pair), { sound: pair && !isPity(card, pair) ? "good" : blind && pointsOf(out) <= 0 ? "bad" : "card", who });
  return endTurn(s, table);
}

/** Two twos would take four off, but in one column they count nothing. That is no reason to cheer. */
const isPity = (card: Card, pair: boolean): boolean => pair && rankOf(card) === "2";

function putLine(who: PlayerId, card: Card, out: Card, blind: boolean, pair: boolean): string {
  const groan = !blind ? "" : pointsOf(out) <= 0 ? ` Ouch: out comes ${aCard(out)}.` : ` Out comes ${aCard(out)}.`;
  if (isPity(card, pair)) return `${by(who)} makes a pair of twos, so both count nothing now.${groan}`;
  const made = pair ? `${by(who)} makes a pair of ${several(rankOf(card))}` : null;
  if (!blind) return made ? `${made}, and ${aCard(out)} goes.` : `${by(who)} swaps ${aCard(out)} for ${aCard(card)}.`;
  return `${made ?? `${by(who)} puts down ${aCard(card)}`}.${groan}`;
}

/** The card in their hand is thrown away, and the one in place `at` turned up instead. */
export function turnUp(s: State, at: number, table: Table): State {
  const who = s.turn;
  const out = s.drawn!.card;
  s.up[who][at] = true;
  s.pile.push(out);
  s.drawn = null;
  const card = s.grids[who][at];
  const pair = isPair(gridOf(s, who), at % 3);
  happen(s, "turn", who, { at, card, out, pair });
  const luck = isPity(card, pair) ? ". A pair of twos, so both count nothing now." : pair ? ". That makes a pair!" : ".";
  tell(s, `${by(who)} throws away ${aCard(out)} and turns up ${aCard(card)}${luck}`, { sound: pair && !isPity(card, pair) ? "good" : "card", who });
  return endTurn(s, table);
}

function endTurn(s: State, table: Table): State {
  const who = s.turn;
  const next = afterTurn(s);
  s.turns++;
  if (s.closer) s.left.shift();
  else if (downIn(gridOf(s, who)) === 0) return close(s, who, table);
  return next ? ask(s, next, table) : reveal(s, table);
}

/** Who still has a last turn, in words. */
export const lastTurns = (s: State): string => `One last turn for ${s.left.length === 1 ? by(s.left[0]) : "everybody else"}.`;

/** Somebody has all six open. Everybody else gets one more turn. */
function close(s: State, who: PlayerId, table: Table): State {
  s.closer = who;
  s.left = fromSeat(s.order, who).slice(1);
  s.phase = "last";
  // The card that did it is still worth looking at.
  const { at, card, out, blind, pair } = s.last;
  happen(s, "last", who, { at, card, out, blind, pair });
  tell(s, `${by(who)} has all six open, with ${inWords(totalOf(gridOf(s, who)))}. ${lastTurns(s)}`, { sound: "knock", who });
  table.timer(LAST_SECONDS);
  return s;
}

/** That has been heard. */
export const afterLast = (s: State, table: Table): State => ask(s, s.left[0], table);

/* ------------------------------------------------------------------ */
/* Adding up                                                           */
/* ------------------------------------------------------------------ */

/** Whatever still lies face down is turned up. */
function reveal(s: State, table: Table): State {
  const before = Object.fromEntries(s.order.map((id) => [id, totalOf(gridOf(s, id))]));
  s.hidden = Object.fromEntries(s.order.map((id) => [id, PLACES.filter((i) => !s.up[id][i])]));
  s.up = Object.fromEntries(s.order.map((id) => [id, PLACES.map(() => true)]));
  s.phase = "reveal";
  happen(s, "reveal", null);
  tell(s, revealLine(s, before), { sound: "reveal" });
  table.timer(REVEAL_SECONDS);
  return s;
}

/** What came to light: the biggest surprise, if there was one. */
function revealLine(s: State, before: Record<PlayerId, number>): string {
  const cost = s.order.filter((id) => s.hidden[id].length).map((id) => ({ id, more: totalOf(s.grids[id]) - before[id] }));
  if (!cost.length) return "Everybody has all six open.";
  const worst = cost.reduce((a, b) => (b.more > a.more ? b : a));
  const best = cost.reduce((a, b) => (b.more < a.more ? b : a));
  if (worst.more >= 10) return `${by(worst.id)} had ${worst.more} more points lying face down.`;
  if (best.more < 0) return `${by(best.id)} turns up something good: ${some(-best.more, "point")} less.`;
  return "All the rest is turned up.";
}

/** Everybody has seen the cards. Now they count. */
export function score(s: State, table: Table): State {
  s.sheet.push({
    grids: structuredClone(s.grids),
    closer: s.closer,
    points: Object.fromEntries(s.order.map((id) => [id, totalOf(s.grids[id])])),
  });
  s.phase = "score";
  s.beat++;
  tell(s, scoreLine(s.sheet.at(-1)!), { sound: "good" });
  table.timer(SCORE_SECONDS);
  return s;
}

/** "{p2} has the lowest, 3." And who thought that it would be them. */
export function scoreLine(hole: HoleRecord): string {
  const all = Object.entries(hole.points);
  const least = Math.min(...all.map(([, n]) => n));
  const best = all.filter(([, n]) => n === least).map(([id]) => id);
  const { closer } = hole;
  const low = inWords(least);
  if (closer && !best.includes(closer)) return `${by(closer)} ended it with ${inWords(hole.points[closer])}, but ${names(best)} ${best.length === 1 ? "has" : "have"} ${low}.`;
  if (best.length === all.length) return `Everybody has the same: ${low}.`;
  return best.length === 1 ? `${by(best[0])} has the lowest, ${low}.` : `${names(best)} share the lowest, ${low}.`;
}

/** The scores have been read. The deal moves one seat on, or the match is over. */
export function nextHole(s: State, table: Table): State {
  if (s.hole === s.holes) {
    s.phase = "over";
    s.beat++;
    tell(s, s.holes === 1 ? "That was the hole." : "That was the last hole.", { sound: "win" });
    return s;
  }
  s.hole++;
  s.dealer = nextSeat(s.order, s.dealer);
  return deal(s, table);
}
