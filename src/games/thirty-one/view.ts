/** Thirty-One: what each screen may see, put into words so that no screen has to know a rule. */

import { bySuit, type Card } from "@/cards/cards";
import { by, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { isShown, isTurn, lastTurnOf, stuckCard, whyNoKnock, WHY_STUCK } from "./allowed";
import * as game from "./engine";
import type { Happening, State } from "./engine";
import { shortValue, throwsFrom, valueOf, worthOf, worthWith, type Worth } from "./worth";

/* ------------------------------------------------------------------ */
/* What a screen gets                                                  */
/* ------------------------------------------------------------------ */

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold: 3, or 4 while they choose what to throw. 0 for whoever watches the rest of the match. */
  cards: number;
  /** Lives left, 3 at the start. While hands are up, this hand's losses are already taken off. */
  lives: number;
  /** No lives left. */
  out: boolean;
  /** The hand in which they lost the last one. Null for as long as they are in. */
  outIn: number | null;
  /** Cards they took from the discards and still hold. Everybody saw them do it. */
  holds: Card[];
  /** They knocked in this hand. */
  knocked: boolean;
  /** From somebody else's knock until all hands go up: their one last turn is "to come", going on "now", or "done". Null otherwise. */
  lastTurn: "to come" | "now" | "done" | null;
  /** All the hands they have shown in this match, added up. Decides between equal lives. */
  total: number;
  /** Place in the match so far, 1 for the lead. Shared by those who are equal in everything. */
  place: number;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My cards by suit, from high to low: 3 of them, or 4 while I have to throw one away. */
  hand: Card[];
  /** What my hand counts now. With 4 cards: what it counts after the best throw. */
  worth: Worth;
  /** I may take a card now. */
  canDraw: boolean;
  /** I may knock now. */
  canKnock: boolean;
  /** Why not, for whoever taps it anyway. Null if I may. */
  whyNoKnock: string | null;
  /** The turned-up card, while I may take it. */
  pile: {
    card: Card;
    /** The best my hand can count if I take it. */
    worth: Worth;
    /** How much more than now that is. Can be below 0, because I would have to throw one of my own cards. */
    gain: number;
    /** It makes my hand better. */
    helps: boolean;
    /** The same in words: "Makes 24 in hearts." or "Doesn't help you." */
    text: string;
  } | null;
  /** The card I have just taken, while I hold 4. Worth a highlight. */
  drawn: Card | null;
  /** The cards I may throw away now. Null when I don't have to throw one. */
  legal: Card[] | null;
  /** The one card I may not throw, because I have just taken it from the discards. */
  stuck: Card | null;
  /** Why not. Null if I may throw any of them. */
  why: string | null;
  /** For each card I may throw: what is left of my hand without it. Null when I don't have to throw one. */
  after: Record<Card, Worth> | null;
  /** The cards whose loss leaves me with the most now. Usually one. Empty when I don't have to throw one. */
  best: Card[];
  /** Somebody else has knocked and I have one last turn, now or in a moment. */
  lastTurn: boolean;
}

/** One line of the summary: a hand that has been shown. */
export interface SummaryRow {
  id: PlayerId;
  /** All three cards, by suit. */
  cards: Card[];
  worth: Worth;
  /** They knocked. */
  knocked: boolean;
  /** They had the lowest hand, alone or not. Always false after a 31. */
  lowest: boolean;
  /** Lives this hand cost them: 0, 1 or 2. */
  lost: number;
  /** Lives they have left after it. */
  lives: number;
  /** This hand took their last life. */
  out: boolean;
}

