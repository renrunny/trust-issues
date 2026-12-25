/**
 * A hand that shows any number from none to five, in a white glove like
 * everybody in the cast wears. And the oven mitt that shows nothing.
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";

type Dot = readonly [number, number];
interface Finger {
  base: Dot;
  /** Where it ends when it is folded, and when it is up. */
  fold: Dot;
  up: Dot;
}

/** Drawn with the thumb on the right. First finger, middle, ring, little one; the palm is around (0, 0). */
const FINGERS: readonly Finger[] = [
  { base: [13, -9], fold: [13.5, -16], up: [23, -51] },
  { base: [4.5, -12], fold: [4.5, -19.5], up: [7.5, -60] },
  { base: [-4.5, -12], fold: [-5, -19], up: [-9, -58] },
  { base: [-13, -8], fold: [-14, -14], up: [-25.5, -46] },
];
const THUMB: Finger = { base: [13, 7], fold: [-4, 1], up: [37, -9] };

/** Which fingers are up for each number: first finger, middle, ring, little one, thumb. */
export const SHOWN = [
  [0, 0, 0, 0, 0],
  [1, 0, 0, 0, 0],
  [1, 1, 0, 0, 0],
  [1, 1, 1, 0, 0],
  [1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1],
] as const;

const between = (a: Dot, b: Dot, k: number): Dot => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const PALM = "M-19 -8Q-19 -15 -12 -16H12Q19 -15 19 -8V8Q18 21 10 25H-10Q-18 21 -19 8z";

/** Moves the fingers of a hand drawn by <Hand>. `up` is five numbers from 0 (folded) to 1. */
export function fingersTo(hand: Element | null | undefined, up: readonly number[]): void {
  if (!hand) return;
  FINGERS.forEach((f, i) => {
    const tip = between(f.fold, f.up, up[i]);
    hand.querySelectorAll(`[data-f="${i}"]`).forEach((line) => {
      line.setAttribute("x2", tip[0].toFixed(1));
      line.setAttribute("y2", tip[1].toFixed(1));
    });
  });
  const tip = between(THUMB.fold, THUMB.up, up[4]);
  hand.querySelectorAll('[data-f="4"]').forEach((line) => {
    line.setAttribute("x2", tip[0].toFixed(1));
    line.setAttribute("y2", tip[1].toFixed(1));
  });
  // The lines between folded fingers.
  hand.querySelectorAll<SVGElement>("[data-gap]").forEach((gap, i) => gap.style.setProperty("opacity", String(Math.max(0, 1 - 2.5 * Math.max(up[i], up[i + 1])))));
}

/** The drawing. Fingers are lines, so that they can grow: once in ink, once in white on top, and they become one glove. */
export function Hand({ n = 0, ten }: { n?: number; ten?: ReactNode }) {
  const at = (f: Finger, up: number) => between(f.fold, f.up, up);
  const line = (f: Finger, i: number, up: number) => {
    const [x2, y2] = at(f, up);
    return <line key={i} data-f={i} x1={f.base[0]} y1={f.base[1]} x2={x2} y2={y2} />;
  };
  const up = SHOWN[Math.min(5, Math.max(0, n))];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <g stroke={INK} strokeWidth="21" fill={INK}>
        <path d={PALM} strokeWidth="9" />
        {FINGERS.map((f, i) => line(f, i, up[i]))}
      </g>
      <g stroke="#fff" strokeWidth="12" fill="#fff">
        <path d={PALM} stroke="none" />
        {FINGERS.map((f, i) => line(f, i, up[i]))}
      </g>
      <g stroke={INK} strokeWidth="3.4">
        <path data-gap="" d="M9 -21V-11" />
        <path data-gap="" d="M0 -22.5V-12" />
        <path data-gap="" d="M-9.5 -20V-10" />
      </g>
      {/* The thumb lies on top, and its root melts into the palm. */}
      <g stroke={INK} strokeWidth="20">{line(THUMB, 4, up[4])}</g>
      <circle cx="9" cy="8" r="11" fill="#fff" />
      <g stroke="#fff" strokeWidth="11.5">{line(THUMB, 4, up[4])}</g>
      <rect x="-15" y="20" width="30" height="9" rx="4.5" fill="#fff" stroke={INK} strokeWidth="4.5" />
      {ten}
    </g>
  );
}

/** Quilted, blue, and it could be hiding anything. */
export function Mitt() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-24 24V-26Q-24 -57 0 -57Q22 -57 22 -30V-14Q28 -25 38 -23Q50 -18 42 0Q34 17 20 24z" fill="#6db4dc" />
      <path d="M-24 -8L6 -56M-20 20L22 -34M4 24L30 -10M-24 -24L20 8M-10 -50L22 -20" stroke="#4a8fb8" strokeWidth="3" fill="none" />
      <path d="M-24 24V-26Q-24 -57 0 -57Q22 -57 22 -30V-14Q28 -25 38 -23Q50 -18 42 0Q34 17 20 24z" fill="none" />
      <rect x="-27" y="17" width="52" height="14" rx="6" fill="#fff1d6" />
    </g>
  );
}
