/** Crazy Eights: which moves are allowed, and what every screen may see. The table itself is in engine.ts. */

import { z } from "zod";
import { bySuit, cardName, SUITS, type Card, type Suit } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, placesBy, some, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Table } from "@/hub/contract";
import { chooseMove, chooseTurn } from "./bot";
import {
  catchOut,
  deal,
  draw,
  drawable,
  isEight,
  open,
  pass,
  play,
  playable,
  playsItself,
  pointsIn,
  release,
  shout,
  show,
  wanted,
  type Happening,
  type State,
} from "./engine";

export type { Happening, State } from "./engine";

export type Move =
  /** `suit` is the one named with an eight. `shout` says "Last card!" together with the card. */
  | { type: "play"; card: Card; suit?: Suit; shout?: boolean }
  /** Draw one, or take what the twos have piled up. */
  | { type: "draw" }
  /** Keep the card just drawn, or give up the turn because there is nothing to draw. */
  | { type: "pass" }
  /** "Last card!" on its own: just before the play, or in a hurry after it. */
  | { type: "shout" }
  /** The one move that anybody may make at any time. */
  | { type: "catch"; target: PlayerId };

const moves = z.discriminatedUnion("type", [
  z.object({ type: z.literal("play"), card: z.string().max(3), suit: z.enum(SUITS).optional(), shout: z.boolean().optional() }),
  z.object({ type: z.literal("draw") }),
  z.object({ type: z.literal("pass") }),
  z.object({ type: z.literal("shout") }),
  z.object({ type: z.literal("catch"), target: z.string().max(20) }),
]);

/* ------------------------------------------------------------------ */
/* What the screens get                                                */
/* ------------------------------------------------------------------ */

/** Texts may name players by id in braces, "{p2}", exactly like the news. */
export interface View {
  /** "turn": somebody is playing. "out": the winning card has just landed. "show": the hands are counted. */
  phase: State["phase"];
  /** Which hand this is, from 1. */
  round: number;
  /** How many hands the match has. */
  rounds: number;
  /** Trick cards are on: twos, queens and aces do something. */
  tricks: boolean;
  /** People who forget "Last card!" can be caught. When off, hide everything about it. */
  shout: boolean;

  /** Whose turn it is. Null between hands. */
  turn: PlayerId | null;
  /** Who comes after them if nothing unusual is played. Null between hands. */
  next: PlayerId | null;
  /** 1: in seat order, clockwise on the TV. -1: the other way round. */
  direction: 1 | -1;

  /** The card on top of the discards. */
  top: Card;
  /** The last few discards, the top card last, for drawing an untidy heap. */
  recent: Card[];
  /** How many cards are in the discards, the top one included. */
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
    /** Points in the match so far. During "show" the points of this hand are already in. */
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
   * back for a few seconds meanwhile: the clock runs, and nobody is marked as being waited for.
   */
  slip: PlayerId | null;

  /** The last thing that happened, for moving cards about. `n` goes up with each one. */
  last: Happening;
  /** The last few lines of commentary, newest last. */
  news: News[];

  /** Who has just won this hand. Null while it is being played. */
  winner: PlayerId | null;
  /** The end of a hand, during "show" and "over". */
  summary: {
    winner: PlayerId;
    /** What the winner gets: everybody else's points together. */
    points: number;
    /** What the others were left with, in seat order, and what it counts. */
    hands: { id: PlayerId; cards: Card[]; points: number }[];
    /** That was the last hand of the match. */
    final: boolean;
  } | null;
  /** Every finished hand of the match: who won it and for how much. */
  history: { winner: PlayerId; points: number }[];

  /** Only on the phone of somebody who is playing. */
  mine?: {
    /** My cards, sorted for holding. */
    hand: Card[];
    /** The ones I picked up last, until my next move. Worth a highlight. */
    fresh: Card[];
    /** Cards I can play now. Empty when it isn't my turn. */
    play: Card[];
    /** Which of those need a suit to be named: eights, except as the very last card. */
    wild: Card[];
    /** Why the other cards can't be played, for whoever taps one. */
    why: string;
    /** What to do now, in one line. While others play: what I picked up last, if anything, and whose turn it is. */
    hint: string;
    /** How many cards I get if I press Draw: 1, or what the twos have piled up. 0: drawing isn't possible now. */
    draw: number;
    /** Passing is possible: I have drawn a card that fits, or there is nothing left to draw. */
    pass: boolean;
    /** The card I have just drawn and may play at once, or null. */
    drawn: Card | null;
    /**
     * When to offer "Last card!". "now": my next play leaves me with one card (send `shout: true` with
     * it, or the shout on its own first). "late": I forgot, and somebody is about to catch me. Null: no need.
     */
    shout: "now" | "late" | null;
    /** Whom I can catch right now, or null. It doesn't have to be my turn. */
    catch: PlayerId | null;
  };
}

