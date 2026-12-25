/** Seven questions for one game, out of the whole pile. Server only, like the pile itself. */

import { shuffle, type Rng } from "@/game/rng";
import { ALL, type Question } from "./content";
import { DARK, QUESTIONS } from "./engine";

/**
 * How hard each question is. The first is one that everybody knows, because
 * then the game explains itself: the only thing left to find out is who dares
 * to stay. The dark ones have to be known too, or nobody has anything to go on.
 */
export const LEVELS: readonly (1 | 2 | 3)[] = [1, 2, 2, 1, 3, 1, 2];

/**
 * Draws the deck: never seen first, then whatever was longest ago. At most two
 * from a topic and never two running, at most one of a lookalike set, at most
 * one that has to be worked out, and no number twice. If the pile runs thin,
 * the pickiest rule goes first.
 */
export function drawDeck(rng: Rng, seen: Readonly<Record<string, number>>, easy = false): string[] {
  const pile = shuffle(ALL, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
  const deck: Question[] = [];
  for (let i = 0; i < QUESTIONS; i++) {
    const level = easy ? 1 : LEVELS[i];
    const free = pile.filter((q) => !deck.includes(q));
    const rules: ((q: Question) => boolean)[] = [
      (q) => q.level === level,
      (q) => !(i === 0 || DARK.includes(i + 1)) || q.level === 1,
      (q) => !q.sum || (q.level > 1 && deck.every((d) => !d.sum)),
      (q) => deck.every((d) => d.a !== q.a),
      (q) => q.set === undefined || deck.every((d) => d.set !== q.set),
      (q) => deck[i - 1]?.topic !== q.topic,
      (q) => deck.filter((d) => d.topic === q.topic).length < 2,
    ];
    let next: Question | undefined;
    for (let strict = rules.length; strict >= 0 && !next; strict--) next = free.find((q) => rules.slice(0, strict).every((ok) => ok(q)));
    deck.push(next!);
  }
  return deck.map((q) => q.id);
}
