/**
 * Cheat: what happens on the table. Dealing, putting cards down, calling, and
 * who ends up with the pile. Who may see what is decided in rules.ts.
 */

import { dealAll, pack, rankName, rankOf, shuffled, without, type Card, type Rank } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, cap, firstDealer, idsOf, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";

/** How long the others have to call. This clock always runs, whatever the host chose for turns. */
export const WINDOW_SECONDS = 7;
/** Turning the cards over, and a moment to enjoy it. */
export const REVEAL_SECONDS = 5;
/** Who won the hand, who holds what, and who has been lying all along. */
export const SUMMARY_SECONDS = 9;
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
  /** Seats the hub answers for: computer players, and people who have left. */
  computers: PlayerId[];
  dealer: PlayerId;
  /** Counts the turns of this hand, from 1. The rank follows from it. */
  turn: number;
  /** Whose turn it is, and until the next turn starts, whose cards lie on top. */
  current: PlayerId;
  /** What everybody holds. Secret. */
  holding: Record<PlayerId, Card[]>;
  /** The face-down pile, oldest first. Secret. */
  pile: Put[];
  /** Who has decided not to call this time. Secret. */
  letGo: PlayerId[];
  /** Who called, while the cards are being turned over. */
  caller: PlayerId | null;
  /** The cards somebody picked up last, until they play again. Secret. */
  fresh: Record<PlayerId, Card[]>;
  deeds: Record<PlayerId, Deeds>;
  /** Points of the match: one for every player you beat in a hand. */
  points: Record<PlayerId, number>;
  /** Cards left over in all hands together. Settles a tie on points. */
  left: Record<PlayerId, number>;
  /** How the hand ended: the winner's last cards, and whether anybody called them. */
  ending: { put: Put; called: boolean } | null;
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

/** Who takes the pile once the cards have been turned over. */
export function takerOf(put: Put, caller: PlayerId): PlayerId {
  return isHonest(put) ? caller : put.who;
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
    computers: [],
    dealer,
    turn: 1,
    current: dealer,
    holding: {},
    pile: [],
    letGo: [],
    caller: null,
    fresh: {},
    deeds: {},
    points: each(order, () => 0),
    left: each(order, () => 0),
    ending: null,
    news: [],
  };
  noteComputers(s, table);
  return deal(s, table);
}

/** Remembers which seats the hub answers for (see waiting() in rules.ts). */
export function noteComputers(s: State, table: Pick<Table, "seats">): void {
  s.computers = table.seats.filter((x) => x.bot || x.gone).map((x) => x.id);
}

function deal(s: State, table: Table): State {
  // The first card goes to the dealer's left, so whoever gets one more also gets rid of one first.
  const round = fromSeat(s.order, nextSeat(s.order, s.dealer));
  const piles = dealAll(shuffled(pack({ packs: s.packs }), table.rng), round.length);
  s.holding = Object.fromEntries(round.map((id, i) => [id, piles[i]]));
  s.fresh = each(s.order, () => []);
  s.deeds = each(s.order, () => ({ lies: 0, doubted: 0, caught: 0, calls: 0, right: 0 }));
  s.pile = [];
  s.ending = null;
  const which = s.hands > 1 ? `Hand ${s.hand} of ${s.hands}. ` : "";
  const packs = s.packs === 2 ? "Two packs" : "The whole pack";
  tell(s, `${which}${packs}, dealt to the last card. ${by(round[0])} starts, with aces.`, { sound: "shuffle", who: s.dealer });
  return openTurn(s, 1, round[0], table);
}

function openTurn(s: State, turn: number, who: PlayerId, table: Table): State {
  s.phase = "play";
  s.turn = turn;
  s.current = who;
  s.letGo = [];
  s.caller = null;
  turnClock(table);
  return s;
}

/** The cards go down, and everybody else gets a few seconds to say something. */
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
  table.timer(WINDOW_SECONDS);
  return s;
}

/** One player decides not to call. Once they all have, there is nothing left to wait for. */
export function letItGo(s: State, me: PlayerId, table: Table): State {
  if (!s.letGo.includes(me)) s.letGo.push(me);
  return stillToAnswer(s).length ? s : closeWindow(s, table);
}

/** Everybody who could call and hasn't let it go yet, going round the table. */
export function stillToAnswer(s: Pick<State, "order" | "current" | "letGo">): PlayerId[] {
  return fromSeat(s.order, nextSeat(s.order, s.current)).filter((id) => id !== s.current && !s.letGo.includes(id));
}