function view(s: State, me: PlayerId | null): View {
  const playing = s.phase === "turn";
  const counted = s.phase === "show" || s.phase === "over";
  const won = playing ? null : s.history.at(-1)!;
  const places = placesBy(s.scores);
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.rounds,
    tricks: s.tricks,
    shout: s.shout,
    turn: playing ? s.turn : null,
    next: playing ? nextSeat(s.order, s.turn, s.direction) : null,
    direction: s.direction,
    top: s.pile.at(-1)!,
    recent: s.pile.slice(-4),
    discards: s.pile.length,
    stock: s.stock.length,
    suit: s.suit,
    named: playing && isEight(s.pile.at(-1)!),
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
    summary:
      won && counted
        ? {
            ...won,
            hands: s.order.filter((id) => id !== won.winner).map((id) => ({ id, cards: bySuit(s.hands[id]), points: pointsIn(s.hands[id]) })),
            final: s.round >= s.rounds,
          }
        : null,
    history: counted ? s.history : s.history.slice(0, s.round - 1),
    ...(me && s.hands[me] ? { mine: mine(s, me) } : {}),
  };
}

function mine(s: State, me: PlayerId): NonNullable<View["mine"]> {
  const hand = bySuit(s.hands[me]);
  const can = hand.filter((card) => playable(s, me).includes(card));
  const myTurn = s.phase === "turn" && s.turn === me;
  return {
    hand,
    fresh: hand.filter((card) => s.fresh[me].includes(card)),
    play: can,
    wild: hand.length > 1 ? can.filter(isEight) : [],
    why: whyNot(s, me),
    hint: hintFor(s, me),
    draw: canDraw(s, me) ? due(s) : 0,
    pass: canPass(s, me),
    drawn: myTurn ? s.drawn : null,
    shout: s.slip === me ? "late" : canShout(s, me) ? "now" : null,
    catch: s.slip !== me ? s.slip : null,
  };
}

/** How many cards a press of Draw brings. Hardly ever fewer than the twos ask for. */
const due = (s: State): number => Math.min(s.pending || 1, drawable(s));

/** A card that doesn't fit ends the turn by itself, so the phone has to say what happened. */
function pickedUp(s: State, me: PlayerId): string {
  const fresh = s.fresh[me];
  if (!fresh.length) return "";
  return fresh.length === 1 ? `You drew the ${cardName(fresh[0])} and couldn't play it. ` : `You had to take ${fresh.length} cards. `;
}

/** What to do now, in one line. */
function hintFor(s: State, me: PlayerId): string {
  if (s.phase !== "turn") return "This hand is over.";
  if (s.turn !== me) return `${pickedUp(s, me)}${by(s.turn)} is choosing.`;
  const can = playable(s, me).length > 0;
  if (s.drawn) return "The new card fits. Play it, or keep it and pass.";
  if (canPass(s, me)) return "Nothing fits, and there is nothing left to draw. You have to pass.";
  if (s.pending) return can ? `Answer with a two, or take ${some(due(s), "card")}.` : `You have no two to answer with. Take ${some(due(s), "card")}.`;
  if (!can) return "Nothing fits. Draw a card.";
  return drawable(s) ? `Play ${wanted(s)}, or draw a card.` : `Play ${wanted(s)}.`;
}

const handOver = (s: State): string => `This hand is over. ${s.round < s.rounds ? "The next one starts in a moment." : "It was the last one."}`;

/** Why a card that can't be played can't be. The same for all of them, because they all miss the same thing. */
function whyNot(s: State, me: PlayerId): string {
  if (s.phase !== "turn") return handOver(s);
  if (s.turn !== me) return "It isn't your turn yet.";
  if (s.drawn) return "You have drawn, so you can only play the new card now.";
  if (s.pending) return `Only a two gets you out of this. Otherwise ${due(s) ? `take ${some(due(s), "card")}` : "you have to pass"}.`;
  return `It has to be ${wanted(s)}.`;
}

/* ------------------------------------------------------------------ */
/* What is allowed                                                     */
/* ------------------------------------------------------------------ */

const canDraw = (s: State, me: PlayerId): boolean => s.phase === "turn" && s.turn === me && !s.drawn && drawable(s) > 0;

