/** Hearts, as played at this table (docs/TABLES.md). The cards are in engine.ts, the computer player in bot.ts. */

import { z } from "zod";
import { bySuit, cardName, holds, SUIT_NAMES, suitOf, type Card, type Suit } from "@/cards/cards";
import { ledSuit, winning } from "@/cards/tricks";
import { by, cap, placesBy, some, tell, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId } from "@/hub/contract";
import { botMove } from "./bot";
import {
  cardsOf,
  chasing,
  choosePass,
  directionOf,
  handWords,
  JACK,
  lowestClub,
  matchOver,
  names,
  newMatch,
  nextHand,
  openPlay,
  packFor,
  PASS_COUNT,
  PASS_WORDS,
  passFrom,
  passTo,
  playable,
  playCard,
  pointsOf,
  QUEEN,
  sweep,
  takes,
  totalWords,
  whyNot,
  winnerLine,
  worth,
  type Direction,
  type HandResult,
  type State,
} from "./engine";

export type { Direction, State } from "./engine";

export type Move =
  /** The three cards to pass on. Sending it again swaps them, until everybody has passed. */
  | { type: "pass"; cards: Card[] }
  | { type: "play"; card: Card };

/** What everybody can see of one player. */
export interface SeatInfo {
  id: PlayerId;
  /** Cards in their hand. */
  cards: number;
  /** Tricks won this hand. */
  tricks: number;
  /** Points caught so far this hand, before anybody's moon is counted. */
  points: number;
  /** The cards those points came from, sorted, to lay in front of them. */
  caught: Card[];
  /** Total of the finished hands. During "score" this hand is already in it. */
  total: number;
  /** Where that total puts them now: 1 has the fewest points. Ties share a place. */
  place: number;
  /** Has chosen three cards. Only means something while cards are being passed. */
  ready: boolean;
  /** Who their three cards go to this hand. Null when there is no passing. */
  passesTo: PlayerId | null;
}

/** A card on the table. */
export interface Laid {
  seat: PlayerId;
  card: Card;
  /** What it costs whoever takes it: 1 for a heart, 13 for the queen, -10 for the jack if that is on, otherwise 0. */
  points: number;
}

/** One line of the end-of-hand table. */
export interface SummaryRow {
  id: PlayerId;
  /** How many hearts they took. */
  hearts: number;
  queen: boolean;
  /** Took the jack of diamonds. Always false when the option is off. */
  jack: boolean;
  /** What the hand added to their total, with the moon and the jack counted. */
  points: number;
  total: number;
  /** Place after this hand, 1 is best. */
  place: number;
}

export interface Summary {
  hand: number;
  /** Best total first. */
  rows: SummaryRow[];
  /** Who shot the moon, if anybody did. Everybody else got 26. */
  moon: PlayerId | null;
  /** Tricks nobody had to play because every point was already taken. */
  skipped: number;
  /** That was the last hand of the match. */
  last: boolean;
  /** Where the cards go in the next hand. Null after the last one. */
  next: Direction | null;
}

/** The part of the view that only its owner gets. */
export interface Mine {
  /** My cards, sorted for holding. */
  hand: Card[];
  /** What to do now, or what I'm waiting for, in one line. Ids in braces, like the news. */
  ask: string;
  /** Cards I can play right now. Empty when it isn't my turn. */
  playable: Card[];
  /** For every other card on my turn: why it can't be played. */
  blocked: Record<Card, string>;
  /** The only card I can play, if there is just one. Worth picking up for me. Nobody else is told. */
  only: Card | null;
  /** Who my three cards go to, and who gives me theirs. Null when there is no passing. */
  passTo: PlayerId | null;
  passFrom: PlayerId | null;
  /** I have chosen my three cards. They may still be changed until everybody has. */
  ready: boolean;
  /** The three I chose. Still in my hand during "pass", gone after it. */
  gave: Card[];
  /** The three I was given, from "passed" to the end of the hand. */
  got: Card[];
}

