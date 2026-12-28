/**
 * How the computer plays Gin. It knows its own cards, the discards, which it
 * remembers like anybody who pays attention, and what the other one took from
 * them in plain sight. Nothing else.
 *
 * It asks two things of every card it could throw: what is the rest of the hand
 * worth, with all that could still come to it, and what are the odds that the
 * other one is waiting for this very card?
 */

import { lowValue, pack, rankOf, SUITS, suitOf, without, type Card } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { arrange, deadwoodAfterThrow, deadwoodOf, points } from "./melds";
import type { Move } from "./rules";
import type { MyView, View } from "./view";

// Settled by playing thousands of deals, each of them from both sides of the table.
/** What the next draw is likely to take off by putting a small card in the place of a big one, and how much of that counts. */
const SWAP = 0.5;
/** The same for a card that makes a set or a run. This counts for several draws, because a hand has several left. */
const MELD = 3;
/** What it costs to throw a card the other one is sure to want. */
const DANGER = 6;
/** What it costs to take a card openly: the other one now knows about it. */
const SHOWN = 1;
/** A throw that leaves this much more than the best one breaks something up, and isn't worth a thought. */
const TOO_MUCH = 12;

/**
 * When it knocks: at the beginning of a hand as soon as it may, and then it wants this much less loose
 * for every card gone from the stock, because the other hand gets better too. Always knocking with ten
 * wins just as much, but then nobody would have to wonder.
 */
const KNOCK_AT = 14;
const EACH_CARD = 0.35;
/** What the stock begins with. */
const ALL_CARDS = 31;
/** With no more than this it always knocks, unless it goes for gin. */
const SURE = 3;
/** With this many cards that would make gin, and enough of the stock left to wait for one, it goes for that instead. */
const HOPES = 4;
const ENOUGH = 10;
/** Its nerves, this much up or down, so that nobody can read a hand from a knock. */
const MOOD = 1.5;

/** The most that may be loose for a knock, for the computer's own sums. */
const MAY_KNOCK = 10;

const PACK = pack();

/** What it knows about the cards it can't see. */
interface Known {
  /** Cards that could still come: not in its own hand, not thrown, and not seen going to the other player. */
  unseen: Card[];
  /** Cards nobody can use any more, or that it holds itself. */
  dead: Set<Card>;
  /** What the other one took from the discards and still holds. */
  theirs: Set<Card>;
}

function knownFrom(view: View, mine: MyView, me: PlayerId): Known {
  const theirs = new Set(Object.entries(view.players).flatMap(([id, p]) => (id === me ? [] : p.holds)));
  const dead = new Set([...mine.hand, ...view.pile]);
  return { unseen: PACK.filter((c) => !dead.has(c) && !theirs.has(c)), dead, theirs };
}

/* ------------------------------------------------------------------ */
/* What a hand is worth                                                */
/* ------------------------------------------------------------------ */

/** Could be in one set, or in one run of three. */
const goesWith = (a: Card, b: Card): boolean => rankOf(a) === rankOf(b) || (suitOf(a) === suitOf(b) && Math.abs(lowValue(a) - lowValue(b)) <= 2);

/** What is loose in ten cards, and what the next card from the stock takes off that on average: by being small, and by making a set or a run. */
function outlook(ten: readonly Card[], unseen: readonly Card[]): { loose: number; swap: number; meld: number } {
  const { loose, deadwood } = arrange(ten);
  const dearest = loose.length ? points(loose.at(-1)!) : 0;
  let swap = 0;
  let meld = 0;
  for (const c of unseen) {
    const small = Math.max(0, dearest - points(c));
    swap += small;
    if (ten.filter((x) => goesWith(x, c)).length >= 2) meld += Math.max(0, deadwood - small - deadwoodAfterThrow([...ten, c]));
  }
  return { loose: deadwood, swap: swap / unseen.length, meld: meld / unseen.length };
}

