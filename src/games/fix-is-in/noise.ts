"use client";

/** What a race sounds like. Every moment comes out of the stored race; useBeats plays them, so a pause holds them back. */

import { cue } from "@/hub/kit";
import { bell, fx, hiss, marimba, pluck, tone } from "@/party";
import { SHOW, type RaceTimes, type Run } from "./engine";
import { GLOVE, OFFER } from "./track";

export interface Noise {
  at: number;
  play(): void;
}

/** A hoof, if they had any. */
export const thud = (gain = 0.1): void => {
  tone({ f: 100 + Math.random() * 30, len: 0.09, type: "sine", gain, to: 55, attack: 0.002 });
  hiss({ len: 0.03, f: 620, gain: gain * 0.5 });
};

const snore = (): void => {
  hiss({ len: 0.7, f: 240, to: 420, gain: 0.16, q: 3, attack: 0.3 });
  hiss({ at: 0.85, len: 0.6, f: 900, to: 500, gain: 0.05, q: 2, attack: 0.1 });
};

export function raceNoises(run: Run, times: RaceTimes, /** Somebody in the room picked the winner. */ cheers: boolean, calm: boolean): Noise[] {
  const list: Noise[] = [];
  const add = (at: number, play: () => void) => list.push({ at, play });
  for (let i = 0; i < 4; i++) add(SHOW.bell + i * 0.17, () => bell(86, 0, 0.26));
  add(SHOW.gate - 0.04, () => fx.creak(0, 0.24, 0.12));
  add(SHOW.gate + 0.24, () => fx.slap(0, 0.35));

  for (const f of run.falls) {
    const at = times.at(f.at);
    if (f.kind === "slip") {
      add(at + 0.04, () => fx.splash(0, 0.24));
      continue;
    }
    // On tiptoe out of the hedge.
    add(at + GLOVE.out, () => pluck(52, 0, 0.14));
    add(at + GLOVE.out + 0.22, () => pluck(55, 0, 0.14));
    if (f.kind === "banana") {
      add(at + 0.06, () => fx.boing(0, 0.3));
      add(at + 0.78, () => fx.slap(0, 0.5));
    }
    if (f.kind === "nap") {
      [72, 67, 60].forEach((n, i) => add(at + 0.3 + i * 0.2, () => marimba(n, 0, 0.3)));
      add(at + 1.15, snore);
      add(at + 2.45, snore);
    }
    if (f.kind === "wrong") {
      add(at + GLOVE.there, () => fx.creak(0, 0.34, 0.14));
      add(at + 0.55, () => fx.whoosh(0, 0.6, 0.22));
    }
  }
  if (run.rocket) {
    const at = times.at(run.rocket.at);
    add(at - OFFER, () => fx.pop(0, 0.2));
    add(at - 0.5, () => fx.rise(0, 0.5, 0.16));
    add(at, () => fx.whoosh(0, 1.5, 0.34));
  }
  if (run.photo) {
    add(times.second + 0.05, () => {
      fx.tick(0, 0.2);
      hiss({ at: 0.03, len: 0.09, f: 3000, gain: calm ? 0.12 : 0.26 });
    });
    // In pieces, because a pause can't call a drum roll back.
    for (let at = times.second + 0.4; at < times.called - 0.2; at += 0.44) add(at, () => fx.drumroll(0, 0.44, 0.13));
  }
  if (cheers) add(times.called, () => fx.fanfare(0, 0.18));
  else {
    add(times.called + 0.15, () => fx.slap(0, 0.4));
    add(times.called + 0.8, () => cue("crickets"));
  }
  return list.sort((a, b) => a.at - b.at);
}
