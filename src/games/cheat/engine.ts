/**
 * Cheat: what happens on the table. Dealing, putting cards down, calling, and
 * who ends up with the pile. Who may see what is decided in view.ts.
 */

import { dealAll, pack, rankName, rankOf, shuffled, without, type Card, type Rank } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, cap, firstDealer, idsOf, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";

/** How long the others have to say whether they believe it. This clock always runs, whatever the host chose for turns. */
export const WINDOW_SECONDS = 8;
/** On phones alone, where people are talking and the phone may be lying between the glasses. It closes as soon as everybody has answered anyway. */
export const POCKET_WINDOW_SECONDS = 12;
/** Turning the cards over, and a moment to enjoy it. */
export const REVEAL_SECONDS = 6;
/** Who won the hand, who holds what, and who has been lying all along. */
export const SUMMARY_SECONDS = 11;
/** A hand that drags on ends after this many rounds of the table, and the fewest cards wins. With four people that is about eight minutes. */
export const ROUNDS = 10;
/** The screens count the rounds down once there are only this many left. */
const COUNTDOWN_FROM = 3;
/** From this many players on, one pack is spread too thin. */
const TWO_PACKS_FROM = 6;

/** The ranks in the order they are called: aces first, kings last, and round again. */
export const CALLED: readonly Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];

/** Cards somebody put down in one go, and what they had to say they were. */
export interface Put {
  who: PlayerId;
  rank: Rank;
  cards: Card[];
}

/** What somebody says to a claim. */
export type Answer = "believe" | "cheat";

/** What somebody got up to in one hand. */
export interface Deeds {
  /** Times they put down something other than what they said. Secret until the hand is over; everybody saw the rest happen. */
  lies: number;
  /** Times somebody had their cards turned over. */
  doubted: number;
  /** Times that caught them lying. */
  caught: number;
  /** Times they called. */
  calls: number;
  /** Times they were right to. */
  right: number;
}

export interface State extends Talk {
  phase: "play" | "window" | "reveal" | "summary" | "over";
  /** Which hand of the match this is, from 1. */
  hand: number;
  hands: number;
  packs: 1 | 2;
  /** Everyone, in seat order. */
  order: PlayerId[];
  dealer: PlayerId;
  /** Counts the turns of this hand, from 1. The rank follows from it. */
  turn: number;
  /** Whose turn it is, and until the next turn starts, whose cards lie on top. */
  current: PlayerId;
  /** What everybody holds. Secret. */
  holding: Record<PlayerId, Card[]>;
  /** The face-down pile, oldest first. Secret. */
  pile: Put[];
  /** Who has said what about the cards just put down. What they said is secret until the window closes. */
  answers: Record<PlayerId, Answer>;
  /** Everybody who called, while the cards are being turned over. The one nearest after the player comes first. */
  callers: PlayerId[];
  /** The cards somebody picked up last, until they play again. Secret. */
  fresh: Record<PlayerId, Card[]>;
  deeds: Record<PlayerId, Deeds>;
  /** Points of the match: one for every player you beat in a hand. */
  points: Record<PlayerId, number>;
  /** Cards left over in all hands together. Settles a tie on points. */
  left: Record<PlayerId, number>;
  /** The last cards of whoever got rid of all theirs, and whether anybody called them. Stays null in a hand that ran out of rounds. */
  out: { put: Put; called: boolean } | null;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];

/** "queen", "queens", "sixes" */
export function rankWord(rank: Rank, n = 1): string {
  const name = rankName(rank);
  return n === 1 ? name : name === "six" ? "sixes" : `${name}s`;
}

/** "a queen", "an eight" */
export function aRank(rank: Rank): string {
  const name = rankName(rank);
  return `${/^[ae]/.test(name) ? "an" : "a"} ${name}`;
}

/** 1 to 8 in letters, because that is how a claim is spoken. */
export const inWords = (n: number): string => NUMBERS[n] ?? String(n);

/** "two queens" */
export const claimWords = (rank: Rank, n: number): string => `${inWords(n)} ${rankWord(rank, n)}`;

/** "the whole pile, 14 cards" */
export const pileWords = (n: number): string => (n === 1 ? "that one card" : `the whole pile, ${n} cards`);