export interface View {
  /**
   * pass: everybody picks three cards. passed: a look at the new ones (or, with
   * no passing, at the hand). forced: a card is about to play itself. play:
   * somebody's turn. trick: a full trick lies on the table. score: the points
   * of the hand. over: the match is done.
   */
  phase: State["phase"];
  /** What is going on, in one line for the TV. Ids in braces, like the news. */
  status: string;
  /** What just happened, oldest first. */
  news: News[];
  /** Which hand of the match this is, from 1. */
  hand: number;
  /** How many hands the match has: "hand 2 of 4". Null when nobody can know, because it goes on until somebody reaches `limit`. */
  hands: number | null;
  /** The match ends after the hand in which somebody gets to this many points. Null when the number of hands is fixed. Exactly one of the two is set. */
  limit: number | null;
  /** The jack of diamonds takes ten points off. */
  jack: boolean;
  /** Where the three cards go this hand. "keep" is a hand without passing. */
  direction: Direction;
  /** Everybody, in seat order. */
  seats: SeatInfo[];
  /** Whose card is next, also while it plays itself. Null between tricks. */
  turn: PlayerId | null;
  /** The cards on the table, in the order they were played. */
  trick: Laid[];
  /** The suit to follow. Null while nothing has been led. */
  led: Suit | null;
  /** Who is taking the trick as it stands, or who took it during "trick". */
  winning: PlayerId | null;
  /** Points lying on the table. */
  worth: number;
  /** Which trick this is, from 1, and how many there are in a hand. */
  trickNo: number;
  tricks: number;
  /** Hearts may be led. */
  broken: boolean;
  /** Hearts nobody has caught yet. */
  heartsLeft: number;
  /** Who has caught the queen of spades this hand. Null while she is still about. */
  queenWith: PlayerId | null;
  /** Who has caught the jack of diamonds. Null while it is still about, and always when the option is off. */
  jackWith: PlayerId | null;
  /** Somebody has every point so far, and a good many of them: they may be shooting the moon. */
  chasing: PlayerId | null;
  /** The trick before this one, for whoever looked away. */
  last: { plays: Laid[]; winner: PlayerId; points: number } | null;
  /** Every card swept up this hand. All of them have been seen by everybody. It is what a good memory knows; the computer players use it. */
  played: Card[];
  /** The points of the hand, during "score" and "over". */
  summary: Summary | null;
  /** What each finished hand cost everybody, oldest first, for a score sheet. */
  history: { points: Record<PlayerId, number>; moon: PlayerId | null }[];
  /** Only on the phone of somebody with a seat. */
  mine: Mine | null;
}

/* ------------------------------------------------------------------ */
/* What a screen sees                                                  */
/* ------------------------------------------------------------------ */

function seatInfo(s: State): SeatInfo[] {
  const places = placesBy(s.scores, "low");
  return s.order.map((id) => ({
    id,
    cards: s.hands[id].length,
    tricks: s.taken[id].length / s.order.length,
    points: worth(s.taken[id], s.jack),
    caught: bySuit(s.taken[id].filter((c) => pointsOf(c, s.jack) !== 0)),
    total: s.scores[id],
    place: places.find((p) => p.id === id)!.place,
    ready: !!s.gave[id],
    passesTo: passTo(s, id),
  }));
}

function summaryOf(s: State): Summary | null {
  const result = s.history.at(-1);
  if ((s.phase !== "score" && s.phase !== "over") || !result) return null;
  const last = matchOver(s);
  return {
    hand: s.hand,
    rows: placesBy(s.scores, "low").map(({ id, place }) => ({
      id,
      hearts: s.taken[id].filter((c) => suitOf(c) === "H").length,
      queen: s.taken[id].includes(QUEEN),
      jack: s.jack && s.taken[id].includes(JACK),
      points: result.points[id],
      total: s.scores[id],
      place,
    })),
    moon: result.moon,
    skipped: result.skipped,
    last,
    next: last ? null : directionOf(s.hand + 1, s.order.length),
  };
}

