/** Cuckoo: what each screen may see, worked out and put into words. */

import { rankName, rankOf, type Card } from "@/cards/cards";
import { by, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { Deed, Happening, State } from "./engine";
import { aCard, valueOf } from "./engine";

/** What everybody can see of one player. */
export interface PlayerView {
  /** They have a card in this hand. False for whoever is out of the match. */
  in: boolean;
  /** Their card, if everybody may see it: a king that said "Cuckoo!", or all of them once they are turned over. Otherwise null. */
  card: Card | null;
  /** Lives left. While the cards are up, this hand's loss is already taken off. */
  lives: number;
  /** No lives left. */
  out: boolean;
  /** What they did on their turn in this hand. Null until they have had it. */
  did: Deed | null;
  /** All the cards they have shown in this match, added up: ace 1 to king 13. Decides between equal lives. */
  total: number;
  /** Place in the match so far, 1 for the lead. Shared by those who are equal in everything. */
  place: number;
}

/** A card I have held in this hand, and where it went. Everybody saw it go, but only I know what it is. */
export interface Known {
  card: Card;
  /** Who has it now. Null if the dealer has laid it away. */
  who: PlayerId | null;
  /** "{p2} has your old three now." */
  text: string;
}

/**
 * What only the owner is told. All of it is secret, also the words, so it
 * belongs where a phone that lies face down hides it.
 */
export interface MyView {
  /** My card. */
  card: Card;
  /** "three" */
  name: string;
  /** 1 for an ace to 13 for a king. */
  value: number;
  /** One line about my card, for next to it: "That is low.", "Nothing beats a king.", "You are safe: {p2} has less." */
  text: string;
  /** I may keep or swap now. False while a king that everybody has seen keeps itself. */
  canKeep: boolean;
  /** I may swap now. */
  canSwap: boolean;
  /** Why not, for whoever taps it anyway. Null if I may. */
  whyNoSwap: string | null;
  /** With whom I would swap when it is my turn. Null means the pack, because I deal. */
  neighbour: PlayerId | null;
  /** The cards I had before this one, and who has them now, newest first. */
  knows: Known[];
  /** I can't have the lowest card any more: somebody who has had their turn holds a lower one, and I know it. Only counts once it is my turn. */
  safe: boolean;
  /** Straight after a swap of mine, or with me: what I gave and what I got. Null the rest of the time. */
  swapped: {
    /** With whom. Null for the pack. */
    with: PlayerId | null;
    gave: Card;
    got: Card;
    /** I got the better card. Null if they are worth the same. */
    better: boolean | null;
    /** It was my idea. */
    mine: boolean;
  } | null;
}

/** One line of the summary: a card that has been turned over. */
export interface SummaryRow {
  id: PlayerId;
  card: Card;
  /** 1 for an ace to 13 for a king. */
  value: number;
  /** Nobody has a lower card. */
  lowest: boolean;
  /** It cost them a life. */
  lost: boolean;
  /** Lives they have left. */
  lives: number;
  /** That was their last life. */
  out: boolean;
  /** All the cards they held in this hand, the last one is `card`. Longer than one if somebody swapped. */
  had: Card[];
  /** What they gave away themselves for something worse: worth a groan. Usually null. */
  regret: Card | null;
}

export interface View {
  /**
   * "deal": everybody looks at their card. "turn": `turn` keeps it or swaps
   * it. "look": a swap, a king or the dealer's last word is being looked at,
   * see `last`. "show": all cards are up and lives are lost. "over": the match
   * is finished; the last hand stays.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** The match ends when the "first" player is out, or when only the "last" one is left. */
  end: State["end"];
  /** How many lives everybody started with. */
  maxLives: number;
  dealer: PlayerId;
  /** Whose turn it is. Null in all the other phases. */
  turn: PlayerId | null;
  /** With whom they would swap. Null for the pack, and when it is nobody's turn. */
  next: PlayerId | null;
  /** `turn` has a king that everybody has seen, so the turn plays itself. */
  forced: boolean;
  /** Everybody who has a card, in the order they decide: from the dealer's left, the dealer last. */
  turns: PlayerId[];
  /** One line about what is going on, written to whoever is looking. It never speaks of a card that isn't open. Ids in braces are names. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** The king from the pack that didn't count, lying open beside it. Null if there is none. */
  spare: Card | null;
  /** The dealer has laid a card away for one from the pack. */
  laidAway: boolean;
  /** The last thing that happened. `n` goes up with each one. */
  last: Happening;
  /** How the hand ended. Only in the phases "show" and "over". */
  summary: {
    /** "{p2} has the lowest card, a three, and loses a life." */
    line: string;
    /** What it did to the match: "{p2} is down to one life." Null if nothing of the kind happened. */
    note: string | null;
    /** Everybody who had a card, best first. */
    rows: SummaryRow[];
    /** False if it would have put everybody out at once, and so nobody loses a life. */
    counts: boolean;
    /** Who deals the next hand. Null if this was the last one. */
    nextDealer: PlayerId | null;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who has a card. Whoever is out watches without it. */
  mine?: MyView;
}

const isShown = (s: State): boolean => s.phase === "show" || s.phase === "over";
const nameOf = (card: Card): string => rankName(rankOf(card));

/* ------------------------------------------------------------------ */
/* What may be done                                                    */
/* ------------------------------------------------------------------ */

export const isTurn = (s: State, me: PlayerId): boolean => s.phase === "turn" && s.turn === me && !game.isForced(s);

/** Why somebody can't do anything now. Null if it is their turn. */
export function notNow(s: State, me: PlayerId): string | null {
  if (s.cards[me] === undefined) return "You are out of lives. Watch how the others do.";
  if (s.phase === "deal") return "The cards are still going round. One moment.";
  if (isShown(s)) return "All cards are up. Wait for the next hand.";
  if (isTurn(s, me)) return null;
  if (s.turn === me && s.phase === "turn") return "Everybody has seen your king, so you keep it.";
  return s.did[me] ? "You have had your turn." : "It isn't your turn yet.";
}

/** Nobody would, and it would only be a slip of the thumb. */
export const whyNoSwap = (s: State, me: PlayerId): string | null => notNow(s, me) ?? (game.isKing(s.cards[me]) ? "You have a king. Nothing is better, so hold on to it." : null);

/* ------------------------------------------------------------------ */
/* What somebody knows                                                 */
/* ------------------------------------------------------------------ */

function knownBy(s: State, me: PlayerId): Known[] {
  const old = s.held[me].slice(0, -1).reverse();
  return old.map((card) => {
    const who = game.inHand(s).find((id) => s.cards[id] === card) ?? null;
    const text = who ? `${by(who)} has your old ${nameOf(card)} now.` : `Your old ${nameOf(card)} has been laid away.`;
    return { card, who, text };
  });
}

/** Nobody can touch a card any more once its holder has had their turn. If I know such a card and mine is higher, I can't be lowest. */
function isSafe(s: State, me: PlayerId): boolean {
  if (s.phase === "deal" || (s.turn !== me && !s.did[me])) return false;
  return knownBy(s, me).some((x) => x.who && s.did[x.who] && valueOf(x.card) < valueOf(s.cards[me]));
}

function swappedOf(s: State, me: PlayerId): MyView["swapped"] {
  const { kind, who, with: other } = s.last;
  if (s.phase !== "look" || (kind !== "swap" && kind !== "pack") || (me !== who && me !== other)) return null;
  const [gave, got] = s.held[me].slice(-2);
  const gain = valueOf(got) - valueOf(gave);
  return { with: me === who ? other : who, gave, got, better: gain === 0 ? null : gain > 0, mine: me === who };
}

/** One line about a card, so that nobody needs to know the order of a pack. */
function wordsFor(s: State, me: PlayerId): string {
  const value = valueOf(s.cards[me]);
  if (isSafe(s, me)) return `You are safe: ${by(knownBy(s, me).find((x) => x.who && s.did[x.who] && valueOf(x.card) < value)!.who!)} has less.`;
  if (value === 13) return "Nothing beats a king.";
  if (value === 1) return "An ace is the lowest there is.";
  return value <= 5 ? "That is low." : value <= 8 ? "That could go either way." : "That is a good one.";
}

function mineOf(s: State, me: PlayerId): MyView {
  const card = s.cards[me];
  const noSwap = whyNoSwap(s, me);
  return {
    card,
    name: nameOf(card),
    value: valueOf(card),
    text: wordsFor(s, me),
    canKeep: isTurn(s, me),
    canSwap: noSwap === null,
    whyNoSwap: noSwap,
    neighbour: game.neighbourOf(s, me),
    knows: knownBy(s, me),
    safe: isSafe(s, me),
    swapped: swappedOf(s, me),
  };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  const mine = s.turn === me;
  const who = by(s.turn);
  switch (s.phase) {
    case "deal":
      return me && s.cards[me] !== undefined ? "Have a look at your card." : `${by(s.dealer)} is dealing.`;
    case "turn": {
      if (game.isForced(s)) return mine ? "Everybody has seen your king. You keep it." : `${who} keeps the king.`;
      const other = game.neighbourOf(s, s.turn);
      if (mine) return other ? `Keep your card, or swap with ${by(other)}?` : "Keep your card, or take one from the pack?";
      // Nobody should have to look up to know that somebody may want their card.
      return other === me ? `${who} may want your card.` : `${who} keeps or swaps.`;
    }
    case "look":
      return lookPrompt(s, me);
    default:
      return me && s.cards[me] !== undefined ? verdictFor(s, me) : game.endingLine(s);
  }
}

function lookPrompt(s: State, me: PlayerId | null): string {
  const { kind, who, with: other } = s.last;
  switch (kind) {
    case "swap":
      if (me === who) return `You swapped with ${by(other!)}.`;
      return me === other ? `${by(who!)} has taken your card. This is what you got.` : `${by(who!)} and ${by(other!)} have swapped.`;
    case "cuckoo":
      if (me === who) return `${by(other!)} has a king. You keep what you have.`;
      return me === other ? "Cuckoo! Your king stays where it is." : `${by(other!)} has a king.`;
    case "king":
      return me === who ? "A king from the pack doesn't count. You keep your card." : `${by(who!)} has to keep the old card.`;
    case "pack":
      return me === who ? "This is what the pack had for you." : `${by(who!)} has a new card.`;
    default:
      return "Everybody has decided. Cards up!";
  }
}

/** How a hand ended for one player. */
function verdictFor(s: State, me: PlayerId): string {
  const { lowest, lost } = s.ending!;
  if (!lost.length) return "Everybody has the same, so this hand doesn't count.";
  if (!lost.includes(me)) return `You are safe with ${aCard(s.cards[me])}.`;
  const price = s.lives[me] ? "You lose a life." : "That was your last life.";
  return `You ${lowest.length === 1 ? "have" : "share"} the lowest card. ${price}`;
}

/* ------------------------------------------------------------------ */
/* The whole of it                                                     */
/* ------------------------------------------------------------------ */

function playersOf(s: State): View["players"] {
  const places = game.standings(s);
  return Object.fromEntries(
    s.order.map((id): [PlayerId, PlayerView] => [
      id,
      {
        in: s.cards[id] !== undefined,
        card: isShown(s) || s.open.includes(id) ? (s.cards[id] ?? null) : null,
        lives: s.lives[id],
        out: s.lives[id] === 0,
        did: s.did[id] ?? null,
        total: s.totals[id],
        place: places.find((p) => p.id === id)!.place,
      },
    ]),
  );
}

function summaryOf(s: State): View["summary"] {
  if (!s.ending || !isShown(s)) return null;
  const { lowest, lost } = s.ending;
  const rows = game.inHand(s).map((id) => ({
    id,
    card: s.cards[id],
    value: valueOf(s.cards[id]),
    lowest: lowest.includes(id),
    lost: lost.includes(id),
    lives: s.lives[id],
    out: s.outIn[id] === s.handNo,
    had: s.held[id],
    regret: game.regretOf(s, id),
  }));
  return {
    line: game.endingLine(s),
    note: game.noteLine(s),
    rows: rows.sort((a, b) => b.value - a.value),
    counts: lost.length > 0,
    nextDealer: game.isDecided(s) ? null : game.nextDealer(s),
  };
}

/** `me` is null for what every phone is sent, and for everybody who only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  const playing = s.phase === "turn";
  return {
    phase: s.phase,
    handNo: s.handNo,
    end: s.end,
    maxLives: s.maxLives,
    dealer: s.dealer,
    turn: playing ? s.turn : null,
    next: playing ? game.neighbourOf(s, s.turn) : null,
    forced: game.isForced(s),
    turns: game.turnsOf(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    spare: s.spare,
    laidAway: s.aside !== null,
    last: s.last,
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.cards[me] !== undefined ? { mine: mineOf(s, me) } : {}),
  };
}
