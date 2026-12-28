/** Buck Euchre: what each screen may see, and what it says there. */

import { cardName, SUIT_NAMES, type Card, type Suit } from "@/cards/cards";
import type { Play } from "@/cards/tricks";
import { by, placesBy, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { bowersOf, packFor, sorted, suitWith } from "./cards";
import * as game from "./engine";
import type { State, Trick } from "./engine";
import { ALONE, BUCKED, buckedIn, changeFor, scoreLine, type HandRecord } from "./scoring";

/** What everybody can see of one player. */
export interface PlayerView {
  /** In or out of this hand. Null until everybody has decided and it is turned over. */
  in: boolean | null;
  /** How many cards they hold. 0 for somebody who is out: their cards are face down and don't matter any more. */
  cards: number;
  /** Tricks taken in this hand. */
  taken: number;
  /**
   * How it is going for them in this hand. "empty": in, and no trick yet.
   * "safe": has at least one. "bucked": in, no trick, and there are none left.
   * Null for everybody who is out, and before the first card.
   */
  mark: "empty" | "safe" | "bucked" | null;
  /** What this hand would do to their points if it ended now: -2, or 5 on top without a trick. 0 for somebody who is out. */
  soFar: number;
  /** Points left from the finished hands. It starts at `from` and goes down. Being bucked can take it above `from`. */
  score: number;
  /** Place in the match so far, 1 for the lowest score. Equal scores share one. */
  place: number;
  /** The tricks they already have would take them to 0 or below: they win the match unless somebody gets lower. */
  home: boolean;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My cards, trumps first with the two jacks in front, then by suit from high to low. Also when I'm out. */
  hand: Card[];
  /** The ones among them that are trumps, the other jack of the colour included. */
  trumps: Card[];
  /** How many of my trumps nobody can beat: 2 with both of the best jacks. These are tricks for sure. */
  sure: number;
  /** I may say in or out now, or change it. */
  canChoose: boolean;
  /** What I have said in this hand: true for in, false for out, or null. */
  choice: boolean | null;
  /** The dealer, now: the cards I may put away for the turned-up one, which is all of them. Leaving it there is fine too. Null for everybody else. */
  swap: Card[] | null;
  /** The card I put away for the turned-up one in this hand, or null. Nobody else knows which. */
  buried: Card | null;
  /** The cards I may play now. Null when it isn't my turn to play. */
  legal: Card[] | null;
  /** Why the rest of my hand is dimmed: "You have to follow hearts." Null if nothing is. */
  why: string | null;
}

/** One line of the summary after a hand. */
export interface SummaryRow {
  id: PlayerId;
  /** Was in. */
  in: boolean;
  /** In, and not a single trick. */
  bucked: boolean;
  taken: number;
  /** What it did to their points: -2, 5, or 0 for being out. */
  change: number;
  /** Points left, this hand included. */
  total: number;
  /** Place in the match, this hand included. */
  place: number;
  /** Has got to 0 or below. */
  home: boolean;
}

export interface View {
  /**
   * "deal": cards go round and trumps are turned up. "choose": everybody says
   * in or out, at once and in secret. "reveal": who is in is turned over, all
   * together. "alone": the same, but only one person is in, so the hand is
   * over (see `alone`). "swap": the dealer may take the turned-up card.
   * "swapped": they did, or left it. "play": it is `turn`'s turn. "trick": a
   * finished trick is lying there. "score": the hand is added up. "over": the
   * match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** The match ends after this many hands at the latest, and then the lowest wins. Most end earlier, with somebody at 0. `handNo === most`: this is the last one. */
  most: number;
  /** What everybody started the match with: 7, 10, 15 or 21. */
  from: number;
  /** What it costs to be bucked (5), and what comes off for being the only one in (3). */
  stakes: { bucked: number; alone: number };
  dealer: PlayerId;
  /** Everybody from the dealer's left: the first of them to stay in leads. */
  lead: PlayerId[];
  /** Who leads the first trick. Null until it is known who is in. */
  leader: PlayerId | null;
  /** The card that was turned up. */
  upcard: Card;
  /** The dealer has it in their hand now, or has played it. Then it no longer lies on the table. */
  picked: boolean;
  /** Its suit, which beats all the others. */
  trumps: Suit;
  /** The two best cards: the jack of trumps, and the other jack of its colour, which is a trump as well. */
  bowers: { right: Card; left: Card };
  /** The lowest rank in the pack: "9" for two to four players, "4" for eight. */
  lowest: string;
  /** A club is turned up, so nobody may drop out. Then there is no "choose". */
  dirty: boolean;
  /** Whose turn it is to swap or to play. Null in the other phases, and while everybody decides at once. */
  turn: PlayerId | null;
  /** While everybody decides: who has. What they said is on nobody's screen but their own, and they may still change it. */
  answered: PlayerId[];
  /** It is a last card, so it plays itself after a moment. */
  forced: boolean;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** How many are in. Null until it is turned over. */
  inCount: number | null;
  /** In the phase "alone": who was the only one in, and whether they had to be, as the dealer, because nobody dared. */
  alone: { who: PlayerId; hadTo: boolean; change: number } | null;
  /** Tricks nobody has taken yet, the one on the table included. */
  left: number;
  /** The cards on the table, in the order they were played. */
  trick: Play[];
  /** The suit to follow: the other jack of the trump colour asks for trumps. Null before a card is led. */
  led: Suit | null;
  /** Whose card is winning the trick on the table; once the trick is finished, who took it. */
  winner: PlayerId | null;
  /** The tricks that were swept up in this hand, oldest first. Everybody saw them. */
  tricks: Trick[];
  /** The score sheet: every finished hand of the match, oldest first. */
  sheet: HandRecord[];
  /** The hand that has just been added up. Only in the phases "score" and "over". */
  summary: {
    /** "{p2} is bucked: 5 points on top." */
    line: string;
    /** Lowest total first. */
    rows: SummaryRow[];
    /** The match ends with this hand. */
    last: boolean;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What everybody sees                                                 */
/* ------------------------------------------------------------------ */

/** Whether it is on the table yet who is in. */
const inIsKnown = (s: State): boolean => s.in.length > 0;

/** The hand is on the score sheet already, so what it did to the points must not be counted twice. */
const isWritten = (s: State): boolean => s.phase === "alone" || s.phase === "score" || s.phase === "over";

function playersOf(s: State): View["players"] {
  const places = placesBy(game.scoresOf(s), "low");
  const cardsPlayed = s.tricks.length > 0 || s.trick.length > 0 || s.phase === "play" || s.phase === "trick";
  const written = isWritten(s);
  return Object.fromEntries(
    s.order.map((id) => {
      const { score, place } = places.find((p) => p.id === id)!;
      const isIn = inIsKnown(s) ? s.in.includes(id) : null;
      const taken = s.taken[id];
      const mark = !isIn || !cardsPlayed ? null : taken ? "safe" : leftIn(s) ? "empty" : "bucked";
      const soFar = written ? s.sheet.at(-1)!.change[id] : isIn && cardsPlayed ? changeFor(taken) : 0;
      return [id, { in: isIn, cards: isIn === false ? 0 : s.hands[id].length, taken, mark, soFar, score: score!, place, home: score! - (written ? 0 : taken) <= 0 }];
    }),
  );
}

function leftIn(s: State): number {
  return s.in.length === 1 ? 0 : s.order.reduce((n, id) => n - s.taken[id], 5);
}

function aloneOf(s: State): View["alone"] {
  if (s.phase !== "alone") return null;
  const who = s.in[0];
  return { who, hadTo: !s.choices[who], change: s.sheet.at(-1)!.change[who] };
}

function summaryOf(s: State): View["summary"] {
  const hand = s.sheet.at(-1);
  if (!hand || (s.phase !== "score" && s.phase !== "over")) return null;
  const bucked = buckedIn(hand);
  const rows = placesBy(game.scoresOf(s), "low").map(({ id, score, place }) => ({
    id,
    in: hand.in.includes(id),
    bucked: bucked.includes(id),
    taken: hand.taken[id],
    change: hand.change[id],
    total: score!,
    place,
    home: score! <= 0,
  }));
  return { line: scoreLine(hand), rows, last: game.isFinished(s) };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  const mine = s.turn === me;
  const who = by(s.turn);
  const leader = game.leaderOf(s);
  const upcard = cardName(s.upcard);
  switch (s.phase) {
    case "deal":
      if (s.handNo === s.most) return `The last hand. ${game.isDirty(s) ? "Dirty clubs, so everybody has to play." : "The lowest wins, whatever is left."}`;
      return game.isDirty(s) ? "Dirty clubs. Everybody has to play." : s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "choose":
      return choosing(s, me);
    case "alone":
      return s.in[0] === me ? `Nobody else is in. ${ALONE} off for you.` : `${by(s.in[0])} has it all to themselves.`;
    case "swap":
      return mine ? `Do you want the ${upcard}, for one of your cards?` : `${who} may take the ${upcard}.`;
    case "reveal":
    case "swapped":
      return leader === me ? "You lead the first trick." : `${by(leader!)} leads the first trick.`;
    case "play":
      if (game.isForced(s)) return mine ? "Your last card plays itself." : `${who} has one card left.`;
      return mine ? playPrompt(s) : s.trick.length ? `${who} is next.` : `${who} leads.`;
    case "trick":
      return mine ? "The trick is yours." : `${who} takes the trick.`;
    default:
      return scoreLine(s.sheet.at(-1)!);
  }
}

/** While everybody decides. Only on their own phone does it say what somebody has said. */
function choosing(s: State, me: PlayerId | null): string {
  const late = game.undecided(s);
  if (me && late.includes(me)) return me === s.dealer ? `In or out? If everybody drops out, you take the ${ALONE} off.` : "In or out?";
  if (me && s.hands[me]) return `You're ${s.choices[me] ? "in" : "out"}. You can change it until everybody is ready.`;
  return late.length === 1 ? `Only ${by(late[0])} is still thinking.` : "In or out? Everybody decides in secret.";
}

/** For the player whose turn it is. */
function playPrompt(s: State): string {
  const led = game.ledIn(s);
  if (!led) return "You lead. Play any card.";
  const trumps = game.trumpsOf(s);
  return s.hands[s.turn].some((c) => suitWith(c, trumps) === led) ? `Follow ${SUIT_NAMES[led]}.` : `You have no ${SUIT_NAMES[led]}, so play any card.`;
}

/** Why a card can't be played. Whoever forgets about the other jack is told about it. */
export function mustFollow(s: State, card?: Card): string {
  const led = SUIT_NAMES[game.ledIn(s)!];
  const { left } = bowersOf(game.trumpsOf(s));
  if (card === left) return `You have to follow ${led}. That jack is a trump.`;
  return s.trick[0].card === left ? `The ${cardName(left)} is a trump, so you have to follow ${led}.` : `You have to follow ${led}.`;
}

/* ------------------------------------------------------------------ */
/* What one player sees                                                */
/* ------------------------------------------------------------------ */

/** Cards that `me` knows can't turn up any more: the played ones, and the turned-up card or the one put away for it. */
function goneFor(s: State, me: PlayerId): Card[] {
  const played = [...s.trick, ...s.tricks.flatMap((x) => x.plays)].map((p) => p.card);
  if (s.buried) return s.dealer === me ? [...played, s.buried] : played;
  // As long as the dealer may still take it, it is as good as in their hand.
  const lies = inIsKnown(s) && (!s.in.includes(s.dealer) || !["reveal", "deal", "swap"].includes(s.phase));
  return lies ? [...played, s.upcard] : played;
}

/** How many of these cards are trumps that nobody can beat: the best ones still about, without a gap. */
function sureIn(s: State, me: PlayerId, hand: readonly Card[]): number {
  const trumps = game.trumpsOf(s);
  const gone = goneFor(s, me);
  const best = sorted(packFor(s.order.length).filter((c) => suitWith(c, trumps) === trumps && !gone.includes(c)), trumps);
  const gap = best.findIndex((c) => !hand.includes(c));
  return gap < 0 ? best.length : gap;
}

function mineOf(s: State, me: PlayerId): MyView {
  const trumps = game.trumpsOf(s);
  const hand = sorted(s.hands[me], trumps);
  const playing = s.phase === "play" && s.turn === me;
  const open = playing ? game.openCards(s) : [];
  return {
    hand,
    trumps: hand.filter((c) => suitWith(c, trumps) === trumps),
    sure: sureIn(s, me, hand),
    canChoose: s.phase === "choose",
    choice: s.choices[me] ?? null,
    swap: s.phase === "swap" && s.dealer === me ? hand : null,
    buried: s.dealer === me ? s.buried : null,
    legal: playing ? hand.filter((c) => open.includes(c)) : null,
    why: playing && open.length < hand.length ? mustFollow(s) : null,
  };
}

/** `me` is null for everybody who only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  return {
    phase: s.phase,
    handNo: s.handNo,
    most: s.most,
    from: s.from,
    stakes: { bucked: BUCKED, alone: ALONE },
    dealer: s.dealer,
    lead: game.fromLeft(s),
    leader: game.leaderOf(s),
    upcard: s.upcard,
    picked: s.buried !== null,
    trumps: game.trumpsOf(s),
    bowers: bowersOf(game.trumpsOf(s)),
    lowest: packFor(s.order.length)[0][0],
    dirty: game.isDirty(s),
    turn: game.asksOne(s) ? s.turn : null,
    answered: s.phase === "choose" ? s.order.filter((id) => s.choices[id] !== undefined) : [],
    forced: game.isForced(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    inCount: inIsKnown(s) ? s.in.length : null,
    alone: aloneOf(s),
    left: leftIn(s),
    trick: s.trick,
    led: game.ledIn(s),
    winner: game.winnerIn(s),
    tricks: s.tricks,
    sheet: s.sheet,
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