function statusOf(s: State): string {
  const turn = s.turn ? by(s.turn) : "";
  switch (s.phase) {
    case "pass":
      return `Everybody passes three cards ${PASS_WORDS[s.direction]}.`;
    case "passed":
      return s.direction === "keep" ? "No passing this hand." : `Everybody's three cards have gone ${PASS_WORDS[s.direction]}.`;
    case "forced":
      return s.trickNo === 1 ? `${turn} has the ${cardName(lowestClub(s.hands[s.turn!])!)} and has to start with it.` : "One card each, so the last trick plays itself.";
    case "play":
      return s.trick.length ? `${turn} is next.` : `${turn} leads.`;
    case "trick":
      return takes(s.trick, winning(s.trick)!.seat, s.jack);
    case "score": {
      const moon = s.history.at(-1)?.moon;
      return moon ? `${by(moon)} shot the moon. 26 points for everybody else.` : `The points for ${handWords(s)}.`;
    }
    case "over":
      return winnerLine(s);
  }
}

/** What a phone tells its owner to do. */
function askOf(s: State, me: PlayerId): string {
  if (s.phase === "pass") {
    const to = by(passTo(s, me)!);
    return s.gave[me] ? `These three go to ${to}. You can change them until everybody is ready.` : `Pick three cards for ${to}.`;
  }
  if (s.phase === "passed") return s.direction === "keep" ? "No passing this hand." : `${by(passFrom(s, me)!)} gave you these three.`;
  if (s.phase === "forced" && s.trickNo === 1 && s.turn === me) return `You have the ${cardName(lowestClub(s.hands[me])!)}, so it starts the first trick by itself.`;
  if (s.phase === "play" && s.turn === me) return askTurn(s, me);
  if (s.phase === "trick" && winning(s.trick)!.seat === me) return `You take the trick${costs(worth(cardsOf(s.trick), s.jack))}.`;
  if (s.phase === "score") return askScore(s.history.at(-1)!, me);
  return statusOf(s);
}

function askTurn(s: State, me: PlayerId): string {
  const hand = s.hands[me];
  const led = ledSuit(s.trick);
  const free = playable(hand, s).length === hand.length;
  if (!led) return free ? "Your lead. Play anything." : "Your lead. Hearts have to wait.";
  if (hand.some((c) => suitOf(c) === led)) return `Your turn. Follow ${SUIT_NAMES[led]}.`;
  return `You have no ${SUIT_NAMES[led]}. ${free ? "Throw what you like." : "Throw something harmless."}`;
}

/** " and 3 points", ", 9 points off", or nothing at all. */
function costs(points: number): string {
  if (!points) return "";
  return points < 0 ? `, ${some(-points, "point")} off` : ` and ${some(points, "point")}`;
}

function askScore({ points, moon }: HandResult, me: PlayerId): string {
  const mine = points[me];
  // Points off with a moon of one's own can only be the jack.
  if (moon === me) return `You shot the moon. 26 points for everybody else${mine ? `, and ${some(-mine, "point")} off for you` : ""}.`;
  const verdict = mine ? cap(`${some(Math.abs(mine), "point")} ${mine < 0 ? "off " : ""}for you.`) : "Not a single point for you.";
  return moon ? `${by(moon)} shot the moon. ${verdict}` : verdict;
}

function mineOf(s: State, me: PlayerId): Mine {
  const hand = s.hands[me];
  const myTurn = s.phase === "play" && s.turn === me;
  const cards = myTurn ? playable(hand, s) : [];
  return {
    hand,
    ask: askOf(s, me),
    playable: cards,
    blocked: myTurn ? Object.fromEntries(hand.filter((c) => !cards.includes(c)).map((c) => [c, whyNot(c, hand, s)])) : {},
    only: cards.length === 1 ? cards[0] : null,
    passTo: passTo(s, me),
    passFrom: passFrom(s, me),
    ready: !!s.gave[me],
    gave: s.gave[me] ?? [],
    got: s.got[me] ?? [],
  };
}

