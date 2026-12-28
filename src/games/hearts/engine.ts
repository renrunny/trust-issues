/**
 * Hearts: the deal, the passing, the tricks and the points.
 *
 * This file knows everybody's cards. What each screen may see of them is
 * decided in rules.ts, and how a computer plays in bot.ts.
 */

import { bySuit, cardName, dealAll, pack, rankValue, shuffled, suitOf, SUIT_NAMES, without, type Card } from "@/cards/cards";
import { follow, ledSuit, nextSeat, winning, type Play } from "@/cards/tricks";
import { by, cap, idsOf, placesBy, some, tell, turnClock, wins, type News } from "@/games/_shared/play";
import type { OptionValue, PlayerId, Table } from "@/hub/contract";

/** How long everybody looks at the cards they were given. */
export const PASSED_SECONDS = 5;
/** How long a card that plays itself waits before it does. */
export const FORCED_SECONDS = 1.2;
/** How long a finished trick lies on the table before it is swept up. */
export const TRICK_SECONDS = 2.2;
/** The same with the queen of spades in it, because the TV makes a scene of that. */
export const QUEEN_SECONDS = 4.4;
/** How long the points of a hand stay up. */
export const SCORE_SECONDS = 9;
/** A moon goes up first, and only then come the points. */
export const MOON_SECONDS = 5;
/**
 * Without a TV everybody has to look down at the right moment, so what there is
 * to see stays a little longer. The points wait for people by themselves: the
 * hub gives anything from seven seconds twice the time, and a button.
 */
const POCKET_SECONDS: Record<number, number> = { [PASSED_SECONDS]: 6.5, [FORCED_SECONDS]: 1.5, [TRICK_SECONDS]: 2.8, [QUEEN_SECONDS]: 5, [SCORE_SECONDS + MOON_SECONDS]: SCORE_SECONDS + 1 };
const stay = (table: Table, seconds: number): void => table.timer(table.pocket ? (POCKET_SECONDS[seconds] ?? seconds) : seconds);
/** Choosing three cards takes longer than choosing one, so the turn clock is stretched for it. */
const PASS_CLOCK = 2;

export const QUEEN: Card = "QS";
export const JACK: Card = "JD";
/** How many cards everybody passes on. */
export const PASS_COUNT = 3;
/** All thirteen hearts and the queen. */
export const MOON = 26;
/** Somebody with this many points and nobody else with any is worth keeping an eye on: the queen and three hearts. */
const CHASE_FROM = 16;
/** Once round the passing with four players: left, right, across, keep. */
const FULL_MATCH = 4;

export type Direction = "left" | "right" | "across" | "keep";

export interface HandResult {
  /** What the hand added to each total. */
  points: Record<PlayerId, number>;
  /** Who shot the moon, if anybody did. */
  moon: PlayerId | null;
  /** Tricks nobody had to play, because every point had been taken. */
  skipped: number;
}

export interface State {
  phase: "pass" | "passed" | "forced" | "play" | "trick" | "score" | "over";
  /** Counts up with every new moment. Old answers stop counting when it moves. */
  moment: number;
  /** Everybody, in seat order. Left is the next one along. */
  order: PlayerId[];
  /** The number of hands in the match. Null when it is points that end it. */
  lastHand: number | null;
  /** The match ends after the hand in which somebody gets to this many points. Null when the number of hands is fixed. */
  limit: number | null;
  /** The jack of diamonds takes ten points off. */
  jack: boolean;
  /** Which hand of the match this is, from 1. */
  hand: number;
  direction: Direction;
  hands: Record<PlayerId, Card[]>;
  /** What everybody has picked to pass on. The cards stay in the hand until all of them have moved. */
  gave: Record<PlayerId, Card[]>;
  /** What everybody was given. */
  got: Record<PlayerId, Card[]>;
  turn: PlayerId | null;
  trick: Play[];
  /** From 1. */
  trickNo: number;
  /** A heart has been thrown on another suit, so hearts may be led. */
  broken: boolean;
  /** Every card each player has won this hand. */
  taken: Record<PlayerId, Card[]>;
  /** The trick before this one. Its cards are counted in `taken`. */
  last: { plays: Play[]; winner: PlayerId } | null;
  /** Totals of the finished hands. */
  scores: Record<PlayerId, number>;
  /** The finished hands, oldest first. */
  history: HandResult[];
  news: News[];
}

