/**
 * Thirty-One: the table. Cards, turns, knocks and lives, and what is said about
 * them. Whether a move is allowed, and what a screen may see, is in rules.ts.
 */

import { dealSome, pack, shuffled, without, type Card } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { shortValue, theCard, THIRTY_ONE, valueOf } from "./worth";

/** The cards go round and one is turned up. */
const DEAL_SECONDS = 2;
/** Everybody gets to hear the knock. */
const KNOCK_SECONDS = 1.6;
/** Phones alone make no sound, so there it has to be seen. */
const KNOCK_SEEN_SECONDS = 2.6;
/** All hands are up, and the lives are taken. */
const SHOW_SECONDS = 8;
/** On top of that for every hand after the fourth, because there is more to read. */
const SHOW_MORE_SECONDS = 0.5;

export const LIVES = 3;
const EACH = 3;
/** So many times round the table without a knock, and the next player has to. */
export const MOST_ROUNDS = 12;

/** How a hand ended. */
export interface Ending {
  /** Who had 31. Empty if the hand ended with a knock. */
  winners: PlayerId[];
  /** That 31 was there from the deal, before anybody moved. */
  dealt: boolean;
  /** Who knocked, also if somebody got to 31 after it. */
  knocker: PlayerId | null;
  /** Who had the lowest hand. Empty after a 31, because then it doesn't matter. */
  lowest: PlayerId[];
  /** Lives lost, for everybody who had cards. */
  lost: Record<PlayerId, number>;
  /** False if it would have put everybody out at once. Then nobody loses anything. */
  counts: boolean;
}

/** The last thing that happened on the table, for moving cards about. */
export interface Happening {
  /** Goes up with each one. */
  n: number;
  /** "draw": from the stock. "take": the turned-up card. "throw": onto the discards. */
  kind: "deal" | "draw" | "take" | "throw" | "knock" | "show";
  /** Whose doing it was. For "deal", the dealer. Null for "show". */
  who: PlayerId | null;
  /** The card, if everybody could see it: taken from the discards, or thrown there. */
  card: Card | null;
}

