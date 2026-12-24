/** Hold'em: who wins which pot, and how to say it. */

import type { Card } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { CHIP, contenders, potSize, potsOf, split, type Pot, type State } from "./betting";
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
  /** The whole hand in one line, with every pot in it. */
  line: string;
  /** Something to add in small print: which card made the difference, a narrow escape, where an odd chip went. */
  note: string | null;
  /** After folds: the part of the winner's last bet that nobody matched. It went straight back to them and is in no pot. */
  back: number;
}

/** 1240 as "1,240" */
export const chips = (n: number): string => n.toLocaleString("en-US");

/** "this, that and the other" */
const list = (parts: readonly string[]): string => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** "{p1}, {p2} and {p3}" */
export const names = (ids: readonly PlayerId[]): string => list(ids.map(by));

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

export function lastOneIn(s: State, back: number): HandResult {
  const [winner] = contenders(s);
  const amount = potSize(s);
  const takes = `${by(winner)} takes the pot of ${chips(amount)}`;
  const alone = s.board.length ? `Everybody else folds, and ${takes}.` : `Nobody else wants to see a flop. ${takes}.`;
  // With two players there is no "everybody else".
  const line = Object.keys(s.cards).length > 2 ? alone : `${takes} without showing a card.`;
  // The screens have just counted that last bet as part of the pot, so say where it went.
  const note = back ? `${by(winner)} also gets back the ${chips(back)} that nobody matched.` : null;
  const pots: PotResult[] = [{ name: "the pot", amount, who: [winner], won: { [winner]: amount }, hand: null, line }];
  return { by: "folds", pots, change: changeOf(s, pots), line, note, back };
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

/** "the side pot of 1,200" */
const potOf = ({ name, amount }: Pick<PotResult, "name" | "amount">): string => `${name} of ${chips(amount)}`;

const winLine = (winners: readonly PlayerId[], what: string, hand: string): string => `${names(winners)} ${winners.length > 1 ? "share" : "wins"} ${what} with ${hand}.`;

function award(s: State, pot: Pot, name: string): PotResult {
  const winners = bestOf(s, pot.who);
  const what = potOf({ name, amount: pot.amount });
  const base = { name, ...pot, won: split(pot.amount, winners) };
  if (pot.who.length === 1) return { ...base, hand: null, line: `${by(winners[0])} is the only one left in ${what} and takes it.` };
  const hand = bestHand(cardsOf(s, winners[0])).name;
  return { ...base, hand, line: winLine(winners, what, hand) };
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
    if (lucky.length === 1) return `That doesn't split evenly. ${by(lucky[0])} is the first winner after the dealer and gets ${CHIP} more.`;
    if (lucky.length) return `That doesn't split evenly. ${names(lucky)} are the first winners after the dealer and get ${CHIP} more each.`;
  }
  return null;
}

/** With no more than this many percent, winning after all is worth a line. */
const LONG_SHOT = 15;

/** Somebody who had as good as lost while the last cards were dealt. */
function narrowEscape(s: State, main: PotResult): string | null {
  const [winner, ...shared] = winnersIn(main.won);
  const chance = s.slimmest[winner] ?? 100;
  return shared.length || chance > LONG_SHOT ? null : `At one point ${by(winner)} had a chance of ${chance}%. Nobody told the cards.`;
}

/** All pots, said once for everybody who wins some of them. */
function lineFor(pots: readonly PotResult[]): string {
  const shares = [...new Set(pots.map((pot) => winnersIn(pot.won).join()))].map((who) => pots.filter((pot) => winnersIn(pot.won).join() === who));
  return shares
    .map((share) => {
      const [first] = share;
      if (share.length === 1) return first.line;
      const what = share.length === pots.length ? `all of it, ${chips(share.reduce((sum, pot) => sum + pot.amount, 0))},` : list(share.map(potOf));
      return winLine(winnersIn(first.won), what, first.hand!);
    })
    .join(" ");
}

export function showdown(s: State): HandResult {
  const split = potsOf(s.paid, contenders(s));
  const pots = split.map((pot, i) => award(s, pot, potName(i, split.length)));
  const note = closeCall(s, pots[0]) ?? narrowEscape(s, pots[0]) ?? oddChips(pots);
  return { by: "showdown", pots, change: changeOf(s, pots), line: lineFor(pots), note, back: 0 };
}
