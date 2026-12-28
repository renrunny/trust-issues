/** Cribbage: what each screen may see, and what it says there. */

import { byRank, lowValue, rankOf, type Card } from "@/cards/cards";
import type { Play } from "@/cards/tricks";
import { by, placesBy, some, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { Gain, State } from "./engine";
import { countOf, handPoints, MOST, playReasons, pointsIn, reasonsText, type Line } from "./scoring";

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many cards they hold. */
  cards: number;
  /** Where their front peg is: their points, and never more than the target. With three or four players everybody but the first dealer begins at 3. */
  score: number;
  /** Where their back peg is: their points before the last ones they got. */
  back: number;
  /** How many points they still need. 0 for the winner. */
  toGo: number;
  /** Place in the match so far, 1 for the lead. Equal scores share one. */
  place: number;
  /** They deal this hand, so the crib is theirs. */
  dealer: boolean;
  /** They have said "go" in the count that is going on. */
  go: boolean;
  /** What they have made in this hand so far, with everything. */
  made: number;
  /** Somebody has won, and they are not even past the skunk line. */
  skunked: boolean;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My cards from low to high, aces first. While I choose what to lay away, those I have chosen are still in here. */
  hand: Card[];
  /** What I have put in the crib, or want to for now. Empty before that. Nobody else knows. */
  away: Card[];
  /** While everybody lays cards away. Null the rest of the time. */
  lay: {
    /** How many I have to pick. */
    need: number;
    /** I have answered. I may still change it, until the last one has. */
    done: boolean;
    /** Every choice there is, best first: the cards, and what the four that are left are worth before the starter. */
    choices: { cards: Card[]; keeps: number }[];
  } | null;
  /** The cards I may play now. Null when it isn't my turn. */
  legal: Card[] | null;
  /** Why the rest of my hand is dimmed: "That would go past 31." Null if nothing is. */
  why: string | null;
  /** What each card I may play would do. Empty when it isn't my turn. */
  plays: {
    card: Card;
    /** The count after it. */
    count: number;
    /** What it earns at once, without the point for a go. */
    points: number;
    /** "fifteen, for two". Null if it earns nothing. */
    text: string | null;
  }[];
  /** What the four cards I kept are worth with the starter, before anybody else knows. Null until it is turned up. */
  worth: number | null;
}

/** A hand on show, counted. */
export interface ShowView {
  /** Whose points these are. */
  who: PlayerId;
  /** Their own hand, or the crib. */
  what: "hand" | "crib";
  /** The four cards, from low to high. The starter goes with them. */
  cards: Card[];
  /** The reasons one after the other, with the sum so far and the cards to light up. See timing.ts for when to say each. Empty for a hand worth nothing. */
  lines: Line[];
  /** What it comes to. The last line says so, so don't show it before that. */
  points: number;
  /** The same in a sentence, for when everything is counted (see verdictAt in timing.ts): "{p1} has eight.", with words of its own for a 29 and for nothing. */
  verdict: string;
  /** Their score before these points and after them. `players` has the old one until the hand has been counted, so the peg can move along with the lines. */
  before: number;
  after: number;
  /** Which one this is, from 1, and how many there are in this deal. */
  no: number;
  of: number;
}

/** One line of the scores after a hand. */
export interface SummaryRow {
  id: PlayerId;
  /** Made while the cards were played, with the two for a jack that was turned up. */
  play: number;
  /** What their hand was worth. */
  hand: number;
  /** What the crib was worth. Null for everybody but the dealer. */
  crib: number | null;
  /** The four cards they kept. */
  cards: Card[];
  /** All of this hand. */
  points: number;
  /** For the match. */
  total: number;
  /** Still needed. */
  toGo: number;
  place: number;
}