/** Ten cards as a number of loose points, less what they promise. The lower the better. */
function worth(ten: readonly Card[], unseen: readonly Card[]): number {
  const { loose, swap, meld } = outlook(ten, unseen);
  return loose - SWAP * swap - MELD * meld;
}

/* ------------------------------------------------------------------ */
/* What the other one may be waiting for                               */
/* ------------------------------------------------------------------ */

/** Every two cards that would make a set or a run with this one. */
function partners(card: Card): [Card, Card][] {
  const [a, b, c] = SUITS.filter((s) => s !== suitOf(card)).map((s) => `${rankOf(card)}${s}`);
  const row = PACK.filter((x) => suitOf(x) === suitOf(card));
  const at = (by: number) => row.find((x) => lowValue(x) === lowValue(card) + by);
  const runs = [[at(-2), at(-1)], [at(-1), at(1)], [at(1), at(2)]].filter((two): two is [Card, Card] => !!two[0] && !!two[1]);
  return [[a, b], [a, c], [b, c], ...runs];
}

/** From 0 to 1: how likely it is that the other one has a place for this card. */
function danger(card: Card, { unseen, dead, theirs }: Known): number {
  const chance = (10 - theirs.size) / unseen.length;
  const has = (c: Card) => (theirs.has(c) ? 1 : dead.has(c) ? 0 : chance);
  return Math.min(1, partners(card).reduce((sum, [a, b]) => sum + has(a) * has(b), 0));
}

/* ------------------------------------------------------------------ */
/* Deciding                                                            */
/* ------------------------------------------------------------------ */

function knocks(view: View, left: number, rng: Rng): boolean {
  const gone = ALL_CARDS - view.stock;
  return left <= SURE || left <= KNOCK_AT - gone * EACH_CARD + (rng() * 2 - 1) * MOOD;
}

/** Whether the turned-up card is better than a card from the stock, which nobody knows and nobody sees. */
function wantsTop(view: View, mine: MyView, me: PlayerId, rng: Rng): boolean {
  const { card, left } = mine.top!;
  if (left < mine.deadwood && left <= MAY_KNOCK && knocks(view, left, rng)) return true;
  const { unseen } = knownFrom(view, mine, me);
  const now = outlook(mine.hand, unseen);
  const fromStock = now.loose - (1 + SWAP) * now.swap - (1 + MELD) * now.meld;
  const tens = mine.hand.map((out) => [...without(mine.hand, [out]), card]).filter((ten) => deadwoodOf(ten) <= left + TOO_MUCH);
  return Math.min(...tens.map((ten) => worth(ten, unseen))) + SHOWN < fromStock;
}

function chooseThrow(view: View, mine: MyView, me: PlayerId, rng: Rng): Move {
  const least = mine.throws.find((x) => x.card === mine.best)!;
  const known = knownFrom(view, mine, me);
  if (least.knock) {
    const ten = without(mine.hand, [least.card]);
    if (least.left && view.stock >= ENOUGH && known.unseen.filter((c) => !deadwoodAfterThrow([...ten, c])).length >= HOPES) return { type: "throw", card: least.card };
    if (knocks(view, least.left, rng)) return { type: "throw", card: least.card, knock: true };
  }

  const costs = mine.throws
    .filter((x) => x.left <= least.left + TOO_MUCH)
    .map(({ card }) => ({ card, cost: worth(without(mine.hand, [card]), known.unseen) + DANGER * danger(card, known) }));
  return { type: "throw", card: costs.reduce((best, x) => (x.cost < best.cost ? x : best)).card };
}

/** A move for the owner of this view, or null if it isn't their turn. */
export function chooseMove(view: View, me: PlayerId, rng: Rng): Move | null {
  const { mine } = view;
  if (!mine || view.turn !== me || view.forced) return null;
  if (view.phase === "throw") return chooseThrow(view, mine, me, rng);
  if (wantsTop(view, mine, me, rng)) return { type: "draw", from: "pile" };
  return mine.canPass ? { type: "pass" } : { type: "draw", from: "stock" };
}
