/** Which topics come up, in which order, and which of their candidates. Server only, like the topics. */

import { shuffle, type Rng } from "@/game/rng";
import { TOPICS, topic, type Kind, type Topic } from "./content";

/**
 * Topics for one game. Never seen first, then whatever was longest ago. Movies
 * and shows take turns with everything else, no two are alike, and the first
 * one is something everybody has an opinion on. The game is named after the
 * pizza, so the pizza opens the first evening.
 */
export function drawDeck(rng: Rng, seen: Readonly<Record<string, number>>, count: number): string[] {
  const pile = shuffle(TOPICS, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
  const first = seen.pizza ? pile.find((t) => t.easy)! : topic("pizza");
  const deck: Topic[] = [first];
  const other: Record<Kind, Kind> = { pop: "life", life: "pop" };
  while (deck.length < count) {
    const kind = other[deck[deck.length - 1].kind];
    const free = pile.filter((t) => t.kind === kind && !deck.includes(t));
    deck.push(free.find((t) => t.set === undefined || deck.every((d) => d.set !== t.set)) ?? free[0]);
  }
  return deck.map((t) => t.id);
}

/** So many of a topic's candidates, in the order in which they stand on the bar. */
export function drawCards(t: Topic, count: number, rng: Rng): string[] {
  const rest = shuffle(t.cards.filter((c) => c !== t.always), rng);
  const cards = t.always === undefined ? rest : [t.always, ...rest];
  return shuffle(cards.slice(0, count), rng);
}
