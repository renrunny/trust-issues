/** Ninety-Nine: what each screen may see, worked out so that no screen has to know a rule. */

import { rankOf, type Card } from "@/cards/cards";
import { by, some, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { aCard, isSaver, LIMIT, waysFor, type Way } from "./count";
import * as game from "./engine";
import type { Bust, Played, State } from "./engine";

/* ------------------------------------------------------------------ */
/* What a screen gets                                                  */
/* ------------------------------------------------------------------ */

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold: 3, or 0 for whoever watches the rest of the match. */
  cards: number;
  /** Lives left, 3 at the start. In the phase "bust" this hand's is already taken off. */
  lives: number;
  /** No lives left. */
  out: boolean;
  /** How often they have left somebody else with nothing to play. Only for bragging. */
  felled: number;
  /** Place in the match so far, 1 for the lead. Lives first, then who left others stuck more often. */
  place: number;
}

/** One of my cards, and what it would do to the count as it is now. */
export interface CardView {
  card: Card;
  /**
   * Every way to play it: `total` is what the count becomes, and `as` says
   * whether an ace counts 1 or 11 (null for other cards). Only an ace can have
   * two. Empty if it would go over 99.
   */
  ways: Way[];
  /** "Makes 42", "Still 99, and turns it round". For an ace with two ways: "Makes 43 or 53". */
  does: string;
  /** Why it doesn't fit: "That would make 103." Null if it does. */
  why: string | null;
  /** It fits whatever the count is: four, nine, ten or king. */
  saver: boolean;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My three cards. Each keeps its place in my hand, and a new one goes where the last one was. */
  hand: Card[];
  /** The same cards with what each would do. On everybody's phone all the time, so that they can worry in advance. */
  cards: CardView[];
  /** The card I was given after my last turn. Null at the start of a hand. */
  fresh: Card | null;
  /** The cards I may play now. Null when it isn't my turn. */
  legal: Card[] | null;
  /** The only card that fits, while it is my turn: there is nothing to decide, but it is mine to slam down. Null if there are more. */
  only: Card | null;
}

export interface View {
  /**
   * "deal": three cards each. "play": it is `turn`'s turn. "stuck": a beat,
   * because nothing that `stuck` holds fits. "bust": their cards are turned
   * over and they have lost a life; for the last hand of the match this stays
   * up longer. "over": the match is finished, and `bust` stays.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** The match ends when the "first" player is out, or when only the "last" one is left. */
  end: State["end"];
  /** How many lives everybody started with. */
  maxLives: number;
  dealer: PlayerId;
  /** THE number: what all the cards come to, 0 to 99. */
  count: number;
  /** It may never go over this: 99. */
  limit: number;
  /** How much still fits: 99 less the count. */
  room: number;
  /** How close the count is to 99, from 0 to 1. For colours, heat, shaking. */
  near: number;
  /** What the last card added: 7, 0 for a four or a nine, -10 for a ten, 62 for a king on 37. Null before the first card. */
  change: number | null;
  /** 1: the turn goes from seat to seat as they sit. -1: the other way. */
  direction: 1 | -1;
  /** Whose turn it is. Null while nobody has to do anything. */
  turn: PlayerId | null;
  /** Who comes after them, unless a four turns it round. Null while it is nobody's turn. */
  next: PlayerId | null;
  /** Two at the table: a four means that whoever played it goes again. */
  duel: boolean;
  /** The card on top. Null before the first one. */
  top: Card | null;
  /** Every card played in this hand, oldest first: who, which, and the count after it. Everybody saw them. */
  plays: Played[];
  /** How many cards are left in the stock. */
  stock: number;
  /** Who can't play, in the phases "stuck" and "bust". Null otherwise. */
  stuck: PlayerId | null;
  /**
   * How the hand ended: who, on what count, the three cards that didn't fit,
   * and `by`, who left them with that count. Only in the phases "bust" and "over".
   */
  bust: Bust | null;
  /** In the phase "bust": this was the last hand of the match. */
  final: boolean;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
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
      { cards: s.hands[id].length, lives: s.lives[id], out: s.lives[id] === 0, felled: s.felled[id], place: places.find((p) => p.id === id)!.place },
    ]),
  );
}

