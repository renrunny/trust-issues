"use client";

/** What the night sounds like. There is no music: any beat would be something to lift on. */

import { fx, hiss, midi, tone, tuba } from "@/party";

/** The more awake he is, the thinner it gets; with one eye open it whistles. */
const thin = (stir: number): number => Math.max(0.3, 1 - stir * 0.17);

export const night = {
  /** The first half of a snore. In "set" this is the last sound before the heave. */
  breatheIn: (stir: number) => {
    hiss({ f: 180, to: 320, len: 0.9, gain: 0.3 * thin(stir), q: 1.6, attack: 0.5 });
    if (stir >= 3) tone({ f: 1250, to: 1600, len: 0.8, type: "sine", gain: 0.025, attack: 0.4 });
  },
  /** The second half. `long` is the relieved one after a clean heave. */
  breatheOut: (stir: number, long = false) => {
    const len = long ? 1.7 : 1.1;
    tone({ f: 90, to: 58, len, type: "sawtooth", gain: 0.13 * thin(stir), attack: 0.12, vibrato: [long ? 17 : 21, 14] });
    tone({ f: 90, to: 58, len, type: "sine", gain: 0.3 * thin(stir), attack: 0.12, vibrato: [long ? 17 : 21, 8] });
    hiss({ f: 260, to: 140, len, gain: 0.12 * thin(stir), q: 1.2, attack: 0.2 });
    if (stir >= 3) tone({ f: 1700, to: 900, len: 0.7, type: "sine", gain: 0.03, attack: 0.1 });
  },
  /** Loud on purpose: it tells people with their eyes closed that it's over. */
  strain: () => {
    fx.creak(0, 0.95, 0.36);
    tone({ f: midi(33), len: 1, type: "triangle", gain: 0.42, attack: 0.1, flat: true, vibrato: [15, 2.5] });
    tuba(33, 0, 0.3);
  },
  /** Hup. Everybody has a note of their own. */
  hup: (seat: number) => {
    const f = midi(45 + 3 * seat);
    tone({ f, to: f * 1.16, len: 0.12, type: "sawtooth", gain: 0.17, attack: 0.008 });
    tone({ f, to: f * 1.16, len: 0.14, type: "triangle", gain: 0.34, attack: 0.008 });
    hiss({ f: 700, len: 0.05, gain: 0.09 });
  },
  /** The mattress while one corner is still down: a groan that climbs, `k` from 0 to 1. Every one is short, so that it stops when the last hand goes up. */
  groan: (k: number) => {
    const f = 118 + k * 74;
    for (let i = 0; i < 3; i++) tone({ f: f + i * 9 + (i % 2) * 14, at: i * 0.075, len: 0.06, type: "sawtooth", gain: 0.1 + k * 0.05, attack: 0.006 });
  },
  /** And everybody knows who it was. */
  verdict: () => {
    tuba(36, 0, 0.34);
    tuba(31, 0.2, 0.3);
  },
  /** All of them at once. */
  chord: (people: number) => {
    [45, 52, 57, 61, 64, 69].slice(0, Math.max(3, Math.min(6, people))).forEach((n) => {
      tone({ f: midi(n), len: 0.55, type: "triangle", gain: 0.2, attack: 0.02 });
      tone({ f: midi(n), len: 0.3, type: "sawtooth", gain: 0.045, attack: 0.02 });
    });
  },
  /** He has done something: `to` is where he is in STIRS now. */
  stir: (to: number) => {
    fx.pop(0, 0.12);
    if (to === 1) fx.boing(0, 0.13);
    if (to === 2) tone({ f: 150, to: 88, len: 0.55, type: "sawtooth", gain: 0.2, attack: 0.06, vibrato: [9, 9] });
    if (to === 3) tone({ f: midi(79), len: 0.5, type: "triangle", gain: 0.26, attack: 0.003 });
    if (to === 4) fx.thud(0, 0.5);
    if (to === 5) {
      fx.thud(0, 0.5);
      fx.thud(0.16, 0.5);
      hiss({ at: 0.4, f: 420, to: 190, len: 0.9, gain: 0.2, q: 1.1, attack: 0.15 });
    }
  },
  /** Small feet in socks. `creaky` on the stairs. */
  shuffle: (creaky: boolean) => {
    for (let i = 0; i < 5; i++) hiss({ at: 0.06 + i * 0.15, f: 520 + (i % 2) * 160, len: 0.06, gain: 0.1 });
    if (creaky) for (let i = 0; i < 3; i++) fx.creak(0.28 + i * 0.16, 0.13, 0.12);
  },
  setDown: () => fx.thud(0, 0.22),
};
