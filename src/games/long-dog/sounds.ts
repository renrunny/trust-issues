"use client";

/** What the way home sounds like, for those who have turned the sound on. Everything here can also be seen. */

import { fx, hiss, marimba, tone, tuba } from "@/party";

/** Every pair of legs has its own note. When a thing goes through under all of them, it is a tune. */
const SCALE = [79, 76, 74, 72, 69, 67, 64, 62] as const;
export const clean = (place: number): void => marimba(SCALE[place % SCALE.length], 0, 0.4);
export const hop = (): void => fx.pop(0, 0.18);
export const down = (): void => tone({ f: 300, len: 0.16, type: "sine", gain: 0.22, to: 150, attack: 0.005 });
/** Paws, and then what was in the way. */
export const trip = (): void => {
  fx.boing(0, 0.2);
  for (let i = 0; i < 4; i++) hiss({ at: 0.05 + i * 0.07, len: 0.03, f: 1500 - i * 200, gain: 0.22, q: 2 });
};
export const bonk = (): void => {
  tone({ f: 520, len: 0.16, type: "sine", gain: 0.35, to: 340, attack: 0.002 });
  fx.boing(0.06, 0.14);
};
export const knot = (): void => tone({ f: 240, len: 0.09, type: "square", gain: 0.07, to: 200 });

const meow = (f: number, at: number, len: number, gain: number) => {
  tone({ f: f * 0.8, at, len: len * 0.4, type: "sawtooth", gain, to: f * 1.1, attack: 0.03, vibrato: [8, f * 0.02] });
  tone({ f: f * 1.1, at: at + len * 0.36, len: len * 0.64, type: "sawtooth", gain, to: f * 0.7, attack: 0.03, vibrato: [7, f * 0.04] });
};
/** She is awake. */
export const scream = (): void => {
  meow(740, 0, 0.8, 0.16);
  hiss({ at: 0.1, len: 0.7, f: 5200, gain: 0.16, q: 0.6 });
};
/** All along his back. */
export const fright = (): void => fx.rise(0, 0.35, 0.12);

export const sniff = (): void => {
  for (const at of [0, 0.19, 0.38]) hiss({ at, len: 0.11, f: 2600, to: 3800, gain: 0.13, q: 1.2, attack: 0.05 });
};
export const slide = (): void => tone({ f: 340, len: 0.7, type: "sine", gain: 0.1, to: 700, attack: 0.1 });
export const gulp = (): void => {
  tone({ f: 180, len: 0.12, type: "sine", gain: 0.4, to: 90 });
  tone({ f: 420, at: 0.16, len: 0.12, type: "sine", gain: 0.25, to: 210 });
};
export const gone = (): void => {
  fx.whoosh(0, 0.4, 0.2);
  for (let i = 0; i < 5; i++) hiss({ at: 0.25 + i * 0.07, len: 0.04, f: 900, gain: 0.16, q: 1 });
};

export const getsUp = (): void => {
  [48, 52, 55].forEach((n, i) => tuba(n, i * 0.2, 0.24));
};
export const sigh = (): void => hiss({ len: 1, f: 900, to: 320, gain: 0.16, q: 0.8, attack: 0.25 });
export const thump = (): void => fx.thud(0, 0.4);
export const light = (): void => tone({ f: 1500, len: 0.03, type: "square", gain: 0.12, attack: 0.001 });
export const door = (): void => fx.creak(0, 0.6, 0.1);
export const page = (): void => hiss({ len: 0.07, f: 2400, gain: 0.08, q: 0.7 });
export const ready = (): void => fx.pop(0, 0.24);
/** He is home. Four notes, and none of them hurries. */
export const home = (): void => [67, 72, 76, 79].forEach((n, i) => marimba(n, i * 0.24, 0.34));
