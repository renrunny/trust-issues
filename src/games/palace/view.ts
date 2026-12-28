/** Palace: what each screen may see, and what it says there. */

import { byRank, rankOf, type Card, type Rank } from "@/cards/cards";
import { by, some, type News } from "@/games/_shared/play";
import { countName, setName } from "@/games/president/sets";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { Laid, Stage, State } from "./engine";
import { alikeOnTop, burns, BURN, FOUR, LOW, oneOf, RESET, valueOf, whatFits } from "./ranks";

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold in their hand. */
  hand: number;
  /**
   * Face up in front of them, in three places from left to right. Null where
   * there is none any more. While everybody arranges their cards these are the
   * ones they were dealt, whatever they have in mind.
   */
  up: (Card | null)[];
  /** Whether there is still a face-down card in each of the same three places. */
  down: boolean[];
  /** What they play from now: "hand", then "up", then "down" (blind), then "out". */
  stage: Stage;
  /** All the cards they still have to get rid of, wherever they are. */
  left: number;
  /** 1 for whoever was out first, and so on. Null while they still have cards. */
  out: number | null;
}

/** Cards of one rank that may be played now, and how. */
export interface Choice {
  rank: Rank;
  /** All of that rank that I could put down. */
  cards: Card[];
  /** One entry for every number of them: "Play two sevens". */
  plays: { count: number; label: string }[];
  /** What these do besides lying there, if all of them are played: a two starts again, a ten or four of a kind burns the pile. */
  does: "resets" | "burns" | null;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My hand, low to high, with the twos and tens at the end. */
  hand: Card[];
  /** The ones I drew after my last play, until I play again. Empty if there was nothing to draw, or I took the pile. */
  drew: Card[];
  /**
   * While everybody arranges their cards: my hand and my face-up cards
   * together, low to high, out of which I pick three to lie face up. Null the
   * rest of the time.
   */
  six: Card[] | null;
  /** The three I have chosen, once I have said that I'm ready. I may still change them until everybody is. */
  plan: Card[] | null;
  /** The cards I may play now, from my hand or, without one, from my face-up cards. Null when it isn't my turn, when I play blind and when nothing fits. */
  legal: Card[] | null;
  /** Why the others can't go: by card, "Too low. You need a nine or higher." */
  blocked: Record<Card, string>;
  /** The same as `legal`, sorted into ranks and with words for the buttons. */
  choices: Choice[];
  /** The places of my face-down cards I may turn over now, 0 to 2. Null when it isn't my turn to do that. */
  flips: number[] | null;
  /**
   * Nothing to decide, so it happens by itself after a moment. "take": nothing
   * I have fits, so I take the pile. "flip": my last blind card. I may tap that
   * one before it turns itself over.
   */
  auto: "take" | "flip" | null;
}

/** One line of the summary at the end. */
export interface SummaryRow {
  id: PlayerId;
  /** Equal ones share a place. */
  place: number;
  /** Got rid of everything. */
  out: boolean;
  /** Cards left over: all of them, and where they were. */
  left: number;
  hand: number;
  up: number;
  down: number;
}

