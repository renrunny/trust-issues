/** Which subjects this game will offer. */

import { shuffle, type Rng } from "@/game/rng";
import { SUBJECTS, type Shelf } from "./content";

export type Deck = Record<Shelf, string[]>;

/**
 * The top `n` of every shelf: first what no family has had before, then what
 * was longest ago.
 */
export function drawDeck(n: number, rng: Rng, seen: Readonly<Record<string, number>>): Deck {
  const top = (shelf: Shelf) =>
    shuffle(
      SUBJECTS.filter((s) => s.shelf === shelf).map((s) => s.id),
      rng,
    )
      .sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0))
      .slice(0, n);
  return { complain: top("complain"), explain: top("explain"), wonder: top("wonder"), person: top("person") };
}