export interface State extends Talk {
  /**
   * "deal": cards go round. "draw": `turn` takes a card or knocks. "discard":
   * `turn` holds four cards and throws one away. "knock": somebody has just
   * knocked. "show": all hands are up. "over": the match is finished.
   */
  phase: "deal" | "draw" | "discard" | "knock" | "show" | "over";
  /** Everybody, in seat order, whether they are still in or not. */
  order: PlayerId[];
  /** The match ends when the "first" player is out, or when only the "last" one is left. */
  end: "first" | "last";
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is. In the phase "knock": who knocked. */
  turn: PlayerId;
  /** Finished turns in this hand, up to the knock. */
  turns: number;
  /** Face down, top card last. Nobody ever sees these. */
  stock: Card[];
  /** Face up, top card last. */
  pile: Card[];
  /** Secret, each to its owner. Empty for whoever is out. */
  hands: Record<PlayerId, Card[]>;
  /** The card that `turn` has just taken. Only while they have to throw one away. */
  drawn: { card: Card; from: "stock" | "pile" } | null;
  /** What everybody took from the discards and still holds. The whole table saw it. */
  seen: Record<PlayerId, Card[]>;
  /** Who knocked, and who still has a last turn, in order. */
  knock: { who: PlayerId; forced: boolean; left: PlayerId[] } | null;
  lives: Record<PlayerId, number>;
  /** All the hands somebody has shown, added up. Decides between equal lives. */
  totals: Record<PlayerId, number>;
  /** In which hand somebody lost their last life. Those who are still in are not in here. */
  outIn: Record<PlayerId, number>;
  /** How this hand ended. Null until it has. */
  ending: Ending | null;
  last: Happening;
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** Everybody who has cards in this hand, in seat order. Whoever has just gone out is still one of them. */
export const inHand = (s: State): PlayerId[] => s.order.filter((id) => s.hands[id].length > 0);

const alive = (s: State): PlayerId[] => s.order.filter((id) => s.lives[id] > 0);

/** The player to the left of the dealer starts. */
export const starterOf = (s: State): PlayerId => nextWho(s.order, s.dealer, (id) => s.hands[id].length > 0)!;

/** Who comes after `turn`. Null if this is the last turn before all hands go up. */
export const afterTurn = (s: State): PlayerId | null => (s.knock ? (s.knock.left[1] ?? null) : nextSeat(inHand(s), s.turn));

/** How often the turn has gone round the table in this hand, this round included. */
export const roundOf = (s: State): number => Math.min(MOST_ROUNDS, Math.floor(s.turns / inHand(s).length) + 1);

/** The match ends with this hand. Only means something once its lives have been taken. */
export function isDecided(s: State): boolean {
  const left = alive(s).length;
  return left <= 1 || (s.end === "first" && left < s.order.length);
}

/** Who deals after this hand. */
export const nextDealer = (s: State): PlayerId => nextWho(s.order, s.dealer, (id) => s.lives[id] > 0)!;

/**
 * Best first: whoever has more lives left, then whoever lasted longer, then the
 * better hands. Only those who are equal in all three share a place.
 */
export function standings(s: State): { id: PlayerId; place: number; lives: number; total: number }[] {
  const better = (a: PlayerId, b: PlayerId) => s.lives[b] - s.lives[a] || (s.outIn[b] ?? 0) - (s.outIn[a] ?? 0) || s.totals[b] - s.totals[a];
  return [...s.order]
    .sort(better)
    .map((id) => ({ id, place: 1 + s.order.filter((other) => better(other, id) < 0).length, lives: s.lives[id], total: s.totals[id] }));
}

/** "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  return ids.length <= 1 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, end: State["end"], table: Table): State {
  const each = <T>(value: T) => Object.fromEntries(order.map((id) => [id, value]));
  const s: State = {
    phase: "deal",
    order,
    end,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    turns: 0,
    stock: [],
    pile: [],
    hands: {},
    drawn: null,
    seen: {},
    knock: null,
    lives: each(LIVES),
    totals: each(0),
    outIn: {},
    ending: null,
    last: { n: 0, kind: "deal", who: dealer, card: null },
    news: [],
  };
  return deal(s, table);
}

/** Something moved on the table, and that is a new moment. */
function happen(s: State, kind: Happening["kind"], who: PlayerId | null, card: Card | null = null): void {
  s.beat++;
  s.last = { n: s.beat, kind, who, card };
}

function deal(s: State, table: Table): State {
  const players = alive(s);
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), players.length, EACH);
  s.pile = [stock.pop()!];
  s.stock = stock;
  s.hands = Object.fromEntries(s.order.map((id) => [id, players.includes(id) ? hands[players.indexOf(id)] : []]));
  s.seen = Object.fromEntries(s.order.map((id) => [id, []]));
  s.turns = 0;
  s.drawn = null;
  s.knock = null;
  s.ending = null;
  s.turn = starterOf(s);
  s.phase = "deal";
  happen(s, "deal", s.dealer);
  tell(s, `${by(s.dealer)} deals three cards each and turns up ${theCard(s.pile[0])}.`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/** The deal has been watched. Whoever was dealt 31 has won already, otherwise the first player starts. */
export function begin(s: State, table: Table): State {
  const lucky = inHand(s).filter((id) => valueOf(s.hands[id]) === THIRTY_ONE);
  return lucky.length ? show(s, lucky, table, true) : ask(s, starterOf(s), table);
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** Turns to the next player. */
function ask(s: State, who: PlayerId, table: Table): State {
  const players = inHand(s).length;
  if (!s.knock && s.turns === MOST_ROUNDS * players) return knock(s, who, table, true);
  if (!s.knock && s.turns === (MOST_ROUNDS - 1) * players) tell(s, `Last time round. If nobody knocks now, ${by(who)} has to.`);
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

/** Whoever's turn it is takes a card, and holds four until they throw one away. */
export function draw(s: State, from: "stock" | "pile", table: Table): State {
  const who = s.turn;
  const card = s[from].pop()!;
  s.hands[who].push(card);
  s.drawn = { card, from };
  s.phase = "discard";
  if (from === "pile") {
    s.seen[who].push(card);
    happen(s, "take", who, card);
    tell(s, `${by(who)} takes ${theCard(card)}.`, { sound: "draw", who });
  } else {
    happen(s, "draw", who);
    tell(s, `${by(who)} draws from the stock.`, { sound: "draw", who });
  }
  turnClock(table);
  return s;
}

/** Whoever holds four cards throws `card` away, which has been checked. That ends their turn. */
export function discard(s: State, card: Card, table: Table): State {
  const who = s.turn;
  const next = afterTurn(s);
  const took = s.drawn!.from === "pile";
  s.hands[who] = without(s.hands[who], [card]);
  s.seen[who] = s.seen[who].filter((c) => c !== card);
  s.pile.push(card);
  s.drawn = null;
  happen(s, "throw", who, card);
  tell(s, `${by(who)} ${took ? "lets go of" : "throws away"} ${theCard(card)}.`, { sound: "card", who });
  if (valueOf(s.hands[who]) === THIRTY_ONE) return show(s, [who], table);
  if (s.knock) s.knock.left.shift();
  else s.turns++;
  return next ? ask(s, next, table) : show(s, [], table);
}

/** Who still has a last turn, in words. */
export function lastTurns(s: State): string {
  const { left } = s.knock!;
  return `One last turn for ${left.length === 1 ? by(left[0]) : "everybody else"}.`;
}

/** Instead of taking a card. Everybody else gets one more turn. */
export function knock(s: State, who: PlayerId, table: Table, forced = false): State {
  const left = fromSeat(inHand(s), who).slice(1);
  s.turn = who;
  s.knock = { who, forced, left };
  s.phase = "knock";
  happen(s, "knock", who);
  const line = forced
    ? `${MOST_ROUNDS} times round and not one knock, so ${by(who)} has to.`
    : `${by(who)} knocks${s.turns === 0 ? " before anybody has taken a card" : ""}.`;
  // On a phone a third line would push the cards down, and there everybody reads above their own cards that they get a last turn.
  const long = forced || s.turns === 0;
  tell(s, table.pocket && long ? line : `${line} ${lastTurns(s)}`, { sound: "knock", who });
  table.timer(table.pocket ? KNOCK_SEEN_SECONDS : KNOCK_SECONDS);
  return s;
}

/** The knock has been heard. */
export const afterKnock = (s: State, table: Table): State => ask(s, s.knock!.left[0], table);

/* ------------------------------------------------------------------ */
/* Showing                                                             */
/* ------------------------------------------------------------------ */

/** What this hand costs everybody, before anybody asks whether it counts. */
function costs(s: State, winners: readonly PlayerId[], lowest: readonly PlayerId[]): Record<PlayerId, number> {
  const cost = (id: PlayerId) => {
    if (winners.length) return winners.includes(id) ? 0 : 1;
    if (!lowest.includes(id)) return 0;
    return s.knock?.who === id ? 2 : 1;
  };
  // Nobody can lose more than they have.
  return Object.fromEntries(inHand(s).map((id) => [id, Math.min(cost(id), s.lives[id])]));
}

/** All hands go up and lives are lost. `winners` have 31; without any, the lowest hand pays. */
function show(s: State, winners: PlayerId[], table: Table, dealt = false): State {
  const players = inHand(s);
  const least = Math.min(...players.map((id) => valueOf(s.hands[id])));
  const lowest = winners.length ? [] : players.filter((id) => valueOf(s.hands[id]) === least);
  const lost = costs(s, winners, lowest);
  const counts = players.some((id) => s.lives[id] > lost[id]);
  s.ending = {
    winners,
    dealt,
    knocker: s.knock?.who ?? null,
    lowest,
    lost: counts ? lost : Object.fromEntries(players.map((id) => [id, 0])),
    counts,
  };
  if (counts) {
    for (const id of players) {
      s.lives[id] -= lost[id];
      s.totals[id] += valueOf(s.hands[id]);
      if (!s.lives[id]) s.outIn[id] = s.handNo;
    }
  }
  // A 31 cuts the last turns short.
  if (s.knock) s.knock.left = [];
  s.phase = "show";
  happen(s, "show", null);
  tell(s, endingLine(s), { sound: winners.length ? "big" : s.knock && lowest.includes(s.knock.who) ? "bad" : "reveal" });
  const note = noteLine(s);
  if (note) tell(s, note);
  table.timer(SHOW_SECONDS + Math.max(0, players.length - 4) * SHOW_MORE_SECONDS);
  return s;
}

/** How the hand ended, in a sentence or two: "{p2} has the lowest hand, 14, and loses a life." */
export function endingLine(s: State): string {
  const { winners, dealt, knocker, lowest, lost, counts } = s.ending!;
  if (winners.length) {
    const losers = inHand(s).filter((id) => !winners.includes(id));
    const price = losers.length === 0 ? "Nobody loses a thing." : losers.length === 1 ? `${by(losers[0])} loses a life.` : "Everybody else loses a life.";
    const have = winners.length === 1 ? "has" : "have";
    return dealt ? `${names(winners)} ${have} 31 straight from the deal, without lifting a finger. ${price}` : `${names(winners)} ${have} 31. ${price}`;
  }
  if (!counts) return "A tie that would put everybody out at once. This hand doesn't count.";
  const low = shortValue(valueOf(s.hands[lowest[0]]));
  const others = lowest.filter((id) => id !== knocker);
  if (others.length === lowest.length) {
    return others.length === 1 ? `${names(others)} has the lowest hand, ${low}, and loses a life.` : `${names(others)} share the lowest hand, ${low}, and lose a life each.`;
  }
  const two = lost[knocker!] === 2;
  if (!others.length) return `${by(knocker!)} knocked with the lowest hand, ${low}. That costs ${two ? "two lives" : "the last life"}.`;
  const price = two ? `Two lives for ${by(knocker!)}, one ${others.length > 1 ? "each " : ""}for ${names(others)}.` : "They lose a life each.";
  return `${by(knocker!)} knocked, but shares the lowest hand, ${low}, with ${names(others)}. ${price}`;
}

/** What a hand did to the match: who is out, or down to one life. Null if nothing of the kind happened. */
export function noteLine(s: State): string | null {
  const out = s.order.filter((id) => s.outIn[id] === s.handNo);
  const [has, is] = out.length === 1 ? ["has", "is"] : ["have", "are"];
  if (out.length && s.end === "first") return `${names(out)} ${has} no lives left, so that was the last hand.`;
  const left = alive(s);
  if (left.length === 1) return `${names(out)} ${is} out. Only ${by(left[0])} is left.`;
  const thin = left.filter((id) => s.lives[id] === 1 && s.ending!.lost[id]);
  const lines = [out.length ? `${names(out)} ${is} out.` : "", thin.length ? `${names(thin)} ${thin.length === 1 ? "is" : "are"} down to one life.` : ""];
  return lines.filter(Boolean).join(" ") || null;
}

/** How the match ended, without a full stop: "{p1} wins with 2 lives left". */
export function finalLine(s: State): string {
  const all = standings(s);
  const [first, second] = all;
  const left = some(first.lives, "life", "lives");
  if (second.place === 1) return `${names(all.filter((x) => x.place === 1).map((x) => x.id))} share the win with ${left} each`;
  if (second.lives === first.lives) return `${by(first.id)} wins with ${left} and the better hands`;
  return s.end === "last" ? `${by(first.id)} is the last one left` : `${by(first.id)} wins with ${left} left`;
}

/** Everybody has had a look. The deal moves on, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (!isDecided(s)) {
    s.dealer = nextDealer(s);
    s.handNo++;
    return deal(s, table);
  }
  s.phase = "over";
  s.beat++;
  tell(s, `${finalLine(s)}.`, { sound: "win" });
  return s;
}
