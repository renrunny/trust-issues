/** Hold'em: who wins which pot, and how to say it. */

import type { Card } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { CHIP, contenders, potsOf, split, type Pot, type State } from "./betting";
import { bestHand, decider, rate } from "./hands";

export interface PotResult {
  /** "the pot", or "the main pot", "the side pot", "side pot 2". */
  name: string;
  amount: number;
  /** Who was in for it, in seat order. */
  who: PlayerId[];
  /** What each winner gets out of it. */
  won: Record<PlayerId, number>;
  /** The winning hand, in words. Null if it was won without showing cards. */
  hand: string | null;
  /** "{p2} wins the side pot of 120 with a pair of nines." */
  line: string;
}

/** How a hand ended. */
export interface HandResult {
  /** "folds": everybody else gave up, and no cards are shown. "showdown": the best hand won. */
  by: "folds" | "showdown";
  /** The main pot first. */
  pots: PotResult[];
  /** Chips won or lost since the deal, for everybody who was dealt in. Adds up to 0. */
  change: Record<PlayerId, number>;
  /** The whole hand in one line. */
  line: string;
  /** Something to add in small print: which card made the difference, where an odd chip went. */
  note: string | null;
}

/** 1240 as "1,240" */
export const chips = (n: number): string => n.toLocaleString("en-US");

/** "{p1}, {p2} and {p3}" */
export function names(ids: readonly PlayerId[]): string {
  return ids.length < 2 ? ids.map(by).join("") : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`;
}

/** Two cards of their own and whatever is on the table. Their own come first. */
export const cardsOf = (s: State, id: PlayerId): Card[] => [...s.cards[id], ...s.board];

const winnersIn = (won: PotResult["won"]): PlayerId[] => Object.keys(won);

function potName(i: number, count: number): string {
  if (count === 1) return "the pot";
  if (i === 0) return "the main pot";
  return count === 2 ? "the side pot" : `side pot ${i}`;
}

function changeOf(s: State, pots: readonly PotResult[]): HandResult["change"] {
  const won = (id: PlayerId) => pots.reduce((sum, pot) => sum + (pot.won[id] ?? 0), 0);
  return Object.fromEntries(Object.keys(s.paid).map((id) => [id, won(id) - s.paid[id]]));
}

/* ------------------------------------------------------------------ */
/* Everybody else folded                                               */
/* ------------------------------------------------------------------ */

export function lastOneIn(s: State): HandResult {
  const [winner] = contenders(s);
  const amount = Object.values(s.paid).reduce((sum, n) => sum + n, 0);
  const line = `Everybody else folds, and ${by(winner)} takes the pot of ${chips(amount)}.`;
  const pots: PotResult[] = [{ name: "the pot", amount, who: [winner], won: { [winner]: amount }, hand: null, line }];
  return { by: "folds", pots, change: changeOf(s, pots), line, note: "Nobody gets to see those cards." };
}

/* ------------------------------------------------------------------ */
/* Cards on the table                                                  */
/* ------------------------------------------------------------------ */

/** Everybody who holds the best hand among those in for this pot, starting from the dealer's left. */
function bestOf(s: State, who: readonly PlayerId[]): PlayerId[] {
  const rates = new Map(who.map((id) => [id, rate(cardsOf(s, id))]));
  const best = Math.max(...rates.values());
  return fromSeat(s.order, nextSeat(s.order, s.dealer)).filter((id) => rates.get(id) === best);
}

function award(s: State, pot: Pot, name: string): PotResult {
  const winners = bestOf(s, pot.who);
  const what = `${name} of ${chips(pot.amount)}`;
  const base = { name, ...pot, won: split(pot.amount, winners) };
  if (pot.who.length === 1) return { ...base, hand: null, line: `${by(winners[0])} is the only one left in ${what} and takes it.` };
  const hand = bestHand(cardsOf(s, winners[0])).name;
  const line =
    winners.length === 1
      ? `${by(winners[0])} wins ${what} with ${hand}.`
      : `${names(winners)} ${winners.length === 2 ? "both" : "all"} have ${hand} and share ${what}.`;
  return { ...base, hand, line };
}

/** Which card made the difference, if two hands sound the same. */
function closeCall(s: State, main: PotResult): string | null {
  const [winner, ...shared] = winnersIn(main.won);
  if (shared.length) return null;
  const others = main.who.filter((id) => id !== winner).sort((a, b) => rate(cardsOf(s, b)) - rate(cardsOf(s, a)));
  const second = others[0];
  const card = second && decider(cardsOf(s, winner), cardsOf(s, second));
  return card ? `${names([winner, second])} both have ${main.hand}, so the next card decides: ${card}.` : null;
}

function oddChips(pots: readonly PotResult[]): string | null {
  for (const { won } of pots) {
    const least = Math.min(...Object.values(won));
    const lucky = winnersIn(won).filter((id) => won[id] > least);
    if (lucky.length) return `That doesn't split evenly. ${names(lucky)} ${lucky.length === 1 ? "sits" : "sit"} first after the dealer and ${lucky.length === 1 ? "gets" : "get"} ${CHIP} more.`;
  }
  return null;
}

export function showdown(s: State): HandResult {
  const split = potsOf(s.paid, contenders(s));
  const pots = split.map((pot, i) => award(s, pot, potName(i, split.length)));
  const [main] = pots;
  const winners = new Set(pots.flatMap((pot) => winnersIn(pot.won)));
  const total = pots.reduce((sum, pot) => sum + pot.amount, 0);
  const line = pots.length > 1 && winners.size === 1 ? `${by([...winners][0])} wins all of it, ${chips(total)}, with ${main.hand}.` : main.line;
  return { by: "showdown", pots, change: changeOf(s, pots), line, note: closeCall(s, main) ?? oddChips(pots) };
}
