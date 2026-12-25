/**
 * How the computer plays, from nothing but its own view. It knocks like a
 * person (a bit fast, a bit uneven) and listens like one: it holds the rhythm
 * against each of the twelve titles, with a poor memory for both.
 */

import { pickOne, randInt, type Rng } from "@/game/rng";
import { gapsIn, gapsOf, notesOf, rhythmGap } from "./engine";
import { VOICE_IDS } from "./instruments";
import type { Move, View } from "./rules";
import type { Sound } from "./timing";
import { TUNE } from "./tunes";

/** Taps for a song that should go `ideal`: a tempo of one's own, uneven gaps, and now and then a wobble. */
export function knockLike(ideal: readonly number[], rng: Rng, sloppy = 0.12): number[] {
  const speed = 0.85 + rng() * 0.35;
  let at = 0;
  return ideal.map((t, i) => {
    if (i > 0) {
      const wobble = rng() < 0.04 ? 1.6 : 1;
      at += (t - ideal[i - 1]) * speed * wobble * (1 + (rng() + rng() - 1) * sloppy * 2);
    }
    return Math.round(at);
  });
}

/**
 * Which of these titles was that? `fuzz` is how badly it listens: 0 always
 * finds the closest rhythm, 0.5 is guessing with an opinion. `tune`: the notes,
 * if there were any.
 */
export function hear(titles: readonly string[], taps: readonly number[], tune: readonly Sound[] | null, rng: Rng, fuzz = 0.45): string {
  let best = titles[0];
  let least = Infinity;
  for (const id of titles) {
    const t = TUNE[id];
    let far = rhythmGap(gapsIn(taps), gapsOf(t));
    if (tune?.length) {
      // A tune is known by the way it goes up and down, whatever note it starts on.
      const skip = notesOf(t).findIndex((n) => n.tap === tune[0].tap);
      const want = skip < 0 ? [] : notesOf(t).slice(skip);
      const off = tune.slice(1).filter((n, i) => n.note - tune[i].note !== (want[i + 1]?.note ?? 99) - (want[i]?.note ?? 0)).length;
      far += (off / Math.max(1, tune.length - 1)) * 1.6;
    }
    far += rng() * fuzz * 2;
    if (far < least) [best, least] = [id, far];
  }
  return best;
}

export function bot(view: View, rng: Rng): Move | null {
  const { me, phase } = view;
  if (!me) return null;
  if (phase === "voice") return me.gift?.voice ? null : { type: "voice", voice: pickOne(VOICE_IDS, rng) };
  if (phase === "song") return me.song || !me.offers ? null : { type: "song", song: pickOne(me.offers, rng).id };
  if (me.role === "performer") {
    if (phase === "live" && me.act) return { type: "taps", at: knockLike(me.act.at, rng) };
    // Everybody thinks it was obvious.
    if (me.ask !== undefined && me.said === undefined) return { type: "say", n: rng() < 0.55 ? me.ask : randInt(rng, me.ask + 1) };
    return null;
  }
  if (me.role !== "guesser" || !view.board || !view.play || me.guess) return null;
  const titles = view.board.map((b) => b.id).filter((id) => id !== me.struck);
  return { type: "guess", title: hear(titles, view.play.taps, view.play.tune ?? me.part?.tune ?? null, rng) };
}