/* ------------------------------------------------------------------ */
/* The pack and the points                                             */
/* ------------------------------------------------------------------ */

/** Cards that stay in the box so that everybody gets the same number. */
const LEFT_OUT: Record<number, Card[]> = { 3: ["2D"], 5: ["2D", "2C"], 6: ["2D", "2C", "3D", "3C"], 7: ["2D", "2C", "3D"], 8: ["2D", "2C", "3D", "3C"] };

export function packFor(players: number): Card[] {
  return without(pack(), LEFT_OUT[players] ?? []);
}

export function pointsOf(card: Card, jack: boolean): number {
  if (card === QUEEN) return 13;
  if (card === JACK && jack) return -10;
  return suitOf(card) === "H" ? 1 : 0;
}

export function worth(cards: readonly Card[], jack: boolean): number {
  return cards.reduce((sum, c) => sum + pointsOf(c, jack), 0);
}

/** What each player's cards add to their total at the end of a hand, the moon included. */
export function scoreHand(taken: Readonly<Record<PlayerId, Card[]>>, jack: boolean): { points: Record<PlayerId, number>; moon: PlayerId | null } {
  const moon = Object.keys(taken).find((id) => worth(taken[id], false) === MOON) ?? null;
  const points = Object.fromEntries(
    Object.entries(taken).map(([id, cards]) => {
      if (!moon) return [id, worth(cards, jack)];
      // The jack is no part of the moon: whoever caught it still gets the ten points off.
      const bonus = jack && cards.includes(JACK) ? pointsOf(JACK, jack) : 0;
      return [id, (id === moon ? 0 : MOON) + bonus];
    }),
  );
  return { points, moon };
}

/** Whoever has taken every point so far, once it is enough to look like a plan. */
export function chasing(taken: Readonly<Record<PlayerId, Card[]>>): PlayerId | null {
  const hit = Object.keys(taken).filter((id) => worth(taken[id], false) > 0);
  return hit.length === 1 && worth(taken[hit[0]], false) >= CHASE_FROM ? hit[0] : null;
}

/* ------------------------------------------------------------------ */
/* What may be played                                                  */
/* ------------------------------------------------------------------ */

/** The part of the table that decides what is legal. */
export type Spot = Pick<State, "trick" | "trickNo" | "broken">;

/** The card that starts the first trick, if it is among these. */
export function lowestClub(cards: readonly Card[]): Card | null {
  const clubs = cards.filter((c) => suitOf(c) === "C");
  return clubs.length ? clubs.reduce((low, c) => (rankValue(c) < rankValue(low) ? c : low)) : null;
}

/** The cards in `hand` that may be played now, by somebody whose turn it is. */
export function playable(hand: readonly Card[], { trick, trickNo, broken }: Spot): Card[] {
  if (trick.length) {
    const fits = follow(hand, trick);
    const harmless = fits.filter((c) => pointsOf(c, false) === 0);
    return trickNo === 1 && harmless.length ? harmless : fits;
  }
  const opening = trickNo === 1 ? lowestClub(hand) : null;
  if (opening) return [opening];
  const others = hand.filter((c) => suitOf(c) !== "H");
  return broken || !others.length ? [...hand] : others;
}

/** Why a card can't be played now, for its owner to read. Only for cards that playable() leaves out. */
export function whyNot(card: Card, hand: readonly Card[], { trick }: Pick<Spot, "trick">): string {
  const led = ledSuit(trick);
  if (led && suitOf(card) !== led && hand.some((c) => suitOf(c) === led)) return `You have to follow ${SUIT_NAMES[led]}.`;
  if (led) return card === QUEEN ? "The queen of spades has to wait for the second trick." : "No hearts on the first trick. Throw something else.";
  return "You can't lead a heart until somebody has thrown one away.";
}

