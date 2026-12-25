/** Who says what, and in which order. Everybody only knows their own line, and what it answers. */

import { randInt, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { MOST_LINES, nightOf, STRETCHES } from "./engine";
import { mentions, piecesOf, type Kind } from "./lines";

/** Everybody's line for one stretch. */
export interface Part {
  /** Which line, e.g. "pair:foot:1". */
  key: string;
  /** Whose line this one answers. */
  cue: PlayerId | null;
  /** Who has to be done first. The one with the question, or whoever finished the conversation before this one. */
  after: PlayerId | null;
  /** Who {name} and {thing} are, if the line talks about somebody. */
  about: PlayerId | null;
}
/** In the order in which it should be said, if there is one. */
export type Script = Record<PlayerId, Part>;

/** What is left to be dealt, best first. */
export type Deck = Record<Kind, string[]>;

/** More than a game of ten people can use. A scene for everybody at the table can't be about one of them, and only a few are, so among ten there is always one that isn't. */
const DRAW: Record<Kind, number> = { solo: 20, aside: 10, pair: 16, scene: 10 };

/** Never said before comes first, then whatever was said longest ago. */
export function newDeck(rng: Rng, seen: Readonly<Record<string, number>>): Deck {
  const top = (kind: Kind) =>
    shuffle(piecesOf(kind), rng)
      .sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0))
      .slice(0, DRAW[kind]);
  return { solo: top("solo"), aside: top("aside"), pair: top("pair"), scene: top("scene") };
}

/** Takes the best piece that works at this table: a line about somebody needs somebody to be about. */
function take(deck: Deck, kind: Kind, company: boolean): string {
  const i = deck[kind].findIndex((p) => company || !mentions(p));
  const [piece] = deck[kind].splice(Math.max(0, i), 1);
  if (deck[kind].length === 0) deck[kind] = piecesOf(kind).filter((p) => company || !mentions(p));
  return piece;
}

/**
 * Who has a line in this stretch. Up to six: everybody. Above that the first
 * stretch of a night is for one half of the room and the second for the other.
 */
export function speakersFor(stretch: number, able: readonly PlayerId[], spoken: Readonly<Record<PlayerId, number>>, before: readonly PlayerId[], rng: Rng): PlayerId[] {
  if (able.length <= MOST_LINES) return [...able];
  const second = stretch % 2 === 0;
  // Whoever spoke just now only speaks again if the other half has become too small.
  const again = (id: PlayerId) => (second && before.includes(id) ? 1 : 0);
  const fresh = able.filter((id) => !again(id)).length;
  const want = Math.min(MOST_LINES, second ? Math.max(fresh, Math.floor(able.length / 2)) : Math.ceil(able.length / 2));
  return shuffle(able, rng)
    .sort((a, b) => again(a) - again(b) || (spoken[a] ?? 0) - (spoken[b] ?? 0))
    .slice(0, want);
}

/**
 * Whoever had to speak early last time speaks late now, because she is more
 * awake then and it pays more. And nobody gets the same partner twice running.
 * The fairest of a few hundred shuffles.
 */
function fairOrder(speakers: readonly PlayerId[], sooner: Readonly<Record<PlayerId, number>>, last: Script, rng: Rng): PlayerId[] {
  const met = (x: PlayerId, y: PlayerId) => last[x]?.cue === y || last[y]?.cue === x;
  let best: PlayerId[] = [];
  let least = Infinity;
  for (let tries = 0; tries < 200; tries++) {
    const order = shuffle(speakers, rng);
    // Pairs, and with an odd number the last one has a remark on the answer before.
    const partner = (i: number) => (i % 2 || (i > 0 && i === order.length - 1) ? order[i - 1] : null);
    const cost = order.reduce((sum, id, i) => sum + ((sooner[id] ?? 0) + order.length - i) ** 2 + (partner(i) && met(partner(i)!, id) ? 100 : 0), 0);
    if (cost < least) [best, least] = [order, cost];
  }
  return best;
}

interface Dealt {
  script: Script;
  /** Pieces that are now used up. */
  used: string[];
}

/**
 * Hands out the lines. Night one: a sentence each, whenever you like. Then
 * questions and answers, one after the other, and for the last stretch one
 * long conversation. Whoever is left over gets a remark on the last answer.
 *
 * Later in a conversation she is more awake and a line is worth more. That
 * goes round, and `sooner` counts how early everybody has had to speak so far.
 * In the last one whoever is ahead opens, and whoever is behind has the last word.
 */
export function deal(a: { stretch: number; speakers: readonly PlayerId[]; room: readonly PlayerId[]; deck: Deck; sooner: Record<PlayerId, number>; last: Script; scores: Readonly<Record<PlayerId, number>>; rng: Rng }): Dealt {
  const { stretch, speakers, room, deck, sooner, last, scores, rng } = a;
  const script: Script = {};
  const used: string[] = [];
  let before: PlayerId | null = null;
  const talk = (kind: Kind, cast: readonly PlayerId[], cue: PlayerId | null = null) => {
    const others = room.filter((id) => !cast.includes(id));
    const piece = take(deck, kind, others.length > 0);
    used.push(piece);
    const about = mentions(piece) ? others[randInt(rng, others.length)] : null;
    cast.forEach((id, i) => {
      script[id] = { key: `${piece}:${i}`, cue: i ? cast[i - 1] : cue, after: before, about };
      if (kind !== "solo") before = id;
    });
  };

  if (nightOf(stretch) === 1 || speakers.length === 1) {
    for (const id of speakers) talk("solo", [id]);
    return { script, used };
  }

  const order = stretch < STRETCHES ? fairOrder(speakers, sooner, last, rng) : shuffle(speakers, rng).sort((x, y) => (scores[y] ?? 0) - (scores[x] ?? 0));
  order.forEach((id, i) => (sooner[id] = (sooner[id] ?? 0) + order.length - i));
  const n = order.length;
  let i = 0;
  if (stretch === STRETCHES && n >= 3) {
    // Six: two of them warm up. Five: the last one has a remark on it all.
    if (n > 5) talk("pair", order.slice(0, (i = 2)));
    talk("scene", order.slice(i, (i += 4)));
  }
  for (; i + 1 < n; i += 2) talk("pair", order.slice(i, i + 2));
  if (i < n) talk("aside", [order[i]], order[i - 1]);
  return { script, used };
}
