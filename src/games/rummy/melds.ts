/**
 * Sets and runs: telling whether cards form one, finding all of them in a
 * hand, adding to them, and the best way to lay a hand down. Knows nothing
 * about turns or players. An ace is always a one here.
 */

import { byRank, lowValue, pack, rankName, rankOf, suitOf, SUITS, SUIT_NAMES, type Card, type Rank, type Suit } from "@/cards/cards";

/** Three or four of one rank, or three or more in a row of one suit. */
export interface Group {
  kind: "set" | "run";
  /** A set in suit order, a run from low to high. */
  cards: Card[];
}

/** A group that lies on the table, and can be added to by name. */
export interface TableGroup extends Group {
  id: string;
}

/** One card that goes on something already on the table. */
export interface Addition {
  card: Card;
  /** The id of the set or run it goes on. */
  meld: string;
}

/* ------------------------------------------------------------------ */
/* What cards count                                                    */
/* ------------------------------------------------------------------ */

/** Courts and tens 10, ace 1, the rest what they say. */
export function points(card: Card): number {
  return Math.min(10, lowValue(card));
}

export function pointsOf(cards: readonly Card[]): number {
  return cards.reduce((sum, c) => sum + points(c), 0);
}

/* ------------------------------------------------------------------ */
/* One group                                                           */
/* ------------------------------------------------------------------ */

const inOrder = (cards: readonly Card[]): Card[] => byRank(cards, lowValue);

/** These cards as a set or a run, in whatever order they come, or null if they are neither. */
export function groupOf(cards: readonly Card[]): Group | null {
  if (cards.length < 3 || new Set(cards).size < cards.length) return null;
  const sorted = inOrder(cards);
  const first = sorted[0];
  if (sorted.every((c) => rankOf(c) === rankOf(first))) return { kind: "set", cards: sorted };
  const row = sorted.every((c, i) => suitOf(c) === suitOf(first) && lowValue(c) === lowValue(first) + i);
  return row ? { kind: "run", cards: sorted } : null;
}

/** What to tell somebody whose cards are neither a set nor a run. */
export function whyNoGroup(cards: readonly Card[]): string {
  if (cards.length < 3) return "A set or a run needs at least three cards.";
  if (!bestPlan(cards, []).left.length) return "That is more than one set or run. Lay them down one at a time.";
  if (cards.every((c) => suitOf(c) === suitOf(cards[0]))) {
    const ranks = cards.map(rankOf);
    if (ranks.includes("A") && ranks.includes("K")) return "An ace counts as one here, so it goes before the two, not after the king.";
    return `Those ${SUIT_NAMES[suitOf(cards[0])]} aren't in a row.`;
  }
  return "Pick three or four of the same rank, or three or more in a row of one suit.";
}

/** The card of this suit that counts `value`, from 1 for the ace to 13 for the king. */
function cardAt(value: number, suit: Suit): Card {
  return `${"A23456789TJQK"[value - 1]}${suit}`;
}

/** The cards that can still be added: at most one for a set, at most two for a run. */
export function fitting(group: Group): Card[] {
  const { cards } = group;
  if (group.kind === "set") return SUITS.map((s) => `${rankOf(cards[0])}${s}`).filter((c) => !cards.includes(c));
  const ends = [lowValue(cards[0]) - 1, lowValue(cards.at(-1)!) + 1];
  return ends.filter((v) => v >= 1 && v <= 13).map((v) => cardAt(v, suitOf(cards[0])));
}

export function added<T extends Group>(group: T, card: Card): T {
  return { ...group, cards: inOrder([...group.cards, card]) };
}

const ranksOf = (rank: Rank): string => (rank === "6" ? "sixes" : `${rankName(rank)}s`);

/** "three sevens", "hearts from five to eight" */
export function groupName(group: Group): string {
  const { cards } = group;
  if (group.kind === "set") return `${cards.length === 4 ? "four" : "three"} ${ranksOf(rankOf(cards[0]))}`;
  return `${SUIT_NAMES[suitOf(cards[0])]} from ${rankName(rankOf(cards[0]))} to ${rankName(rankOf(cards.at(-1)!))}`;
}

/* ------------------------------------------------------------------ */
/* A whole hand                                                        */
/* ------------------------------------------------------------------ */

function setsIn(hand: readonly Card[]): Group[] {
  const out: Group[] = [];
  for (const rank of new Set(hand.map(rankOf))) {
    const same = inOrder(hand.filter((c) => rankOf(c) === rank));
    if (same.length < 3) continue;
    out.push({ kind: "set", cards: same });
    // With all four, any three will do as well: the fourth may be wanted for a run.
    if (same.length === 4) for (const spare of same) out.push({ kind: "set", cards: same.filter((c) => c !== spare) });
  }
  return out;
}

