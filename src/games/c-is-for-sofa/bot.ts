/**
 * A stand-in for a person, for the tests: it has no camera, picks from the box
 * of drawings and reads other people's drawings the way people do. It cannot
 * read a photo, which is one reason why there are no computer players in this
 * game.
 */

import { pickOne, type Rng } from "@/game/rng";
import type { PlayerId, TableInfo } from "@/hub/contract";
import { FIGURES } from "./content/figures";
import { initials } from "./content/things";
import { BODY, FOUR, isRude, THREE } from "./content/words";
import type { Photo } from "./engine";
import type { Move, View } from "./rules";

/** Every word this game knows, by length. */
export const LEXICON: Readonly<Record<number, readonly string[]>> = { 3: THREE, 4: [...new Set([...FOUR, ...BODY])] };

/** Which letters a picture could stand for, and how likely each is. Null for a photo or an empty frame. */
export function lettersFor(photo: Photo | null): Record<string, number> | null {
  if (!photo?.art) return null;
  const figure = FIGURES[photo.art];
  return figure ? { [figure.is]: 0.75, [figure.or]: 0.25 } : initials(photo.art);
}

function draw(chances: Record<string, number>, rng: Rng): string {
  let at = rng();
  const letters = Object.keys(chances);
  for (const l of letters) if ((at -= chances[l]) <= 0) return l;
  return letters[letters.length - 1];
}

/**
 * Reads the way people do: say the first name that comes to mind for each
 * picture. If that spells something, that must be it. If not, look for the
 * word that fits best.
 */
export function readWord(photos: readonly (Photo | null)[], rng: Rng, care = 0.25): string {
  const chances = photos.map(lettersFor);
  const lexicon = LEXICON[photos.length];
  const fit = (word: string) => chances.reduce((sum, c, i) => sum + Math.log((c?.[word[i]] ?? 0) + (c ? 0.004 : 0.04)), 0);
  const blurted = chances.map((c) => (c ? draw(c, rng) : ".")).join("");
  if (lexicon.includes(blurted) && rng() > care) return blurted;
  // The careful look at the whole list, with a bit of a mood of their own.
  let best = pickOne(lexicon, rng);
  let most = -Infinity;
  for (const word of lexicon) {
    const score = fit(word) + rng() * 1.2;
    if (score > most) [best, most] = [word, score];
  }
  return best;
}

/** The same choice for the same person in the same place, without chance: a partner sees it happen. */
function lean(text: string, n: number): number {
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) % 100_003;
  return h % n;
}

export function playBot(view: View, me: PlayerId, rng: Rng, table: TableInfo): Move | null {
  if (view.phase === "pairs") return view.mine && !view.found.includes(me) ? { type: "ready", camera: view.mine.camera ?? false } : null;
  if (view.phase === "hunt" && view.mine?.word) {
    const { word, frames, box, camera } = view.mine;
    if (!box) return camera === null ? { type: "ready", camera: false } : null;
    const empty = frames.flatMap((f, i) => (f ? [] : [i]));
    if (!empty.length) return null;
    const slot = empty[lean(me, empty.length)];
    // Mostly the clearest drawing, now and then the prettiest.
    const hand = [...box[slot]].sort((a, b) => (lettersFor({ by: me, art: b })?.[word[slot]] ?? 0) - (lettersFor({ by: me, art: a })?.[word[slot]] ?? 0));
    return { type: "draw", slot, art: hand[lean(`${me}${word}${slot}`, 3) === 0 ? lean(`${word}${me}`, hand.length) : 0] };
  }
  if (view.phase === "read" && view.role === "read" && !view.guess?.done && view.card) {
    const word = readWord(view.card.photos, rng);
    return isRude(word) ? null : { type: "read", word, at: table.clock?.elapsed ?? 0, done: true };
  }
  return null;
}
