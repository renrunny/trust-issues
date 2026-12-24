/**
 * Spades: what players may send, and what every screen may see.
 *
 * The hand itself is played in engine.ts; how a computer player makes up its
 * mind is in bot.ts.
 */

import { z } from "zod";
import { bySuit, cardName, rankOf, suitOf, SUIT_NAMES, type Card, type Suit } from "@/cards/cards";
import { ledSuit, winning, type Play } from "@/cards/tricks";
import { by, placesBy, some, winnersOf, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove, guessBid } from "./bot";
import {
  bid,
  bidOf,
  has,
  inWords,
  membersOf,
  outcome,
  partnerOf,
  play,
  sideOf,
  start,
  tricksLeft,
  TRICKS,
  TRUMPS,
  turnPage,
  whyNot,
  wonBy,
  type HandRecord,
  type Highlight,
  type Side,
  type SideScore,
  type State,
} from "./engine";
import meta from "./meta";

export type { HandRecord, Highlight, Side, SideScore, State } from "./engine";

export type Move = { type: "bid"; tricks: number } | { type: "play"; card: Card };

/** One player, as everybody at the table sees them. */
export interface SeatLine {
  id: PlayerId;
  /** Which side they play for: an index into `sides` and into meta.teams. */
  side: Side;
  partner: PlayerId;
  /** Tricks they said they would take. 0 is nil, null is not said yet. */
  bid: number | null;
  /** Tricks they have taken in this hand. */
  won: number;
  /** How many cards they still hold. */
  cards: number;
  /** For whoever bid nil: still going, broken, or made. Null for everybody else. */
  nil: "alive" | "broken" | "made" | null;
  dealer: boolean;
  /** It is their turn. */
  turn: boolean;
  /** Suits they have shown they are out of, by not following. For the computer players; a person has to remember. */
  out: Suit[];
}

/** One side: seats 0 and 2, or seats 1 and 3. */
export interface SideLine {
  /** From meta.teams. */
  name: string;
  /** The two partners, in seat order. */
  players: [PlayerId, PlayerId];
  /** Match points, up to the last finished hand. */
  score: number;
  /** Bags on the books, 0 to 9. The tenth costs 100. Those of this hand are added when it is over. */
  bags: number;
  /** Both bids added up, as far as they are in. Null until one of the two has bid. */
  bid: number | null;
  /** Tricks the two of them have taken in this hand. */
  won: number;
  /** Tricks they still need to make the bid. */
  need: number;
  /** Tricks beyond the bid in this hand, each of them a bag. */
  extra: number;
  /** Where the bid stands: bids still coming, tricks still needed, made, or no longer possible. */
  state: "bidding" | "open" | "made" | "lost";
}

/** What only the owner of a phone sees. */
export interface Mine {
  side: Side;
  partner: PlayerId;
  /** My cards, spades first, each suit high to low. */
  hand: Card[];
  /** The cards I may play now. Empty when it isn't my turn. */
  legal: Card[];
  /** On my turn: for every card I may not play, why not. */
  why: Record<Card, string>;
  /** On my turn: the only card I may play, so that the phone can pick it up for me. */
  only: Card | null;
  /** The bids I may choose from. Empty when it isn't my turn to bid. */
  bids: number[];
  /** Until I have bid: about how many tricks this hand is good for, for beginners. Null after that. */
  guess: number | null;
  /** Until I have bid: what the guess is based on, "2 aces, one king, 4 spades". Null after that. */
  strength: string | null;
  /** What I have to do or am waiting for, in a few words. Ids in braces, like the news. */
  say: string;
  /** How my side's bid stands, in a few words. Null until I have bid. Ids in braces. */
  goal: string | null;
}

/** The end of a hand, added up. */
export interface Summary {
  hand: number;
  /** Each side's sum, line by line. */
  sides: [SideScore, SideScore];
  /** What it leads to: who deals next, or who has won the match. Ids in braces. */
  outcome: string;
  /** This hand decided the match. */
  last: boolean;
}

