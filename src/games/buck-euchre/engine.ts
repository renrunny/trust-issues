/**
 * Buck Euchre: the hand as it is dealt, stayed in or dropped, played and scored.
 *
 * Everything that changes the state is here. Which moves are allowed is in
 * rules.ts, what a finished hand is worth in scoring.ts, what a screen may see
 * of it all in view.ts, and what a computer player makes of that in bot.ts.
 */

import { cardName, dealSome, shuffled, suitOf, without, SUIT_NAMES, type Card, type Suit } from "@/cards/cards";
import { follow, fromSeat, ledSuit, nextSeat, winning, type Play } from "@/cards/tricks";
import { by, cap, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { fullName, HAND_SIZE, packFor, suitWith, trickRules } from "./cards";
import { ALONE, changeFor, listed, scored, scoreLine, type HandRecord } from "./scoring";

/** The cards go round and trumps are turned up. */
const DEAL_SECONDS = 2.5;
/** The same with a club: there is a shout to be read, and nothing to decide after it. */
const DIRTY_SECONDS = 3.5;
/** Who is in and who is out is turned over, all together. */
const REVEAL_SECONDS = 3.6;
/** Only one person is in, and the hand is over before it began. */
const ALONE_SECONDS = 4;
/** The dealer has taken the turned-up card, or left it. */
const SWAPPED_SECONDS = 1.8;
/** A last card, before it plays itself. The ones after it follow more quickly. */
const FORCED_SECONDS = 1.2;
const FORCED_ON_SECONDS = 0.8;
/** A finished trick stays on the table. */
const TRICK_SECONDS = 2.8;
/** The last one, if it leaves somebody with nothing: first the cards, then whoever is thrown off the bull. */
const BUCKED_SECONDS = 4.8;
/** The hand is added up. */
const SCORE_SECONDS = 7;

/** What everybody starts with, if the host has no other wish. The more people share the five tricks, the slower it goes down. */
export const usualStart = (players: number): number => (players === 2 ? 21 : players === 3 ? 15 : players <= 5 ? 10 : 7);

/**
 * The most hands in a match, in which everybody deals equally often. With many
 * at the table people are bucked faster than they take tricks, and without an
 * end they would be playing until the bar closes. Then the lowest wins.
 */
export function mostHands(from: number, players: number): number {
  const small = players <= 5;
  const rounds = from > 15 ? (small ? 4 : 3) : from > 10 ? (small ? 3 : 2) : small ? 2 : 1;
  // Two people have dealt twice before anything has happened.
  return players * (players === 2 ? rounds * 2 : rounds);
}

/** One trick that has been swept up. */
export interface Trick {
  /** In the order the cards were played. */
  plays: Play[];
  winner: PlayerId;
}

export interface State extends Talk {
  phase: "deal" | "choose" | "reveal" | "alone" | "swap" | "swapped" | "play" | "trick" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** What everybody starts the match with. */
  from: number;
  /** The match ends after this many hands at the latest, and then the lowest wins. */
  most: number;
  /** House rule: nobody may drop out when a club is turned up. */
  dirtyClubs: boolean;
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is to swap or to play. After a trick: who took it. In the other phases it means nothing. */
  turn: PlayerId;
  /** Turned up after the deal. Its suit is trumps. */
  upcard: Card;
  /** Not dealt this hand. Nobody ever sees these. */
  stock: Card[];
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Card[]>;
  /** True for in, false for out. Only those who have decided are in here. Secret until everybody has. */
  choices: Record<PlayerId, boolean>;
  /** Who is playing this hand, in seat order. Empty until that has been turned over. */
  in: PlayerId[];
  /** The card the dealer put away for the turned-up one, or null. Secret, except to the dealer. */
  buried: Card | null;
  /** Everybody, also those who are out. */
  taken: Record<PlayerId, number>;
  /** On the table now. */
  trick: Play[];
  /** Swept up earlier in this hand. */
  tricks: Trick[];
  /** Every finished hand of the match. */
  sheet: HandRecord[];
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

export const trumpsOf = (s: State): Suit => suitOf(s.upcard);

/** A club is turned up, and by the house rule nobody may drop out. */
export const isDirty = (s: State): boolean => s.dirtyClubs && trumpsOf(s) === "C";

/** Everybody from the dealer's left, the dealer last: whoever is the first of them to stay in leads. */
export const fromLeft = (s: State): PlayerId[] => fromSeat(s.order, nextSeat(s.order, s.dealer));

/** Who leads the first trick, once it is known who is in. */
export const leaderOf = (s: State): PlayerId | null => fromLeft(s).find((id) => s.in.includes(id)) ?? null;

/** The game is waiting for one player, whose turn it is. */
export const asksOne = (s: State): boolean => s.phase === "swap" || s.phase === "play";

/** Who has yet to say in or out. */
export const undecided = (s: State): PlayerId[] => (s.phase === "choose" ? s.order.filter((id) => s.choices[id] === undefined) : []);

/** The next player to the left who is in. */
function nextIn(s: State, from: PlayerId): PlayerId {
  let id = nextSeat(s.order, from);
  while (!s.in.includes(id)) id = nextSeat(s.order, id);
  return id;
}

/** The cards that whoever's turn it is may play. */
export const openCards = (s: State): Card[] => follow(s.hands[s.turn], s.trick, trickRules(trumpsOf(s)));

/** The suit to follow, or null for whoever leads. The other jack of the trump colour asks for trumps. */
export const ledIn = (s: State): Suit | null => ledSuit(s.trick, trickRules(trumpsOf(s)));

/** Whose card is winning the trick on the table, or null if there is none. */
export const winnerIn = (s: State): PlayerId | null => winning(s.trick, trickRules(trumpsOf(s)))?.seat ?? null;

/**
 * True if there is nothing to decide and everybody can see that: the last card
 * of a hand. A player with a single heart has no choice either, but playing it
 * for them would tell the table that it was their only one.
 */
export const isForced = (s: State): boolean => s.phase === "play" && s.hands[s.turn].length === 1;

/** What everybody has left, the finished hands taken off. First to nothing wins. */
export function scoresOf(s: State): Record<PlayerId, number> {
  return Object.fromEntries(s.order.map((id) => [id, s.sheet.reduce((sum, hand) => sum + hand.change[id], s.from)]));
}

/** Tricks nobody has taken yet, the one on the table included. None are played for if only one person is in. */
export const tricksLeft = (s: State): number => (s.in.length === 1 ? 0 : s.order.reduce((n, id) => n - s.taken[id], HAND_SIZE));

/** The hand is on the score sheet already, so what it did to the points must not be counted twice. */
export const isWritten = (s: State): boolean => s.phase === "alone" || s.phase === "score" || s.phase === "over";

/**
 * What stands under everybody's name: every trick comes off the moment it is
 * taken, and the five go on when there are no more tricks to be had.
 */
export function runningScores(s: State): Record<PlayerId, number> {
  const scores = scoresOf(s);
  if (isWritten(s)) return scores;
  const done = !tricksLeft(s);
  return Object.fromEntries(s.order.map((id) => [id, scores[id] + (s.taken[id] || (done && s.in.includes(id)) ? changeFor(s.taken[id]) : 0)]));
}

/** Who has the fewest points left: one player, or several. */
export function lowest(s: State): PlayerId[] {
  const scores = scoresOf(s);
  const best = Math.min(...Object.values(scores));
  return s.order.filter((id) => scores[id] === best);
}

/** Somebody has nothing left, or it has gone on for long enough. Asked after a hand has been added up. */
export const isFinished = (s: State): boolean => s.handNo >= s.most || Object.values(scoresOf(s)).some((n) => n <= 0);

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, table: Table): State {
  const from = Number(table.options.start) || usualStart(order.length);
  const s: State = {
    phase: "deal",
    order,
    from,
    most: mostHands(from, order.length),
    dirtyClubs: table.options.dirty === true,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    upcard: "",
    stock: [],
    hands: {},
    choices: {},
    in: [],
    buried: null,
    taken: {},
    trick: [],
    tricks: [],
    sheet: [],
    news: [],
  };
  return deal(s, table);
}

/** Moves on to a new moment. */
function enter(s: State, phase: State["phase"], seconds: number, table: Table): State {
  s.phase = phase;
  s.beat++;
  table.timer(seconds);
  return s;
}

function deal(s: State, table: Table): State {
  const { hands, stock } = dealSome(shuffled(packFor(s.order.length), table.rng), s.order.length, HAND_SIZE);
  s.upcard = stock.pop()!;
  s.stock = stock;
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, hands[i]]));
  s.choices = {};
  s.in = [];
  s.buried = null;
  s.taken = Object.fromEntries(s.order.map((id) => [id, 0]));
  s.trick = [];
  s.tricks = [];
  s.turn = s.dealer;
  const dirty = isDirty(s);
  const what = dirty ? "Dirty clubs! All are in." : `${cap(SUIT_NAMES[trumpsOf(s)])} are trumps.`;
  tell(s, `${by(s.dealer)} deals and turns up the ${cardName(s.upcard)}. ${what}`, { sound: dirty ? "big" : "shuffle", who: s.dealer });
  return enter(s, "deal", dirty ? DIRTY_SECONDS : DEAL_SECONDS, table);
}

