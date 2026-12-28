"use client";

/** For phones that have their sound on. Nothing depends on any of it. */

import { bell, brass, fx, hiss, marimba, midi, tone, tuba } from "@/party";

/** Heavy paper. */
export const paper = (): void => {
  hiss({ len: 0.16, f: 1800, to: 3600, gain: 0.16, q: 0.6 });
  hiss({ at: 0.09, len: 0.08, f: 900, gain: 0.14, q: 0.8 });
};

/** A finger comes to a dish: the first is low, the last is high. */
export const touch = (dish: number): void => marimba([67, 64, 60][dish] ?? 60, 0, 0.22);

/** It is on its way to the kitchen. */
export const orderIn = (): void => {
  bell(84, 0, 0.3);
  hiss({ at: 0.02, len: 0.1, f: 2400, gain: 0.12 });
};

const steel = (at: number, gain: number, len: number): void => {
  for (const [f, k] of [[1180, 1], [1893, 0.6], [2917, 0.4], [4210, 0.2]] as const) tone({ f, at, len: len * (0.5 + k / 2), type: "sine", gain: gain * k, attack: 0.002 });
};

/** The lid lands on its plate. */
export const lidDown = (): void => {
  fx.thud(0, 0.35);
  steel(0, 0.13, 0.5);
  steel(0.11, 0.05, 0.3);
};

/** Something is under there. */
export const rattle = (n: number): void => {
  for (let i = 0; i < 5; i++) steel(i * 0.055, 0.05 + n * 0.02, 0.07);
};

export const lidUp = (): void => {
  steel(0, 0.1, 1.1);
  fx.whoosh(0, 0.35, 0.2);
  hiss({ at: 0.1, len: 0.7, f: 3800, to: 1600, gain: 0.08, q: 0.5 });
};

/** Something moves in the cheese. */
export const squelch = (): void => {
  tone({ f: 190, to: 95, len: 0.16, type: "sine", gain: 0.4, attack: 0.01 });
  hiss({ len: 0.13, f: 500, to: 1400, gain: 0.22, q: 2.4 });
};

/** One eye. */
export const eye = (): void => {
  tuba(38, 0, 0.42);
  tone({ f: midi(38) * 1.02, at: 0, len: 1.1, type: "sawtooth", gain: 0.05, vibrato: [5, 3] });
};

export const sigh = (): void => {
  hiss({ len: 0.95, f: 1100, to: 320, gain: 0.16, q: 0.7, attack: 0.18 });
  tone({ f: 150, to: 92, at: 0.05, len: 0.8, type: "sine", gain: 0.16, attack: 0.15 });
};

export const shutter = (): void => {
  for (let i = 0; i < 6; i++) hiss({ at: i * 0.028, len: 0.03, f: 1300 - i * 90, gain: 0.15 });
  fx.thud(0.18, 0.25);
};

export const delicious = (): void => {
  [72, 76, 79, 84].forEach((n, i) => bell(n, i * 0.075, 0.24));
  brass(60, 0.3, 0.12);
  brass(67, 0.3, 0.12);
};

/** It is dinner. */
export const dinner = (): void => marimba(55, 0, 0.3);

export const stamp = (): void => fx.thud(0, 0.5);
export const till = (n: number): void => fx.coins(0, Math.min(4, n), 0.16);