export interface View {
  /**
   * deal: the cards go round. bid: `turn` bids. play: `turn` plays a card.
   * trick: a finished trick lies there. last: the last trick plays itself.
   * score: the hand is added up. over: the match is.
   */
  phase: State["phase"];
  /** Which hand of the match this is, from 1. */
  hand: number;
  /** Points to play to. Null for a match of one hand. */
  target: number | null;
  dealer: PlayerId;
  /** Whose turn it is to bid or play. Null while nobody has anything to do. */
  turn: PlayerId | null;
  /** What is going on, in a few words for the TV. Ids in braces, like the news. */
  say: string;
  /** Which trick of the thirteen this is, from 1. 0 before the first. */
  trickNo: number;
  /** The cards on the table, in the order they were played. */
  trick: Play[];
  /** The suit that has to be followed. Null while nothing has been led. */
  led: Suit | null;
  /** The card that is winning the trick, or has won it. */
  winning: Play | null;
  /** Worth a big moment on the TV: the nil just bid, or what the finished trick did to a bid. Null most of the time. */
  highlight: Highlight | null;
  /** The trick before this one, for whoever blinked. */
  lastTrick: { plays: Play[]; winner: PlayerId } | null;
  /** A spade has been thrown on another suit, so spades may be led. */
  broken: boolean;
  /** Everybody, in seat order. */
  seats: SeatLine[];
  /** Side 0 (seats 0 and 2) and side 1 (seats 1 and 3). */
  sides: [SideLine, SideLine];
  /** Cards swept up in this hand. Everybody saw them; the computer players remember, people have to try. */
  gone: Card[];
  /** Once a hand is over, until the next is dealt. */
  summary: Summary | null;
  /** Every finished hand of the match, for the score sheet. */
  sheet: HandRecord[];
  /** The last few things that happened, oldest first. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  me?: Mine;
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

const isTurn = (s: State): boolean => s.phase === "bid" || s.phase === "play";
const isDone = (s: State): boolean => s.phase === "score" || s.phase === "over";

function seatLine(s: State, id: PlayerId): SeatLine {
  const nil = s.bids[id] === 0 ? (s.won[id] ? "broken" : isDone(s) ? "made" : "alive") : null;
  return {
    id,
    side: sideOf(s, id),
    partner: partnerOf(s, id),
    bid: s.bids[id] ?? null,
    won: s.won[id],
    cards: s.hands[id].length,
    nil,
    dealer: s.dealer === id,
    turn: isTurn(s) && s.turn === id,
    out: s.out[id],
  };
}

function sideLine(s: State, side: Side): SideLine {
  const players = membersOf(s, side);
  const [bids, won] = [bidOf(s, side), wonBy(s, side)];
  const bidding = players.some((id) => s.bids[id] === undefined);
  const need = Math.max(0, bids - won);
  return {
    name: meta.teams![side],
    players,
    score: s.scores[side],
    bags: s.bags[side],
    bid: players.every((id) => s.bids[id] === undefined) ? null : bids,
    won,
    need,
    extra: bidding ? 0 : Math.max(0, won - bids),
    state: bidding ? "bidding" : !need ? "made" : need > tricksLeft(s) ? "lost" : "open",
  };
}

/** One line for the TV. */
function sayAll(s: State): string {
  const who = by(s.turn);
  switch (s.phase) {
    case "deal":
      return `${by(s.dealer)} deals`;
    case "bid":
      return `${who} is bidding`;
    case "play":
      return s.trick.length ? `${who} to play` : `${who} to lead`;
    case "trick":
      return `${who} takes the trick`;
    case "last":
      return "The last cards play themselves";
    default:
      return s.sums ? outcome(s) : "";
  }
}

/** One line for a phone. The same as on the TV, unless it is about its owner. */
function sayMine(s: State, me: PlayerId): string {
  if (s.phase === "trick" && s.turn === me) return "You take the trick";
  if (!isTurn(s) || s.turn !== me) return sayAll(s);
  if (s.phase === "bid") {
    const partner = s.bids[partnerOf(s, me)];
    if (partner === undefined) return "How many tricks will you win?";
    if (partner === 0) return "Your partner bids nil. How many will you win alone?";
    return `Your partner bids ${partner}. How many will you win?`;
  }
  const hand = s.hands[me];
  const led = ledSuit(s.trick);
  if (!led) {
    if (hand.every((c) => suitOf(c) === "S")) return "You lead. You only have spades.";
    const locked = !s.broken && hand.some((c) => suitOf(c) === "S");
    return locked ? "You lead. Anything but spades." : "You lead. Play any card.";
  }
  const best = winning(s.trick, TRUMPS)!;
  const beat = `${best.seat === partnerOf(s, me) ? "Your partner is ahead with" : "To beat:"} the ${cardName(best.card)}.`;
  return hand.some((c) => suitOf(c) === led) ? `Follow ${SUIT_NAMES[led]}. ${beat}` : `You have no ${SUIT_NAMES[led]}. Play any card. ${beat}`;
}

/** How my side's bid stands. */
function goalOf(s: State, me: PlayerId): string | null {
  if (s.bids[me] === undefined) return null;
  const partner = partnerOf(s, me);
  const side = sideLine(s, sideOf(s, me));
  if (s.bids[me] === 0 && !s.won[me]) return isDone(s) ? "You bid nil and did it" : "You bid nil. Don't win a trick.";
  if (side.state === "bidding") return `You bid ${s.bids[me] || "nil"}`;
  if (s.bids[partner] === 0 && !s.won[partner] && !isDone(s)) {
    return side.need ? `You need ${side.need} more. ${by(partner)} must win none.` : `Bid made. ${by(partner)} must win none.`;
  }
  if (side.state === "made") return side.extra ? `Bid made, with ${some(side.extra, "bag")}` : "Bid made. Every trick now is a bag.";
  if (side.state === "lost") return isDone(s) ? `You bid ${side.bid} and won ${side.won}` : "Your bid is out of reach. Spoil theirs.";
  return `You and ${by(partner)} need ${side.won ? `${side.need} more` : some(side.need, "trick")}`;
}

function strengthOf(hand: readonly Card[]): string {
  const count = (thing: string, test: (c: Card) => boolean) => {
    const n = hand.filter(test).length;
    return n ? some(n, thing) : `no ${thing}s`;
  };
  return [count("ace", (c) => rankOf(c) === "A"), count("king", (c) => rankOf(c) === "K"), count("spade", (c) => suitOf(c) === "S")].join(", ");
}

function mineOf(s: State, me: PlayerId): Mine {
  const hand = bySuit(s.hands[me], "S");
  const myTurn = isTurn(s) && s.turn === me;
  const why: Record<Card, string> = {};
  const legal: Card[] = [];
  if (myTurn && s.phase === "play") {
    for (const card of hand) {
      const reason = whyNot(hand, s.trick, s.broken, card);
      if (reason) why[card] = reason;
      else legal.push(card);
    }
  }
  const toBid = s.bids[me] === undefined;
  return {
    side: sideOf(s, me),
    partner: partnerOf(s, me),
    hand,
    legal,
    why,
    only: legal.length === 1 ? legal[0] : null,
    bids: myTurn && s.phase === "bid" ? Array.from({ length: TRICKS + 1 }, (_, i) => i) : [],
    guess: toBid ? guessBid(hand) : null,
    strength: toBid ? strengthOf(hand) : null,
    say: sayMine(s, me),
    goal: goalOf(s, me),
  };
}

function viewOf(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    hand: s.hand,
    target: s.target,
    dealer: s.dealer,
    turn: isTurn(s) ? s.turn : null,
    say: sayAll(s),
    trickNo: s.phase === "deal" || s.phase === "bid" ? 0 : Math.min(TRICKS, s.gone.length / s.order.length + 1),
    trick: s.trick,
    led: ledSuit(s.trick),
    winning: winning(s.trick, TRUMPS),
    highlight: s.highlight,
    lastTrick: s.lastTrick,
    broken: s.broken,
    seats: s.order.map((id) => seatLine(s, id)),
    sides: [sideLine(s, 0), sideLine(s, 1)],
    gone: s.gone,
    summary: s.sums ? { hand: s.hand, sides: s.sums, outcome: outcome(s), last: s.ending !== null } : null,
    sheet: s.sheet,
    news: s.news,
    ...(me !== null && s.hands[me] ? { me: mineOf(s, me) } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function resultsOf(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  // Partners get the same score, and so the same place.
  const places = placesBy(Object.fromEntries(s.order.map((id) => [id, s.scores[sideOf(s, id)]])));
  const [low, high] = [...s.scores].sort((a, b) => a - b);
  const headline = low === high ? `A tie at ${inWords(high)}` : `${winnersOf(places, seats)} win, ${inWords(high)} to ${inWords(low)}`;
  return { places, headline };
}

/** The clock ran out, or the host pressed Skip: a sensible move for whoever is late. */
function playFor(s: State, table: Table): State {
  const late = s.turn;
  const move = chooseMove(viewOf(s, late), late);
  if (move?.type === "play") return play(s, late, move.card, table, true);
  // Nobody should come back to a nil they never promised.
  return bid(s, late, Math.max(1, move?.tricks ?? 1), table, true);
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("bid"), tricks: z.number().int().min(0).max(TRICKS) }),
    z.object({ type: z.literal("play"), card: z.string().max(3) }),
  ]),

  start: (table) => start(table),

  move(s, me, move, table) {
    if (!isTurn(s)) return refuse("One moment. Nobody plays just now.");
    if (s.turn !== me) return refuse(`Not yet. It's ${table.seats.find((x) => x.id === s.turn)?.name ?? "someone else"}'s turn.`);
    if (move.type === "bid") return s.phase === "bid" ? bid(s, me, move.tricks, table) : refuse("The bids are in. Play a card.");
    if (s.phase === "bid") return refuse("First say how many tricks you'll win.");
    if (!has(s, me, move.card)) return refuse("You don't have that card. Pick one from your hand.");
    const reason = whyNot(s.hands[me], s.trick, s.broken, move.card);
    return reason ? refuse(reason) : play(s, me, move.card, table);
  },

  timeout: (s, table) => (isTurn(s) ? playFor(s, table) : turnPage(s, table)),

  view: (s, me) => viewOf(s, me),

  // Bids and cards only ever go up during a hand, so every moment has its own label.
  step(s) {
    const cards = s.gone.length + s.trick.length;
    return `${s.phase}:${s.hand}:${Object.keys(s.bids).length}:${cards}`;
  },

  waiting: (s) => (isTurn(s) ? [s.turn] : []),

  results: (s, seats) => resultsOf(s, seats),

  bot: (view, me) => chooseMove(view, me),
});