/** "{p2}, {p3} and {p4}" */
export const byAll = (ids: readonly PlayerId[]): string => (ids.length < 2 ? ids.map(by).join() : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`);

/** What the cards turned out to be: "That is a seven, not a queen.", "They really are queens." */
export function verdictWords({ rank, cards }: Put): string {
  const wrong = wrongOnes({ rank, cards });
  const right = cards.length - wrong.length;
  if (cards.length === 1) return right ? `It really is ${aRank(rank)}.` : `That is ${aRank(rankOf(cards[0]))}, not ${aRank(rank)}.`;
  if (!wrong.length) return `They really are ${rankWord(rank, 2)}.`;
  if (!right) return `There isn't a single ${rankWord(rank)} among them.`;
  return right === 1 ? `Only one of those is ${aRank(rank)}.` : `Only ${inWords(right)} of those are ${rankWord(rank, 2)}.`;
}

/* ------------------------------------------------------------------ */
/* Looking at the table                                                */
/* ------------------------------------------------------------------ */

/** The rank that belongs to a turn. */
export const rankAt = (turn: number): Rank => CALLED[(turn - 1) % CALLED.length];

/** The most cards that may go down at once: as many as there are of one rank. */
export const mostOf = (s: Pick<State, "packs">): number => 4 * s.packs;

/** The cards that are not what was said about them. */
export const wrongOnes = (put: Pick<Put, "rank" | "cards">): Card[] => put.cards.filter((c) => rankOf(c) !== put.rank);

export const isHonest = (put: Put): boolean => !wrongOnes(put).length;

export const pileSize = (s: Pick<State, "pile">): number => s.pile.reduce((n, p) => n + p.cards.length, 0);

/** Everybody but the one whose cards they are, going round the table from there. */
export const others = (s: Pick<State, "order" | "current">): PlayerId[] => fromSeat(s.order, s.current).slice(1);

/** Everybody who hasn't said yet whether they believe it. */
export const stillToAnswer = (s: Pick<State, "order" | "current" | "answers">): PlayerId[] => others(s).filter((id) => !s.answers[id]);

/**
 * Who takes how many cards once they have been turned over: the liar all of
 * them, or else everybody who called as fair a share as possible. The odd cards
 * go to those nearest after the player, and a very small pile may not get as
 * far as the last of them.
 */
export function sharesOf(s: Pick<State, "pile" | "callers">): { who: PlayerId; cards: number }[] {
  const put = s.pile.at(-1)!;
  const size = pileSize(s);
  const takers = isHonest(put) ? s.callers.slice(0, size) : [put.who];
  return takers.map((who, i) => ({ who, cards: Math.ceil((size - i) / takers.length) }));
}

/** The last turn a hand can have. */
export const lastTurn = (s: Pick<State, "order">): number => ROUNDS * s.order.length;

/** How many rounds are left, the one being played included, or null as long as nobody needs to know. */
export function countdown(s: Pick<State, "order" | "turn">): number | null {
  const left = Math.ceil((lastTurn(s) - s.turn + 1) / s.order.length);
  return left <= COUNTDOWN_FROM ? left : null;
}

/** "Two rounds left", "Last round" */
export const countdownWords = (rounds: number): string => (rounds === 1 ? "Last round" : `${cap(inWords(rounds))} rounds left`);

/** Whoever holds the fewest cards: the one who is out, or several if the rounds ran out and they are level. */
export function fewest(s: Pick<State, "order" | "holding">): PlayerId[] {
  const least = Math.min(...s.order.map((id) => s.holding[id].length));
  return s.order.filter((id) => s.holding[id].length === least);
}

/* ------------------------------------------------------------------ */
/* A hand, from the deal to the last card                              */
/* ------------------------------------------------------------------ */

const each = <T>(order: readonly PlayerId[], make: () => T): Record<PlayerId, T> => Object.fromEntries(order.map((id) => [id, make()]));

