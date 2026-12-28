"use client";

/** What a breakfast room sounds like, for whoever has turned it on. */

import { fx, hiss, marimba, tone } from "@/party";

/** A lever goes down: 3, 2, 1. */
export const lever = (n: number): void => {
  fx.knock(0, 0.4);
  tone({ f: 210 + n * 24, len: 0.12, type: "square", gain: 0.07, to: 120, attack: 0.002 });
  hiss({ at: 0.03, len: 0.08, f: 3200, gain: 0.1, q: 2 });
};
/** Small feet. */
export const patter = (gain = 0.13): void => [0, 0.07, 0.14, 0.21, 0.28, 0.35].forEach((at, i) => tone({ f: 330 + (i % 2) * 80, at, len: 0.04, type: "triangle", gain, to: 180, attack: 0.002 }));
export const popUp = (): void => {
  fx.pop(0, 0.26);
  tone({ f: 980, at: 0.02, len: 0.14, type: "triangle", gain: 0.07, to: 940, attack: 0.002 });
};
/** Flat. The more it paid, the higher the note. */
export const squash = (step: number): void => {
  fx.slap(0, 0.55);
  tone({ f: 170, len: 0.13, type: "sine", gain: 0.45, to: 48, attack: 0.002 });
  marimba([72, 76, 79, 84][step] ?? 72, 0.05, 0.34);
  hiss({ at: 0.03, len: 0.12, f: 3800, gain: 0.12, q: 1.6 });
};
/** Not yet. */
export const sizzle = (): void => hiss({ len: 0.26, f: 5200, to: 3000, gain: 0.2, q: 1.4 });
/** It strolls off and whistles two notes. */
export const stroll = (): void => {
  tone({ f: 1180, at: 0.12, len: 0.16, type: "sine", gain: 0.13, to: 1320 });
  tone({ f: 990, at: 0.34, len: 0.24, type: "sine", gain: 0.13, to: 880 });
};
export const lampsOut = (): void => {
  fx.thud(0, 0.4);
  fx.fall(0.02, 0.4, 0.1);
};
export const stampede = (): void => {
  fx.drumroll(0, 0.85, 0.26);
  patter(0.16);
};
export const allUp = (): void => {
  fx.thud(0, 0.7);
  hiss({ len: 0.5, f: 4600, to: 2600, gain: 0.12, q: 1.2 });
};
export const ding = (): void => fx.ding(0, 0.4);
/** A slice lands in a rack. */
export const slice = (step: number, gain = 0.2): void => {
  tone({ f: 300 + step * 55, len: 0.06, type: "triangle", gain, to: 210, attack: 0.002 });
  hiss({ len: 0.05, f: 2200, gain: gain * 0.7, q: 1.2 });
};
export const thud = (): void => {
  fx.thud(0, 0.7);
  hiss({ at: 0.02, len: 0.12, f: 2400, gain: 0.18 });
};
export const crown = (): void => fx.fanfare(0, 0.17);
