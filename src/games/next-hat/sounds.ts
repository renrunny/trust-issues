"use client";

/** What the bar sounds like, for those who have turned it on. Nothing here says anything that can't be seen. */

import { bell, fx, hiss, marimba, tone } from "@/party";

/** A palm on wood, with everything that stands on it. */
export const slap = (): void => {
  fx.slap(0, 0.6);
  fx.thud(0.01, 0.6);
  for (let i = 0; i < 4; i++) tone({ f: 1900 + i * 340, at: 0.05 + i * 0.035, len: 0.16, type: "sine", gain: 0.05 });
};
export const knob = (): void => fx.creak(0, 0.4, 0.07);
export const door = (): void => {
  fx.thud(0, 0.6);
  fx.whoosh(0.02, 0.9, 0.3);
  for (let i = 0; i < 5; i++) tone({ f: 1700 + i * 260, at: 0.12 + i * 0.05, len: 0.14, type: "sine", gain: 0.05 });
};
export const shut = (): void => fx.thud(0, 0.35);
/** Chalk that goes over the slate the wrong way. */
export const screech = (): void => {
  tone({ f: 2300, len: 0.13, type: "sawtooth", gain: 0.05, to: 3300, attack: 0.01 });
  hiss({ len: 0.15, f: 3000, to: 5200, gain: 0.16, q: 2.4 });
};
export const jump = (): void => fx.rise(0, 0.28, 0.14);
export const crack = (): void => {
  fx.knock(0, 0.5);
  hiss({ len: 0.09, f: 2600, gain: 0.3, q: 0.7 });
};
/** Whole: a till. In pieces: each a little lower than the last. */
export const land = (n: number, each: number): void => {
  if (n === 1) {
    fx.coins(0, Math.min(5, 1 + Math.ceil(each / 4)), 0.18);
    return;
  }
  for (let i = 0; i < n; i++) marimba(67 - i * 2 - (each <= 3 ? 7 : 0), i * 0.05, 0.3);
};
export const lonely = (): void => fx.tick(0, 0.2);
export const wipe = (): void => {
  hiss({ len: 0.2, f: 900, to: 1500, gain: 0.12, q: 1.4 });
  hiss({ at: 0.2, len: 0.22, f: 1400, to: 800, gain: 0.12, q: 1.4 });
};
/** Somebody writing. */
export const scribble = (): void => {
  for (let i = 0; i < 6; i++) hiss({ at: i * 0.085, len: 0.05, f: 2400 + (i % 3) * 500, gain: 0.07, q: 2 });
};
export const clack = (): void => {
  tone({ f: 760, len: 0.05, type: "triangle", gain: 0.14, to: 520, attack: 0.002 });
  hiss({ len: 0.03, f: 1800, gain: 0.12 });
};
export const down = (): void => fx.knock(0, 0.22);
export const paper = (): void => hiss({ len: 0.18, f: 3400, to: 1800, gain: 0.12, q: 0.8 });
export const ring = (): void => bell(79, 0, 0.42);
export const print = (): void => {
  for (let i = 0; i < 4; i++) tone({ f: 1250 - (i % 2) * 240, at: i * 0.045, len: 0.028, type: "square", gain: 0.05, attack: 0.001 });
};
export const winner = (): void => {
  fx.thud(0, 0.4);
  [67, 71, 74, 79].forEach((n, i) => marimba(n, 0.12 + i * 0.09, 0.34));
};
