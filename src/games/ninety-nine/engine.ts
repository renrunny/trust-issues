/**
 * Ninety-Nine: the table. Cards, turns, the count and lives, and what is said
 * about them. What a card does is in count.ts, whether a move is allowed in
 * rules.ts, and what a screen may see in view.ts.
 */

import { dealSome, pack, rankOf, shuffled, type Card } from "@/cards/cards";
import { by, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { aCard, fits, LIMIT, type Way } from "./count";

/** The cards go round. */
const DEAL_SECONDS = 1.6;
/** Somebody has nothing that fits. The card that did it is looked at first. */
const STUCK_SECONDS = 1.8;
/** Their cards are turned over, and a life is gone. */
const BUST_SECONDS = 4;
/** The same for the last hand of the match, which everybody has to have seen. */
const LAST_BUST_SECONDS = 8;

export const LIVES = 3;
export const EACH = 3;

/** One card on the count, in the order they were played. */
export interface Played {
  who: PlayerId;
  card: Card;
  /** What an ace counted, 1 or 11. Null for all other cards. */
  as: 1 | 11 | null;
  /** The count after it. */
  total: number;
}

/** How a hand ended. */
export interface Bust {
  /** Who couldn't play. */
  who: PlayerId;
  /** The count they were facing. */
  count: number;
  /** Their three cards, for everybody to see. None of them fits. */
  hand: Card[];
  /** Who left them with that count. Themselves, if they had just played a four with two at the table. */
  by: PlayerId;
  /** Lives they have left now. */
  lives: number;
}

export interface State extends Talk {
  /**
   * "deal": cards go round. "play": it is `turn`'s turn. "stuck": it would be,
   * but nothing they hold fits. "bust": their cards are turned over and they
   * lose a life. "over": the match is finished.
   */
  phase: "deal" | "play" | "stuck" | "bust" | "over";
  /** Everybody, in seat order, whether they are still in or not. */
  order: PlayerId[];
  /** The match ends when the "first" player is out, or when only the "last" one is left. */
  end: "first" | "last";
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is, or would be. */
  turn: PlayerId;
  /** 1: from seat to seat as they sit. -1: the other way. */
  direction: 1 | -1;
  /** What all the cards come to. Never more than 99. */
  count: number;
  /** Every card played in this hand, oldest first. Everybody saw them. */
  plays: Played[];
  /** Face down, top card last. Nobody ever sees these. */
  stock: Card[];
  /** Face up, top card last. */
  pile: Card[];
  /** Secret, each to its owner. A new card takes the place of the one that was played. Empty for whoever is out. */
  hands: Record<PlayerId, Card[]>;
  /** The card everybody was given after their last turn in this hand. Secret as well. */
  fresh: Record<PlayerId, Card>;
  lives: Record<PlayerId, number>;
  /** How often somebody has left another player with nothing to play. */
  felled: Record<PlayerId, number>;
  /** In which hand somebody lost their last life. Those who are still in are not in here. */
  outIn: Record<PlayerId, number>;
  /** How this hand ended. Null until it has. */
  bust: Bust | null;
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** Everybody who has cards in this hand, in seat order. Whoever has just gone out is still one of them. */
export const inHand = (s: State): PlayerId[] => s.order.filter((id) => s.hands[id].length > 0);

const alive = (s: State): PlayerId[] => s.order.filter((id) => s.lives[id] > 0);

/** With two at the table there is no other way round, so a four means that you go again. */
export const isDuel = (s: State): boolean => inHand(s).length === 2;

/** Who comes after whoever's turn it is, as things stand. */
export const afterTurn = (s: State): PlayerId => nextWho(s.order, s.turn, (id) => s.hands[id].length > 0, s.direction)!;

export const canPlay = (s: State, id: PlayerId): boolean => s.hands[id].some((c) => fits(c, s.count));

/** The match ends with this hand. Only means something once its life has been taken. */
export function isDecided(s: State): boolean {
  const left = alive(s).length;
  return left <= 1 || (s.end === "first" && left < s.order.length);
}

/** Who deals after this hand. */
export const nextDealer = (s: State): PlayerId => nextWho(s.order, s.dealer, (id) => s.lives[id] > 0)!;

/** "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  return ids.length <= 1 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, end: State["end"], table: Table): State {
  const each = (n: number) => Object.fromEntries(order.map((id) => [id, n]));
  const s: State = {
    phase: "deal",
    order,
    end,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    direction: 1,
    count: 0,
    plays: [],
    stock: [],
    pile: [],
    hands: {},
    fresh: {},
    lives: each(LIVES),
    felled: each(0),
    outIn: {},
    bust: null,
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const players = alive(s);
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), players.length, EACH);
  s.hands = Object.fromEntries(s.order.map((id) => [id, players.includes(id) ? hands[players.indexOf(id)] : []]));
  s.fresh = {};
  s.stock = stock;
  s.pile = [];
  s.plays = [];
  s.count = 0;
  s.direction = 1;
  s.bust = null;
  s.turn = nextWho(s.order, s.dealer, (id) => s.lives[id] > 0)!;
  s.phase = "deal";
  s.beat++;
  tell(s, `${by(s.dealer)} deals three cards each. The count starts at nothing.`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/** The deal has been watched. */
export const begin = (s: State, table: Table): State => ask(s, s.turn, table);

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** Turns to the next player. If nothing they hold fits, there is nothing to ask them. */
function ask(s: State, who: PlayerId, table: Table): State {
  s.turn = who;
  s.beat++;
  if (canPlay(s, who)) {
    s.phase = "play";
    turnClock(table);
  } else {
    s.phase = "stuck";
    table.timer(STUCK_SECONDS);
  }
  return s;
}

/** What a play sounds like, in one line that ends with the new count. */
function playLine(s: State, who: PlayerId, card: Card, way: Way): string {
  const start = `${by(who)} plays ${aCard(card)}`;
  const { total } = way;
  switch (rankOf(card)) {
    case "4":
      return `${start} and ${isDuel(s) ? "goes again" : "turns it round"}. Still ${total}.`;
    case "9":
      return `${start}. Still ${total}.`;
    case "T":
      return s.count ? `${start} and takes it down to ${total}.` : `${start}. Still 0.`;
    case "K":
      return s.count === LIMIT ? `${start}. Still 99.` : `${start}: 99!`;
    case "A":
      return `${start} as ${way.as === 1 ? "one" : "eleven"}: ${total}${total === LIMIT ? "!" : "."}`;
    default:
      return `${start}: ${total}${total === LIMIT ? "!" : "."}`;
  }
}

/** Whoever's turn it is plays `card` this way, which has been checked, and gets a new one. */
export function play(s: State, card: Card, way: Way, table: Table): State {
  const who = s.turn;
  const duel = isDuel(s);
  const up = way.total === LIMIT && s.count < LIMIT;
  tell(s, playLine(s, who, card, way), { sound: up ? "big" : "card", who });
  s.count = way.total;
  s.plays.push({ who, card, as: way.as, total: way.total });
  s.pile.push(card);
  if (!s.stock.length) turnOver(s, table);
  const drawn = s.stock.pop()!;
  s.hands[who] = s.hands[who].map((c) => (c === card ? drawn : c));
  s.fresh[who] = drawn;
  if (rankOf(card) === "4") {
    if (duel) return ask(s, who, table);
    s.direction = s.direction === 1 ? -1 : 1;
  }
  return ask(s, afterTurn(s), table);
}

/** The cards played become the new stock, all but the top one. */
function turnOver(s: State, table: Table): void {
  s.stock = shuffled(s.pile.slice(0, -1), table.rng);
  s.pile = s.pile.slice(-1);
}

/* ------------------------------------------------------------------ */
/* Losing                                                              */
/* ------------------------------------------------------------------ */

/** The card that did it has been seen. Whoever is stuck shows their cards and loses a life. */
export function goBust(s: State, table: Table): State {
  const who = s.turn;
  const culprit = s.plays.at(-1)!.who;
  s.lives[who]--;
  if (!s.lives[who]) s.outIn[who] = s.handNo;
  if (culprit !== who) s.felled[culprit]++;
  s.bust = { who, count: s.count, hand: [...s.hands[who]], by: culprit, lives: s.lives[who] };
  s.phase = "bust";
  s.beat++;
  tell(s, bustLine(s), { sound: "bad", who });
  table.timer(isDecided(s) ? LAST_BUST_SECONDS : BUST_SECONDS);
  return s;
}

/** "{p2} can't play on 97 and loses a life." */
export function bustLine(s: State): string {
  const { who, count, lives } = s.bust!;
  const price = lives === 2 ? "loses a life" : lives === 1 ? "is down to one life" : "loses the last life";
  const end = lives || s.end === "first" ? "" : alive(s).length === 1 ? ` Only ${by(alive(s)[0])} is left.` : ` ${by(who)} is out.`;
  return `${by(who)} can't play on ${count} and ${price}.${end}`;
}

/** Best first: most lives left, then whoever lasted longer, then whoever left others stuck more often. Still equal: they share the place. */
export function standings(s: State): { id: PlayerId; place: number; lives: number }[] {
  const better = (a: PlayerId, b: PlayerId) => s.lives[b] - s.lives[a] || (s.outIn[b] ?? 0) - (s.outIn[a] ?? 0) || s.felled[b] - s.felled[a];
  return [...s.order].sort(better).map((id) => ({ id, place: 1 + s.order.filter((other) => better(other, id) < 0).length, lives: s.lives[id] }));
}

/** How the match ended, without a full stop: "{p1} wins with 2 lives left". */
export function finalLine(s: State): string {
  const all = standings(s);
  const first = all.filter((x) => x.place === 1);
  const left = some(first[0].lives, "life", "lives");
  if (first.length > 1) return `${names(first.map((x) => x.id))} share the win with ${left} each`;
  if (s.end === "last") return `${by(first[0].id)} is the last one left`;
  const level = all.filter((x) => x.place > 1 && x.lives === first[0].lives).map((x) => x.id);
  return `${by(first[0].id)} wins with ${left} left${level.length ? `, ahead of ${names(level)} for leaving more people stuck` : ""}`;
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