/**
 * A move that everybody at the table knows is the only one: the opening club,
 * and the last trick. A hand with one card that fits is a different matter.
 * Playing it by itself would tell the table that there is no other, so that
 * player still gets their turn, and only their phone says that it is forced.
 */
function plainlyForced(s: State): boolean {
  return (s.trickNo === 1 && !s.trick.length) || s.hands[s.turn!].length === 1;
}

/* ------------------------------------------------------------------ */
/* A hand, from the deal to the points                                 */
/* ------------------------------------------------------------------ */

const perPlayer = <T>(s: Pick<State, "order">, value: (id: PlayerId) => T): Record<PlayerId, T> => Object.fromEntries(s.order.map((id) => [id, value(id)]));

export function directionOf(hand: number, players: number): Direction {
  const cycle: Direction[] = players === 4 ? ["left", "right", "across", "keep"] : ["left", "right", "keep"];
  return cycle[(hand - 1) % cycle.length];
}

/** Who gets this player's three cards. Null when nothing is passed. */
export function passTo(s: Pick<State, "order" | "direction">, id: PlayerId): PlayerId | null {
  const step = { left: 1, right: -1, across: 2, keep: 0 }[s.direction];
  return step ? nextSeat(s.order, id, step) : null;
}

/** Who this player's new cards come from. */
export function passFrom(s: Pick<State, "order" | "direction">, id: PlayerId): PlayerId | null {
  return s.order.find((other) => passTo(s, other) === id) ?? null;
}

/** The host chooses a number of hands, or the points that end the match. */
function matchLength(choice: OptionValue): Pick<State, "lastHand" | "limit"> {
  if (choice === "four") return { lastHand: FULL_MATCH, limit: null };
  if (choice === 1) return { lastHand: 1, limit: null };
  return { lastHand: null, limit: Number(choice) };
}

export function newMatch(table: Table): State {
  const order = idsOf(table);
  const s: State = {
    phase: "pass",
    moment: 0,
    order,
    ...matchLength(table.options.limit),
    jack: table.options.jack === true,
    hand: 0,
    direction: "left",
    hands: {},
    gave: {},
    got: {},
    turn: null,
    trick: [],
    trickNo: 1,
    broken: false,
    taken: {},
    last: null,
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    history: [],
    news: [],
  };
  return deal(s, table);
}

export const PASS_WORDS: Record<Direction, string> = { left: "to the left", right: "to the right", across: "across the table", keep: "nowhere" };
/** On phones alone people are drawn side by side, and there the next one along is on the right. So it goes by seats. */
export const SEAT_WORDS: Record<Direction, string> = { left: "one seat along", right: "one seat back", across: "two seats along", keep: "nowhere" };

function deal(s: State, table: Table): State {
  s.hand++;
  s.moment++;
  s.direction = directionOf(s.hand, s.order.length);
  const hands = dealAll(shuffled(packFor(s.order.length), table.rng), s.order.length);
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, bySuit(hands[i])]));
  s.gave = {};
  s.got = {};
  s.taken = perPlayer(s, () => []);
  s.trick = [];
  s.trickNo = 1;
  s.broken = false;
  s.last = null;
  s.turn = null;
  // Nothing else on a phone says which hand this is.
  const count = table.pocket && s.lastHand !== 1 ? cap(handWords(s)) : null;
  if (s.hand > 1 && s.hand === s.lastHand) tell(s, "This is the last hand. Fewest points at the end of it wins.");
  if (s.direction === "keep") {
    tell(s, count ? `${count}. No passing this time.` : "No passing this hand. What you have is what you play.", { sound: "shuffle" });
    s.phase = "passed";
    stay(table, PASSED_SECONDS);
  } else {
    tell(s, table.pocket ? `${count ?? "New cards"}. Everybody passes three cards ${SEAT_WORDS[s.direction]}.` : `New cards. Three of them go ${PASS_WORDS[s.direction]}.`, { sound: "shuffle" });
    s.phase = "pass";
    turnClock(table, PASS_CLOCK);
  }
  return s;
}

