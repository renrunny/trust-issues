"use client";

/** What the alley sounds like, for those who have turned the sound on. Everything here can also be seen. */

import { fx, hiss, tone } from "@/party";

/** A paw on wood. A little higher with every cat. */
export const paw = (i: number): void => {
  const f = 210 * 1.045 ** i;
  tone({ f, len: 0.11, type: "sine", gain: 0.5, to: f * 0.62, attack: 0.002 });
  tone({ f: f * 3.4, len: 0.05, gain: 0.22, to: f * 2.4, attack: 0.002 });
  hiss({ len: 0.035, f: 1100, gain: 0.2 });
};

/** One cat, more or less on a note. */
const meow = (f: number, at: number, len: number, gain: number) => {
  tone({ f: f * 0.82, at, len: len * 0.4, type: "sawtooth", gain, to: f * 1.06, attack: 0.05, vibrato: [7, f * 0.02] });
  tone({ f: f * 1.06, at: at + len * 0.36, len: len * 0.64, type: "sawtooth", gain, to: f * 0.8, attack: 0.03, vibrato: [6, f * 0.03] });
};
/** They all sing, and no two the same song. */
export const chord = (): void => [392, 440, 466, 587, 622].forEach((f, i) => meow(f, i * 0.05, 1.1 + (i % 3) * 0.18, 0.07));
export const mew = (): void => meow(520, 0, 0.5, 0.1);

/** A blind goes up. The last one doesn't make a sound. */
export const blind = (): void => {
  for (let i = 0; i < 5; i++) hiss({ at: i * 0.026, len: 0.022, f: 1800 + i * 160, gain: 0.2, q: 2 });
};
export const throwIt = (): void => fx.whoosh(0, 0.32, 0.26);
export const bump = (): void => fx.thud(0, 0.6);
export const slam = (): void => {
  fx.thud(0, 0.7);
  hiss({ at: 0.02, len: 0.18, f: 3200, gain: 0.25, q: 0.5 });
};
export const click = (): void => tone({ f: 900, len: 0.03, type: "square", gain: 0.12, attack: 0.001 });
export const points = (): void => fx.ding(0, 0.3);