export interface View {
  /**
   * "deal": cards go round. "arrange": everybody may swap between their hand
   * and their face-up cards, at once. "ready": those are shown, and `starter`
   * begins. "play": it is `turn`'s turn. "flip": a blind card has been turned
   * over (see `flip`). "burn": the pile is about to go up in smoke. "out":
   * somebody has no cards left (see `moment`). "score": the cards are counted.
   * "over": finished.
   */
  phase: State["phase"];
  dealer: PlayerId;
  /** In the phase "ready": who begins, because they hold the lowest card. */
  starter: PlayerId | null;
  /** Whose turn it is, or whose blind card or burning pile is being looked at. Null when it is nobody's. */
  turn: PlayerId | null;
  /** While everybody arranges their cards: who is ready. What they changed is on nobody's screen but their own. */
  answered: PlayerId[];
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** Cards that can still be drawn. */
  stock: number;
  /** The pile, oldest first: who put which cards of one rank there, and whether they came from the hand, face up or blind. */
  pile: Laid[];
  /** How many cards that is, which is what taking it costs. */
  pileCount: number;
  /** What has to be matched or beaten. Null while there is no pile. */
  top: {
    rank: Rank;
    /** So many cards of that rank lie on top of each other. */
    count: number;
    /** "two nines" */
    name: string;
    /** What goes on it: "a nine or higher". Twos and tens always do. Null: anything goes. */
    needs: string | null;
    /** How many more of that rank burn the pile. 0 while it is burning. */
    toBurn: number;
  } | null;
  /** The pile is burning: a ten, or four of a kind. In "burn", and in "out" and "flip" if that is what did it. */
  burning: boolean;
  /** How many cards have been burned so far. */
  burned: number;
  /** The blind card that has just been turned over: whose, from which of the three places, and whether it goes on the pile. */
  flip: { who: PlayerId; slot: number; card: Card; fits: boolean } | null;
  /** `turn` has nothing that fits, and takes the pile in a moment. That is no secret: there is nothing they could do about it. `huge`: worth a groan from everybody. */
  stuck: { who: PlayerId; count: number; huge: boolean } | null;
  /** The pile has just gone into somebody's hand, and nobody has played since. `count` includes a blind card that didn't fit. */
  took: { who: PlayerId; count: number } | null;
  /** Somebody has just gone out: who, and as which. Only in the phase "out". */
  moment: { who: PlayerId; place: number } | null;
  /** The hand ends when this many are out. */
  goal: number;
  /** How often the turn has gone round, from 1, and after how many times the cards are counted. */
  round: number;
  most: number;
  /** The ranks with a job: a two starts again, a ten burns, and with the house rule a seven has to be answered by a seven or lower (or else null). */
  ranks: { reset: Rank; burn: Rank; low: Rank | null };
  /** Everybody's place. Only in the phases "score" and "over". */
  summary: {
    /** "{p2} wins. {p4} is left with 7 cards." */
    line: string;
    /** Best first. */
    rows: SummaryRow[];
    /** It ended because of the rounds, and not because enough people were out. */
    counted: boolean;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What everybody sees                                                 */
/* ------------------------------------------------------------------ */

function playersOf(s: State): View["players"] {
  return Object.fromEntries(
    s.order.map((id) => {
      const place = s.out.indexOf(id) + 1 || null;
      return [id, { hand: s.hands[id].length, up: s.up[id], down: s.down[id].map((c) => c !== null), stage: game.stageOf(s, id), left: game.cardsLeft(s, id), out: place }];
    }),
  );
}

function topView(s: State): View["top"] {
  const rank = game.topOf(s);
  if (!rank) return null;
  const count = alikeOnTop(game.pileCards(s));
  return { rank, count, name: countName(rank, count), needs: whatFits(rank, s.lowSevens), toBurn: burns(game.pileCards(s)) ? 0 : FOUR - count };
}

export function headline(s: State): string {
  const rows = game.ranking(s);
  const best = rows.filter((r) => r.place === 1);
  if (!s.out.length) return `${best.map((r) => by(r.id)).join(" and ")} ${best.length > 1 ? "have" : "has"} the fewest cards left.`;
  const last = rows.at(-1)!;
  return `${by(best[0].id)} wins. ${by(last.id)} is left with ${some(last.left, "card")}.`;
}

function summaryOf(s: State): View["summary"] {
  if (s.phase !== "score" && s.phase !== "over") return null;
  const rows = game.ranking(s).map(({ id, place, left }) => {
    const { hand, up, down } = playersOf(s)[id];
    return { id, place, out: left === 0, left, hand, up: up.filter((c) => c).length, down: down.filter((x) => x).length };
  });
  return { line: headline(s), rows, counted: s.out.length < s.goal };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  const mine = s.turn === me;
  const who = by(s.turn);
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "arrange":
      return arranging(s, me);
    case "ready":
      return mine ? "You hold the lowest card, so you start." : `${who} starts.`;
    case "play":
      return mine ? playPrompt(s) : othersPrompt(s);
    case "flip":
      return `${game.flipFits(s) ? "It fits." : "It doesn't fit."} ${mine ? "You" : who} ${game.flipFits(s) ? (mine ? "are" : "is") + " rid of it" : mine ? "take the pile" : "takes the pile"}.`;
    case "burn":
      return mine ? "The pile is gone. You go again." : `The pile is gone. ${who} goes again.`;
    case "out":
      return mine ? (s.out.length === 1 ? "You are out first. You win!" : "You are out!") : `${who} is out${s.out.length === 1 ? " first, and wins" : ""}.`;
    default:
      return headline(s);
  }
}

/** While everybody arranges their cards. */
function arranging(s: State, me: PlayerId | null): string {
  const late = game.unready(s);
  if (me && late.includes(me)) return "Pick three cards to lie face up. You need them later, so pick good ones.";
  if (me && s.hands[me]) return "You're ready. You can change it until everybody is.";
  return late.length === 1 ? `Only ${by(late[0])} is still swapping.` : "Everybody may swap cards between their hand and the table.";
}

/** For whoever's turn it is. */
function playPrompt(s: State): string {
  const auto = game.autoMove(s);
  const top = topView(s);
  if (auto === "take") return `Nothing you have goes on ${oneOf(top!.rank)}. You take the pile.`;
  if (game.stageOf(s, s.turn) === "down") return auto ? "Your last card. Turn it over!" : "Turn over one of your face-down cards.";
  if (!top) return "Start a new pile with any card.";
  return top.needs ? `Play ${top.needs}.` : "Play anything you like.";
}

function othersPrompt(s: State): string {
  const top = topView(s);
  if (game.autoMove(s) === "take") return `${by(s.turn)} has nothing for ${oneOf(top!.rank)}.`;
  if (game.stageOf(s, s.turn) === "down") return `${by(s.turn)} plays blind${game.autoMove(s) ? ", with one card left" : ""}.`;
  if (!top) return `${by(s.turn)} starts a new pile.`;
  return top.needs ? `${by(s.turn)} needs ${top.needs}.` : `${by(s.turn)} may play anything.`;
}

/* ------------------------------------------------------------------ */
/* What one player sees                                                */
/* ------------------------------------------------------------------ */

/** Low to high as they are worth holding, with the twos and tens at the end. */
export const inOrder = (cards: readonly Card[]): Card[] => byRank(cards, valueOf);

/** Why a card doesn't go on the pile. */
export function whyNot(s: State): string {
  const top = game.topOf(s)!;
  return `${s.lowSevens && top === LOW ? "Too high" : "Too low"}. You need ${whatFits(top, s.lowSevens)}.`;
}

function choicesOf(s: State, legal: readonly Card[]): Choice[] {
  const pile = game.pileCards(s);
  const ranks = [...new Set(legal.map(rankOf))];
  return ranks.map((rank) => {
    const cards = legal.filter((c) => rankOf(c) === rank);
    const does = burns([...pile, ...cards]) ? "burns" : rank === RESET ? "resets" : null;
    return { rank, cards, plays: cards.map((_, i) => ({ count: i + 1, label: `Play ${setName(rank, i + 1)}` })), does };
  });
}

function mineOf(s: State, me: PlayerId): MyView {
  const arranging = s.phase === "arrange";
  const myTurn = s.phase === "play" && s.turn === me;
  const stage = game.stageOf(s, me);
  const legal = myTurn ? inOrder(game.fitting(s, me)) : [];
  const stuck = myTurn && stage !== "down" ? game.openTo(s, me).filter((c) => !legal.includes(c)) : [];
  return {
    hand: inOrder(s.hands[me]),
    drew: s.drew[me] ?? [],
    six: arranging ? inOrder([...s.hands[me], ...s.up[me].filter((c) => c !== null)]) : null,
    plan: s.plans[me] ?? null,
    legal: legal.length ? legal : null,
    blocked: Object.fromEntries(stuck.map((c) => [c, whyNot(s)])),
    choices: choicesOf(s, legal),
    flips: myTurn && stage === "down" ? game.blindSlots(s, me) : null,
    auto: myTurn ? game.autoMove(s) : null,
  };
}

/** `me` is null for everybody who only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  const pile = game.pileCards(s);
  return {
    phase: s.phase,
    dealer: s.dealer,
    starter: s.phase === "ready" ? s.turn : null,
    turn: ["play", "flip", "burn"].includes(s.phase) ? s.turn : null,
    answered: s.phase === "arrange" ? s.order.filter((id) => s.plans[id]) : [],
    prompt: promptFor(s, me),
    players: playersOf(s),
    stock: s.stock.length,
    pile: s.pile,
    pileCount: pile.length,
    top: topView(s),
    burning: burns(s.flip && game.flipFits(s) ? [...pile, s.flip.card] : pile),
    burned: s.burned.length,
    flip: s.flip && { who: s.turn, ...s.flip, fits: game.flipFits(s) },
    stuck: game.autoMove(s) === "take" ? { who: s.turn, count: pile.length, huge: pile.length >= game.HUGE } : null,
    took: s.took,
    moment: s.phase === "out" ? { who: s.turn, place: s.out.length } : null,
    goal: s.goal,
    round: Math.min(s.round, game.MOST_ROUNDS),
    most: game.MOST_ROUNDS,
    ranks: { reset: RESET, burn: BURN, low: s.lowSevens ? LOW : null },
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
