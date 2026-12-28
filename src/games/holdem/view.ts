/**
 * What each screen of Hold'em sees. The rules are settled here, once: a screen
 * should never have to work out a price, a pot or who is ahead.
 */

import { bySuit, rankValue, type Card } from "@/cards/cards";
import { by, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import {
  blindsAt,
  CHIP,
  contenders,
  debtOf,
  isAllIn,
  nextLevel,
  owes,
  placesOf,
  potSize,
  potsOf,
  raiseRange,
  swept,
  whyNoRaise,
  type Blinds,
  type Deed,
  type Pot,
  type State,
} from "./betting";
import { bestHand, rate, type Hand } from "./hands";
import { cardsOf, chips, names, type HandResult } from "./showdown";

/** What everybody can see of one player. */
export interface PlayerView {
  /** The chips they have left. What they have bet in this hand is no longer among them. */
  chips: number;
  /** The bet in front of them in this round. Swept into the middle when the round is over. */
  bet: number;
  /** What they have borrowed from the Loan Shark so far: 0, 500 or 1000. */
  debt: number;
  /** How often they have pushed everything in so far, this hand included. Something everybody at a table remembers. */
  allIns: number;
  /** How often they have bet or raised with a third of their chips or more at once, all-ins included. They remember that, too. */
  bigBets: number;
  /** Chips less loans, as the match will be scored. Moves only when a hand is decided. */
  score: number;
  /** Place in the match by that score, 1 for the lead. Equal scores share one, except that among players who are out it counts who lasted longer. */
  place: number;
  /**
   * "in": can still win this pot. "allin": so can they, with nothing left to
   * bet. "folded": not this one. "out": out of the match, for good. Between
   * hands everybody who isn't out is "in".
   */
  status: "in" | "allin" | "folded" | "out";
  /** Face-down cards they hold: two, or none once they have folded or turned them up (see `shown`). */
  cards: number;
  /** The last thing they did in this round of betting, with words for a speech bubble. Null if nothing yet. */
  did: Deed | null;
}

/** Two cards that have been turned up for everybody. */
export interface ShownHand {
  cards: Card[];
  /** The best hand they make with the table so far, in words: "two pairs, kings and fours". */
  name: string;
  /** The cards that count, most important first, their own and the table's. Only two or fewer before the flop. */
  five: Card[];
  /** The best of the hands that are shown, as things stand. More than one if they are equal. */
  best: boolean;
  /** While the last cards are being dealt: how likely this hand is to end up the best, in percent. Null otherwise. */
  chance: number | null;
}

export interface RaiseView {
  /** What to call it: "bet" if nobody has bet in this round, otherwise "raise" (to). */
  word: "bet" | "raise";
  /** The smallest number allowed, as in Move.to. The same as `max` if all they can do is go all in. */
  min: number;
  /** Everything they have: all in. */
  max: number;
  /** A handy distance for plus and minus. Any whole number of tens between min and max will do. */
  step: number;
  /** Sizes worth a button of their own, smallest first, each allowed and all different. The last one is always all in. */
  picks: { label: string; to: number }[];
}

/** What I may do now. */
export interface ChoicesView {
  /** Staying in costs nothing, so I may check. */
  check: boolean;
  /** Chips I have to add to stay in: 0 if I may check, and never more than I have. */
  call: number;
  /** Calling takes everything I have. */
  callAllIn: boolean;
  /** Only when there is something to pay. Checking is free, so folding then makes no sense. */
  fold: boolean;
  /** Betting or raising. Null if I can't. */
  raise: RaiseView | null;
  /** Why I can't raise, for whoever wonders where the button went. Null if I can. */
  noRaise: string | null;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My two cards, higher first. Still here after folding, so that I can see what I would have had. Empty if I am out of the match. */
  cards: Card[];
  /** The best hand I make with the table so far: its name and the cards that count. Null without cards. */
  best: Hand | null;
  /**
   * What staying in costs me as things stand, also while others are still
   * thinking: 0 for nothing, and never more than I have. Null if I can't win
   * this pot, and when there is no betting.
   */
  price: number | null;
  /** What I may do. Null when it isn't my turn. */
  choices: ChoicesView | null;
}

/** One line of the scores after a hand. */
export interface SummaryRow {
  id: PlayerId;
  /** Chips won or lost in this hand. Null if they weren't dealt in. */
  change: number | null;
  /** The hand they showed, in words. Null if they didn't have to. */
  hand: string | null;
  chips: number;
  /** Borrowed so far. */
  debt: number;
  /** Chips less loans. */
  score: number;
  /** Place in the match, this hand included. */
  place: number;
}

export interface View {
  /**
   * "shark": somebody was out of chips and has been to the Loan Shark (see
   * `shark`). "deal": two cards go round and the blinds are in. "bet": it is
   * `turn`'s turn. "close": a round of betting is over and the bets still lie
   * there. "runout": no more betting, the open hands wait for the last cards.
   * "won": everybody else folded. "showdown": the hands were compared.
   * "count": without a TV, everybody's chips before the hub says who won.
   * "over": the match is finished, and the last hand still lies there.
   */
  phase: State["phase"];
  /** The hand being played, from 1. In the phase "shark" still the last one. */
  handNo: number;
  /** Hands in the match. Null if it goes on until one player has everything. */
  hands: number | null;
  /** This is the last hand. */
  last: boolean;
  /** How far the table is: no cards, three, four or all five. */
  street: "preflop" | "flop" | "turn" | "river";
  dealer: PlayerId;
  /** Who put in the blinds. With two players the dealer has the small one. */
  smallBlind: PlayerId;
  bigBlind: PlayerId;
  /** In this hand. */
  blinds: Blinds;
  /** When the blinds go up and to what. Null if they won't any more in this match. */
  nextBlinds: (Blinds & { handNo: number }) | null;
  /** The cards on the table, in the order they were dealt. */
  board: Card[];
  /** Whose turn it is. Null unless somebody has to bet, call or fold. */
  turn: PlayerId | null;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** The bet to match in this round, 0 if there is none. What a player still has to add is in `mine.choices.call`. */
  high: number;
  /** All chips bet in this hand, those still in front of players included. 0 once they have been won: from then on see `result.pots`. */
  pot: number;
  /**
   * What lies in the middle, without the bets in front of players: the main pot
   * first, then side pots. More than one only after somebody went all in.
   */
  pots: Pot[];
  /** Everybody at the table, by id. */
  players: Record<PlayerId, PlayerView>;
  /** Hands that have been turned up: at a showdown, and when nobody can bet any more. Never those of anybody who folded. */
  shown: Record<PlayerId, ShownHand>;
  /** Who has just borrowed 500 and who gets no more and is out. Only in the phase "shark". */
  shark: { lent: PlayerId[]; out: PlayerId[] } | null;
  /** How the hand ended: who won which pot, with what. Only in the phases "won", "showdown", "count" and "over". */
  result: HandResult | null;
  /** The scores after that hand, best first. Null whenever `result` is. */
  summary: SummaryRow[] | null;
  /** The most that has been won in one hand so far, for the end. Null before the first one is won. `hand` is null if nobody had to show, or if different hands won a part. */
  biggest: State["biggest"];
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

const STREETS: Record<number, View["street"]> = { 0: "preflop", 3: "flop", 4: "turn", 5: "river" };

function statusOf(s: State, id: PlayerId): PlayerView["status"] {
  if (id in s.out) return "out";
  if (s.folded.includes(id)) return "folded";
  // Once the pot is won there is no all-in any more, only somebody who has nothing left.
  return isAllIn(s, id) && !s.result ? "allin" : "in";
}

function playersOf(s: State): View["players"] {
  const places = placesOf(s);
  return Object.fromEntries(
    s.order.map((id) => {
      const { score, place } = places.find((p) => p.id === id)!;
      const hidden = contenders(s).includes(id) && !s.open.includes(id);
      const player: PlayerView = {
        chips: s.chips[id],
        bet: s.bets[id] ?? 0,
        debt: debtOf(s, id),
        allIns: s.allIns[id],
        bigBets: s.bigBets[id],
        score: score!,
        place,
        status: statusOf(s, id),
        cards: hidden ? s.cards[id].length : 0,
        did: s.did[id] ?? null,
      };
      return [id, player];
    }),
  );
}

function shownOf(s: State): View["shown"] {
  const best = Math.max(...s.open.map((id) => rate(cardsOf(s, id))));
  return Object.fromEntries(
    s.open.map((id) => {
      const { name, five } = bestHand(cardsOf(s, id));
      return [id, { cards: inOrder(s.cards[id]), name, five, best: rate(cardsOf(s, id)) === best, chance: s.chances?.[id] ?? null }];
    }),
  );
}

function summaryOf(s: State): View["summary"] {
  if (!s.result) return null;
  const { change } = s.result;
  return placesOf(s).map(({ id, score, place }) => ({
    id,
    change: change[id] ?? null,
    hand: s.open.includes(id) ? bestHand(cardsOf(s, id)).name : null,
    chips: s.chips[id],
    debt: debtOf(s, id),
    score: score!,
    place,
  }));
}

function promptFor(s: State, me: PlayerId | null): string {
  switch (s.phase) {
    case "shark":
      return s.shark!.lent.length ? `${names(s.shark!.lent)} went to see the Loan Shark.` : `${names(s.shark!.out)} can only watch from here.`;
    case "deal":
      return `${by(s.dealer)} is dealing.`;
    case "bet":
      return s.turn === me ? myPrompt(s) : `${by(s.turn)} ${theirPrompt(s)}`;
    case "close":
      return `${chips(potSize(s))} in the pot.`;
    case "runout":
      return "No more betting. The cards decide.";
    default:
      return s.result!.line;
  }
}

/** Betting on top of a bet is raising. */
const betOrRaise = (s: State): "bet" | "raise" => (s.high ? "raise" : "bet");

function theirPrompt(s: State): string {
  const price = owes(s, s.turn);
  if (!price) return `can check or ${betOrRaise(s)}.`;
  const left = s.chips[s.turn];
  return price >= left ? `needs all of their ${chips(left)} to stay in.` : `needs ${chips(price)} to stay in.`;
}

function myPrompt(s: State): string {
  const price = owes(s, s.turn);
  if (!price) return `Check for free, or ${betOrRaise(s)}.`;
  if (price >= s.chips[s.turn]) return `All of your ${chips(s.chips[s.turn])} to stay in, or fold.`;
  return `${chips(price)} to stay in. There is ${chips(potSize(s))} in the pot.`;
}

/** Rounded to a whole number of chips. */
export const inChips = (n: number): number => Math.round(n / CHIP) * CHIP;

function raiseOf(s: State, me: PlayerId): RaiseView {
  const { min, max } = raiseRange(s, me);
  // A raise "of the pot" is worked out as if you had called first.
  const pot = potSize(s) + owes(s, me);
  const sizes = [
    { label: "The least", to: min },
    { label: "Half the pot", to: inChips(s.high + pot / 2) },
    { label: "The pot", to: s.high + pot },
  ];
  const picks = sizes.filter(({ to }, i) => to >= min && to < max && sizes.findIndex((size) => size.to === to) === i);
  return { word: betOrRaise(s), min, max, step: blindsAt(s.hands, s.handNo).small, picks: [...picks, { label: "All in", to: max }] };
}

function choicesOf(s: State, me: PlayerId): ChoicesView {
  const price = owes(s, me);
  const noRaise = whyNoRaise(s, me);
  return {
    check: price === 0,
    call: Math.min(price, s.chips[me]),
    callAllIn: price >= s.chips[me],
    fold: price > 0,
    raise: noRaise ? null : raiseOf(s, me),
    noRaise,
  };
}

/** For holding, the higher card first. */
const inOrder = (cards: readonly Card[]): Card[] => bySuit(cards).sort((a, b) => rankValue(b) - rankValue(a));

function mineOf(s: State, me: PlayerId): MyView {
  const cards = inOrder(s.cards[me] ?? []);
  const canWin = s.phase === "bet" && contenders(s).includes(me);
  return {
    cards,
    best: cards.length ? bestHand([...cards, ...s.board]) : null,
    price: canWin ? Math.min(owes(s, me), s.chips[me]) : null,
    choices: s.phase === "bet" && s.turn === me ? choicesOf(s, me) : null,
  };
}

export function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    handNo: s.handNo,
    hands: s.hands || null,
    last: s.handNo === s.hands,
    street: STREETS[s.board.length],
    dealer: s.dealer,
    smallBlind: s.smallBlind,
    bigBlind: s.bigBlind,
    blinds: blindsAt(s.hands, s.handNo),
    nextBlinds: nextLevel(s),
    board: s.board,
    turn: s.phase === "bet" ? s.turn : null,
    prompt: promptFor(s, me),
    high: s.high,
    pot: potSize(s),
    pots: potsOf(swept(s), contenders(s)),
    players: playersOf(s),
    shown: shownOf(s),
    shark: s.shark,
    result: s.result,
    summary: summaryOf(s),
    biggest: s.biggest,
    news: s.news,
    ...(me && s.order.includes(me) ? { mine: mineOf(s, me) } : {}),
  };
}
