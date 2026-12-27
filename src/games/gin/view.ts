/** Gin: what each screen may see, and what it says there. */

import { cardName, type Card } from "@/cards/cards";
import { by, placesBy, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { Ending, Happening, State } from "./engine";
import { arrange, groupName, type Arranged, type Group } from "./melds";

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold: 10, or 11 while they choose what to throw. */
  cards: number;
  /** Points in the match. While a hand is being shown, its points are not in yet. */
  score: number;
  /** Points they still need. Never below 0. */
  toGo: number;
  /** Place in the match so far. Equal scores share the first. */
  place: number;
  /** They deal this hand, so the other one starts. */
  dealer: boolean;
  /** Cards they took from the discards and still hold. Everybody saw them do it. */
  holds: Card[];
  /** They have turned down the first card of this hand. */
  passed: boolean;
}

/** A set or a run, with its name: "three sevens", "hearts from five to eight". */
export interface MeldView extends Group {
  name: string;
}

/** One card I could throw now. */
export interface ThrowView {
  card: Card;
  /** What my loose cards would count without it. */
  left: number;
  /** I may throw it and knock. */
  knock: boolean;
  /** For the knock button: "Knock with 7", or "Gin!". Null if I can't knock with it. */
  label: string | null;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** All my cards as they are arranged: sets and runs first, then the loose ones from low to high. With eleven cards the one that is best thrown comes last. */
  hand: Card[];
  /** The best sets and runs in it. They come first in `hand`, in the same order. */
  melds: MeldView[];
  /** The cards that fit nowhere, from low to high, and with eleven cards the best throw after them. */
  loose: Card[];
  /** What those count: with ten cards all of them, with eleven what is left after the best throw. 0 is gin. */
  deadwood: number;
  /** I may take the turned-up card now. */
  canTake: boolean;
  /** I may take a card from the stock now. */
  canDraw: boolean;
  /** I may turn the first card down now. */
  canPass: boolean;
  /** What the turned-up card would do for me. Null when I can't take it. */
  top: {
    card: Card;
    /** What my loose cards would count after taking it and the best throw. */
    left: number;
    /** It goes in a set or a run of mine. */
    meld: string | null;
    /** "Makes three sevens.", "Doesn't fit anything yet." */
    text: string;
  } | null;
  /** The card I have just taken, while I hold eleven. Worth a highlight. */
  drawn: Card | null;
  /** Every card I may throw, in the order of `hand`. Empty when I don't have to throw one. */
  throws: ThrowView[];
  /** The throw that leaves the least. Null when I don't have to throw one. */
  best: Card | null;
  /** With one of my throws I could knock now. */
  canKnock: boolean;
  /** Why not: "You need 10 or less to knock. You are down to 14." Null if I can, or if I don't have to throw. */
  whyNoKnock: string | null;
  /** The one card I may not throw, because I have just taken it from the discards. */
  stuck: Card | null;
  /** Why not. */
  whyStuck: string | null;
}

/** A hand on the table at the end. */
export interface ShownHand {
  id: PlayerId;
  melds: MeldView[];
  /** Loose cards that are left, from low to high. */
  loose: Card[];
  /** What they count. */
  deadwood: number;
}