/** Only after drawing, or when there is neither a card to play nor one to draw. */
function canPass(s: State, me: PlayerId): boolean {
  if (s.phase !== "turn" || s.turn !== me) return false;
  return s.drawn !== null || (drawable(s) === 0 && playable(s, me).length === 0);
}

/** In good time: the next card they play leaves them with one. */
function canShout(s: State, me: PlayerId): boolean {
  return s.shout && !s.said.includes(me) && s.hands[me].length === 2 && playable(s, me).length > 0;
}

function tryPlay(s: State, me: PlayerId, move: Extract<Move, { type: "play" }>, table: Table): State | Refusal {
  const { card } = move;
  if (!s.hands[me].includes(card)) return refuse("You don't have that card.");
  if (!playable(s, me).includes(card)) return refuse(whyNot(s, me));
  const lastOne = s.hands[me].length === 1;
  if (isEight(card) && !move.suit && !lastOne) return refuse("Choose the next suit for your eight.");
  // A suit named without an eight, or a "Last card!" without a reason to say it, is simply not heard.
  return play(s, me, card, { suit: isEight(card) ? move.suit : undefined, aloud: move.shout && canShout(s, me) }, table);
}

const NOTHING_LEFT = "There is nothing left to draw. Play a card.";

function tryDraw(s: State, me: PlayerId, table: Table): State | Refusal {
  if (s.drawn) return refuse("You have drawn already. Play the new card, or pass.");
  if (canDraw(s, me)) return draw(s, me, table);
  return refuse(canPass(s, me) ? "There is nothing left to draw. Pass instead." : NOTHING_LEFT);
}

function tryPass(s: State, me: PlayerId, table: Table): State | Refusal {
  if (canPass(s, me)) return pass(s, me, table);
  if (!drawable(s)) return refuse(NOTHING_LEFT);
  return refuse(s.pending ? whyNot(s, me) : "You can only pass after drawing a card.");
}

function tryShout(s: State, me: PlayerId, table: Table): State | Refusal {
  if (!s.shout) return refuse("Nobody has to say it in this game.");
  if (s.said.includes(me)) return refuse("You have already said it.");
  if (s.slip !== me && !canShout(s, me)) return refuse("Save it for when you are about to have one card left.");
  return shout(s, me, table);
}

function tryCatch(s: State, me: PlayerId, target: PlayerId, table: Table): State | Refusal {
  if (!s.shout) return refuse("Nobody can be caught in this game.");
  if (target === me) return refuse("You can't catch yourself.");
  if (s.slip === target) return catchOut(s, me, target, table);
  const name = table.seats.find((x) => x.id === target)?.name ?? "They";
  return refuse(s.said.includes(target) ? `Too late. ${name} has said it.` : "Too late. There is nobody to catch now.");
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.phase !== "turn") return refuse(handOver(s));
  if (move.type === "catch") return tryCatch(s, me, move.target, table);
  if (move.type === "shout") return tryShout(s, me, table);
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (move.type === "play") return tryPlay(s, me, move, table);
  if (move.type === "draw") return tryDraw(s, me, table);
  return tryPass(s, me, table);
}

/** Somebody is late: the table finishes their turn, and never forgets to say "Last card!" for them. */
function playFor(s: State, late: PlayerId, table: Table): State {
  const once = () => act(s, late, chooseTurn(view(s, late), late, table.rng)!, table);
  once();
  // After a draw that fits there is a second decision, and nobody is there for that one either.
  if (s.drawn) once();
  // Said in the same line as the move, because the TV shows only the newest one large.
  const line = s.news.at(-1)!;
  if (!playsItself(table, late)) line.text = `The table steps in, and ${line.text}`;
  return s;
}

function results(s: State, seats: Table["seats"]): Results | null {
  if (s.phase !== "over") return null;
  const places = placesBy(s.scores);
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${some(places[0].score!, "point")}` };
}

export default defineRules<State, Move, View>({
  moves,

  start: (table) => open(table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    if (s.phase === "turn") return s.hold ? release(s, table) : playFor(s, s.turn, table);
    if (s.phase === "out") return show(s, table);
    if (s.phase === "show") {
      if (s.round < s.rounds) return deal(s, table);
      s.phase = "over";
      s.moment++;
    }
    return s;
  },

  view: (s, me) => view(s, me),

  // A catch or a late "Last card!" keeps the label, so that whoever is playing meanwhile isn't turned away.
  step: (s) => `${s.phase}:${s.moment}`,

  waiting: (s) => (s.phase === "turn" && !s.hold ? [s.turn] : []),

  results,

  bot: (view, me, rng) => chooseMove(view, me, rng),
});
