/**
 * Plays like one of a few kinds of people, the same kind for a whole game.
 * For the shared tests only: computers don't sit on this couch, because they
 * can't pay anybody a compliment.
 */

import type { PlayerId, TableInfo } from "@/hub/contract";
import type { Rng } from "@/game/rng";
import { clamp } from "@/party/rules";
import { LIMIT } from "./engine";
import type { Move, View } from "./rules";

/** A die that always falls the same way for the same moment, so that a bot can be asked twice. */
function chance(key: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5;
    h ^= h >>> 13;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

/** How long each kind of person talks, in seconds. */
const TALKS: readonly ((die: Rng) => number)[] = [
  // Says what there is to say.
  (die) => 10 + die() * 14 + die() * 14,
  // "Nothing. It's fine."
  (die) => 1.5 + die() * 4,
  // Goes on for as long as the hook lets them, or nearly.
  (die) => 38 + die() * 26,
  // Can't be read.
  (die) => 3 + die() * 54,
  // Half a minute, more or less.
  (die) => 24 + die() * 12,
];

/** What each kind of person expects of somebody else. `before` is how long the talker went on last time. */
const BETS: readonly ((die: Rng, before: number | null, last: number | null) => number)[] = [
  // Careful: a bit under half a minute, or what they did last time.
  (die, before) => (before ?? 22) + (die() - 0.5) * 12,
  // Thinks everybody rambles.
  (die) => 42 + die() * 16,
  // Hopes it will be over soon.
  (die) => 4 + die() * 12,
  // Whatever just happened will happen again.
  (die, _before, last) => (last ?? 25) + (die() - 0.5) * 8,
  // Throws a dart.
  (die) => 1 + die() * 59,
];

export function bot(view: View, me: PlayerId, rng: Rng, table: TableInfo): Move | null {
  if (!view.mine || view.locked) return null;
  const person = chance(`${me}:${table.gameNo}`);
  const talks = TALKS[Math.floor(person() * TALKS.length)];
  const bets = BETS[Math.floor(person() * BETS.length)];
  const now = chance(`${me}:${table.gameNo}:${view.turn}:${view.subject?.text ?? ""}`);

  if (view.phase === "pick" && view.mine.offer && view.mine.pick === null) return { type: "pick", n: Math.floor(rng() * view.mine.offer.length) };
  if (view.phase === "bet" && !view.mine.talking && view.mine.bet === null) {
    const before = view.log.filter((l) => l.talker === view.talker).at(-1)?.seconds ?? null;
    return { type: "bet", n: Math.round(clamp(bets(now, before, view.log.at(-1)?.seconds ?? null) + (rng() - 0.5) * 4, 1, LIMIT)) };
  }
  if (!view.mine.talking) return null;
  const t = table.clock?.elapsed ?? 0;
  if (view.phase === "stage") return { type: "down", at: t };
  if (view.phase === "talk") {
    const spoken = t + (view.lead ?? 0);
    return spoken >= talks(now) ? { type: "up", at: spoken } : null;
  }
  return null;
}