/** Puts three cards ready, or swaps them for others. They all move together once the last player is in. */
export function choosePass(s: State, me: PlayerId, cards: readonly Card[], table: Table): State {
  s.gave[me] = bySuit(cards);
  return s.order.every((id) => s.gave[id]) ? exchange(s, table) : s;
}

function exchange(s: State, table: Table): State {
  s.got = perPlayer(s, (id) => s.gave[passFrom(s, id)!]);
  s.hands = perPlayer(s, (id) => bySuit([...without(s.hands[id], s.gave[id]), ...s.got[id]]));
  s.phase = "passed";
  s.moment++;
  tell(s, `Everybody's three cards have gone ${(table.pocket ? SEAT_WORDS : PASS_WORDS)[s.direction]}.`, { sound: "draw" });
  stay(table, PASSED_SECONDS);
  return s;
}

/** Everybody has seen their cards: the lowest club begins. */
export function openPlay(s: State, table: Table): State {
  const opening = lowestClub(packFor(s.order.length))!;
  return giveTurn(s, s.order.find((id) => s.hands[id].includes(opening))!, table);
}

function giveTurn(s: State, id: PlayerId, table: Table): State {
  s.turn = id;
  s.moment++;
  if (plainlyForced(s)) {
    s.phase = "forced";
    stay(table, FORCED_SECONDS);
  } else {
    s.phase = "play";
    turnClock(table);
  }
  return s;
}

/** Lays a card. Whether it is legal has been checked. */
export function playCard(s: State, me: PlayerId, card: Card, table: Table): State {
  const led = ledSuit(s.trick);
  const thrown = led !== null && suitOf(card) !== led;
  const opens = thrown && !s.broken && suitOf(card) === "H";
  s.hands[me] = without(s.hands[me], [card]);
  s.trick.push({ seat: me, card });
  if (opens) s.broken = true;
  const opening = !led && s.trickNo === 1;
  // A card of another suit can't win, however high it is. Its verb says so.
  const verb = opening ? "has to start with" : !led ? "leads" : !thrown ? "plays" : pointsOf(card, s.jack) ? "throws in" : "throws away";
  const after = opens ? ". Hearts are open now" : "";
  tell(s, `${by(me)} ${verb} the ${cardName(card)}${after}.`, { sound: card === QUEEN ? "big" : opens ? "knock" : "card", who: me });
  if (s.trick.length < s.order.length) return giveTurn(s, nextSeat(s.order, me), table);

  const winner = winning(s.trick)!.seat;
  s.phase = "trick";
  s.turn = null;
  s.moment++;
  const points = worth(cardsOf(s.trick), s.jack);
  tell(s, takes(s.trick, winner, s.jack), { who: winner, ...(points > 0 ? { sound: "bad" } : points < 0 ? { sound: "good" } : {}) });
  stay(table, cardsOf(s.trick).includes(QUEEN) ? QUEEN_SECONDS : TRICK_SECONDS);
  return s;
}

export const cardsOf = (plays: readonly Play[]): Card[] => plays.map((p) => p.card);

/** "{p2} takes the trick and 3 points." */
export function takes(plays: readonly Play[], winner: PlayerId, jack: boolean): string {
  const cards = cardsOf(plays);
  const points = worth(cards, jack);
  // With both in one trick the points would look wrong without the jack.
  const both = jack && cards.includes(JACK) ? " and the jack of diamonds" : "";
  if (cards.includes(QUEEN)) return `${by(winner)} gets the queen of spades${both}: ${some(points, "point")}.`;
  if (points < 0) return `${by(winner)} catches the jack of diamonds: ${some(-points, "point")} off.`;
  return points ? `${by(winner)} takes the trick and ${some(points, "point")}.` : `${by(winner)} takes the trick.`;
}