export interface View {
  /**
   * "deal": cards go round. "offer": `turn` may have the first turned-up card,
   * or not. "draw": `turn` takes a card. "throw": `turn` throws one away, and
   * may knock with that. "knock": the hand of whoever knocked is on the table.
   * "answer": the other one is as well, and loose cards have been laid off.
   * "void": nobody knocked in time. "score": both hands and the points. "over":
   * the match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** The points that end the match. */
  target: number;
  dealer: PlayerId;
  /** Whose turn it is. Null while nobody has to do anything. */
  turn: PlayerId | null;
  /** `turn` has nothing to decide: both turned the first card down, so one from the stock comes by itself. */
  forced: boolean;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Both players, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** The turned-up card. Null while somebody has just taken the only one. */
  top: Card | null;
  /** All the discards, the first one first and the top card last. Everybody saw them go. */
  pile: Card[];
  /** Cards left in the stock. */
  stock: number;
  /** How many of those can still be drawn. After that the hand is void, so below six it is worth saying. */
  drawsLeft: number;
  /** Loose cards may count this much for a knock: 10. */
  knockAt: number;
  /** The last thing that moved. A card from the stock isn't named. */
  last: Happening;
  /** The end of a hand, from the knock on. */
  ending: {
    knocker: PlayerId;
    gin: boolean;
    /** The hand of whoever knocked, on the table. */
    shown: ShownHand;
    /** The other hand. Null in the phase "knock", because it comes down after that. */
    other: ShownHand | null;
    /** Cards the other one could lay off, and on which of `shown.melds` each goes (from 0). They are no longer in `other`. Empty until it comes down. */
    offs: { card: Card; on: number }[];
    /** Who gets the points, and how many. Null in the phase "knock". */
    result: {
      winner: PlayerId;
      /** Whoever didn't knock has as little loose, or less. A moment worth a laugh. */
      undercut: boolean;
      /** Between the two hands. */
      difference: number;
      /** 25 for gin, 10 for an undercut, or 0. */
      bonus: number;
      points: number;
      /** "{p1} undercuts {p2} and gets 14." */
      line: string;
    } | null;
  } | null;
  /** The scores after a hand. Only in "score" and "over". */
  summary: {
    /** Best first. */
    rows: { id: PlayerId; deadwood: number; points: number; total: number; toGo: number; place: number }[];
    /** Who deals next. Null if that was the last hand. */
    nextDealer: PlayerId | null;
  } | null;
  /** The hands of the match that somebody won, oldest first. */
  sheet: State["sheet"];
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What everybody sees                                                 */
/* ------------------------------------------------------------------ */

const named = (melds: readonly Group[]): MeldView[] => melds.map((g) => ({ ...g, name: groupName(g) }));

function playersOf(s: State): View["players"] {
  const places = placesBy(s.scores);
  return Object.fromEntries(
    s.order.map((id) => [
      id,
      {
        cards: s.hands[id].length,
        score: s.scores[id],
        toGo: Math.max(0, s.target - s.scores[id]),
        place: places.find((p) => p.id === id)!.place,
        dealer: id === s.dealer,
        holds: s.seen[id],
        passed: s.passed.includes(id),
      },
    ]),
  );
}

const shownHand = (id: PlayerId, { melds, loose, deadwood }: Arranged): ShownHand => ({ id, melds: named(melds), loose, deadwood });

function endingOf(s: State): View["ending"] {
  const e = s.ending;
  if (!e) return null;
  const down = s.phase !== "knock";
  return {
    knocker: e.knocker,
    gin: e.gin,
    shown: shownHand(e.knocker, e.theirs),
    other: down ? shownHand(game.otherOf(s, e.knocker), e.others) : null,
    offs: down ? e.others.offs : [],
    result: down ? { winner: e.winner, undercut: e.undercut, difference: e.difference, bonus: e.bonus, points: e.points, line: game.endingLine(s) } : null,
  };
}

const looseOf = (e: Ending, id: PlayerId): number => (id === e.knocker ? e.theirs : e.others).deadwood;

function summaryOf(s: State): View["summary"] {
  const e = s.ending;
  if (!e || (s.phase !== "score" && s.phase !== "over")) return null;
  const rows = placesBy(s.scores).map(({ id, score, place }) => ({
    id,
    deadwood: looseOf(e, id),
    points: id === e.winner ? e.points : 0,
    total: score!,
    toGo: Math.max(0, s.target - score!),
    place,
  }));
  return { rows, nextDealer: game.isDecided(s) ? null : game.otherOf(s, s.dealer) };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

export const WHY_STUCK = "You just took that card, so it can't go straight back.";

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "offer":
      return mine ? `Do you want the ${cardName(s.pile[0])}?` : `${who} may have the ${cardName(s.pile[0])}.`;
    case "draw":
      if (game.isForced(s)) return mine ? "You start with a card from the stock." : `${who} starts with a card from the stock.`;
      return mine ? "Your turn. Take a card." : `It is ${who}'s turn.`;
    case "throw":
      if (!mine) return `${who} is choosing what to throw.`;
      return canKnock(s) ? "Throw a card, and knock if you like." : "Throw a card.";
    case "knock":
    case "answer":
      return endingPrompt(s, me);
    case "void":
      return s.dealer === me ? "Nobody knocked in time, so nobody scores. You deal again." : `Nobody knocked in time, so nobody scores. ${by(s.dealer)} deals again.`;
    default: {
      const { winner, points } = s.ending!;
      const won = game.isDecided(s) ? ` and ${winner === me ? "win" : "wins"} the match` : "";
      return winner === me ? `You get ${points}${won}.` : `${by(winner)} gets ${points}${won}.`;
    }
  }
}