export interface View {
  /**
   * "deal": cards go round. "lay": everybody puts cards in the crib at the same
   * time, in secret. "starter": a card is turned up. "play": it is `turn`'s
   * turn. "sweep": a count is over and its cards are still there. "show": one
   * hand after the other is counted, see `show`. "score": the scores after the
   * hand. "won": somebody has got to the target, whatever was going on, and it
   * all lies there for a last look. "over": the match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** 61 or 121 points. The board has this many holes. */
  target: number;
  /** Whoever has fewer points than this when somebody wins is skunked. */
  skunkLine: number;
  dealer: PlayerId;
  /** Who leads the first card, and is counted first. */
  leader: PlayerId;
  /** Whose turn it is to play a card. Null in the other phases. */
  turn: PlayerId | null;
  /** While everybody lays away: who has. What they chose is on nobody's screen but their own. Empty the rest of the time. */
  answered: PlayerId[];
  /** How many cards everybody lays away: 2 with two players, or else 1. */
  toLay: number;
  /** `turn` has nothing to decide, and it happens by itself in a moment: nothing fits, or it is their last card. */
  forced: "go" | "last" | null;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** The card that was turned up. Null until everybody has laid away. */
  starter: Card | null;
  /** What the cards of this count add up to, from 0 to 31. */
  count: number;
  /** The cards of this count, in the order they were played. */
  pile: Play[];
  /** The cards of the counts before it in this hand. Everybody saw them. */
  before: Play[];
  /** The dealer's crib: how many cards lie in it, and which once it is counted (or the match is won). */
  crib: { owner: PlayerId; count: number; cards: Card[] | null };
  /**
   * The last points anybody got in this hand, for the peg to move and the number to pop up. `n` goes up
   * with each. Null until there are some. Those for a hand or a crib (`from`) come when it has been counted.
   */
  gain: Gain | null;
  /** The hand that is being counted. If it won the match it stays here in "won" and "over". */
  show: ShowView | null;
  /** The scores after a hand. Only in the phase "score". */
  summary: {
    /** "{p1} leads with 34, 5 ahead of {p2}." */
    line: string;
    /** Best total first. */
    rows: SummaryRow[];
    /** Who deals next, and gets the next crib. */
    nextDealer: PlayerId;
  } | null;
  /** How it was won. Only in "won" and "over". */
  won: {
    who: PlayerId;
    /** What the last points were for: "a run of three, for three", "eight for the hand". */
    text: string;
    /** Who is skunked. Often empty. */
    skunked: PlayerId[];
    /** The groan, if there is one: "{p2} needed 3 and had 8 still to count." Null if nobody was that close. */
    groan: string | null;
    /** Everybody else's four cards, and what they would still have counted. */
    left: { id: PlayerId; cards: Card[]; uncounted: number; toGo: number }[];
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* What everybody sees                                                 */
/* ------------------------------------------------------------------ */

const lowFirst = (cards: readonly Card[]): Card[] => byRank(cards, lowValue);

function playersOf(s: State): View["players"] {
  const places = placesBy(s.scores);
  const skunked = game.skunked(s);
  return Object.fromEntries(
    s.order.map((id) => [
      id,
      {
        cards: s.hands[id].length,
        score: s.scores[id],
        back: s.backs[id],
        toGo: s.target - s.scores[id],
        place: places.find((p) => p.id === id)!.place,
        dealer: id === s.dealer,
        go: s.gone.includes(id),
        made: game.madeIn(s, id),
        skunked: skunked.includes(id),
      },
    ]),
  );
}

const isWon = (s: State): boolean => s.phase === "won" || s.phase === "over";

function showOf(s: State): ShowView | null {
  if (s.shown < 0 || (s.phase !== "show" && !isWon(s))) return null;
  const turns = game.counting(s);
  const turn = turns[s.shown];
  const lines = game.linesOf(s, turn);
  const points = pointsIn(lines);
  // Once the match is won these points have been given.
  const before = isWon(s) ? s.backs[turn.who] : s.scores[turn.who];
  const after = Math.min(s.target, before + points);
  return { ...turn, cards: lowFirst(game.cardsOf(s, turn)), lines, points, verdict: game.worthLine(turn, points), before, after, no: s.shown + 1, of: turns.length };
}

function summaryOf(s: State): View["summary"] {
  if (s.phase !== "score") return null;
  const rows = placesBy(s.scores).map(({ id, place }) => ({
    id,
    play: s.tally[id].play,
    hand: s.tally[id].hand,
    crib: id === s.dealer ? s.tally[id].crib : null,
    cards: lowFirst(game.keptOf(s, id)),
    points: game.madeIn(s, id),
    total: s.scores[id],
    toGo: s.target - s.scores[id],
    place,
  }));
  return { line: game.standingLine(s), rows, nextDealer: s.order[(s.order.indexOf(s.dealer) + 1) % s.order.length] };
}

function wonOf(s: State): View["won"] {
  const who = game.winnerOf(s);
  if (!isWon(s) || !who) return null;
  const left = s.order
    .filter((id) => id !== who)
    .map((id) => ({ id, cards: lowFirst(game.keptOf(s, id)), uncounted: game.uncounted(s, id), toGo: s.target - s.scores[id] }));
  const close = left.filter((x) => x.uncounted >= x.toGo).sort((a, b) => a.toGo - b.toGo)[0];
  return {
    who,
    text: s.gain!.text,
    skunked: game.skunked(s),
    groan: close ? `${by(close.id)} needed ${close.toGo} and had ${close.uncounted} still to count.` : null,
    left,
  };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  switch (s.phase) {
    case "deal":
      return dealPrompt(s, me);
    case "lay":
      return layPrompt(s, me);
    case "starter":
      if (rankOf(s.starter!) === "J") return s.dealer === me ? "A jack! Two points for you." : `A jack! Two points for ${by(s.dealer)}.`;
      return mine ? "You play the first card." : `${who} plays the first card.`;
    case "play":
      return playPrompt(s, me);
    case "sweep": {
      const count = game.countNow(s);
      if (s.order.every((id) => !s.hands[id].length)) return "All cards are played. Now the hands are counted.";
      return count === MOST ? "31. The count starts again." : `Nobody can go on from ${count}. The count starts again.`;
    }
    case "show": {
      const turn = game.counting(s)[s.shown];
      return turn.who === me ? `Your ${turn.what}.` : `${game.whose(turn)}.`;
    }
    case "score":
      return game.standingLine(s);
    default: {
      const winner = game.winnerOf(s)!;
      return winner === me ? "You win!" : `${by(winner)} wins.`;
    }
  }
}

function dealPrompt(s: State, me: PlayerId | null): string {
  const mine = s.dealer === me;
  const start = s.handNo === 1 ? game.headStart(s.order.length) : 0;
  const crib = mine ? "You deal, so the crib is yours." : `${by(s.dealer)} deals, so the crib is theirs.`;
  if (!start) return crib;
  return `${crib} ${mine || !me ? "The others start" : "You start"} with ${start}.`;
}

function layPrompt(s: State, me: PlayerId | null): string {
  const late = game.undecided(s);
  const cards = some(game.toLay(s), "card");
  if (me && late.includes(me)) return s.dealer === me ? `Put ${cards} in your own crib.` : `Put ${cards} in ${by(s.dealer)}'s crib.`;
  if (me && s.hands[me]) return "In the crib. You can change it until everybody is ready.";
  return late.length === 1 ? `Only ${by(late[0])} is still thinking.` : `Everybody puts ${cards} in ${by(s.dealer)}'s crib.`;
}

function playPrompt(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  const forced = game.forcedOf(s);
  if (forced === "go") return mine ? "Nothing of yours fits, so you say go." : `${who} has nothing that fits.`;
  if (forced === "last") return mine ? "Your last card plays itself." : `${who} has one card left.`;
  if (!s.pile.length) {
    if (mine) return s.before.length ? "You start a new count. Play any card." : "You play the first card. Any one will do.";
    return s.before.length ? `${who} starts a new count.` : `${who} plays the first card.`;
  }
  if (!mine) return `${who} is next.`;
  const room = MOST - game.countNow(s);
  const fits = room === 1 ? ", so only an ace fits" : room < 10 ? `, so only cards up to ${room} fit` : "";
  return `Your turn. The count is ${MOST - room}${fits}.`;
}

/** What to tell somebody who taps a card that doesn't fit. */
export const tooMuch = (s: State): string => `That would go past 31. The count is ${game.countNow(s)}.`;

/* ------------------------------------------------------------------ */
/* What one player sees                                                */
/* ------------------------------------------------------------------ */

/** Every way to pick `n` cards. */
export function picksOf(cards: readonly Card[], n: number): Card[][] {
  if (n === 0) return [[]];
  return cards.flatMap((c, i) => picksOf(cards.slice(i + 1), n - 1).map((rest) => [c, ...rest]));
}

function layOf(s: State, me: PlayerId, hand: readonly Card[]): MyView["lay"] {
  if (s.phase !== "lay") return null;
  const need = game.toLay(s);
  const choices = picksOf(hand, need).map((cards) => ({ cards, keeps: handPoints(hand.filter((c) => !cards.includes(c)), null) }));
  return { need, done: !!s.away[me], choices: choices.sort((a, b) => b.keeps - a.keeps) };
}

function mineOf(s: State, me: PlayerId): MyView {
  const hand = lowFirst(s.hands[me]);
  const playing = s.phase === "play" && s.turn === me;
  const open = playing ? hand.filter((c) => game.openCards(s, me).includes(c)) : [];
  const pile = s.pile.map((p) => p.card);
  return {
    hand,
    away: lowFirst(s.away[me] ?? []),
    lay: layOf(s, me, hand),
    legal: playing ? open : null,
    why: playing && open.length < hand.length ? tooMuch(s) : null,
    plays: open.map((card) => {
      const reasons = playReasons([...pile, card]);
      return { card, count: game.countNow(s) + countOf(card), points: pointsIn(reasons), text: reasons.length ? reasonsText(reasons) : null };
    }),
    worth: s.starter ? handPoints(game.keptOf(s, me), s.starter) : null,
  };
}

/** `me` is null for whoever only watches, and for what everybody may know. */
export function viewFor(s: State, me: PlayerId | null): View {
  const open = isWon(s) || s.phase === "score" || (s.phase === "show" && s.shown === s.order.length);
  const late = game.undecided(s);
  return {
    phase: s.phase,
    handNo: s.handNo,
    target: s.target,
    skunkLine: game.skunkLine(s.target),
    dealer: s.dealer,
    leader: game.leaderOf(s),
    turn: s.phase === "play" ? s.turn : null,
    answered: s.phase === "lay" ? s.order.filter((id) => !late.includes(id)) : [],
    toLay: game.toLay(s),
    forced: game.forcedOf(s),
    prompt: promptFor(s, me),
    players: playersOf(s),
    starter: s.starter,
    count: game.countNow(s),
    pile: s.pile,
    before: s.before,
    crib: { owner: s.dealer, count: s.crib.length, cards: open && s.crib.length ? lowFirst(s.crib) : null },
    gain: s.gain,
    show: showOf(s),
    summary: summaryOf(s),
    won: wonOf(s),
    news: s.news,
    ...(me && s.hands[me] ? { mine: mineOf(s, me) } : {}),
  };
}