function doesOf(s: State, card: Card, ways: Way[]): string {
  if (!ways.length) return "Doesn't fit";
  const { total } = ways[0];
  // A nine, a ten on nothing, or a king on 99.
  const still = `Still ${total}`;
  switch (rankOf(card)) {
    case "4":
      return `${still}, and ${game.isDuel(s) ? "you go again" : "turns it round"}`;
    case "T":
      return total === s.count ? still : `Down to ${total}`;
    default:
      return total === s.count ? still : `Makes ${ways.map((w) => w.total).join(" or ")}`;
  }
}

/** Why a card can't be played on this count. Also what a refusal says. */
export function whyNot(card: Card, count: number): string {
  const rank = rankOf(card);
  const total = count + (rank === "A" ? 1 : rank === "J" || rank === "Q" ? 10 : Number(rank));
  return `That would make ${total}, and ${LIMIT} is the most.`;
}

function cardView(s: State, card: Card): CardView {
  const ways = waysFor(card, s.count);
  return { card, ways, does: doesOf(s, card, ways), why: ways.length ? null : whyNot(card, s.count), saver: isSaver(card) };
}

function mineOf(s: State, me: PlayerId): MyView {
  const cards = s.hands[me].map((c) => cardView(s, c));
  const legal = s.phase === "play" && s.turn === me ? cards.filter((c) => c.ways.length).map((c) => c.card) : null;
  return {
    hand: s.hands[me],
    cards,
    fresh: s.fresh[me] ?? null,
    legal,
    only: legal?.length === 1 ? legal[0] : null,
  };
}

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "play": {
      if (!mine) return `It is ${who}'s turn.${me && s.hands[me]?.length && game.afterTurn(s) === me ? " You are next." : ""}`;
      const fit = s.hands[s.turn].filter((c) => waysFor(c, s.count).length);
      if (fit.length === 1) return `Only your ${aCard(fit[0]).replace(/^an? /, "")} fits.`;
      return s.count === LIMIT ? "It is on 99. Your turn." : "Your turn. Play a card.";
    }
    case "stuck":
      return mine ? `None of your cards fits on ${s.count}.` : `${who} has to play on ${s.count}.`;
    default: {
      const { who: loser, lives } = s.bust!;
      if (loser !== me) return game.bustLine(s);
      return lives ? `You lose a life. ${some(lives, "life", "lives")} left.`.replace("one", "One") : "That was your last life.";
    }
  }
}

/** `me` is null for whoever only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  const playing = s.phase === "play";
  const shown = s.phase === "bust" || s.phase === "over";
  const last = s.plays.at(-1);
  return {
    phase: s.phase,
    handNo: s.handNo,
    end: s.end,
    maxLives: game.LIVES,
    dealer: s.dealer,
    count: s.count,
    limit: LIMIT,
    room: LIMIT - s.count,
    near: Math.round((s.count / LIMIT) * 1000) / 1000,
    change: last ? last.total - (s.plays.at(-2)?.total ?? 0) : null,
    direction: s.direction,
    turn: playing ? s.turn : null,
    next: playing ? game.afterTurn(s) : null,
    duel: game.isDuel(s),
    top: s.pile.at(-1) ?? null,
    plays: s.plays,
    stock: s.stock.length,
    stuck: s.phase === "stuck" || s.phase === "bust" ? s.turn : null,
    bust: shown ? s.bust : null,
    final: s.phase === "bust" && game.isDecided(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    news: s.news,
    ...(me && s.hands[me]?.length ? { mine: mineOf(s, me) } : {}),
  };
}
