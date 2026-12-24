/** Oh Heck: what each screen may see, and what it says there. */

import { bySuit, SUIT_NAMES, suitOf, type Card, type Suit } from "@/cards/cards";
import { fromSeat, ledSuit, winning, type Play } from "@/cards/tricks";
import { by, placesBy, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { State, Trick } from "./engine";
import { betIn, betLine, pointsFor, rightIn, scoreLine, type HandRecord } from "./scoring";

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold. */
  cards: number;
  /** What they said, or null if they have yet to speak. With bids at once it stays null until all of them are turned over. */
  bid: number | null;
  /** Tricks taken in this hand. */
  taken: number;
  /** Tricks still wanted: 0 is exactly right, below 0 is too many. Null as long as `bid` is. */
  needs: number | null;
  /**
   * How it is going for them. "open": wants more, and it can still be done.
   * "exact": has what they said, for now. "missed": can't come out right any
   * more, with too many tricks or too few left. Null as long as `bid` is.
   */
  mark: "open" | "exact" | "missed" | null;
  /** Points from the finished hands. Grudge bets can take it below zero. */
  score: number;
  /** Place in the match so far, 1 for the lead. Equal scores share one. */
  place: number;
}

/**
 * What only the owner of a hand is told. While `forced` is true, `bids` or
 * `legal` holds the one thing that is about to happen by itself.
 */
export interface MyView {
  /** My cards, trumps first, then by suit from high to low. */
  hand: Card[];
  /** The numbers I may say now, and with bids at once also change to. Null when I can't bid. */
  bids: number[] | null;
  /** The number I have said in this hand, or null. */
  bid: number | null;
  /**
   * Whom I may bet on to miss now, beginning at my left; nobody is always fine
   * too. With bids at once the bet goes along with my number, in the same move.
   * With bids in turn it has a phase of its own, "grudge". Null when I can't bet.
   */
  rivals: PlayerId[] | null;
  /** Whom I have bet on in this hand, or null for nobody. Nobody else knows until the hand is added up. */
  grudge: PlayerId | null;
  /** The cards I may play now. Null when it isn't my turn to play. */
  legal: Card[] | null;
  /** Why the rest of my hand is dimmed: "You have to follow hearts." Null if nothing is. */
  why: string | null;
}

/** One line of the summary after a hand. */
export interface SummaryRow {
  id: PlayerId;
  bid: number;
  taken: number;
  /** Took exactly what they said. */
  right: boolean;
  /** For their own number: 10 and their tricks if they were right, or else 0. */
  earned: number;
  /** Their grudge bet, or null if they bet on nobody. */
  grudge: {
    /** Who they said would miss. */
    on: PlayerId;
    /** That player did miss, so the bet was right. */
    missed: boolean;
    /** 5 or -5. */
    points: number;
    /** "{p2} said {p3} would miss, and was right. 5 points." */
    line: string;
  } | null;
  /** For this hand: `earned` and the grudge bet together. */
  points: number;
  /** For the match, this hand included. */
  total: number;
  /** Place in the match, this hand included. */
  place: number;
}

