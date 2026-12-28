"use client";

/** A hotel lobby at midnight, for phones whose owners have turned the sound on. */

import { bell, fx, hiss, marimba, tone } from "@/party";

/** The lamp goes on over your head. */
export const caughtInTheLight = (): void => {
  fx.tick(0, 0.3);
  tone({ f: 62, at: 0.02, len: 0.5, type: "sawtooth", gain: 0.05, flat: true });
  marimba(76, 0.28, 0.3);
  marimba(75, 0.42, 0.3);
};
/** Eyes, left and right. */
export const glance = (right: boolean): void => tone({ f: right ? 520 : 440, len: 0.07, type: "sine", gain: 0.16, to: right ? 610 : 380 });
export const nutsRoll = (n: number): void => {
  for (let i = 0; i < Math.min(6, n); i++) marimba(60 + i * 2, i * 0.09, 0.2);
};
export const nutsLand = (n: number): void => {
  for (let i = 0; i < Math.min(8, n); i++) fx.knock(i * 0.06, 0.16);
};
export const rustle = (): void => {
  hiss({ len: 0.22, f: 3200, to: 5200, gain: 0.1, q: 0.5 });
  hiss({ at: 0.2, len: 0.16, f: 4200, to: 2600, gain: 0.07, q: 0.5 });
};
export const spin = (): void => {
  for (let i = 0; i < 5; i++) fx.whoosh(i * 0.13, 0.16, 0.1 + i * 0.03);
};
export const slam = (): void => {
  fx.thud(0, 0.8);
  fx.slap(0.01, 0.5);
};
/** The photographer of the Daily Habit. */
export const flash = (): void => {
  fx.tick(0, 0.4);
  hiss({ at: 0.02, len: 0.3, f: 6500, to: 1800, gain: 0.09, q: 0.4 });
};
export const lampsDown = (): void => tone({ f: 150, len: 0.5, type: "triangle", gain: 0.14, to: 58 });
export const lastCall = (): void => {
  bell(76, 0, 0.32);
  bell(76, 0.3, 0.32);
};
export const theBell = (): void => {
  bell(81, 0, 0.55);
  bell(88, 0.02, 0.3);
};
export const asked = (): void => {
  fx.knock(0, 0.4);
  fx.knock(0.16, 0.4);
};
export const wrong = (): void => fx.trombone(0, 0.12);
export const winner = (): void => fx.fanfare(0, 0.16);
