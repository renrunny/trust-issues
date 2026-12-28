/**
 * Blind Man's Bluff: the hand as it is dealt, bet on, shown and paid. Which
 * moves are allowed is in rules.ts, how a pot is shared in pot.ts, and what a
 * screen may see in view.ts. That last one matters more here than anywhere
 * else: everybody may see every card but their own.
 */

import { pack, rankName, rankOf, rankValue, shuffled, type Card } from "@/cards/cards";
import { fromSeat } from "@/cards/tricks";
import { by, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { shareOut } from "./pot";

/** One card each. Long enough to look at all the others, and to laugh at one of them. */
const DEAL_SECONDS = 3.5;
/** The first time every phone says as well that its owner's neighbours mustn't see it. */
const FIRST_DEAL_SECONDS = 6;
/** A move with nothing to decide, before it plays itself. */
const FORCED_SECONDS = 1.2;
/** Everybody sees their own card at last. */
const LOOK_SECONDS = 3.5;
/** The pot is paid out. */
const SCORE_SECONDS = 7;

export const CHIPS = 30;
export const ANTE = 1;
/** A bet, and every raise. */
export const BET = 2;
export const MOST_RAISES = 3;
/** What the house lends, once. */
export const LOAN = 10;
/** What it costs to fold the best card at the table. */
export const SORRY = 2;

export type Kind = "check" | "bet" | "call" | "raise" | "fold";

/** Something somebody said while betting. */
export interface Action {
  who: PlayerId;
  kind: Kind;
  /** Chips it cost them. */
  paid: number;
  /** That was all they had. */
  allIn: boolean;
}

/** How a hand ended. */
export interface Outcome {
  /** Who took something from the pot, and how much. */
  won: Record<PlayerId, number>;
  /** Everybody else had folded, so nobody had to have the better card. */
  alone: boolean;
  /** Who folded the best card at the table, and what they paid for it: 2, or what they had left. */
  sorry: Record<PlayerId, number>;
  /** Chips that everybody won or lost in this hand, all in all. */
  change: Record<PlayerId, number>;
  /** What was in the pot. */
  pot: number;
  /** Chips that nobody at the showdown had enough to match, and who got them back. They aren't in `pot`. Null if there were none. */
  back: { who: PlayerId; chips: number } | null;
  /** This was the last hand of the match. */
  last: boolean;
}

export interface State extends Talk {
  /**
   * "deal": one card each, and everybody looks at the others. "bet": it is
   * `turn`'s turn to say something. "look": the betting is over and everybody
   * sees their own card. "score": the pot is paid out. "over": the match is
   * finished.
   */
  phase: "deal" | "bet" | "look" | "score" | "over";
  /** Everybody, in seat order, whether they still have chips or not. */
  order: PlayerId[];
  /** How many hands the match has. */
  hands: number;
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  dealer: PlayerId;
  /** Whose turn it is to say something. */
  turn: PlayerId;
  /** One card for everybody in this hand. A secret from its owner, and from nobody else at the table. */
  cards: Record<PlayerId, Card>;
  /** In front of everybody, without what they have put in the pot. */
  chips: Record<PlayerId, number>;
  /** What the house has lent them. It comes off at the end. */
  lent: Record<PlayerId, number>;
  /** Put in the pot in this hand, the ante included. */
  bets: Record<PlayerId, number>;
  folded: PlayerId[];
  /** What everybody has to have put in to stay, the ante included. */
  price: number;
  raises: number;
  /** Who has yet to answer, in order. `turn` is the first of them. */
  left: PlayerId[];
  /** In the pot before anybody put in anything: from those who folded a winner, or left over from sharing. */
  lying: number;
  /** Everything that was said in this hand, oldest first. */
  actions: Action[];
  /** How this hand ended. Null until it has been paid out. */
  outcome: Outcome | null;
}

/* ------------------------------------------------------------------ */
/* Questions about the table                                           */
/* ------------------------------------------------------------------ */

/** Everybody who was dealt a card, in seat order. */
export const inHand = (s: State): PlayerId[] => s.order.filter((id) => s.cards[id] !== undefined);

/** Those of them who haven't folded. */
export const stillIn = (s: State): PlayerId[] => inHand(s).filter((id) => !s.folded.includes(id));

export const potOf = (s: State): number => s.lying + Object.values(s.bets).reduce((sum, n) => sum + n, 0);

/** Chips without what was lent. */
export const scoresOf = (s: State): Record<PlayerId, number> => Object.fromEntries(s.order.map((id) => [id, s.chips[id] - s.lent[id]]));

/** They have nothing left, and the house doesn't lend twice. */
export const isOut = (s: State, id: PlayerId): boolean => s.chips[id] === 0 && s.lent[id] > 0;

/** The cards are open for everybody. */
export const isShown = (s: State): boolean => s.phase === "look" || s.phase === "score" || s.phase === "over";

/** What it costs this player to stay in. With fewer chips than that they pay what they have. */
export const owes = (s: State, id: PlayerId): number => Math.min(s.chips[id], s.price - s.bets[id]);

/** Somebody else is still in who has chips to answer a bet with. */
const canBeAnswered = (s: State, id: PlayerId): boolean => stillIn(s).some((other) => other !== id && s.chips[other] > 0);

/** What `turn` may do now. */
export function choices(s: State): Kind[] {
  const who = s.turn;
  const chips = s.chips[who];
  const due = s.price - s.bets[who];
  const answered = canBeAnswered(s, who);
  if (due === 0) return chips >= BET && answered ? ["check", "bet"] : ["check"];
  return s.raises < MOST_RAISES && chips >= due + BET && answered ? ["fold", "call", "raise"] : ["fold", "call"];
}

/** What a choice costs `turn`. */
export function costOf(s: State, kind: Kind): number {
  const due = s.price - s.bets[s.turn];
  if (kind === "call") return owes(s, s.turn);
  return kind === "bet" || kind === "raise" ? due + BET : 0;
}

/** There is only one thing to say, and everybody can see that. */
export const isForced = (s: State): boolean => s.phase === "bet" && choices(s).length === 1;

/** Everybody who had the highest card at the table, folded or not. */
export function bestAtTable(s: State): PlayerId[] {
  const most = Math.max(...Object.values(s.cards).map(rankValue));
  return inHand(s).filter((id) => rankValue(s.cards[id]) === most);
}

/** "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  return ids.length <= 1 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/** "a queen", "an ace" */
export function aCard(card: Card): string {
  const name = rankName(rankOf(card));
  return `${/^[ae]/.test(name) ? "an" : "a"} ${name}`;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function newMatch(order: PlayerId[], dealer: PlayerId, hands: number, table: Table): State {
  const each = (n: number) => Object.fromEntries(order.map((id) => [id, n]));
  const s: State = {
    phase: "deal",
    order,
    hands,
    handNo: 1,
    beat: 0,
    dealer,
    turn: dealer,
    cards: {},
    chips: each(CHIPS),
    lent: each(0),
    bets: {},
    folded: [],
    price: ANTE,
    raises: 0,
    left: [],
    lying: 0,
    actions: [],
    outcome: null,
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const broke = s.order.filter((id) => s.chips[id] === 0 && s.lent[id] === 0);
  for (const id of broke) {
    s.chips[id] = LOAN;
    s.lent[id] = LOAN;
  }
  const players = s.order.filter((id) => s.chips[id] > 0);
  const cards = shuffled(pack(), table.rng);
  s.cards = Object.fromEntries(players.map((id, i) => [id, cards[i]]));
  s.bets = Object.fromEntries(players.map((id) => [id, ANTE]));
  for (const id of players) s.chips[id] -= ANTE;
  s.folded = [];
  s.price = ANTE;
  s.raises = 0;
  s.actions = [];
  s.outcome = null;
  s.left = fromSeat(s.order, s.dealer).slice(1).concat(s.dealer).filter((id) => players.includes(id));
  s.turn = s.left[0];
  s.phase = "deal";
  s.beat++;
  const more = s.lying ? ` ${some(s.lying, "chip")} ${s.lying === 1 ? "is" : "are"} still lying there.` : "";
  tell(s, `${by(s.dealer)} deals one card each. Look at the others.${more}`, { sound: "shuffle", who: s.dealer });
  if (broke.length) tell(s, `The house lends ${names(broke)} ${LOAN} chips${broke.length > 1 ? " each" : ""}.`, { sound: "chips" });
  table.timer(s.handNo === 1 ? FIRST_DEAL_SECONDS : DEAL_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* Betting                                                             */
/* ------------------------------------------------------------------ */

/** Everybody has had a look at the others. */
export const openBetting = (s: State, table: Table): State => askNext(s, table);

/** Turns to whoever is next to answer, or ends the betting. */
function askNext(s: State, table: Table): State {
  // Whoever has no chips has nothing to say, and whoever owes nothing has nothing to say to people without chips.
  s.left = s.left.filter((id) => s.chips[id] > 0 && (s.price > s.bets[id] || canBeAnswered(s, id)));
  if (stillIn(s).length === 1 || !s.left.length) return look(s, table);
  s.turn = s.left[0];
  s.phase = "bet";
  s.beat++;
  if (isForced(s)) table.timer(FORCED_SECONDS);
  else turnClock(table);
  return s;
}

function sayLine(s: State, { who, kind, paid, allIn }: Action): string {
  switch (kind) {
    case "check":
      return isForced(s) ? `${by(who)} has one chip left, and can only check.` : `${by(who)} checks.`;
    case "bet":
      return `${by(who)} bets ${paid}${allIn ? ", and that is everything" : ""}.`;
    case "call":
      return allIn ? `${by(who)} calls with everything they have: ${some(paid, "chip")}.` : `${by(who)} calls.`;
    case "raise":
      return `${by(who)} raises by ${BET}${allIn ? ", and that is everything" : ""}.`;
    case "fold":
      return `${by(who)} folds.`;
  }
}

/** Whoever's turn it is does this, which has been checked. */
export function say(s: State, kind: Kind, table: Table): State {
  const who = s.turn;
  const paid = costOf(s, kind);
  const action: Action = { who, kind, paid, allIn: paid > 0 && paid === s.chips[who] };
  tell(s, sayLine(s, action), { sound: paid ? "chips" : kind === "fold" ? "card" : "knock", who });
  s.actions.push(action);
  s.chips[who] -= paid;
  s.bets[who] += paid;
  s.left.shift();
  if (kind === "fold") s.folded.push(who);
  if (kind === "bet" || kind === "raise") {
    if (kind === "raise") s.raises++;
    s.price = s.bets[who];
    // Everybody else has to answer that.
    s.left = fromSeat(s.order, who).slice(1).filter((id) => stillIn(s).includes(id));
  }
  return askNext(s, table);
}

/* ------------------------------------------------------------------ */
/* Showing and paying                                                  */
/* ------------------------------------------------------------------ */

/** The betting is over. Everybody sees their own card, those who folded as well. */
function look(s: State, table: Table): State {
  s.left = [];
  s.phase = "look";
  s.beat++;
  tell(s, stillIn(s).length === 1 ? `Only ${by(stillIn(s)[0])} is still in. Look at your own card.` : "Now look at your own card.", { sound: "reveal" });
  table.timer(LOOK_SECONDS);
  return s;
}

/** The pot is paid out, and whoever folded the best card pays for it. */
export function pay(s: State, table: Table): State {
  const inIt = stillIn(s);
  const before = Object.fromEntries(inHand(s).map((id) => [id, s.chips[id] + s.bets[id]]));
  const { won, left, back } = shareOut(s.bets, Object.fromEntries(inIt.map((id) => [id, rankValue(s.cards[id])])), s.lying);
  if (back) s.chips[back.who] += back.chips;
  for (const [id, n] of Object.entries(won)) s.chips[id] += n;
  const pot = potOf(s) - (back?.chips ?? 0);
  s.lying = left;
  const sorry: Record<PlayerId, number> = {};
  for (const id of bestAtTable(s)) {
    if (!s.folded.includes(id) || s.chips[id] === 0) continue;
    sorry[id] = Math.min(SORRY, s.chips[id]);
    s.chips[id] -= sorry[id];
    s.lying += sorry[id];
  }
  const last = s.handNo === s.hands || s.order.filter((id) => !isOut(s, id)).length < 2;
  if (last) endPot(s, Object.keys(won));
  s.bets = Object.fromEntries(inHand(s).map((id) => [id, 0]));
  s.outcome = { won, alone: inIt.length === 1, sorry, change: Object.fromEntries(inHand(s).map((id) => [id, s.chips[id] - before[id]])), pot, back, last };
  s.phase = "score";
  s.beat++;
  if (back) tell(s, `${by(back.who)} gets ${some(back.chips, "chip")} back, because nobody could match ${back.chips === 1 ? "it" : "them"}.`, { who: back.who });
  tell(s, wonLine(s), { sound: "chips" });
  const line = sorryLine(s);
  if (line) tell(s, line, { sound: "bad" });
  table.timer(SCORE_SECONDS);
  return s;
}

/** There is no next pot after the last hand, so what would lie in it goes to whoever won this one, one chip at a time from the dealer's left. */
function endPot(s: State, winners: readonly PlayerId[]): void {
  const order = fromSeat(s.order, s.dealer).slice(1).concat(s.dealer).filter((id) => winners.includes(id));
  for (let i = 0; s.lying > 0; i++, s.lying--) s.chips[order[i % order.length]]++;
}

/** "{p2} wins 9 chips with a queen." */
export function wonLine(s: State): string {
  const { won, alone } = s.outcome!;
  const all = Object.entries(won).sort(([, a], [, b]) => b - a);
  const [id, chips] = all[0];
  if (alone) return `Everybody else folded, and ${by(id)} takes ${some(chips, "chip")} with ${aCard(s.cards[id])}.`;
  if (all.length === 1) return `${by(id)} wins ${some(chips, "chip")} with ${aCard(s.cards[id])}.`;
  const same = all.every(([x]) => rankOf(s.cards[x]) === rankOf(s.cards[id]));
  if (same) return `${names(all.map(([x]) => x))} have ${aCard(s.cards[id])} each and share the pot.`;
  // Somebody without chips had the best card, and could only win what they had matched.
  return `${all.map(([x, n], i) => `${by(x)} ${i ? "gets" : "wins"} ${n} with ${aCard(s.cards[x])}`).join(", ")}.`;
}

/** "{p3} folded a king, the best card of all. 2 more for the next pot." Null if nobody did. */
export function sorryLine(s: State): string | null {
  const { sorry, last } = s.outcome!;
  const all = Object.entries(sorry);
  if (!all.length) return null;
  const chips = all.reduce((sum, [, n]) => sum + n, 0);
  const where = last ? "the winner" : "the next pot";
  return `${names(all.map(([id]) => id))} folded ${aCard(s.cards[all[0][0]])}, the best card of all. ${chips} more for ${where}.`;
}

/** Everybody has had a look. The deal moves on, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (s.outcome!.last) {
    s.phase = "over";
    s.beat++;
    tell(s, "That was the last hand.", { sound: "win" });
    return s;
  }
  s.dealer = nextWho(s.order, s.dealer, (id) => !isOut(s, id))!;
  s.handNo++;
  return deal(s, table);
}
