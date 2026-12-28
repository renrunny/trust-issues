/**
 * Cuckoo: one card each, and whoever is left with the lowest loses a life.
 * Cards, swaps and lives are here. Who may do what is in rules.ts, what a
 * screen may see in view.ts, and how the computer decides in bot.ts.
 *
 * Every swap happens in plain sight, so everybody can follow where a card
 * goes. What nobody but the two of them knows is which card it is.
 */

import { lowValue, pack, rankName, rankOf, shuffled, type Card } from "@/cards/cards";
import { fromSeat } from "@/cards/tricks";
import { by, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";

/** The cards go round, and everybody has a look at theirs. */
const DEAL_SECONDS = 2.5;
/** Two people have just swapped, and look at what they got. */
const SWAP_SECONDS = 2.4;
/** "Cuckoo!", or a king from the pack: everybody gets to laugh. */
const KING_SECONDS = 3;
/** The last one has decided. A breath before the cards are turned over. */
const LAST_SECONDS = 1.6;
/** Somebody's king is on the table already, so their turn plays itself. */
const FORCED_SECONDS = 1.6;
/** All cards are up and a life is lost. */
const SHOW_SECONDS = 7;
/** On top of that for every player after the fourth. */
const SHOW_SECONDS_EACH = 0.4;

const KING = 13;

/** 1 for an ace to 13 for a king. */
export const valueOf = lowValue;
export const isKing = (card: Card): boolean => valueOf(card) === KING;

/** "an ace", "a three" */
export function aCard(card: Card): string {
  const rank = rankName(rankOf(card));
  return `${/^[ae]/.test(rank) ? "an" : "a"} ${rank}`;
}

/**
 * Seven lives for two, one less for every player more, but three at least. A
 * hand for two takes a quarter of a minute and one for eight a whole one, so
 * that way a match is about as long at every table.
 */
export const livesFor = (players: number): number => Math.max(3, Math.min(7, 9 - players));

/**
 * What somebody did on their turn. "cuckoo": they wanted to swap and ran into a
 * king. "king": they dealt, and took a king from the pack, which doesn't count.
 */
export type Deed = "keep" | "swap" | "cuckoo" | "pack" | "king";

/** The last thing that happened on the table, for moving cards about. */
export interface Happening {
  /** Goes up with each one. */
  n: number;
  kind: Deed | "deal" | "show";
  /** Whose doing it was. For "deal", the dealer. Null for "show". */
  who: PlayerId | null;
  /** With whom they swapped, or whose king stopped them. */
  with: PlayerId | null;
  /** The king that everybody got to see, for "cuckoo" and "king". */
  card: Card | null;
}

/** How a hand ended. */
export interface Ending {
  /** Who had the lowest card. */
  lowest: PlayerId[];
  /** Who loses a life for it: the same ones, or nobody if it would put everybody out at once. */
  lost: PlayerId[];
}

export interface State extends Talk {
  /**
   * "deal": everybody looks at their card. "turn": `turn` keeps their card or
   * swaps it. "look": something has just happened. "show": all cards are up.
   * "over": the match is finished.
   */
  phase: "deal" | "turn" | "look" | "show" | "over";
  /** Everybody, in seat order, whether they are still in or not. */
  order: PlayerId[];
  /** The match ends when the "first" player is out, or when only the "last" one is left. */
  end: "first" | "last";
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is. In the phase "look": who has just had it. */
  turn: PlayerId;
  /** Face down, top card last. Nobody ever sees these. */
  stock: Card[];
  /** The card the dealer laid away for one from the pack, face down. */
  aside: Card | null;
  /** The king from the pack that didn't count, face up. */
  spare: Card | null;
  /** Secret, each to its owner. Whoever is out has none. */
  cards: Record<PlayerId, Card>;
  /** Whose king lies open, because somebody ran into it. */
  open: PlayerId[];
  /** Every card somebody has held in this hand, the one they hold now last. They know them all. */
  held: Record<PlayerId, Card[]>;
  /** What everybody did on their turn. Only those who have had it are in here. */
  did: Record<PlayerId, Deed>;
  lives: Record<PlayerId, number>;
  /** How many lives everybody began with. */
  maxLives: number;
  /** All the cards somebody has shown, added up. Decides between equal lives. */
  totals: Record<PlayerId, number>;
  /** In which hand somebody lost their last life. */
  outIn: Record<PlayerId, number>;
  /** How this hand ended. Null until it has. */
  ending: Ending | null;
  last: Happening;
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** Everybody who has a card in this hand, in seat order. */
export const inHand = (s: State): PlayerId[] => s.order.filter((id) => s.cards[id] !== undefined);

const alive = (s: State): PlayerId[] => s.order.filter((id) => s.lives[id] > 0);

/** In which order they decide: from the dealer's left, the dealer last. */
export function turnsOf(s: State): PlayerId[] {
  const [dealer, ...others] = fromSeat(inHand(s), s.dealer);
  return [...others, dealer];
}

/** With whom somebody would swap: the next player still in, or the pack (null) for the dealer. */
export const neighbourOf = (s: State, id: PlayerId): PlayerId | null => (id === s.dealer ? null : nextWho(s.order, id, (other) => s.cards[other] !== undefined));

/** Their king is on the table for everybody to see, so there is nothing to decide. */
export const isForced = (s: State): boolean => s.phase === "turn" && s.open.includes(s.turn);

/** The match ends with this hand. Only means something once its lives have been taken. */
export function isDecided(s: State): boolean {
  const left = alive(s).length;
  return left <= 1 || (s.end === "first" && left < s.order.length);
}

export const nextDealer = (s: State): PlayerId => nextWho(s.order, s.dealer, (id) => s.lives[id] > 0)!;

/** Best first: more lives, then lasting longer, then the better cards in the whole match. Only equals in all three share a place. */
export function standings(s: State): { id: PlayerId; place: number; lives: number; total: number }[] {
  const better = (a: PlayerId, b: PlayerId) => s.lives[b] - s.lives[a] || (s.outIn[b] ?? 0) - (s.outIn[a] ?? 0) || s.totals[b] - s.totals[a];
  return [...s.order]
    .sort(better)
    .map((id) => ({ id, place: 1 + s.order.filter((other) => better(other, id) < 0).length, lives: s.lives[id], total: s.totals[id] }));
}

/** "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  return ids.length <= 1 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, end: State["end"], table: Table): State {
  const each = (value: number) => Object.fromEntries(order.map((id) => [id, value]));
  const maxLives = livesFor(order.length);
  const s: State = {
    phase: "deal",
    order,
    end,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    stock: [],
    aside: null,
    spare: null,
    cards: {},
    open: [],
    held: {},
    did: {},
    lives: each(maxLives),
    maxLives,
    totals: each(0),
    outIn: {},
    ending: null,
    last: { n: 0, kind: "deal", who: dealer, with: null, card: null },
    news: [],
  };
  return deal(s, table);
}

/** Something happened on the table, and that is a new moment. */
function happen(s: State, kind: Happening["kind"], who: PlayerId | null, other: PlayerId | null = null, card: Card | null = null): void {
  s.beat++;
  s.last = { n: s.beat, kind, who, with: other, card };
}

function deal(s: State, table: Table): State {
  s.stock = shuffled(pack(), table.rng);
  s.cards = Object.fromEntries(alive(s).map((id) => [id, s.stock.pop()!]));
  s.held = Object.fromEntries(alive(s).map((id) => [id, [s.cards[id]]]));
  s.aside = null;
  s.spare = null;
  s.open = [];
  s.did = {};
  s.ending = null;
  s.turn = turnsOf(s)[0];
  s.phase = "deal";
  happen(s, "deal", s.dealer);
  tell(s, `${by(s.dealer)} deals one card each. ${by(s.turn)} starts.`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** Turns to the next player. */
export function ask(s: State, who: PlayerId, table: Table): State {
  s.turn = who;
  s.phase = "turn";
  s.beat++;
  if (isForced(s)) table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

/** `turn` is happy with what they have, or says so. */
export function keep(s: State, table: Table): State {
  const who = s.turn;
  const forced = isForced(s);
  s.did[who] = "keep";
  happen(s, "keep", who);
  tell(s, forced ? `Everybody knows about the king, so ${by(who)} keeps it.` : `${by(who)} keeps.`, { sound: "knock", who });
  // The next one can start thinking at once. Only the last word gets a moment of its own.
  return who === s.dealer ? look(s, LAST_SECONDS, table) : goOn(s, table);
}

/** `turn` wants another card: from the next player, who can only refuse with a king, or from the pack for the dealer. */
export function swap(s: State, table: Table): State {
  const who = s.turn;
  const other = neighbourOf(s, who);
  if (!other) return swapWithPack(s, table);
  if (isKing(s.cards[other])) {
    s.did[who] = "cuckoo";
    s.open.push(other);
    happen(s, "cuckoo", who, other, s.cards[other]);
    tell(s, `Cuckoo! ${by(other)} has a king, so ${by(who)} gets nothing.`, { sound: "big", who: other });
    return look(s, KING_SECONDS, table);
  }
  [s.cards[who], s.cards[other]] = [s.cards[other], s.cards[who]];
  for (const id of [who, other]) s.held[id].push(s.cards[id]);
  s.did[who] = "swap";
  happen(s, "swap", who, other);
  tell(s, `${by(who)} swaps with ${by(other)}.`, { sound: "card", who });
  return look(s, SWAP_SECONDS, table);
}

function swapWithPack(s: State, table: Table): State {
  const who = s.turn;
  const card = s.stock.pop()!;
  if (isKing(card)) {
    s.did[who] = "king";
    s.spare = card;
    happen(s, "king", who, null, card);
    tell(s, `${by(who)} turns up a king from the pack. That one doesn't count.`, { sound: "big", who });
    return look(s, KING_SECONDS, table);
  }
  s.did[who] = "pack";
  s.aside = s.cards[who];
  s.cards[who] = card;
  s.held[who].push(card);
  happen(s, "pack", who);
  tell(s, `${by(who)} takes a card from the pack.`, { sound: "draw", who });
  return look(s, SWAP_SECONDS, table);
}

function look(s: State, seconds: number, table: Table): State {
  s.phase = "look";
  table.timer(seconds);
  return s;
}

/** On to the next player, or to the end of the hand. */
export function goOn(s: State, table: Table): State {
  const next = neighbourOf(s, s.turn);
  return next ? ask(s, next, table) : show(s, table);
}

/* ------------------------------------------------------------------ */
/* Showing                                                             */
/* ------------------------------------------------------------------ */

/** All cards are turned over, and the lowest costs a life. */
function show(s: State, table: Table): State {
  const players = inHand(s);
  const least = Math.min(...players.map((id) => valueOf(s.cards[id])));
  const lowest = players.filter((id) => valueOf(s.cards[id]) === least);
  // If it would leave nobody at all, it doesn't count.
  const counts = players.some((id) => s.lives[id] > (lowest.includes(id) ? 1 : 0));
  s.ending = { lowest, lost: counts ? lowest : [] };
  for (const id of s.ending.lost) {
    s.lives[id]--;
    if (!s.lives[id]) s.outIn[id] = s.handNo;
  }
  if (counts) for (const id of players) s.totals[id] += valueOf(s.cards[id]);
  s.phase = "show";
  happen(s, "show", null);
  tell(s, endingLine(s), { sound: "reveal", ...(lowest.length === 1 ? { who: lowest[0] } : {}) });
  const note = noteLine(s);
  if (note) tell(s, note, { sound: "bad" });
  table.timer(SHOW_SECONDS + Math.max(0, players.length - 4) * SHOW_SECONDS_EACH);
  return s;
}

/** What somebody gave away on their own turn, if it was better than what they got for it. Null otherwise. */
export function regretOf(s: State, id: PlayerId): Card | null {
  if (s.did[id] !== "swap" && s.did[id] !== "pack") return null;
  const [gave, got] = s.held[id].slice(-2);
  return valueOf(gave) > valueOf(got) ? gave : null;
}

/** How the hand ended: "{p2} has the lowest card, a three, and loses a life." */
export function endingLine(s: State): string {
  const { lowest, lost } = s.ending!;
  const card = s.cards[lowest[0]];
  if (!lost.length) return `Everybody has ${aCard(card)}, and it would be the last life for all. This hand doesn't count.`;
  if (lowest.length > 1) return `${names(lowest)} ${lowest.length === 2 ? "both" : "all"} have ${aCard(card)}. A life each.`;
  const gave = regretOf(s, lowest[0]);
  if (gave) return `${by(lowest[0])} gave away ${aCard(gave)} and is left with ${aCard(card)}. That costs a life.`;
  return `${by(lowest[0])} has the lowest card, ${aCard(card)}, and loses a life.`;
}

/** What a hand did to the match: who is out, or down to one life. Null if nothing of the kind happened. */
export function noteLine(s: State): string | null {
  const out = s.order.filter((id) => s.outIn[id] === s.handNo);
  const [has, is] = out.length === 1 ? ["has", "is"] : ["have", "are"];
  if (out.length && s.end === "first") return `${names(out)} ${has} no lives left, so that was the last hand.`;
  const left = alive(s);
  if (left.length === 1) return `${names(out)} ${is} out. Only ${by(left[0])} is left.`;
  const thin = left.filter((id) => s.lives[id] === 1 && s.ending!.lost.includes(id));
  const lines = [out.length ? `${names(out)} ${is} out.` : "", thin.length ? `${names(thin)} ${thin.length === 1 ? "is" : "are"} down to one life.` : ""];
  return lines.filter(Boolean).join(" ") || null;
}

/** How the match ended, without a full stop: "{p1} wins with 2 lives left". */
export function finalLine(s: State): string {
  const all = standings(s);
  const [first, second] = all;
  const left = some(first.lives, "life", "lives");
  if (second.place === 1) return `${names(all.filter((x) => x.place === 1).map((x) => x.id))} share the win with ${left} each`;
  if (second.lives === first.lives) return `${by(first.id)} wins with ${left} and the better cards`;
  return s.end === "last" ? `${by(first.id)} is the last one left` : `${by(first.id)} wins with ${left} left`;
}

/** Everybody has had a look. The deal moves on, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (isDecided(s)) {
    s.phase = "over";
    s.beat++;
    tell(s, `${finalLine(s)}.`, { sound: "win" });
    return s;
  }
  s.dealer = nextDealer(s);
  s.handNo++;
  return deal(s, table);
}