/** The deal has been watched. Everybody decides, unless a club has decided for them. */
export function afterDeal(s: State, table: Table): State {
  if (isDirty(s)) {
    s.in = [...s.order];
    return askDealer(s, table);
  }
  s.phase = "choose";
  s.beat++;
  turnClock(table);
  return s;
}

/* ------------------------------------------------------------------ */
/* In or out                                                           */
/* ------------------------------------------------------------------ */

/**
 * `who` stays in or drops out. They may think again for as long as somebody
 * else is still thinking, and nobody hears a word until the last one has
 * answered.
 */
export function choose(s: State, who: PlayerId, stay: boolean, table: Table): State {
  s.choices[who] = stay;
  if (undecided(s).length) return s;

  s.in = s.order.filter((id) => s.choices[id]);
  const nobody = !s.in.length;
  if (nobody) s.in = [s.dealer];
  if (s.in.length > 1) {
    tell(s, inLine(s), { sound: "reveal" });
    return enter(s, "reveal", REVEAL_SECONDS, table);
  }
  const [one] = s.in;
  const line = nobody ? `Nobody dares, so the dealer has to: ${by(one)} takes ${ALONE} off.` : `Only ${by(one)} stays in, and takes ${ALONE} off.`;
  writeDown(s);
  tell(s, line, { sound: "good", who: one });
  return enter(s, "alone", ALONE_SECONDS, table);
}

