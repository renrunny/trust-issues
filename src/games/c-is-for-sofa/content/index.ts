/**
 * Everything one evening needs, drawn before it starts, because only then do we
 * know what has been played before. Server only.
 */

import { pickOne, shuffle, type Rng } from "@/game/rng";
import { FIGURES, figureOf } from "./figures";
import { HOW, LOOK, WHO, type Limit } from "./limits";
import { startingWith, THINGS, type ArtId } from "./things";
import { SURE, WARMUPS, type Warmup } from "./warmups";
import { BODY, BODY_LETTERS, FOUR, THREE } from "./words";

/** Enough teams for ten people and somebody who turns up late. */
const TEAMS = 6;
/** Of three people one is alone every round, and of two both are. */
const LONERS = 2;

export interface Deck {
  /** The word of the warm-up. */
  warmup: string;
  /** Per round, one for each team. */
  words: string[][];
  /** Per round, three letters for whoever has no partner. Empty where everybody has three. */
  solo: string[][];
  /** Ids of the catches, one for each team. */
  limits: string[][];
}

const LIMITS: readonly (readonly Limit[])[] = [WHO, HOW, LOOK];

export const limitText = (id: string): string => LIMITS.flat().find((l) => l.id === id)?.text ?? "";
export const warmupOf = (word: string): Warmup => WARMUPS.find((w) => w.word === word) ?? WARMUPS[0];
/** What the TV hangs for a warm-up. */
export const artOf = (w: Warmup): ArtId[] => w.things.map((id) => THINGS[id].art);

/** Ids for table.markSeen(). */
export const wordId = (word: string): string => `word-${word.toLowerCase()}`;
export const warmupId = (word: string): string => `warmup-${word.toLowerCase()}`;

/** COLD and SOLD: one letter apart. */
export const near = (a: string, b: string): boolean => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length <= 1;

/** Never played first, in any order, then the ones played longest ago. */
function freshest<T>(items: readonly T[], id: (item: T) => string, seen: Readonly<Record<string, number>>, rng: Rng): T[] {
  return shuffle(items, rng).sort((a, b) => (seen[id(a)] ?? 0) - (seen[id(b)] ?? 0));
}

/** `short` keeps to three letters all evening. */
export function drawDeck(seen: Readonly<Record<string, number>>, rng: Rng, short = false): Deck {
  const sure = SURE.filter((word) => seen[warmupId(word)] === undefined);
  const warmup = sure.length ? pickOne(sure, rng) : freshest(WARMUPS, (w) => warmupId(w.word), seen, rng)[0].word;
  const used = [warmup];
  const draw = (list: readonly string[], n: number): string[] => {
    const mine: string[] = [];
    for (const word of freshest(list, wordId, seen, rng)) {
      if (mine.length === n) break;
      // Two words of one evening are never a letter apart, or somebody would read the wrong team's.
      if (used.some((u) => near(u, word))) continue;
      mine.push(word);
      used.push(word);
    }
    return mine;
  };
  const bodies = THREE.filter((w) => [...w].every((c) => BODY_LETTERS.includes(c)));
  const lists = short ? [THREE, THREE, bodies] : [THREE, FOUR, BODY];
  const [words, solo]: string[][][] = [[], []];
  // The last round first: only a few letters can be bent out of people, so its words are the hardest to place.
  for (const r of [2, 1, 0]) {
    words[r] = draw(lists[r], TEAMS);
    solo[r] = short || r === 0 ? [] : draw(r === 2 ? bodies : THREE, LONERS);
  }
  return { warmup, words, solo, limits: LIMITS.map((list) => freshest(list, (l) => l.id, seen, rng).slice(0, TEAMS).map((l) => l.id)) };
}

/**
 * For a team without a camera: three drawings for each letter, all of which
 * somebody would call by that letter. Among the bodies, three wooden figures,
 * one of which is the letter.
 */
export function drawings(word: string, bodies: boolean, rng: Rng): string[][] {
  if (bodies) {
    return [...word].map((letter) => {
      const mine = figureOf(letter)!;
      const like = figureOf(FIGURES[mine].or) ?? mine;
      const other = pickOne(Object.keys(FIGURES).filter((id) => id !== mine && id !== like), rng);
      return shuffle([mine, like, other], rng);
    });
  }
  const hands: string[][] = [...word].map(() => []);
  const dealt = new Set<string>();
  const choice = [...word].map((letter) => startingWith(letter));
  // The letters that few things begin with choose first, or the N in PEN would be left with what P and E don't want.
  const order = hands.map((_, i) => i).sort((a, b) => choice[a].length - choice[b].length);
  for (const i of order) {
    hands[i] = shuffle(choice[i].filter((art) => !dealt.has(art)), rng).slice(0, 3);
    hands[i].forEach((art) => dealt.add(art));
  }
  return hands;
}
