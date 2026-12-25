/** Crazy Eights: what every screen may see, and the words on it. */

import { bySuit, cardName, type Card, type Suit } from "@/cards/cards";
import { by, placesBy, some, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { houseRule, type HouseRule, type RuleId } from "./rules-list";
import {
  beside,
  canDraw,
  canPass,
  canShout,
  choosable,
  choosing,
  drawable,
  givable,
  isEight,
  leftOf,
  myTurn,
  playable,
  playing,
  pointsIn,
  waitingFor,
  wanted,
  type Arrival,
  type Asking,
  type Happening,
  type State,
} from "./state";

/** Texts may name players by id in braces, "{p2}", exactly like the news. */
export interface View {
  /**
   * "turn": somebody is playing. "choice": the last card asks somebody to choose something, see `choice`.
   * "out": the hand has just been won, and the last card is still landing. "show": the hands are counted.
   * "pick": the winner chooses a new rule, see `offer`. "added": everybody reads it, see `added`.
   */
  phase: State["phase"];
  /** What is going on, or whom the table is waiting for, in one line for the TV. */
  status: string;
  /** Which hand this is, from 1. Still the finished one during "pick" and "added". */
  round: number;
  /** How many hands the match has. */
  rounds: number;
  /** People who forget "Last card!" can be caught. When off, hide everything about it. */
  shout: boolean;

  /** The house rules in force, oldest first, and who added each. `by` is null if it came with the option. That eights are wild goes without saying. */
  rules: (HouseRule & { by: PlayerId | null })[];
  /** Every winner but the last adds a rule. When off, `offer` and `added` are always null. */
  grows: boolean;
  /** The three rules on offer and whose choice it is, during "pick". For everybody, so that the couch can shout advice. */
  offer: { by: PlayerId; rules: HouseRule[] } | null;
  /** The newest rule and who added it: shown large during "added", and still worth a mark for the whole of the hand after it. Null in the first hand. */
  added: { by: PlayerId; rule: HouseRule } | null;

  /** Whose turn it is. During "choice" still whoever played the card. Null between hands. */
  turn: PlayerId | null;
  /** Who comes after them if nothing unusual is played. Null between hands. */
  next: PlayerId | null;
  /** 1: in seat order, clockwise on the TV. -1: the other way round. */
  direction: 1 | -1;
  /** What has to be chosen before the game goes on, during "choice". */
  choice: {
    /** The rule that asks for it. */
    rule: HouseRule & { id: Asking };
    /** Who played the card. */
    by: PlayerId;
    /** Who still has to choose. Only a ten asks everybody; a king asks whoever holds the most cards. */
    waiting: PlayerId[];
    /** After a ten: who has chosen. What they chose stays a secret, also afterwards. */
    ready: PlayerId[];
  } | null;

  /** The card on top of the discards. */
  top: Card;
  /** The last few discards, the top card last, for drawing an untidy heap. */
  recent: Card[];
  /** How many cards are in the discards, the top one included, and what kings have sent under the pile. */
  discards: number;
  /** How many cards are left in the stock. When it says 0 and `mine.draw` doesn't, the discards are shuffled on the next draw. */
  stock: number;
  /** The suit that has to be followed now. After an eight, this is the one that was named. */
  suit: Suit;
  /** That suit was named with an eight, so it needn't be the one printed on the top card. Show it large. Never true between hands. */
  named: boolean;
  /** What fits, in words: "a heart, a nine or an eight". While twos are piling up: "a two". */
  wanted: string;
  /** Cards the player whose turn it is has to take unless they answer with a two. 0 most of the time. */
  pending: number;

  /** Everybody, in seat order. */
  players: {
    id: PlayerId;
    /** How many cards they hold. */
    cards: number;
    /** Points in the match so far. From "show" on the points of this hand are already in. */
    score: number;
    /** 1 is in the lead. Equal scores share a place, so at the start everybody is 1. */
    place: number;
    /** They deal this hand. */
    dealer: boolean;
    /** They have said "Last card!" and it still holds. */
    said: boolean;
    /** They are down to one card, didn't say it, and can be caught right now. */
    slip: boolean;
  }[];
  /**
   * Who can be caught right now, or null. Never more than one person. If a computer is next, it holds
   * back for a few seconds meanwhile: the clock runs, and nobody is marked as being waited for. It does
   * the same after a card that did something, and before it chooses a new rule.
   */
  slip: PlayerId | null;

  /** The last thing that happened, for moving cards about and for saying what the last card did. `n` goes up with each one. */
  last: Happening;
  /** The last few lines of commentary, newest last. */
  news: News[];

  /** Who has just won this hand. Null while it is being played. */
  winner: PlayerId | null;
  /** The end of a hand, from "show" until the next one is dealt. */
  summary: {
    winner: PlayerId;
    /** What the winner gets: everybody else's points together. */
    points: number;
    /** What everybody was left with, in seat order, and what it counts. The winner isn't there, unless the hand was stopped. */
    hands: { id: PlayerId; cards: Card[]; points: number }[];
    /** The hand went on for so long that it was stopped, and the lowest hand won. The winner's own points are in `hands`, but not in `points`. */
    stopped: boolean;
    /** That was the last hand of the match. */
    final: boolean;
  } | null;
  /** Every finished hand of the match: who won it and for how much. */
  history: { winner: PlayerId; points: number }[];

  /** Only on the phone of somebody who is playing. */
  mine?: {
    /** My cards, sorted for holding. */
    hand: Card[];
    /** The ones I have picked up since my last move, or been given. Worth a highlight. Empty after swapping hands: then all of them are new. */
    fresh: Card[];
    /** What was last done to my hand, or null: "{p1} gave you the five of hearts." It stays until my next move. */
    got: string | null;
    /** What to do now, or whom I'm waiting for, in one line. */
    hint: string;
    /** Why the other cards can't be played, for whoever taps one. */
    why: string;

    /** Cards I can play now. Empty when it isn't my turn. */
    play: Card[];
    /** Which of those need a suit to be named: eights, except as the very last card. */
    wild: Card[];
    /** How many cards I get if I press Draw: 1, or what the twos have piled up. 0: drawing isn't possible now. */
    draw: number;
    /** Passing is possible: I have drawn a card that fits, or there is nothing left to draw. */
    pass: boolean;
    /** The card I have just drawn and may play at once, or null. */
    drawn: Card | null;

    /** People I have to choose from, because of my five or seven (send "choose"). Empty otherwise. */
    choose: PlayerId[];
    /** Instead of choosing somebody I may keep my own hand (send "choose" with `player: null`). */
    keep: boolean;
    /** Cards I have to choose from, because of a six, a ten or a king (send "give"). Empty otherwise. */
    give: Card[];
    /** Who gets that card. Null if it goes under the pile, or if there is nothing to give. */
    to: PlayerId | null;
    /** After a ten: the card I have chosen. Another one can be sent instead until everybody is ready. */
    chosen: Card | null;
    /** I won the hand and choose one of `offer.rules` (send "rule"). */
    pick: boolean;

    /**
     * When to offer "Last card!". "now": my next move can leave me with one card (send `shout: true` with
     * it, or the shout on its own first). "late": I forgot, and somebody is about to catch me. Null: no need.
     */
    shout: "now" | "late" | null;
    /** Whom I can catch right now, or null. It doesn't have to be my turn. */
    catch: PlayerId | null;
  };
}

/** What to pick from what everybody can see and what this one player holds. */
export function view(s: State, me: PlayerId | null): View {
  const won = s.phase === "turn" || s.phase === "choice" ? null : s.history.at(-1)!;
  const counted = won !== null && s.phase !== "out";
  const places = placesBy(s.scores);
  const rule = (id: RuleId) => houseRule(id, s.order.length);
  const newest = s.rules.at(-1);
  return {
    phase: s.phase,
    status: statusOf(s),
    round: s.round,
    rounds: s.rounds,
    shout: s.shout,
    rules: s.rules.map((r) => ({ ...rule(r.id), by: r.by })),
    grows: s.grows,
    offer: s.phase === "pick" ? { by: won!.winner, rules: s.offer.map(rule) } : null,
    added: newest?.by ? { by: newest.by, rule: rule(newest.id) } : null,
    turn: won ? null : s.turn,
    next: won ? null : beside(s, s.turn),
    direction: s.direction,
    choice: s.choice && {
      rule: { ...rule(s.choice.rule), id: s.choice.rule },
      by: s.turn,
      waiting: waitingFor(s),
      ready: s.choice.who.filter((id) => s.choice!.cards[id]),
    },
    top: s.pile.at(-1)!,
    recent: s.pile.slice(-4),
    discards: s.pile.length + s.under.length,
    stock: s.stock.length,
    suit: s.suit,
    named: !won && isEight(s.pile.at(-1)!),
    wanted: wanted(s),
    pending: s.pending,
    players: s.order.map((id) => ({
      id,
      cards: s.hands[id].length,
      score: s.scores[id],
      place: places.find((p) => p.id === id)!.place,
      dealer: s.dealer === id,
      said: s.said.includes(id),
      slip: s.slip === id,
    })),
    slip: s.slip,
    last: s.last,
    news: s.news,
    winner: won?.winner ?? null,
    summary: counted ? summaryOf(s) : null,
    history: counted ? s.history : s.history.slice(0, s.round - 1),
    ...(me && s.hands[me] ? { mine: mine(s, me) } : {}),
  };
}

function summaryOf(s: State): NonNullable<View["summary"]> {
  const won = s.history.at(-1)!;
  const left = s.order.filter((id) => s.hands[id].length > 0);
  return {
    ...won,
    hands: left.map((id) => ({ id, cards: bySuit(s.hands[id]), points: pointsIn(s.hands[id]) })),
    stopped: left.includes(won.winner),
    final: s.round >= s.rounds,
  };
}

function mine(s: State, me: PlayerId): NonNullable<View["mine"]> {
  const hand = bySuit(s.hands[me]);
  const can = playable(s, me);
  const gives = givable(s, me);
  const fresh = s.arrived[me].filter((a) => a.how !== "swap").flatMap((a) => a.cards);
  return {
    hand,
    fresh: hand.filter((card) => fresh.includes(card)),
    got: gotText(s, me),
    hint: hintFor(s, me),
    why: whyNot(s, me),
    play: hand.filter((card) => can.includes(card)),
    wild: hand.length > 1 ? hand.filter((card) => can.includes(card) && isEight(card)) : [],
    draw: canDraw(s, me) ? due(s) : 0,
    pass: canPass(s, me),
    drawn: myTurn(s, me) ? s.drawn : null,
    choose: choosable(s, me),
    keep: choosing(s, me) && s.choice!.rule === "sevens",
    give: gives.length ? hand : [],
    to: gives.length ? receiver(s, me) : null,
    chosen: s.choice?.cards[me] ?? null,
    pick: s.phase === "pick" && waitingFor(s).includes(me),
    shout: s.slip === me ? "late" : canShout(s, me) ? "now" : null,
    catch: s.slip !== me ? s.slip : null,
  };
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** Who gets the card they part with now. Nobody, if it goes under the pile. */
function receiver(s: State, me: PlayerId): PlayerId | null {
  if (s.choice!.rule === "kings") return null;
  return s.choice!.rule === "sixes" ? leftOf(s, me) : beside(s, me);
}

/** How many cards a press of Draw brings. Hardly ever fewer than the twos ask for. */
export const due = (s: State): number => Math.min(s.pending || 1, drawable(s));

/** What is going on, as everybody can see it. */
function statusOf(s: State): string {
  const turn = by(s.turn);
  const winner = s.history.length ? by(s.history.at(-1)!.winner) : "";
  switch (s.phase) {
    case "turn":
      return s.pending ? `${turn} has to answer with a two or take ${some(due(s), "card")}.` : `${turn} is choosing.`;
    case "choice":
      return choiceStatus(s);
    case "out":
      return `${winner} wins the hand.`;
    case "show":
      return `${winner} gets ${some(s.history.at(-1)!.points, "point")}.`;
    case "pick":
      return `${winner} chooses a new rule for everybody.`;
    case "added":
      return `New from now on: ${houseRule(s.rules.at(-1)!.id, s.order.length).name}.`;
    case "over":
      return "That was the last hand.";
  }
}

function choiceStatus(s: State): string {
  const turn = by(s.turn);
  switch (s.choice!.rule) {
    case "fives":
      return `${turn} is choosing who draws a card.`;
    case "sixes":
      return `${turn} is choosing a card for ${by(leftOf(s, s.turn))}.`;
    case "sevens":
      return `${turn} is choosing whether to swap hands.`;
    case "tens":
      return "Everybody is choosing a card for the next player.";
    case "kings":
      return `${by(s.choice!.who[0])} is choosing a card to get rid of.`;
  }
}

/** A card that arrives while somebody else is playing is easily missed, so the phone says what happened. */
function gotText(s: State, me: PlayerId): string | null {
  const last = s.arrived[me].at(-1);
  if (!last) return null;
  const many = last.cards.length > 1 ? some(last.cards.length, "card") : `the ${cardName(last.cards[0])}`;
  const words: Record<Arrival["how"], string | null> = {
    // On the next turn it is old news.
    drew: !myTurn(s, me) ? `You drew ${many} and couldn't play it.` : s.drawn ? `You drew ${many}.` : null,
    took: `You had to take ${many}.`,
    made: `${by(last.from)} made you draw ${many}.`,
    gift: `${by(last.from)} gave you ${many}.`,
    swap: `You have ${by(last.from)}'s hand now.`,
  };
  return words[last.how];
}

/** What to do now, in one line. */
function hintFor(s: State, me: PlayerId): string {
  if (s.phase === "pick" && waitingFor(s).includes(me)) return "You won the hand. Choose a new rule for everybody.";
  if (choosing(s, me)) return choiceHint(s, me);
  if (!myTurn(s, me)) return statusOf(s);
  const can = playable(s, me).length > 0;
  if (s.drawn) return "The new card fits. Play it, or keep it and pass.";
  if (canPass(s, me)) return "Nothing fits, and there is nothing left to draw. You have to pass.";
  if (s.pending) return can ? `Answer with a two, or take ${some(due(s), "card")}.` : `You have no two to answer with. Take ${some(due(s), "card")}.`;
  if (!can) return "Nothing fits. Draw a card.";
  return drawable(s) ? `Play ${wanted(s)}, or draw a card.` : `Play ${wanted(s)}.`;
}

function choiceHint(s: State, me: PlayerId): string {
  const chosen = s.choice!.cards[me];
  switch (s.choice!.rule) {
    case "fives":
      return "Choose who draws a card.";
    case "sixes":
      return `Choose a card for ${by(receiver(s, me)!)}.`;
    case "sevens":
      return "Swap hands with somebody, or keep yours.";
    case "tens":
      if (!chosen) return `Choose a card to pass to ${by(receiver(s, me)!)}.`;
      return `The ${cardName(chosen)} goes to ${by(receiver(s, me)!)}.${s.hands[me].length > 1 ? " You can change it until everybody is ready." : ""}`;
    case "kings":
      return "You hold the most cards. Choose one to get rid of.";
  }
}

/** For whoever tries something when the hand is over. */
export function handOver(s: State): string {
  if (s.round >= s.rounds) return "This hand is over. It was the last one.";
  return `This hand is over. The next one starts ${s.grows && s.phase !== "added" ? "when there is a new rule" : "in a moment"}.`;
}

/** Why nobody can play a card until the last one has had its way. */
function whatFirst(s: State, me: PlayerId): string {
  if (!waitingFor(s).includes(me)) return "Wait a moment. Somebody has to choose something first.";
  if (givable(s, me).length) return "Choose a card to part with first.";
  return s.choice!.rule === "sevens" ? "Swap hands with somebody first, or keep yours." : "Choose a player first.";
}

/** Why a card that can't be played can't be. The same for all of them, because they all miss the same thing. */
export function whyNot(s: State, me: PlayerId): string {
  if (!playing(s)) return handOver(s);
  if (s.phase === "choice") return whatFirst(s, me);
  if (s.turn !== me) return "It isn't your turn yet.";
  if (s.drawn) return "You have drawn, so you can only play the new card now.";
  if (s.pending) return `Only a two gets you out of this. Otherwise ${due(s) ? `take ${some(due(s), "card")}` : "you have to pass"}.`;
  return `It has to be ${wanted(s)}.`;
}