function inLine(s: State): string {
  const out = s.order.length - s.in.length;
  // Up to five people can still get a trick each.
  if (!out) return s.order.length === 2 ? "You're both in." : `All ${s.order.length} are in${s.order.length > HAND_SIZE ? ", for five tricks. Somebody will be sorry" : ""}.`;
  return s.in.length > 3 ? `${s.in.length} are in, ${out} ${out === 1 ? "is" : "are"} out.` : `${listed(s.in)} are in.`;
}

/** It is known who is in. A dealer among them may take the turned-up card first. */
export function askDealer(s: State, table: Table): State {
  if (!s.in.includes(s.dealer)) return ask(s, leaderOf(s)!, table);
  s.phase = "swap";
  s.turn = s.dealer;
  s.beat++;
  turnClock(table);
  return s;
}

/** The dealer takes the turned-up card and puts `card` away, which has been checked. Null: they leave it. */
export function swap(s: State, card: Card | null, table: Table): State {
  const who = s.dealer;
  if (card) {
    s.hands[who] = [...without(s.hands[who], [card]), s.upcard];
    s.buried = card;
    tell(s, `${by(who)} takes the ${cardName(s.upcard)} and puts another card away.`, { sound: "draw", who });
  } else {
    tell(s, `${by(who)} leaves the ${cardName(s.upcard)} where it is.`, { sound: "knock", who });
  }
  return enter(s, "swapped", SWAPPED_SECONDS, table);
}