export interface View {
  /**
   * "deal": cards go round and trumps are turned up. "bid": it is `turn`'s turn
   * to say a number, or if `turn` is null everybody says one at once, in
   * secret. "reveal": those numbers are turned over, all together. "ready": the
   * last of the bids in turn has been heard, and there is a moment to look at
   * them. "grudge": the bids went round, and now everybody bets at once, in
   * secret. "play": it is `turn`'s turn. "trick": a finished trick is lying
   * there. "score": the hand is added up, grudge bets included. "over": the
   * match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** Cards each, for every hand of the match: [7, 6, 5, 4, 3, 2, 1]. */
  sizes: number[];
  /** Cards each in this hand, and so the number of tricks to win. */
  size: number;
  dealer: PlayerId;
  /** Who leads the first trick of this hand, which is worth knowing before you bid. */
  leader: PlayerId;
  /** The card that was turned up. It stays on the table, and nobody can play it. */
  upcard: Card;
  /** Its suit, which beats all the others. */
  trumps: Suit;
  /** Whose turn it is to bid or to play. Null in the other phases, and while everybody bids at once. */
  turn: PlayerId | null;
  /**
   * While everybody answers at the same time: who has. What they answered is on
   * nobody's screen but their own, and they may still change it. Empty the rest
   * of the time.
   */
  answered: PlayerId[];
  /** There is nothing to decide, so the move plays itself after a moment: the last card, or a dealer with one number left. */
  forced: boolean;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** Tricks asked for so far, by everybody who has bid. With bids at once it is null until all are turned over. */
  wanted: number | null;
  /**
   * Once everybody's bid is known: how many more tricks are wanted than there
   * are. Above 0 they will be fought over, below 0 nobody wants the last ones.
   * It can only be 0, so that everybody could be right, with bids at once.
   */
  surplus: number | null;
  /** The number the dealer can't say, and why. Null until everybody else has bid, when any number will do, and with bids at once. */
  forbidden: { bid: number; why: string } | null;
  /** The cards on the table, in the order they were played. */
  trick: Play[];
  /** Whose card is winning the trick on the table; once the trick is finished, who took it. */
  winner: PlayerId | null;
  /** The tricks that were swept up in this hand, oldest first. Everybody saw them. */
  tricks: Trick[];
  /** The score sheet: every finished hand of the match, oldest first. */
  sheet: HandRecord[];
  /** The hand that has just been added up. Only in the phases "score" and "over". */
  summary: {
    /** "Only {p2} got it right, for 13 points." The grudge bets each have a line of their own, in the rows. */
    line: string;
    /** Best total first. */
    rows: SummaryRow[];
    /** Cards each in the next hand, or null if that was the last one. */
    next: number | null;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What everybody sees                                                 */
/* ------------------------------------------------------------------ */

function markOf(needs: number, tricksLeft: number): PlayerView["mark"] {
  if (needs === 0) return "exact";
  return needs < 0 || needs > tricksLeft ? "missed" : "open";
}

/** With bids at once, nobody but their owner may know of a number until the last one is in. */
const bidsAreSecret = (s: State): boolean => s.atOnce && (s.phase === "deal" || s.phase === "bid");

function playersOf(s: State): View["players"] {
  const places = placesBy(game.scoresOf(s));
  const left = game.tricksLeft(s);
  const heard = bidsAreSecret(s) ? {} : s.bids;
  return Object.fromEntries(
    s.order.map((id) => {
      const { score, place } = places.find((p) => p.id === id)!;
      const bid = heard[id] ?? null;
      const taken = s.taken[id];
      const needs = bid === null ? null : bid - taken;
      const mark = needs === null ? null : markOf(needs, left);
      return [id, { cards: s.hands[id].length, bid, taken, needs, mark, score: score!, place }];
    }),
  );
}

export const whyForbidden = (s: State, n: number): string => `${n} would make the bids add up to exactly ${game.sizeOf(s)}.`;

function forbiddenOf(s: State): View["forbidden"] {
  const n = s.phase === "bid" && !s.atOnce ? game.forbiddenBid(s) : null;
  return n === null ? null : { bid: n, why: whyForbidden(s, n) };
}

function surplusOf(s: State): number | null {
  const known = !bidsAreSecret(s) && s.order.every((id) => s.bids[id] !== undefined);
  return known ? game.wantedOf(s) - game.sizeOf(s) : null;
}

function answeredOf(s: State): PlayerId[] {
  const late = game.undecided(s);
  return game.asksAll(s) ? s.order.filter((id) => !late.includes(id)) : [];
}

function summaryOf(s: State): View["summary"] {
  const hand = s.sheet.at(-1);
  if (!hand || (s.phase !== "score" && s.phase !== "over")) return null;
  const right = rightIn(hand);
  const rows = placesBy(game.scoresOf(s)).map(({ id, score, place }) => {
    const bet = betIn(hand, id);
    return {
      id,
      bid: hand.bids[id],
      taken: hand.taken[id],
      right: right.includes(id),
      earned: pointsFor(hand.bids[id], hand.taken[id]),
      grudge: bet && { ...bet, line: betLine(hand, id)! },
      points: hand.points[id],
      total: score!,
      place,
    };
  });
  return { line: scoreLine(hand), rows, next: s.sizes[s.handNo] ?? null };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  if (game.asksAll(s)) return askingAll(s, me);
  const who = by(s.turn);
  const mine = s.turn === me;
  const forced = game.isForced(s);
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "bid":
      if (forced) return mine ? "Only one number is left for you." : `Only one number is left for ${who}.`;
      return mine ? "How many tricks will you win?" : `${who} is bidding.`;
    case "reveal":
    case "ready":
      return mine ? "You lead the first trick." : `${who} leads the first trick.`;
    case "play":
      if (forced) return mine ? `Your ${game.sizeOf(s) === 1 ? "only" : "last"} card plays itself.` : `${who} has one card left.`;
      return mine ? playPrompt(s) : s.trick.length ? `${who} is next.` : `${who} leads.`;
    case "trick":
      return mine ? "The trick is yours." : `${who} takes the trick.`;
    default:
      return scoreLine(s.sheet.at(-1)!);
  }
}

/** While everybody answers at the same time. Only on their own phone does it say what somebody answered. */
function askingAll(s: State, me: PlayerId | null): string {
  const late = game.undecided(s);
  const bidding = s.phase === "bid";
  if (me && late.includes(me)) return bidding ? "How many tricks will you win?" : "Who won't get it right? Bet on somebody, or on nobody.";
  if (me && s.hands[me]) return `${answerOf(s, me)} You can change it until everybody is ready.`;
  if (late.length === 1) return `Only ${by(late[0])} is still thinking.`;
  return bidding ? "Everybody picks a number in secret." : "Who won't get it right? Everybody may bet on somebody, in secret.";
}

/** "You say 3, and that {p4} will miss." */
function answerOf(s: State, me: PlayerId): string {
  const on = s.grudges[me];
  if (s.phase === "grudge") return on ? `You say ${by(on)} will miss.` : "You bet on nobody.";
  return `You say ${s.bids[me] || "none"}${on ? `, and that ${by(on)} will miss` : ""}.`;
}

/** For the player whose turn it is. */
function playPrompt(s: State): string {
  const led = ledSuit(s.trick);
  if (!led) return "You lead. Play any card.";
  const suit = SUIT_NAMES[led];
  return s.hands[s.turn].some((c) => suitOf(c) === led) ? `Follow ${suit}.` : `You have no ${suit}, so play any card.`;
}

export const mustFollow = (s: State): string => `You have to follow ${SUIT_NAMES[ledSuit(s.trick)!]}.`;

/* ------------------------------------------------------------------ */
/* What one player sees                                                */
/* ------------------------------------------------------------------ */

function mineOf(s: State, me: PlayerId): MyView {
  const hand = bySuit(s.hands[me], game.trumpsOf(s));
  const playing = s.phase === "play" && s.turn === me;
  const open = playing ? game.openCards(s) : [];
  return {
    hand,
    bids: s.phase === "bid" && (s.atOnce || s.turn === me) ? game.openBids(s) : null,
    bid: s.bids[me] ?? null,
    rivals: s.betting && game.asksAll(s) ? fromSeat(s.order, me).slice(1) : null,
    grudge: s.grudges[me] ?? null,
    legal: playing ? hand.filter((c) => open.includes(c)) : null,
    why: playing && open.length < hand.length ? mustFollow(s) : null,
  };
}

/** `me` is null for the TV and for everybody who only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    handNo: s.handNo,
    sizes: s.sizes,
    size: game.sizeOf(s),
    dealer: s.dealer,
    leader: game.leaderOf(s),
    upcard: s.upcard,
    trumps: game.trumpsOf(s),
    turn: game.asksOne(s) ? s.turn : null,
    answered: answeredOf(s),
    forced: game.isForced(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    wanted: bidsAreSecret(s) ? null : game.wantedOf(s),
    surplus: surplusOf(s),
    forbidden: forbiddenOf(s),
    trick: s.trick,
    winner: winning(s.trick, { trumps: game.trumpsOf(s) })?.seat ?? null,
    tricks: s.tricks,
    sheet: s.sheet,
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
