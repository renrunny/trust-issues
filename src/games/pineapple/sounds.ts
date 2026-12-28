"use client";

/** What the committee room sounds like, for those who have turned the sound on. Everything here can also be seen. */

import { bell, fx, hiss, marimba, tone } from "@/party";

/** A ball of black wood against a shoe, and a little higher with every one. */
export const click = (i: number): void => {
  const f = 520 * 1.05 ** Math.min(i, 12);
  tone({ f, len: 0.07, type: "sine", gain: 0.5, to: f * 0.8, attack: 0.001 });
  tone({ f: f * 2.7, len: 0.035, gain: 0.25, to: f * 2.2, attack: 0.001 });
  hiss({ len: 0.02, f: 2400, gain: 0.2 });
};
/** Somebody has tapped: paper, and a creak of the knees. */
export const tap = (): void => hiss({ len: 0.05, f: 2600, to: 1400, gain: 0.16, q: 1.2 });
/** The towel lets itself down on the wood. */
export const squelch = (): void => {
  hiss({ len: 0.09, f: 500, to: 260, gain: 0.35, q: 1.4 });
  tone({ f: 210, len: 0.08, type: "sine", gain: 0.2, to: 130 });
};
/** Over it goes, shoes last. */
export const topple = (): void => {
  fx.creak(0, 0.3, 0.12);
  fx.thud(0.4, 0.6);
};
export const skid = (): void => hiss({ len: 0.5, f: 2400, to: 500, gain: 0.26, q: 1.1, attack: 0.05 });
/** Cardboard, turned over: here is another one of us. */
export const face = (i: number): void => {
  hiss({ len: 0.05, f: 1800 + i * 120, gain: 0.3, q: 1.6 });
  tone({ f: 300 + i * 24, len: 0.06, type: "sine", gain: 0.24, to: 220 + i * 24, attack: 0.002 });
  marimba([60, 62, 64, 65, 67, 69, 71, 72][i % 8], 0.06, 0.4);
};
export const coin = (): void => bell(88, 0, 0.3);
export const strike = (): void => {
  fx.knock(0, 0.8);
  fx.thud(0, 0.7);
};
export const frame = (): void => fx.thud(0, 0.45);
export const points = (n: number): void => fx.coins(0, Math.min(5, n), 0.16);
export const wobble = (): void => fx.creak(0, 1.2, 0.1);