/** Everybody has seen what the dealer did. The first card is led. */
export const openPlay = (s: State, table: Table): State => ask(s, leaderOf(s)!, table);

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** Turns to the next player, and gives them a clock if there is one. */
function ask(s: State, who: PlayerId, table: Table): State {
  s.phase = "play";
  s.turn = who;
  s.beat++;
  if (isForced(s)) table.timer(s.trick.length ? FORCED_ON_SECONDS : FORCED_SECONDS);
  else turnClock(table);
  return s;
}

function playLine(s: State, card: Card): string {
  const who = by(s.turn);
  const trumps = trumpsOf(s);
  const name = fullName(card, trumps);
  const led = ledIn(s);
  if (!led) return `${who} leads the ${name}.`;
  // A trump under somebody else's trump beats nothing, so it is only a card.
  const play = { seat: s.turn, card };
  const trumping = led !== trumps && suitWith(card, trumps) === trumps && winning([...s.trick, play], trickRules(trumps)) === play;
  return trumping ? `${who} trumps it with the ${name}.` : `${who} plays the ${name}.`;
}

/** Whoever's turn it is plays `card`, which has been checked. */
export function playCard(s: State, card: Card, table: Table): State {
  const who = s.turn;
  tell(s, playLine(s, card), { sound: "card", who });
  s.hands[who] = without(s.hands[who], [card]);
  s.trick.push({ seat: who, card });
  if (s.trick.length < s.in.length) return ask(s, nextIn(s, who), table);

  const winner = winnerIn(s)!;
  s.taken[winner]++;
  s.turn = winner;
  tellTrick(s, winner);
  return enter(s, "trick", !tricksLeft(s) && emptyHanded(s).length ? BUCKED_SECONDS : TRICK_SECONDS, table);
}

/** Who is in and has yet to take a trick. */
export const emptyHanded = (s: State): PlayerId[] => s.in.filter((id) => !s.taken[id]);

function tellTrick(s: State, winner: PlayerId): void {
  const n = s.taken[winner];
  const takes = `${by(winner)} takes the trick`;
  const left = s.hands[winner].length;
  const none = emptyHanded(s);
  // The scores say the rest after the last trick, and better.
  if (left === 1 && none.length) tell(s, `${takes}. One to go, and ${none.length > 2 ? `${none.length} people have` : `${listed(none)} ${none.length > 1 ? "have" : "has"}`} nothing yet.`, { sound: "bad", who: winner });
  else if (n === 1) tell(s, `${takes}, and is safe.`, { sound: "good", who: winner });
  else tell(s, `${takes}. That makes ${n}.`, { who: winner });
}

/** The finished trick is swept up. Its winner leads the next one, if there is one. */
export function sweep(s: State, table: Table): State {
  const winner = s.turn;
  s.tricks.push({ plays: s.trick, winner });
  s.trick = [];
  if (s.hands[winner].length) return ask(s, winner, table);
  writeDown(s);
  const hand = s.sheet.at(-1)!;
  tell(s, scoreLine(hand), { sound: hand.in.some((id) => !hand.taken[id]) ? "bad" : "reveal" });
  return enter(s, "score", SCORE_SECONDS, table);
}

/* ------------------------------------------------------------------ */
/* Adding up                                                           */
/* ------------------------------------------------------------------ */

/** The hand goes on the score sheet. */
function writeDown(s: State): void {
  s.sheet.push(scored({ trumps: trumpsOf(s), dealer: s.dealer, in: [...s.in], dirty: isDirty(s), taken: { ...s.taken } }));
}

/** Somebody was in alone. The next hand comes at once, but the scores that end a match are shown like any others. */
export const afterAlone = (s: State, table: Table): State => (isFinished(s) ? enter(s, "score", SCORE_SECONDS, table) : nextHand(s, table));

/** The scores have been read. The deal moves one seat on, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (isFinished(s)) {
    s.phase = "over";
    s.beat++;
    const home = s.order.filter((id) => scoresOf(s)[id] <= 0);
    tell(s, home.length ? `${listed(home)} ${home.length > 1 ? "have" : "has"} no points left. That's the match.` : `That was the last hand. ${listed(lowest(s))} ${lowest(s).length > 1 ? "have" : "has"} the fewest points left.`, { sound: "win" });
    return s;
  }
  s.handNo++;
  s.dealer = nextSeat(s.order, s.dealer);
  return deal(s, table);
}
