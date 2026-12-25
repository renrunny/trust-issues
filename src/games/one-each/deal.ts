/** Which sets a game gets, and in what order. All of it is drawn at the start, because that is when the hub knows what this family has seen. */

import { shuffle, type Rng } from "@/game/rng";
import { OPEN, PEOPLE } from "./content/family";
import { LISTS } from "./content/lists";
import type { FamilyCard, ListCard } from "./content/types";

/**
 * exact: as many names as people, so everybody is needed.
 * bigger: more names than people. "Any four of the seven."
 * The last set isn't drawn: it is the biggest crash of the night, once more.
 */
type Slot = "exact" | "bigger" | "people" | "open";

/** Clean sets first. From the middle on, every other set is about the family. */
const SMALL_ROOM: Slot[] = ["exact", "exact", "exact", "bigger", "people", "exact", "open", "bigger", "people"];
/** There are fewer famous nines than famous fours, so a crowd gets more of its own. */
const BIG_ROOM: Slot[] = ["exact", "exact", "open", "exact", "people", "open", "bigger", "people", "open"];
/** All drawn sets and the encore. */
export const SETS = SMALL_ROOM.length + 1;
/** How many sets open the game with something people have feelings about. This is where a family leans in or doesn't. */
const OPENING_SETS = 2;
/** Sets from before a ten-year-old's time, in one game. More of them and it is one person's quiz. */
const MOST_GROWN = 2;
/** The set that is a Christmas one, if there is one they haven't had. */
const XMAS_SET = 2;

export function slots(people: number, gameNo: number): Slot[] {
  const shape = [...(people >= 9 ? BIG_ROOM : SMALL_ROOM)];
  // Take turns: two rounds of blame one night, two rounds of "this house" the next.
  if (people < 9 && gameNo % 2 === 0) shape[8] = "open";
  // With two people there is only one other person to blame.
  return people < 3 ? shape.map((s) => (s === "people" ? "open" : s)) : shape;
}

const DAY = 86_400_000;
/** After this long, a set counts as new again. */
const FORGET_DAYS = 150;

/** Late November to early January. */
export function isChristmas(now: number): boolean {
  const d = new Date(now);
  const day = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  return day >= 1120 || day <= 106;
}

interface Draw {
  people: number;
  gameNo: number;
  kids: boolean;
  now: number;
  seen: Readonly<Record<string, number>>;
  rng: Rng;
}

/** The ids of every set but the last. */
export function deal({ people, gameNo, kids, now, seen, rng }: Draw): string[] {
  const xmas = isChristmas(now);
  const deck: string[] = [];
  const lists: ListCard[] = [];

  const known = (id: string) => (now - (seen[id] ?? -Infinity)) / DAY < FORGET_DAYS;
  /** The cheapest card wins, and chance decides among equals. */
  const draw = <C extends { id: string }>(cards: readonly C[], cost: (c: C) => number): C => {
    const met = cards.filter((c) => known(c.id)).map((c) => seen[c.id]);
    // 0 for a set they haven't met, 100 for the one from longest ago, almost 300 for the latest. Their order counts
    // and not the days: few sets are large enough for ten people, and tonight's would come back in every game.
    const stale = (id: string) => (known(id) ? 100 + (200 * met.filter((at) => at < seen[id]).length) / met.length : 0);
    const left = shuffle(cards.filter((c) => !deck.includes(c.id)), rng).map((c) => ({ c, cost: stale(c.id) + cost(c) }));
    return left.reduce((a, b) => (b.cost < a.cost ? b : a)).c;
  };

  const box = LISTS.filter((c) => c.names.length >= people && (xmas || !c.xmas) && (kids ? c.level !== "grown" : c.level !== "kids"));
  // For two people a famous three is as close as it gets.
  const exact = Math.max(3, people);
  const misfit = (slot: Slot, size: number) => {
    if (slot === "exact") return size === exact ? 0 : 20 + 2 * (size - exact);
    return size <= exact ? 40 : Math.max(0, size - people - 5) * 5;
  };
  /** The world is for variety; movies, music and food are what people came for. */
  const plain = (c: ListCard) => (c.topic === "world" || c.topic === "home") && !c.opener;

  slots(people, gameNo).forEach((slot, i) => {
    if (slot === "people" || slot === "open") {
      const cards: FamilyCard[] = (slot === "people" ? PEOPLE : OPEN).filter((c) => xmas || !c.xmas);
      deck.push(draw(cards, () => 0).id);
      return;
    }
    const opening = i < OPENING_SETS;
    const grown = lists.filter((l) => l.level === "grown").length;
    const card = draw(
      box,
      (c) =>
        misfit(slot, c.names.length) +
        (opening && !c.opener ? (c.level === "easy" ? 30 : 60) : 0) +
        (c.level === "grown" && grown >= MOST_GROWN ? 30 : 0) +
        (c.later ? 15 : 0) +
        (plain(c) ? 5 : 0) +
        lists.filter((l) => l.topic === c.topic).length * 8 +
        (lists.some((l) => l.like?.some((k) => c.like?.includes(k))) ? 25 : 0) +
        (xmas && i === XMAS_SET && !c.xmas ? 20 : 0) +
        (kids && c.level === "easy" ? 2 : 0),
    );
    lists.push(card);
    deck.push(card.id);
  });
  return deck;
}
