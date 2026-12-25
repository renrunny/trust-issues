/** Tonight's menu: which twins come up when. Oldest first, so that a family doesn't get the same ones twice in a night. */

import { shuffle, type Rng } from "@/game/rng";
import { NUMBERS, SIGNATURE, SIGNATURE_NUMBER, TWINS, type Lips, type NumberTwins, type Twins } from "./content";
import { menusFor, planOf, PLANS } from "./engine";

/** Ids, next one first. What has been used goes to the back. */
export interface Deck {
  dishes: Record<Lips, string[]>;
  numbers: Record<Lips, string[]>;
  /** Kept aside for the order in which everybody has the same menu. */
  special: { dish: string; number: string };
}

/** The house special is what the place is named after, but only once a night. */
const NIGHT_MS = 18 * 3_600_000;

const toTheBack = (pile: readonly string[], id: string): string[] => [...pile.filter((x) => x !== id), id];

export function newDeck(seen: Readonly<Record<string, number>>, now: number, rng: Rng): Deck {
  const pile = (lips: Lips) =>
    shuffle(TWINS.filter((t) => t.lips === lips), rng)
      .sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0))
      .map((t) => t.id);
  const count = (lips: Lips) => shuffle(NUMBERS.filter((t) => t.lips === lips), rng).map((t) => t.id);
  const deck: Deck = { dishes: { same: pile("same"), tell: pile("tell") }, numbers: { same: count("same"), tell: count("tell") }, special: { dish: "", number: "" } };

  const { dish: lips, number } = PLANS.find((p) => p.special)!;
  const first = now - (seen[SIGNATURE] ?? 0) > NIGHT_MS;
  deck.special = { dish: first ? SIGNATURE : deck.dishes[lips][0], number: first ? SIGNATURE_NUMBER : deck.numbers[number][0] };
  // It stays out of the way until then.
  deck.dishes[lips] = toTheBack(deck.dishes[lips], deck.special.dish);
  deck.numbers[number] = toTheBack(deck.numbers[number], deck.special.number);
  return deck;
}

const dishTwins = (id: string): Twins => TWINS.find((t) => t.id === id)!;
const numberTwins = (id: string): NumberTwins => NUMBERS.find((t) => t.id === id)!;

/** Takes the menus for order `n` from the deck, which is changed in place. No dish is on two menus of the same order. */
export function drawMenus(deck: Deck, n: number, people: number): { dishes: Twins[]; numbers: NumberTwins[] } {
  const plan = planOf(n);
  if (plan.special) return { dishes: [dishTwins(deck.special.dish)], numbers: [numberTwins(deck.special.number)] };

  const want = menusFor(people, false);
  const pile = deck.dishes[plan.dish];
  const dishes: Twins[] = [];
  for (const id of pile) {
    const t = dishTwins(id);
    if (dishes.length < want && !dishes.some((o) => o.pair.some((d) => t.pair.includes(d)))) dishes.push(t);
  }
  const used = dishes.map((t) => t.id);
  deck.dishes[plan.dish] = [...pile.filter((id) => !used.includes(id)), ...used];

  const counts = deck.numbers[plan.number];
  const taken = counts.slice(0, want);
  deck.numbers[plan.number] = [...counts.slice(want), ...taken];
  return { dishes, numbers: taken.map(numberTwins) };
}