export function newMatch(table: Table): State {
  const order = idsOf(table);
  const dealer = firstDealer(table);
  const s: State = {
    phase: "play",
    hand: 1,
    hands: Number(table.options.hands ?? 1),
    packs: order.length >= TWO_PACKS_FROM ? 2 : 1,
    order,
    dealer,
    turn: 1,
    current: dealer,
    holding: {},
    pile: [],
    answers: {},
    callers: [],
    fresh: {},
    deeds: {},
    points: each(order, () => 0),
    left: each(order, () => 0),
    out: null,
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  // The first card goes to the dealer's left, so whoever gets one more also gets rid of one first.
  const round = fromSeat(s.order, nextSeat(s.order, s.dealer));
  const piles = dealAll(shuffled(pack({ packs: s.packs }), table.rng), round.length);
  s.holding = Object.fromEntries(round.map((id, i) => [id, piles[i]]));
  s.fresh = each(s.order, () => []);
  s.deeds = each(s.order, () => ({ lies: 0, doubted: 0, caught: 0, calls: 0, right: 0 }));
  s.pile = [];
  s.out = null;
  const which = s.hands > 1 ? `Hand ${s.hand} of ${s.hands}. ` : "";
  const packs = s.packs === 2 ? "Two packs" : "The whole pack";
  tell(s, `${which}${packs}, dealt to the last card. ${by(round[0])} starts, with aces.`, { sound: "shuffle", who: s.dealer });
  return openTurn(s, 1, round[0], table);
}

function openTurn(s: State, turn: number, who: PlayerId, table: Table): State {
  s.phase = "play";
  s.turn = turn;
  s.current = who;
  s.answers = {};
  s.callers = [];
  const rounds = countdown(s);
  const startsRound = (turn - 1) % s.order.length === 0;
  if (rounds && startsRound) {
    const last = rounds === 1;
    tell(s, `${countdownWords(rounds)}. ${last ? "Whoever has the fewest cards after it wins." : "After that, the fewest cards wins."}`, last ? { sound: "big" } : {});
  }
  turnClock(table);
  return s;
}

/** The cards go down, and everybody else gets a few seconds to say whether they believe it. */
export function putDown(s: State, cards: Card[], table: Table): State {
  const who = s.current;
  const put: Put = { who, rank: rankAt(s.turn), cards };
  s.holding[who] = without(s.holding[who], cards);
  s.fresh[who] = [];
  s.pile.push(put);
  if (!isHonest(put)) s.deeds[who].lies++;

  const left = s.holding[who].length;
  const last = left === 0;
  const n = cards.length;
  const what = last ? `their last ${n === 1 ? "card" : `${inWords(n)} cards`}` : `${inWords(n)} ${n === 1 ? "card" : "cards"}`;
  const claim = n === 1 ? `it is ${aRank(put.rank)}` : `they are ${rankWord(put.rank, n)}`;
  const warning = left === 1 ? " One card left." : left === 2 ? " Two cards left." : "";
  tell(s, `${by(who)} puts down ${what} and says ${claim}.${warning}`, { sound: last ? "big" : "card", who });

  s.phase = "window";
  table.timer(table.pocket ? POCKET_WINDOW_SECONDS : WINDOW_SECONDS);
  return s;
}

/** Somebody says whether they believe it, or thinks again. Once everybody has, there is nothing left to wait for. */
export function answer(s: State, me: PlayerId, says: Answer, table: Table): State {
  s.answers[me] = says;
  return stillToAnswer(s).length ? s : closeWindow(s, table);
}

/**
 * Everybody has answered, or time is up, and then whoever hasn't answered
 * believes it. All calls count alike, however late they came: phones aren't
 * equally fast.
 */
export function closeWindow(s: State, table: Table): State {
  s.callers = others(s).filter((id) => s.answers[id] === "cheat");
  if (s.callers.length) return turnOver(s, table);
  const put = s.pile.at(-1)!;
  if (s.holding[put.who].length) {
    // Most plays go by without a word, and then the commentary keeps quiet as well.
    const count = put.cards.length;
    const size = pileSize(s);
    if (count > 3) tell(s, `${cap(claimWords(put.rank, count))}, and nobody says a word.`);
    else if (Math.floor(size / 10) > Math.floor((size - count) / 10)) tell(s, `Nobody says a word, and the pile is up to ${size} cards.`);
  }
  return moveOn(s, put, table);
}

/** Somebody called. The cards are turned over; the pile stays put until everyone has seen them. */
function turnOver(s: State, table: Table): State {
  const put = s.pile.at(-1)!;
  const lie = !isHonest(put);
  s.deeds[put.who].doubted++;
  if (lie) s.deeds[put.who].caught++;
  for (const id of s.callers) {
    s.deeds[id].calls++;
    if (lie) s.deeds[id].right++;
  }
  s.phase = "reveal";
  tell(s, callWords(s, put), { sound: "reveal", ...(s.callers.length === 1 ? { who: s.callers[0] } : {}) });
  table.timer(REVEAL_SECONDS);
  return s;
}

/** Who called whom. */
function callWords(s: State, put: Put): string {
  if (s.callers.length === 1) return `${by(s.callers[0])} doesn't believe ${by(put.who)} and calls "Cheat!"`;
  if (s.callers.length > 2 && s.callers.length === s.order.length - 1) return `Nobody believes ${by(put.who)}. "Cheat!" from all sides.`;
  return `${byAll(s.callers)} don't believe ${by(put.who)} and call "Cheat!"`;
}

/** "{p2} takes the whole pile, 14 cards.", "{p2} and {p3} share the whole pile, 14 cards." */
export function takersWords(s: Pick<State, "pile" | "callers">): string {
  const takers = sharesOf(s).map((x) => x.who);
  return `${byAll(takers)} ${takers.length === 1 ? "takes" : "share"} ${pileWords(pileSize(s))}.`;
}

/** "That is a seven, not a queen. {p2} takes the whole pile, 14 cards." */
export const revealWords = (s: Pick<State, "pile" | "callers">): string => `${verdictWords(s.pile.at(-1)!)} ${takersWords(s)}`;

/** After the reveal: the pile goes to the liar, or to everybody who was wrong to call, and play goes on. */
export function takePile(s: State, table: Table): State {
  const put = s.pile.at(-1)!;
  const takers = sharesOf(s).map((x) => x.who);
  const size = pileSize(s);
  const soClose = !s.holding[put.who].length && takers[0] === put.who;
  const comment = soClose ? " So close." : takers.length === 1 && size >= 20 ? " They will need a bigger hand." : "";
  tell(s, `${revealWords(s)}${comment}`, { sound: size > 4 ? "bad" : "draw", ...(takers.length === 1 ? { who: takers[0] } : {}) });

  // Shuffled first, so that nobody can tell from their share who had put down what.
  const piles = dealAll(shuffled(s.pile.flatMap((p) => p.cards), table.rng), takers.length);
  takers.forEach((id, i) => {
    s.holding[id] = [...s.holding[id], ...piles[i]];
    s.fresh[id] = piles[i];
  });
  s.pile = [];
  return moveOn(s, put, table);
}

/** A play is settled. Either that was the end of the hand, or it is the next player's turn. */
function moveOn(s: State, put: Put, table: Table): State {
  if (!s.holding[put.who].length) s.out = { put, called: s.callers.length > 0 };
  if (s.out || s.turn === lastTurn(s)) return endHand(s, table);
  return openTurn(s, s.turn + 1, nextSeat(s.order, s.current), table);
}

/** How many of the others hold more cards than this player. */
export function beaten(s: Pick<State, "order" | "holding">, id: PlayerId): number {
  return s.order.filter((other) => s.holding[other].length > s.holding[id].length).length;
}

function endHand(s: State, table: Table): State {
  for (const id of s.order) {
    s.points[id] += beaten(s, id);
    s.left[id] += s.holding[id].length;
  }
  const winners = fewest(s);
  tell(s, endingWords(s), { sound: "win", ...(winners.length === 1 ? { who: winners[0] } : {}) });
  s.answers = {};
  s.callers = [];
  s.phase = "summary";
  table.timer(SUMMARY_SECONDS);
  return s;
}

/** Who won, and what the last cards really were. By now it can't be helped any more. */
export function endingWords(s: Pick<State, "order" | "holding" | "out">): string {
  if (!s.out) {
    const winners = fewest(s);
    const left = inWords(s.holding[winners[0]].length);
    const how = winners.length === 1 ? `is left with the fewest cards, ${left}, and wins the hand` : `are left with the fewest cards, ${left} each, and share the win`;
    return `The last round is over. ${byAll(winners)} ${how}.`;
  }
  const { put, called } = s.out;
  const won = `${by(put.who)} has no cards left and wins the hand.`;
  if (isHonest(put)) return called ? `${won} The last call came to nothing.` : won;
  if (put.cards.length === 1) return `${won} That last card was ${aRank(rankOf(put.cards[0]))}, by the way, not ${aRank(put.rank)}.`;
  return `${won} Those last cards were not all ${rankWord(put.rank, 2)}, by the way.`;
}

/** After the summary: another hand, or the end of the match. */
export function nextHand(s: State, table: Table): State {
  if (s.hand >= s.hands) {
    s.phase = "over";
    return s;
  }
  s.hand++;
  s.dealer = nextSeat(s.order, s.dealer);
  return deal(s, table);
}

/** "told 7 lies and was caught twice", about whoever got away with the most. Null if everybody was honest. */
export function bestLiar(s: Pick<State, "order" | "deeds">): { who: PlayerId; line: string } | null {
  const unseen = (id: PlayerId) => s.deeds[id].lies - s.deeds[id].caught;
  const most = Math.max(...s.order.map(unseen));
  if (most < 1) return null;
  const who = s.order.find((id) => unseen(id) === most)!;
  const { lies, caught } = s.deeds[who];
  const times = caught === 0 ? "was never caught" : caught === 1 ? "was caught once" : caught === 2 ? "was caught twice" : `was caught ${caught} times`;
  return { who, line: `${by(who)} told ${some(lies, "lie")} and ${times}.` };
}