function runsIn(hand: readonly Card[]): Group[] {
  const out: Group[] = [];
  for (const suit of SUITS) {
    const same = inOrder(hand.filter((c) => suitOf(c) === suit));
    for (let from = 0; from < same.length; from++) {
      let to = from + 1;
      while (to < same.length && lowValue(same[to]) === lowValue(same[from]) + to - from) {
        to++;
        if (to - from >= 3) out.push({ kind: "run", cards: same.slice(from, to) });
      }
    }
  }
  return out;
}

/** Every set and every run that could be laid down from this hand, the longest first. */
export function groupsIn(hand: readonly Card[]): Group[] {
  return [...setsIn(hand), ...runsIn(hand)].sort((a, b) => b.cards.length - a.cards.length || pointsOf(b.cards) - pointsOf(a.cards));
}

/** Only those that aren't part of a longer one. */
export function wholeGroups(groups: readonly Group[]): Group[] {
  return groups.filter((g) => !groups.some((big) => big.cards.length > g.cards.length && g.cards.every((c) => big.cards.includes(c))));
}

/** Every card of the hand that could be added to something on the table as it lies there now. */
export function additionsFrom(hand: readonly Card[], table: readonly TableGroup[]): Addition[] {
  return table.flatMap((g) => fitting(g).filter((c) => hand.includes(c)).map((card) => ({ card, meld: g.id })));
}

/** Adds loose cards to the table for as long as one fits, because one card can make room for the next. */
function addAll(loose: readonly Card[], table: readonly TableGroup[]): { adds: Addition[]; left: Card[] } {
  const adds: Addition[] = [];
  let left = [...loose];
  // Runs come first: a card that would fit a set as well only opens the way for others on a run.
  let groups = [...table].sort((a, b) => a.kind.localeCompare(b.kind));
  for (let next = additionsFrom(left, groups)[0]; next; next = additionsFrom(left, groups)[0]) {
    const { card, meld } = next;
    adds.push(next);
    left = left.filter((c) => c !== card);
    groups = groups.map((g) => (g.id === meld ? added(g, card) : g));
  }
  return { adds, left };
}

/** A way to lay a hand down. */
export interface Plan {
  groups: Group[];
  /** In an order that works, once the groups are down. */
  adds: Addition[];
  /** What stays in the hand, before one is thrown away. */
  left: Card[];
  /** What the hand still counts after the dearest card that may be thrown is gone. Nothing means going out. */
  cost: number;
}

/**
 * The way to lay down a hand that leaves the fewest points in it. `locked` is
 * a card that can't be thrown away this turn. Tries everything: every card in
 * turn is either loose or part of one of the groups it belongs to.
 */
export function bestPlan(hand: readonly Card[], table: readonly TableGroup[], locked: Card | null = null): Plan {
  let best: Plan | null = null;
  const finish = (groups: Group[], loose: Card[]) => {
    const { adds, left } = addAll(loose, table);
    const cost = pointsOf(left) - Math.max(0, ...left.filter((c) => c !== locked).map(points));
    if (!best || cost < best.cost || (cost === best.cost && left.length < best.left.length)) best = { groups, adds, left, cost };
  };
  const all = groupsIn(hand);
  const place = (rest: readonly Card[], groups: Group[], loose: Card[]) => {
    const possible = all.filter((g) => g.cards.every((c) => rest.includes(c)));
    if (!possible.length) return finish(groups, [...loose, ...rest]);
    // Cards that belong to nothing are settled at once, so that only real choices are tried.
    const card = rest.find((c) => possible.some((g) => g.cards.includes(c)))!;
    for (const g of possible) if (g.cards.includes(card)) place(rest.filter((c) => !g.cards.includes(c)), [...groups, g], loose);
    place(rest.filter((c) => c !== card), groups, [...loose, card]);
  };
  place(hand, [], []);
  return best!;
}

/**
 * How close each card is to being of use: the number of cards still missing
 * from sight that would make a set or a run with it. `seen` are cards that
 * can't come any more.
 */
export function hopes(hand: readonly Card[], seen: readonly Card[]): Record<Card, number> {
  const out: Record<Card, number> = Object.fromEntries(hand.map((c) => [c, 0]));
  for (const missing of pack()) {
    if (hand.includes(missing) || seen.includes(missing)) continue;
    const helped = new Set(groupsIn([...hand, missing]).filter((g) => g.cards.includes(missing)).flatMap((g) => g.cards));
    for (const c of helped) if (c !== missing) out[c]++;
  }
  return out;
}