export interface View {
  /**
   * "deal": cards go round. "draw": `turn` takes a card or knocks. "discard":
   * `turn` holds four cards and throws one away. "knock": a beat, because
   * somebody has just knocked. "show": all hands are up and lives are lost.
   * "over": the match is finished; the summary of the last hand stays.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** The match ends when the "first" player is out, or when only the "last" one is left. */
  end: State["end"];
  /** How many lives everybody started with. */
  maxLives: number;
  /** Which time round the table this is, from 1. It stops counting at a knock. */
  round: number;
  /** After this many rounds without a knock the next player has to. */
  maxRounds: number;
  /** In the very last round: who has to knock if nobody does. Null before that. */
  mustKnock: PlayerId | null;
  dealer: PlayerId;
  /** Whose turn it is. Null while nobody has to do anything. */
  turn: PlayerId | null;
  /** Who comes after them. Null if this is the last turn of the hand, or nobody's. */
  next: PlayerId | null;
  /** The turned-up card. Null for as long as somebody has just taken the only one. */
  top: Card | null;
  /** How many cards are in the discards, the turned-up one included. */
  discards: number;
  /** How many cards are left in the stock. When it is used up, the discards are shuffled. */
  stock: number;
  /**
   * One line about what is going on, written to whoever is looking: "It is
   * {p2}'s turn. You are next." When all hands are up, a phone reads what that
   * means for its owner. Ids in braces are names, as in the news.
   */
  prompt: string;
  /** Everybody at the table, by id. */
  players: Record<PlayerId, PlayerView>;
  /** From the knock until the next deal. Null while nobody has knocked. */
  knock: {
    who: PlayerId;
    /** They had to, because nobody else did. */
    forced: boolean;
    /** Who still has a last turn, in order. Whoever's turn it is comes first. Empty once all hands are up. */
    left: PlayerId[];
    /** How many turns that is. */
    turnsLeft: number;
  } | null;
  /** The last thing that moved on the table. `n` goes up with each one. */
  last: Happening;
  /** How the hand ended. Only in the phases "show" and "over". */
  summary: {
    /** Somebody has "31", or somebody's "knock" was followed by everybody's last turn. */
    reason: "31" | "knock";
    /** "{p2} has the lowest hand, 14, and loses a life." */
    line: string;
    /** What it did to the match: "{p2} is down to one life.", "{p3} is out." Null if nothing of the kind happened. */
    note: string | null;
    /** Who has 31. Empty after a knock. */
    winners: PlayerId[];
    /** They were dealt it. */
    dealt: boolean;
    /** Who knocked. Can be set after a 31 as well, if that came during the last turns. */
    knocker: PlayerId | null;
    /** False if it would have put everybody out at once, and so nobody loses a life. */
    counts: boolean;
    /** Everybody who had cards, best hand first. */
    rows: SummaryRow[];
    /** Who deals the next hand. Null if this was the last one. */
    nextDealer: PlayerId | null;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who has cards. Whoever is out watches without it. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Filling it in                                                       */
/* ------------------------------------------------------------------ */

function playersOf(s: State): View["players"] {
  const places = game.standings(s);
  return Object.fromEntries(
    s.order.map((id) => [
      id,
      {
        cards: s.hands[id].length,
        lives: s.lives[id],
        out: s.lives[id] === 0,
        outIn: s.outIn[id] ?? null,
        holds: s.seen[id],
        knocked: s.knock?.who === id,
        lastTurn: lastTurnOf(s, id),
        total: s.totals[id],
        place: places.find((p) => p.id === id)!.place,
      },
    ]),
  );
}

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  // Nobody should have to look up to know that it is nearly their turn.
  const soon = isTurn(s) && me !== null && game.afterTurn(s) === me ? " You are next." : "";
  switch (s.phase) {
    case "deal":
      return `${by(s.dealer)} is dealing.`;
    case "draw":
      if (s.knock) return mine ? "Your last turn. Take a card." : `One last turn for ${who}.${soon}`;
      return mine ? "Take a card, or knock." : `It is ${who}'s turn.${soon}`;
    case "discard":
      return mine ? "Throw one card away." : `${who} is throwing a card away.${soon}`;
    case "knock":
      if (mine) return `${s.knock!.forced ? "Nobody knocked, so you had to." : "You knocked."} ${game.lastTurns(s)}`;
      return `${who} ${s.knock!.forced ? "had to knock" : "knocked"}. ${me && lastTurnOf(s, me) ? "You get one last turn." : game.lastTurns(s)}`;
    default:
      return me && s.hands[me].length ? verdictFor(s, me) : game.endingLine(s);
  }
}

/** How a hand ended for one player: "You have the lowest hand, 14. You lose a life." */
function verdictFor(s: State, me: PlayerId): string {
  const { winners, knocker, lowest, lost, counts } = s.ending!;
  const value = shortValue(valueOf(s.hands[me]));
  if (!counts) return "Everybody has the same, so this hand doesn't count.";
  if (winners.includes(me)) return "You have 31, and nothing beats that.";
  if (!lost[me]) return `You are safe with ${value}.`;
  const price = s.lives[me] === 0 ? "That was your last life." : lost[me] === 2 ? "You lose two lives." : "You lose a life.";
  if (winners.length) return `${game.names(winners)} ${winners.length === 1 ? "has" : "have"} 31. ${price}`;
  const start = knocker === me ? "You knocked, and you" : "You";
  return `${start} ${lowest.length === 1 ? "have" : "share"} the lowest hand, ${value}. ${price}`;
}

function summaryOf(s: State): View["summary"] {
  if (!s.ending || !isShown(s)) return null;
  const { winners, dealt, knocker, lowest, lost, counts } = s.ending;
  const rows = game.inHand(s).map((id) => ({
    id,
    cards: bySuit(s.hands[id]),
    worth: worthOf(bySuit(s.hands[id])),
    knocked: knocker === id,
    lowest: lowest.includes(id),
    lost: lost[id],
    lives: s.lives[id],
    out: s.outIn[id] === s.handNo,
  }));
  return {
    reason: winners.length ? "31" : "knock",
    line: game.endingLine(s),
    note: game.noteLine(s),
    winners,
    dealt,
    knocker,
    counts,
    rows: rows.sort((a, b) => b.worth.value - a.worth.value),
    nextDealer: game.isDecided(s) ? null : game.nextDealer(s),
  };
}

function mineOf(s: State, me: PlayerId): MyView {
  const hand = bySuit(s.hands[me]);
  const myTurn = s.turn === me;
  const drawing = s.phase === "draw" && myTurn;
  const noKnock = whyNoKnock(s, me);
  const lastTurn = lastTurnOf(s, me);
  const base = {
    hand,
    canDraw: drawing,
    canKnock: noKnock === null,
    whyNoKnock: noKnock,
    lastTurn: lastTurn === "now" || lastTurn === "to come",
  };
  if (s.phase !== "discard" || !myTurn) {
    const worth = worthOf(hand);
    return { ...base, worth, pile: drawing ? pileFor(hand, worth, s.pile.at(-1)!) : null, drawn: null, legal: null, stuck: null, why: null, after: null, best: [] };
  }
  const stuck = stuckCard(s);
  const throws = throwsFrom(hand, stuck).map((x) => ({ card: x.card, worth: worthOf(x.left) }));
  const most = Math.max(...throws.map((x) => x.worth.value));
  const best = throws.filter((x) => x.worth.value === most);
  return {
    ...base,
    worth: best[0].worth,
    pile: null,
    drawn: s.drawn!.card,
    legal: throws.map((x) => x.card),
    stuck,
    why: stuck && WHY_STUCK,
    after: Object.fromEntries(throws.map((x) => [x.card, x.worth])),
    best: best.map((x) => x.card),
  };
}

function pileFor(hand: Card[], now: Worth, card: Card): NonNullable<MyView["pile"]> {
  const worth = worthWith(hand, card);
  const gain = worth.value - now.value;
  return { card, worth, gain, helps: gain > 0, text: gain > 0 ? `Makes ${worth.text}.` : "Doesn't help you." };
}

export function viewFor(s: State, me: PlayerId | null): View {
  const playing = isTurn(s);
  const lastRound = !s.knock && playing && game.roundOf(s) === game.MOST_ROUNDS;
  return {
    phase: s.phase,
    handNo: s.handNo,
    end: s.end,
    maxLives: game.LIVES,
    round: game.roundOf(s),
    maxRounds: game.MOST_ROUNDS,
    mustKnock: lastRound ? game.starterOf(s) : null,
    dealer: s.dealer,
    turn: playing ? s.turn : null,
    next: playing ? game.afterTurn(s) : null,
    top: s.pile.at(-1) ?? null,
    discards: s.pile.length,
    stock: s.stock.length,
    prompt: promptFor(s, me),
    players: playersOf(s),
    knock: s.knock && { ...s.knock, turnsLeft: s.knock.left.length },
    last: s.last,
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.hands[me]?.length ? { mine: mineOf(s, me) } : {}),
  };
}