/** The winner picks up the trick, and leads the next one if there is anything left to play for. */
export function sweep(s: State, table: Table): State {
  const winner = winning(s.trick)!.seat;
  const before = chasing(s.taken);
  s.taken[winner].push(...cardsOf(s.trick));
  s.last = { plays: s.trick, winner };
  s.trick = [];
  const after = chasing(s.taken);
  // Also in the last trick, where it hurts the most.
  if (before && !after) tell(s, `${by(winner)} spoils the moon for ${by(before)}.`, { sound: "knock", who: winner });
  const left = s.hands[winner].length;
  if (!left || !anyPointsLeft(s)) return finishHand(s, left, table);

  if (after && !before) tell(s, `${by(after)} has every point so far. It might even be on purpose.`, { who: after });
  if (left === 1) tell(s, "One card each, so the last trick plays itself.");
  s.trickNo++;
  return giveTurn(s, winner, table);
}

function anyPointsLeft(s: State): boolean {
  return Object.values(s.hands).some((hand) => hand.some((c) => pointsOf(c, s.jack) !== 0));
}

function finishHand(s: State, skipped: number, table: Table): State {
  const { points, moon } = scoreHand(s.taken, s.jack);
  for (const id of s.order) s.scores[id] += points[id];
  s.history.push({ points, moon, skipped });
  if (skipped) tell(s, `Every point is taken, so nobody has to play the last ${skipped === 1 ? "trick" : `${skipped} tricks`}.`);
  tell(s, `${cap(handWords(s))} is over.`, { sound: "reveal" });
  if (moon) tell(s, `${by(moon)} shoots the moon! 26 points for everybody else.`, { sound: "big", who: moon });
  if (s.limit !== null && matchOver(s)) tell(s, limitLine(s, s.limit));
  s.phase = "score";
  s.turn = null;
  s.moment++;
  stay(table, SCORE_SECONDS + (moon ? MOON_SECONDS : 0));
  return s;
}

/** Asked after a hand: that was the last one, or somebody has reached the limit in it. */
export function matchOver({ hand, lastHand, limit, scores }: Pick<State, "hand" | "lastHand" | "limit" | "scores">): boolean {
  return limit === null ? hand === lastHand : Object.values(scores).some((n) => n >= limit);
}

/** "hand 2 of 4", "hand 2" when nobody can know how many there will be, and "the hand" when there is only one. */
export function handWords({ hand, lastHand }: Pick<State, "hand" | "lastHand">): string {
  if (lastHand === 1) return "the hand";
  return lastHand ? `hand ${hand} of ${lastHand}` : `hand ${hand}`;
}

/** "{p2}", "{p2} and {p4}", "{p1}, {p2} and {p4}" */
export function names(ids: readonly PlayerId[]): string {
  const all = ids.map(by);
  return all.length === 1 ? all[0] : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
}

/** Why there is no other hand: "{p2} has reached 50 points, so that was the last hand." */
function limitLine(s: State, limit: number): string {
  const there = s.order.filter((id) => s.scores[id] >= limit);
  return `${names(there)} ${there.length === 1 ? "has" : "have"} reached ${limit} points, so that was the last hand.`;
}

/** The points have been read: another hand, or the end. */
export function nextHand(s: State, table: Table): State {
  if (!matchOver(s)) return deal(s, table);
  s.phase = "over";
  s.moment++;
  tell(s, winnerLine(s), { sound: "win" });
  return s;
}

/** "12 points", or "minus 3 points" for a lucky evening with the jack. */
export const totalWords = (n: number): string => (n < 0 ? `minus ${some(-n, "point")}` : some(n, "point"));

/** "{p1} wins with 12 points." */
export function winnerLine(s: Pick<State, "scores">): string {
  const places = placesBy(s.scores, "low");
  const best = places.filter((p) => p.place === 1).map((p) => p.id);
  return `${names(best)} ${wins(places)} with ${totalWords(s.scores[best[0]])}.`;
}
