/**
 * Spades: the hand as it is dealt, bid, played and scored.
 *
 * Everything that changes the state is here. What a screen may see of it is in
 * rules.ts, and what a computer player makes of that in bot.ts.
 */

import { cardName, dealAll, holds, pack, shuffled, suitOf, without, SUIT_NAMES, type Card, type Suit } from "@/cards/cards";
import { follow, fromSeat, ledSuit, nextSeat, winning, type Play } from "@/cards/tricks";
import { by, cap, firstDealer, idsOf, some, tell, turnClock, type Sound, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";

/** The cards go round. */
const DEAL_SECONDS = 2;
/** All four bids are in: a look at them before the first card. */
const READY_SECONDS = 3;
/** A finished trick stays on the table. */
const TRICK_SECONDS = 2.2;
/** Between the cards of the last trick, which play themselves. */
const LAST_CARD_SECONDS = 1;
/** The hand is added up. */
const SCORE_SECONDS = 10;

export const TRICKS = 13;
export const TRUMPS = { trumps: "S" } as const;

/** For every trick bid, won or lost. */
const TRICK_POINTS = 10;
const NIL_POINTS = 100;
/** This many bags cost PENALTY. */
const BAG_LIMIT = 10;
const PENALTY = 100;
/** A side that falls this far has lost the match. */
export const FLOOR = -200;

/** Seats 0 and 2 are side 0, seats 1 and 3 are side 1. */
export type Side = 0 | 1;
export const SIDES: readonly Side[] = [0, 1];

/** One line of a side's sum at the end of a hand. */
export interface ScoreLine {
  /** Ids in braces, like the news. */
  text: string;
  points: number;
}

/** How one side did in one hand. */
export interface SideScore {
  /** Both bids added up. A nil adds nothing. */
  bid: number;
  /** Tricks the two of them took. */
  won: number;
  /** They took at least what they bid. */
  made: boolean;
  /** Tricks beyond the bid, when it was made. */
  extra: number;
  /** One for each nil bid on this side. */
  nils: { id: PlayerId; made: boolean; won: number }[];
  /** The sum, spelled out. The points add up to `total`. */
  lines: ScoreLine[];
  /** What the hand was worth. */
  total: number;
  /** The side's score before and after. */
  before: number;
  after: number;
  /** Bags on the books before and after. Ten of them are swapped for the penalty. */
  bagsBefore: number;
  bagsAfter: number;
}

/** Something worth more than a line of commentary. */
export interface Highlight {
  /**
   * nil: somebody just promised to take nothing. nilBroken: and took a trick after all.
   * nilMade: and kept it up for all thirteen. bidMade: a side has the tricks it bid.
   * bidLost: it can't get them any more.
   */
  kind: "nil" | "nilBroken" | "nilMade" | "bidMade" | "bidLost";
  side: Side;
  /** Whose nil it is, or who took the trick. */
  who: PlayerId;
}

/** One finished hand, as it is written on the score sheet. */
export interface HandRecord {
  hand: number;
  /** What it was worth to each side. */
  points: [number, number];
  /** Where that left them. */
  scores: [number, number];
}

export interface State extends Talk {
  phase: "deal" | "bid" | "ready" | "play" | "trick" | "last" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** Points to play to, or null for a match of one hand. */
  target: number | null;
  /** The hand being played, from 1. */
  hand: number;
  dealer: PlayerId;
  /** Whose turn it is while bidding and playing. Before the first trick: who will lead it. After a trick: who took it. */
  turn: PlayerId;
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Card[]>;
  /** Only those who have bid are in here. 0 is nil. */
  bids: Record<PlayerId, number>;
  /** Tricks taken in this hand. */
  won: Record<PlayerId, number>;
  /** On the table now. */
  trick: Play[];
  /** What the last bid or the trick on the table meant, if it meant anything special. */
  highlight: Highlight | null;
  /** The trick before this one. */
  lastTrick: { plays: Play[]; winner: PlayerId } | null;
  /** Every card swept up in this hand. */
  gone: Card[];
  /** Suits each player has shown they don't have, by not following. */
  out: Record<PlayerId, Suit[]>;
  /** A spade has been thrown on another suit, so spades may be led. */
  broken: boolean;
  scores: [number, number];
  /** Bags on the books, 0 to 9. */
  bags: [number, number];
  /** The last hand added up, from the moment it ends until the next one is dealt. */
  sums: [SideScore, SideScore] | null;
  /** Every finished hand of the match. */
  sheet: HandRecord[];
  /** Set with the hand that decides the match. `winner` is null for a tie. */
  ending: { winner: Side | null } | null;
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

export function sideOf(s: Pick<State, "order">, id: PlayerId): Side {
  return (s.order.indexOf(id) % 2) as Side;
}

export const otherSide = (side: Side): Side => (side === 0 ? 1 : 0);

/** The two partners of a side, in seat order. */
export function membersOf(s: Pick<State, "order">, side: Side): [PlayerId, PlayerId] {
  return [s.order[side], s.order[side + 2]];
}

export function partnerOf(s: Pick<State, "order">, id: PlayerId): PlayerId {
  return nextSeat(s.order, id, 2);
}

/** What a side has bid so far, both together. */
export function bidOf(s: State, side: Side): number {
  return membersOf(s, side).reduce((sum, id) => sum + (s.bids[id] ?? 0), 0);
}

export function wonBy(s: State, side: Side): number {
  return membersOf(s, side).reduce((sum, id) => sum + s.won[id], 0);
}

/** Tricks nobody has taken yet, the one on the table included. */
export function tricksLeft(s: State): number {
  return TRICKS - s.order.reduce((sum, id) => sum + s.won[id], 0);
}

/** Why this card can't be played on this trick, in words for its owner. Null if it can. */
export function whyNot(hand: readonly Card[], trick: readonly Play[], broken: boolean, card: Card): string | null {
  const led = ledSuit(trick);
  if (led) return follow(hand, trick).includes(card) ? null : `You have to follow ${SUIT_NAMES[led]}.`;
  const onlySpades = hand.every((c) => suitOf(c) === "S");
  if (suitOf(card) !== "S" || broken || onlySpades) return null;
  return "Spades are locked until somebody throws one on another suit. Lead something else.";
}

/** "minus 40" rather than a dash, which gets lost on a TV. */
export function inWords(n: number): string {
  return n < 0 ? `minus ${-n}` : `${n}`;
}

/** "{p1} and {p3}" */
export function pair(s: Pick<State, "order">, side: Side): string {
  return membersOf(s, side).map(by).join(" and ");
}

/* ------------------------------------------------------------------ */
/* Dealing and bidding                                                 */
/* ------------------------------------------------------------------ */

export function start(table: Table): State {
  const order = idsOf(table);
  const target = Number(table.options.target);
  const s: State = {
    phase: "deal",
    order,
    target: target > 1 ? target : null,
    hand: 0,
    // Whoever sits before the first dealer, because dealing moves it along.
    dealer: nextSeat(order, firstDealer(table), -1),
    turn: order[0],
    hands: {},
    bids: {},
    won: {},
    trick: [],
    highlight: null,
    lastTrick: null,
    gone: [],
    out: {},
    broken: false,
    scores: [0, 0],
    bags: [0, 0],
    sums: null,
    sheet: [],
    ending: null,
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  s.phase = "deal";
  s.hand++;
  s.dealer = nextSeat(s.order, s.dealer);
  s.turn = nextSeat(s.order, s.dealer);
  const hands = dealAll(shuffled(pack(), table.rng), s.order.length);
  s.hands = Object.fromEntries(fromSeat(s.order, s.turn).map((id, i) => [id, hands[i]]));
  s.won = Object.fromEntries(s.order.map((id) => [id, 0]));
  s.out = Object.fromEntries(s.order.map((id) => [id, []]));
  s.bids = {};
  s.trick = [];
  s.highlight = null;
  s.lastTrick = null;
  s.gone = [];
  s.broken = false;
  s.sums = null;
  tell(s, s.hand === 1 ? `${by(s.dealer)} deals` : `Hand ${s.hand}. ${by(s.dealer)} deals.`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

function openBidding(s: State, table: Table): State {
  s.phase = "bid";
  turnClock(table);
  return s;
}

/** `late` when the table bids for somebody who didn't. */
export function bid(s: State, me: PlayerId, tricks: number, table: Table, late = false): State {
  s.bids[me] = tricks;
  s.highlight = tricks ? null : { kind: "nil", side: sideOf(s, me), who: me };
  tell(s, bidLine(s, me, tricks, late), { sound: tricks ? "knock" : "big", who: me });
  s.turn = nextSeat(s.order, me);
  if (allBid(s)) {
    // Round the table once, so the turn is back with whoever sits left of the dealer. They lead.
    s.phase = "ready";
    table.timer(READY_SECONDS);
  } else turnClock(table);
  return s;
}

const allBid = (s: State): boolean => s.order.every((id) => s.bids[id] !== undefined);

function bidLine(s: State, me: PlayerId, tricks: number, late: boolean): string {
  const said = tricks || "nil";
  const says = late ? `The table bids ${said} for ${by(me)}` : `${by(me)} bids ${said}`;
  if (allBid(s)) return `${says}. ${spareLine(s)}`;
  if (!tricks) return `${says}. Not a single trick, they promise.`;
  const partner = partnerOf(s, me);
  return s.bids[partner] ? `${says}. With ${by(partner)} that makes ${tricks + s.bids[partner]}.` : says;
}

/** What the four bids come to. */
function spareLine(s: State): string {
  const greedy = SIDES.find((side) => bidOf(s, side) > TRICKS);
  if (greedy !== undefined) return `${pair(s, greedy)} want ${bidOf(s, greedy)} tricks between them, and there are only ${TRICKS}.`;
  const total = bidOf(s, 0) + bidOf(s, 1);
  const spare = TRICKS - total;
  if (spare < 0) return `All told that is ${total} tricks, and there are only ${TRICKS}. Somebody will be sorry.`;
  if (spare === 0) return `All told that is ${TRICKS} tricks, exactly what there is. Nothing to spare.`;
  if (spare === TRICKS) return "All told that is no tricks at all. Somebody will have to take them.";
  return `All told that is ${total} of the ${TRICKS} tricks. The ${spare === 1 ? "last one is" : `other ${spare} are`} going spare.`;
}

/* ------------------------------------------------------------------ */
/* Tricks                                                              */
/* ------------------------------------------------------------------ */

function openTrick(s: State, leader: PlayerId, table: Table): State {
  s.trick = [];
  s.turn = leader;
  if (tricksLeft(s) === 1) {
    // One card each: nothing to decide and nothing left to hide.
    s.phase = "last";
    tell(s, "One card each. They play themselves.");
    table.timer(LAST_CARD_SECONDS);
    return s;
  }
  s.phase = "play";
  turnClock(table);
  return s;
}

/** Puts a card on the table that is known to be legal. `late` when the table plays it for somebody. */
export function play(s: State, me: PlayerId, card: Card, table: Table, late = false): State {
  tell(s, playLine(s, me, card, late), { sound: "card", who: me });
  const led = ledSuit(s.trick);
  if (led && suitOf(card) !== led) {
    if (!s.out[me].includes(led)) s.out[me].push(led);
    if (suitOf(card) === "S") s.broken = true;
  }
  s.highlight = null;
  s.hands[me] = without(s.hands[me], [card]);
  s.trick.push({ seat: me, card });
  if (s.trick.length === s.order.length) return endTrick(s, table);
  s.turn = nextSeat(s.order, me);
  if (s.phase === "last") table.timer(LAST_CARD_SECONDS);
  else turnClock(table);
  return s;
}

function playLine(s: State, me: PlayerId, card: Card, late: boolean): string {
  const name = `the ${cardName(card)}`;
  const led = ledSuit(s.trick);
  const trumps = led !== null && led !== "S" && suitOf(card) === "S";
  // In the last trick there is nothing left to open them for.
  const opened = trumps && !s.broken && s.phase !== "last" ? ". Spades are open now." : "";
  if (late) return `The table plays ${name} for ${by(me)}${opened}`;
  if (!led) return `${by(me)} leads ${name}`;
  if (suitOf(card) === led) return `${by(me)} plays ${name}`;
  if (!trumps) return `${by(me)} throws away ${name}`;
  const ahead = winning([...s.trick, { seat: me, card }], TRUMPS)!.seat === me;
  return ahead ? `${by(me)} trumps with ${name}${opened}` : `${by(me)} throws ${name}, too low to help`;
}

function endTrick(s: State, table: Table): State {
  const winner = winning(s.trick, TRUMPS)!.seat;
  s.won[winner]++;
  s.turn = winner;
  s.phase = "trick";
  tellTrick(s, winner);
  table.timer(TRICK_SECONDS);
  return s;
}

/**
 * Who took it, and what that did to anybody's bid. All of it goes into one
 * line, because a screen only writes out the newest one.
 */
function tellTrick(s: State, winner: PlayerId): void {
  const side = sideOf(s, winner);
  const other = otherSide(side);
  const [bids, took] = [bidOf(s, side), wonBy(s, side)];
  const broken = s.bids[winner] === 0 && s.won[winner] === 1;
  const made = took === bids;
  // Only on the trick that puts it out of reach, not on every one after that.
  const lost = bidOf(s, other) - wonBy(s, other) === tricksLeft(s) + 1;
  const kept = tricksLeft(s) ? [] : s.order.filter((id) => s.bids[id] === 0 && !s.won[id]);

  const news = [`${by(winner)} takes the trick${broken ? ", and there goes the nil" : took > bids ? ", and a bag with it" : ""}`];
  if (made) news.push(`${pair(s, side)} have their ${bids}`);
  if (lost) news.push(`${pair(s, other)} can't make their ${bidOf(s, other)} any more`);
  for (const id of kept) news.push(`${by(id)} bid nil and kept it`);

  // Nils are the biggest news, and bad news for one side is bigger than good news for the other.
  if (broken) s.highlight = { kind: "nilBroken", side, who: winner };
  else if (kept.length) s.highlight = { kind: "nilMade", side: sideOf(s, kept[0]), who: kept[0] };
  else if (lost) s.highlight = { kind: "bidLost", side: other, who: winner };
  else if (made) s.highlight = { kind: "bidMade", side, who: winner };
  const sound = s.highlight ? SOUNDS[s.highlight.kind] : undefined;
  tell(s, news.length > 1 ? `${news.join(". ")}.` : news[0], { sound, who: winner });
}

const SOUNDS: Record<Highlight["kind"], Sound> = { nil: "big", nilBroken: "bad", nilMade: "big", bidMade: "good", bidLost: "bad" };

function sweep(s: State, table: Table): State {
  s.gone.push(...s.trick.map((p) => p.card));
  s.lastTrick = { plays: s.trick, winner: s.turn };
  s.highlight = null;
  return s.gone.length === TRICKS * s.order.length ? endHand(s, table) : openTrick(s, s.turn, table);
}

/* ------------------------------------------------------------------ */
/* Scoring                                                             */
/* ------------------------------------------------------------------ */

/** Adds up one side's hand. `before` is where they stood when it was dealt. */
export function scoreSide(partners: { id: PlayerId; bid: number; won: number }[], before: { score: number; bags: number }): SideScore {
  const bids = partners.reduce((sum, p) => sum + p.bid, 0);
  // The tricks of a broken nil still count for the partner.
  const won = partners.reduce((sum, p) => sum + p.won, 0);
  const made = won >= bids;
  const extra = made ? won - bids : 0;
  const bags = before.bags + extra;
  const fines = Math.floor(bags / BAG_LIMIT);
  const nils = partners.filter((p) => p.bid === 0).map((p) => ({ id: p.id, made: p.won === 0, won: p.won }));

  const lines: ScoreLine[] = [];
  if (bids) lines.push({ text: `Bid ${bids}, won ${won}`, points: bids * (made ? TRICK_POINTS : -TRICK_POINTS) });
  if (extra) lines.push({ text: cap(some(extra, "bag")), points: extra });
  for (const nil of nils) {
    lines.push(
      nil.made
        ? { text: `${by(nil.id)} bid nil and took nothing`, points: NIL_POINTS }
        : { text: `${by(nil.id)} bid nil and took ${some(nil.won, "trick")}`, points: -NIL_POINTS },
    );
  }
  if (fines) lines.push({ text: `That makes ${fines * BAG_LIMIT} bags`, points: -fines * PENALTY });

  const total = lines.reduce((sum, line) => sum + line.points, 0);
  return {
    bid: bids,
    won,
    made,
    extra,
    nils,
    lines,
    total,
    before: before.score,
    after: before.score + total,
    bagsBefore: before.bags,
    bagsAfter: bags % BAG_LIMIT,
  };
}

/** Whether these scores end the match, and who has won it. Null: another hand is needed. */
export function endingOf(scores: readonly [number, number], target: number | null): State["ending"] {
  const [a, b] = scores;
  const winner: Side | null = a === b ? null : a > b ? 0 : 1;
  if (target === null) return { winner };
  // Level when it should have been over: one more hand settles it.
  if (winner === null) return null;
  return Math.max(a, b) >= target || Math.min(a, b) <= FLOOR ? { winner } : null;
}

function endHand(s: State, table: Table): State {
  s.trick = [];
  s.phase = "score";
  const sum = (side: Side) =>
    scoreSide(
      membersOf(s, side).map((id) => ({ id, bid: s.bids[id], won: s.won[id] })),
      { score: s.scores[side], bags: s.bags[side] },
    );
  const sums: [SideScore, SideScore] = [sum(0), sum(1)];
  s.sums = sums;
  s.scores = [sums[0].after, sums[1].after];
  s.bags = [sums[0].bagsAfter, sums[1].bagsAfter];
  s.sheet.push({ hand: s.hand, points: [sums[0].total, sums[1].total], scores: [...s.scores] });
  s.ending = endingOf(s.scores, s.target);
  for (const side of SIDES) tell(s, sumLine(s, side, sums[side]), { sound: sums[side].total > 0 ? "good" : "bad" });
  if (s.ending) tell(s, outcome(s), { sound: "win" });
  table.timer(SCORE_SECONDS);
  return s;
}

/** The whole sum in one line, with everything that is in it, so that nobody wonders where the points come from. */
function sumLine(s: State, side: Side, sum: SideScore): string {
  const { bid, won, made, extra, nils, total } = sum;
  const said = !bid ? "both bid nil" : made ? `make their ${bid}` : `bid ${bid} and won ${won}`;
  const parts = [`${pair(s, side)} ${said}${extra ? ` with ${some(extra, "bag")}` : ""}`];
  for (const nil of nils) parts.push(`${by(nil.id)} ${nil.made ? "kept the nil" : "broke the nil"}`);
  const full = Math.floor((sum.bagsBefore + extra) / BAG_LIMIT);
  if (full) parts.push(full === 1 ? `the tenth bag costs ${PENALTY}` : `${full * BAG_LIMIT} bags cost ${full * PENALTY}`);
  return `${parts.join(", ")}: ${inWords(total)} ${Math.abs(total) === 1 ? "point" : "points"}`;
}

/** What a finished hand leads to, in one line. */
export function outcome(s: State): string {
  const [a, b] = s.scores;
  if (!s.ending) {
    const next = `${by(nextSeat(s.order, s.dealer))} deals the next hand`;
    const level = a === b && s.target !== null && (a >= s.target || a <= FLOOR);
    return level ? `All square on ${inWords(a)}. One more hand decides it.` : next;
  }
  const { winner } = s.ending;
  if (winner === null) return `A tie: both sides end on ${inWords(a)}`;
  const loser = otherSide(winner);
  const [high, low] = [inWords(s.scores[winner]), inWords(s.scores[loser])];
  // Without this the match would seem to stop for no reason.
  if (s.target !== null && s.scores[winner] < s.target) return `${pair(s, loser)} have sunk to ${low}, and that ends it. ${pair(s, winner)} win with ${high}.`;
  return `${pair(s, winner)} win, ${high} to ${low}`;
}

/* ------------------------------------------------------------------ */
/* Turning the page                                                    */
/* ------------------------------------------------------------------ */

/** Moves along every moment in which nobody has anything to decide. Bidding and playing are not among them. */
export function turnPage(s: State, table: Table): State {
  switch (s.phase) {
    case "deal":
      return openBidding(s, table);
    case "ready":
      return openTrick(s, s.turn, table);
    case "last":
      return play(s, s.turn, s.hands[s.turn][0], table);
    case "trick":
      return sweep(s, table);
    case "score":
      if (!s.ending) return deal(s, table);
      s.phase = "over";
      return s;
    default:
      return s;
  }
}

/** Whether this player has this card to play. */
export function has(s: State, id: PlayerId, card: Card): boolean {
  return holds(s.hands[id] ?? [], [card]);
}
