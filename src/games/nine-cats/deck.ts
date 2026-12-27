/** Which subjects come up, and in which order. Server only, like the subjects. */

import { shuffle, type Rng } from "@/game/rng";
import { subject, SUBJECTS, type Kind, type Subject } from "./content";
import { ROUNDS, SPARES } from "./engine";

/** Two people need more to count than eight: below this many between all of them it is over before it began. */
export const ENOUGH = 2.8;
export const enoughFor = (s: Subject, people: number): boolean => s.typ * people >= ENOUGH;

/** At most this many with three digits in a game. */
const BIG = 2;
/** The very first subject a room ever gets. It is the one in the title and in "How to play", so it explains the game. */
export const OPENER = "cats";
/** What the first subject of a game is like: small, quick, and nothing to dig out of a pocket. */
const easy = (s: Subject) => !s.big && !s.look && !s.most && s.typ <= 5;
/** The last one counts three times, so it is about people and not about who can count pockets. A spare can end up there, too. */
const last = (s: Subject) => !s.big && !s.look && s.typ >= 1.4;

/**
 * Draws a whole game and some spares for "Not this one". Never seen first, then
 * whatever was longest ago; cats before anything else. About a third of each kind and never two of a kind
 * running, at most one of a lookalike set. If the pile runs thin, the pickiest
 * rule goes first.
 */
export function drawDeck(rng: Rng, seen: Readonly<Record<string, number>>, people: number): string[] {
  const pile = shuffle(SUBJECTS, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
  const opener = seen[OPENER] === undefined;
  const kinds: Kind[] = opener ? [subject(OPENER).kind, ...shuffle<Kind>(["pop", "now"], rng)] : shuffle<Kind>(["pop", "life", "now"], rng);
  const deck: Subject[] = [];
  for (let i = 0; i < ROUNDS + SPARES; i++) {
    const free = pile.filter((s) => !deck.includes(s));
    const rules: ((s: Subject) => boolean)[] = [
      (s) => enoughFor(s, people),
      (s) => (i === 0 ? (opener ? s.id === OPENER : easy(s)) : i >= ROUNDS - 1 ? last(s) : true),
      (s) => s.set === undefined || deck.every((d) => d.set !== s.set),
      (s) => !s.big || deck.filter((d) => d.big).length < BIG,
      (s) => i >= ROUNDS || s.kind === kinds[i % 3],
      // Two that send people into their pockets are enough.
      (s) => !s.look || deck.filter((d) => d.look).length < 2,
    ];
    let next: Subject | undefined;
    for (let strict = rules.length; strict >= 0 && !next; strict--) next = free.find((s) => rules.slice(0, strict).every((ok) => ok(s)));
    deck.push(next!);
  }
  return deck.map((s) => s.id);
}