/**
 * Who is asked whether they believe it.
 *
 * People first. A computer knows its answer at once, so it would win every
 * race; it only speaks up when no person is still thinking. Everybody who is
 * asked stays on the list after letting it go, because the screens mark
 * whoever is on it, and nobody may see who has made up their mind.
 */
export function asked(s: Pick<State, "order" | "current" | "letGo" | "computers">): PlayerId[] {
  const open = stillToAnswer(s);
  const isPerson = (id: PlayerId) => !s.computers.includes(id);
  return open.some(isPerson) ? s.order.filter((id) => id !== s.current && isPerson(id)) : open;
}

/** Nobody called in time. */
export function closeWindow(s: State, table: Table): State {
  if (!s.holding[s.current].length) return endHand(s, false, table);
  // Most plays go by without a word, and then the commentary keeps quiet as well.
  const count = s.pile.at(-1)!.cards.length;
  const size = pileSize(s);
  if (count > 3) tell(s, `${cap(claimWords(rankAt(s.turn), count))}, and nobody says a word.`);
  else if (Math.floor(size / 10) > Math.floor((size - count) / 10)) tell(s, `Nobody says a word, and the pile is up to ${size} cards.`);
  return openTurn(s, s.turn + 1, nextSeat(s.order, s.current), table);
}

/** Somebody was first to call. The cards are turned over; the pile stays put until everyone has seen them. */
export function call(s: State, me: PlayerId, table: Table): State {
  const put = s.pile.at(-1)!;
  s.caller = me;
  s.deeds[me].calls++;
  s.deeds[put.who].doubted++;
  if (!isHonest(put)) {
    s.deeds[me].right++;
    s.deeds[put.who].caught++;
  }
  s.phase = "reveal";
  tell(s, `${by(me)} doesn't believe ${by(put.who)} and calls "Cheat!"`, { sound: "reveal", who: me });
  table.timer(REVEAL_SECONDS);
  return s;
}

/** "That is a seven, not a queen. {p2} takes the whole pile, 14 cards." */
export function revealWords(s: Pick<State, "pile" | "caller">): string {
  const put = s.pile.at(-1)!;
  return `${verdictWords(put)} ${by(takerOf(put, s.caller!))} takes ${pileWords(pileSize(s))}.`;
}

/** After the reveal: the pile goes to whoever was wrong, and play goes on, unless that was the last card. */
export function takePile(s: State, table: Table): State {
  const put = s.pile.at(-1)!;
  const taker = takerOf(put, s.caller!);
  const cards = s.pile.flatMap((p) => p.cards);
  const soClose = !s.holding[put.who].length && taker === put.who;
  const comment = soClose ? " So close." : cards.length >= 20 ? " They will need a bigger hand." : "";
  tell(s, `${revealWords(s)}${comment}`, { sound: cards.length > 4 ? "bad" : "draw", who: taker });

  s.holding[taker] = [...s.holding[taker], ...cards];
  s.fresh[taker] = cards;
  s.pile = [];
  if (!s.holding[s.current].length) return endHand(s, true, table, put);
  return openTurn(s, s.turn + 1, nextSeat(s.order, s.current), table);
}

/** How many of the others hold more cards than this player. */
export function beaten(s: Pick<State, "order" | "holding">, id: PlayerId): number {
  return s.order.filter((other) => s.holding[other].length > s.holding[id].length).length;
}

function endHand(s: State, called: boolean, table: Table, put: Put = s.pile.at(-1)!): State {
  s.ending = { put, called };
  for (const id of s.order) {
    s.points[id] += beaten(s, id);
    s.left[id] += s.holding[id].length;
  }
  tell(s, endingWords(s), { sound: "win", who: put.who });
  s.caller = null;
  s.letGo = [];
  s.phase = "summary";
  table.timer(SUMMARY_SECONDS);
  return s;
}

/** The winner, and what those last cards really were. By now it can't be helped any more. */
export function endingWords(s: Pick<State, "ending">): string {
  const { put, called } = s.ending!;
  const out = `${by(put.who)} has no cards left and wins the hand.`;
  if (isHonest(put)) return called ? `${out} The last call came to nothing.` : out;
  const [only] = put.cards;
  if (put.cards.length === 1) return `${out} That last card was ${aRank(rankOf(only))}, by the way, not ${aRank(put.rank)}.`;
  return `${out} Those last cards were not all ${rankWord(put.rank, 2)}, by the way.`;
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