function endingPrompt(s: State, me: PlayerId | null): string {
  const { knocker, gin, theirs, others, undercut } = s.ending!;
  const other = game.otherOf(s, knocker);
  if (s.phase === "knock") {
    if (gin) return knocker === me ? "Gin! Not one card loose." : `${by(knocker)} has gin. Not one card loose.`;
    return knocker === me ? `You knock with ${theirs.deadwood}.` : `${by(knocker)} knocks with ${theirs.deadwood}.`;
  }
  const left = game.howMuch(others.deadwood);
  const have = other === me ? `You are left with ${left}` : `${by(other)} is left with ${left}`;
  if (gin) return `${have}.`;
  return undercut ? `${have}, against ${theirs.deadwood}. Undercut!` : `${have}, against ${game.howMuch(theirs.deadwood)}.`;
}

/* ------------------------------------------------------------------ */
/* What one player sees                                                */
/* ------------------------------------------------------------------ */

/** What throwing each card that may go would leave, in the order of `hand`. */
function throwsOf(s: State, hand: readonly Card[]): ThrowView[] {
  const stuck = game.stuckCard(s);
  return hand
    .filter((c) => c !== stuck)
    .map((card) => {
      const left = game.leftWithout(s, card);
      const knock = left <= game.KNOCK_AT;
      return { card, left, knock, label: !knock ? null : left === 0 ? "Gin!" : `Knock with ${left}` };
    });
}

/** The throw that leaves the least. */
const bestThrow = (throws: readonly ThrowView[]): ThrowView => throws.reduce((best, x) => (x.left < best.left ? x : best));

const canKnock = (s: State): boolean => throwsOf(s, s.hands[s.turn]).some((x) => x.knock);

function topFor(s: State, me: PlayerId): MyView["top"] {
  const card = s.pile.at(-1);
  if (!card) return null;
  // The same as taking it and looking at every throw, except that the card itself has to stay.
  const ways = s.hands[me].map((out) => arrange([...s.hands[me].filter((c) => c !== out), card]));
  const best = ways.reduce((a, b) => (b.deadwood < a.deadwood ? b : a));
  const meld = best.melds.find((g) => g.cards.includes(card));
  return { card, left: best.deadwood, meld: meld ? groupName(meld) : null, text: meld ? `Makes ${groupName(meld)}.` : "Doesn't fit anything yet." };
}

function mineOf(s: State, me: PlayerId): MyView {
  const mine = s.turn === me;
  const throwing = s.phase === "throw" && mine;
  const cards = s.hands[me];
  const throws = throwing ? throwsOf(s, cards) : [];
  const best = throwing ? bestThrow(throws).card : null;
  const { melds, loose, deadwood } = arrange(best ? cards.filter((c) => c !== best) : cards);
  const hand = [...melds.flatMap((g) => g.cards), ...loose, ...(best ? [best] : [])];
  const canTake = mine && !game.isForced(s) && (s.phase === "offer" || s.phase === "draw");
  const stuck = throwing ? game.stuckCard(s) : null;
  const knocks = throws.some((x) => x.knock);
  return {
    hand,
    melds: named(melds),
    loose: best ? [...loose, best] : loose,
    deadwood,
    canTake,
    canDraw: canTake && s.phase === "draw",
    canPass: canTake && s.phase === "offer",
    top: canTake ? topFor(s, me) : null,
    drawn: throwing ? s.drawn!.card : null,
    throws: hand.flatMap((c) => throws.find((x) => x.card === c) ?? []),
    best,
    canKnock: knocks,
    whyNoKnock: throwing && !knocks ? `You need ${game.KNOCK_AT} or less to knock. You are down to ${deadwood}.` : null,
    stuck,
    whyStuck: stuck && WHY_STUCK,
  };
}

/** `me` is null for whoever only watches, and for what everybody may know. */
export function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    handNo: s.handNo,
    target: s.target,
    dealer: s.dealer,
    turn: game.isTurn(s) ? s.turn : null,
    forced: game.isForced(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    top: s.pile.at(-1) ?? null,
    pile: s.pile,
    stock: s.stock.length,
    drawsLeft: Math.max(0, s.stock.length - game.LAST_CARDS),
    knockAt: game.KNOCK_AT,
    last: s.last,
    ending: endingOf(s),
    summary: summaryOf(s),
    sheet: s.sheet,
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