function viewOf(s: State, me: PlayerId | null): View {
  const lay = (plays: State["trick"]): Laid[] => plays.map((p) => ({ ...p, points: pointsOf(p.card, s.jack) }));
  const caughtBy = (card: Card) => s.order.find((id) => s.taken[id].includes(card)) ?? null;
  const played = Object.values(s.taken).flat();
  return {
    phase: s.phase,
    status: statusOf(s),
    news: s.news,
    hand: s.hand,
    hands: s.lastHand,
    limit: s.limit,
    jack: s.jack,
    direction: s.direction,
    seats: seatInfo(s),
    turn: s.turn,
    trick: lay(s.trick),
    led: ledSuit(s.trick),
    winning: winning(s.trick)?.seat ?? null,
    worth: worth(cardsOf(s.trick), s.jack),
    trickNo: s.trickNo,
    tricks: packFor(s.order.length).length / s.order.length,
    broken: s.broken,
    heartsLeft: 13 - played.filter((c) => suitOf(c) === "H").length,
    queenWith: caughtBy(QUEEN),
    jackWith: s.jack ? caughtBy(JACK) : null,
    chasing: chasing(s.taken),
    last: s.last && { plays: lay(s.last.plays), winner: s.last.winner, points: worth(cardsOf(s.last.plays), s.jack) },
    played: bySuit(played),
    summary: summaryOf(s),
    history: s.history.map(({ points, moon }) => ({ points, moon })),
    mine: me && s.hands[me] ? mineOf(s, me) : null,
  };
}

/* ------------------------------------------------------------------ */
/* The rules, as the hub calls them                                    */
/* ------------------------------------------------------------------ */

const card = z.string().regex(/^[2-9TJQKA][SHCD]$/);

const waiting = (s: State): PlayerId[] => {
  if (s.phase === "pass") return s.order.filter((id) => !s.gave[id]);
  return s.phase === "play" ? [s.turn!] : [];
};

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("pass"), cards: z.array(card).max(13) }),
    z.object({ type: z.literal("play"), card }),
  ]),

  start: (table) => newMatch(table),

  move(s, me, move, table) {
    const hand = s.hands[me];
    if (!hand) return refuse("You don't have a hand in this game.");
    if (s.phase === "pass") {
      if (move.type !== "pass") return refuse("First pick three cards to pass on.");
      if (move.cards.length !== PASS_COUNT) return refuse("Pick exactly three cards.");
      if (!holds(hand, move.cards)) return refuse("You can only pass cards from your own hand.");
      // Changing one's mind is nobody else's business, so only the first choice is news.
      if (!s.gave[me]) tell(s, `${by(me)} has picked three cards.`, { who: me });
      return choosePass(s, me, move.cards, table);
    }
    if (move.type !== "play") return refuse("The passing is done for this hand.");
    if (s.phase === "passed") return refuse("Have a look at your cards first. It starts in a moment.");
    if (s.phase === "trick") return refuse("Wait until the trick has been picked up.");
    if (s.phase === "forced") return refuse("This card plays itself. Wait for your turn.");
    if (s.phase !== "play") return refuse("This hand is over.");
    if (s.turn !== me) return refuse(`It's not your turn yet. ${table.seats.find((x) => x.id === s.turn)?.name ?? "Someone"} is next.`);
    if (!hand.includes(move.card)) return refuse("That card isn't in your hand.");
    if (!playable(hand, s).includes(move.card)) return refuse(whyNot(move.card, hand, s));
    return playCard(s, me, move.card, table);
  },

  timeout(s, table) {
    // Whoever is late gets what the computer would have done in their seat, seeing only what they see.
    const late = waiting(s);
    if (late.length) tell(s, `${names(late)} ${late.length === 1 ? "gets" : "get"} a little help.`);
    for (const id of late) {
      const move = botMove(viewOf(s, id), id, table.rng);
      if (move?.type === "pass") choosePass(s, id, move.cards, table);
      if (move?.type === "play") playCard(s, id, move.card, table);
    }
    if (late.length) return s;
    if (s.phase === "passed") return openPlay(s, table);
    if (s.phase === "forced") return playCard(s, s.turn!, playable(s.hands[s.turn!], s)[0], table);
    if (s.phase === "trick") return sweep(s, table);
    if (s.phase === "score") return nextHand(s, table);
    return s;
  },

  view: (s, me) => viewOf(s, me),

  // Passing is one moment for everybody; after that every card is its own.
  step: (s) => `${s.phase}:${s.moment}`,

  waiting,

  // The totals of the finished hands. What somebody has caught in this one is on the table.
  scores: (s) => s.scores,

  results(s, seats) {
    if (s.phase !== "over") return null;
    const places = placesBy(s.scores, "low");
    return { places, headline: `${winnersOf(places, seats)} ${wins(places)} with ${totalWords(places[0].score ?? 0)}` };
  },

  bot: (view, me, rng) => botMove(view, me, rng),
});
