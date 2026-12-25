/**
 * What one seat may know about a hand of Euchre.
 *
 * This is the only place that decides it. The TV and people watching get the
 * view of no seat at all. Computer players are given exactly the same view as
 * a phone in their chair, so they can't peek either.
 */

import type { Card, Suit } from "./cards";
import {
  awaiting,
  farmersCards,
  isStuck,
  ledSuit,
  maySwap,
  mayOrder,
  nameable,
  partnerOf,
  SEATS,
  sitsOut,
  tricksOf,
  type Call,
  type Game,
  type HandLine,
  type HandResult,
  type HouseRules,
  type Phase,
  type Play,
  type Seat,
  type SeatStats,
  type Team,
  type Trick,
} from "./engine";
import { legalCards } from "./cards";

/** What the seat may do at this moment. Absent when it isn't its turn. */
export interface Choices {
  /** Order up the turned card, or pick it up as the dealer. */
  order?: {
    /** Ordering has to be alone (house rule for the dealer's partner). */
    mustBeAlone: boolean;
  };
  /** Suits that can be named in round two. */
  name?: Suit[];
  pass?: boolean;
  /** The three cards a farmer's hand would swap. */
  farmer?: Card[];
  discard?: Card[];
  defend?: boolean;
  play?: Card[];
}

export interface Me {
  seat: Seat;
  hand: Card[];
  /** This seat's cards are down: the partner is going alone. */
  out: boolean;
  /** Null unless this seat has to decide something now. */
  can: Choices | null;
  /** Only the dealer knows what was buried. */
  buried: Card | null;
  /** The three cards this seat gave away with a farmer's hand. */
  swapped: Card[] | null;
}

export interface TableView {
  rules: HouseRules;
  phase: Phase;
  hand: number;
  score: [number, number];
  dealer: Seat;
  /** Whose decision it is, or null in moments that pass by themselves. */
  turn: Seat | null;
  /** The turned card stays known all hand long. */
  up: Card | null;
  upState: Game["upState"];
  /** The dealer has to name a suit. */
  stuck: boolean;
  trump: Suit | null;
  maker: Seat | null;
  alone: boolean;
  loneDefender: Seat | null;
  out: Seat[];
  calls: Call[];
  farmer: Seat | null;
  /** Cards left in each hand. */
  counts: number[];
  leader: Seat;
  led: Suit | null;
  trick: Play[];
  /** Finished tricks. Everyone saw them, so nothing here is a secret. */
  tricks: Trick[];
  tookBy: [number, number];
  result: HandResult | null;
  /** Once the hand is over: what was never seen. */
  shown: { kitty: Card[]; buried: Card | null; satOut: { seat: Seat; cards: Card[] }[] } | null;
  history: HandLine[];
  stats: SeatStats[];
  winner: Team | null;
  cut: Play[];
  me: Me | null;
}

export function choicesFor(game: Game, seat: Seat): Choices | null {
  if (awaiting(game) !== seat) return null;
  const hand = game.hands[seat];
  switch (game.phase) {
    case "order":
      return {
        pass: true,
        ...(mayOrder(game, seat, hand)
          ? { order: { mustBeAlone: game.rules.partnerAlone && seat === partnerOf(game.dealer) } }
          : {}),
        ...(maySwap(game, hand) ? { farmer: farmersCards(hand, game.up)! } : {}),
      };
    case "name": {
      const stuck = isStuck(game);
      return { pass: !stuck, name: nameable(game, hand, stuck) };
    }
    case "discard":
      return { discard: hand.slice() };
    case "defend":
      return { defend: true };
    case "play":
      return { play: legalCards(hand, game.trump, ledSuit(game)) };
    default:
      return null;
  }
}

/** The table as `seat` sees it. Pass null for the TV and for anyone who isn't playing. */
export function viewFor(game: Game, seat: Seat | null): TableView {
  const started = game.phase !== "cut";
  const over = game.phase === "result" || game.phase === "over";
  const showDown = over && game.result !== null;
  return {
    rules: game.rules,
    phase: game.phase,
    hand: game.hand,
    score: game.score,
    dealer: game.dealer,
    turn: awaiting(game),
    up: started ? game.up : null,
    upState: game.upState,
    stuck: isStuck(game),
    trump: game.trump,
    maker: game.maker,
    alone: game.alone,
    loneDefender: game.loneDefender,
    out: SEATS.filter((s) => sitsOut(game, s)),
    calls: game.calls,
    farmer: game.farmer,
    counts: game.hands.map((h) => h.length),
    leader: game.leader,
    led: ledSuit(game),
    trick: game.trick,
    tricks: game.tricks,
    tookBy: tricksOf(game.tricks),
    result: game.result,
    shown: showDown
      ? {
          kitty: game.kitty,
          buried: game.buried,
          satOut: SEATS.filter((s) => sitsOut(game, s)).map((s) => ({ seat: s, cards: game.hands[s] })),
        }
      : null,
    history: game.history,
    stats: game.stats,
    winner: game.winner,
    cut: game.cut,
    me:
      seat === null
        ? null
        : {
            seat,
            hand: game.hands[seat],
            out: sitsOut(game, seat),
            can: choicesFor(game, seat),
            buried: seat === game.dealer ? game.buried : null,
            swapped: seat === game.farmer ? game.kitty : null,
          },
  };
}
