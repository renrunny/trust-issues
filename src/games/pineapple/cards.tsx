"use client";

/** The candidates: folded paper with a name on it, two legs in ink, and shoes. pose.ts makes them behave. */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import { Letters } from "./letters";
import type { Figure } from "./pose";
import { whim, type Parts } from "./scene";
import { BRASS, BRASS_DARK, CREAM, CREAM_DARK, ink, LEAF, LEAF_DARK, OXBLOOD, Prop, WOOD } from "./world";

/** In whatever topic it turns up, it wears its leaves. */
export const isPineapple = (name: string): boolean => name === "Pineapple";

/** So much of the paper is for the name. */
const nameBox = (f: Figure): { w: number; h: number } => ({ w: f.w - 20, h: f.p - Math.min(15, 5 + f.p * 0.12) });

const NIGHT = "#2f2156";
/** The right one of each pair. Heel to the left, toe to the right, the sole on y = 0, the ankle at (0, -11). */
const SHOES = [
  // Spats
  <>
    <path d="M-9 0V-6Q-9 -11 -4 -11H6Q9 -7 15 -6Q20 -5 20 0z" fill={NIGHT} {...ink} />
    <path d="M-8.500 -3.500Q-9 -14 -5.500 -17H5.500Q6 -10 12 -6.500Q7 -2.500 1 -3z" fill={CREAM} {...ink} />
    <path d="M3 -13v.1M4.500 -9v.1" stroke={INK} strokeWidth="2.600" strokeLinecap="round" />
  </>,
  // Boots, laced
  <>
    <path d="M-8 -1V-20H7V-11Q18 -10 19 -1z" fill={OXBLOOD.light} {...ink} />
    <path d="M1 -17l6 -1M1 -12.500l7 -1.500" stroke={CREAM} strokeWidth="2.200" strokeLinecap="round" />
    <path d="M-10 -2H20.500V1.500H-10z" fill={BRASS} {...ink} strokeWidth="2.400" />
  </>,
  // Slippers that somebody was given
  <>
    <path d="M-10 0Q-12 -8 -4 -9Q3 -10 7 -13Q17 -12 19 -4V0z" fill={BRASS_DARK} {...ink} />
    <path d="M-7 -8.500Q-1 -3 6 -12" fill="none" {...ink} strokeWidth="2.400" />
    <circle cx="11" cy="-12" r="4.600" fill={CREAM} {...ink} strokeWidth="2.600" />
  </>,
  // Two colours, for dancing
  <>
    <path d="M-9 0V-7Q-9 -13 -4 -13H5Q9 -8 15 -7Q21 -6 21 0z" fill={CREAM} {...ink} />
    <path d="M10 -8.500Q21 -8 21 0H9Q7 -5 10 -8.500zM-9 0V-7Q-9 -10 -7 -12Q-3 -6 -3 0z" fill={WOOD.dark} {...ink} strokeWidth="2.600" />
  </>,
  // Rubber boots
  <>
    <path d="M-8 -1V-23H8V-12Q18 -11 19.500 -1z" fill={BRASS} {...ink} />
    <path d="M-8 -18.500H8" {...ink} strokeWidth="2.400" />
    <path d="M-10 -2.500H21V1.500H-10z" fill={CREAM_DARK} {...ink} strokeWidth="2.400" />
  </>,
  // Sneakers
  <>
    <path d="M-9 -2V-14H4Q8 -9 14 -8Q20 -7 20 -2z" fill={OXBLOOD.bright} {...ink} />
    <path d="M13 -8Q20 -7 20 -1H11Q10 -5 13 -8z" fill={CREAM} {...ink} strokeWidth="2.400" />
    <path d="M-10 -3.500H21V1H-10z" fill={CREAM} {...ink} strokeWidth="2.400" />
  </>,
  // Cowboy boots
  <>
    <path d="M-8 0V-21L-5 -24L0 -20L5 -24L8 -21Q6 -12 11 -9Q20 -8 24 -5Q17 0 9 -1L2 -4L-1 0z" fill={WOOD.mid} {...ink} />
    <path d="M-3 -16Q0 -11 4 -16" fill="none" stroke={BRASS} strokeWidth="2.200" strokeLinecap="round" />
  </>,
  // Sunday shoes, with a strap
  <>
    <path d="M-5 -10V-20H5V-10z" fill={CREAM} {...ink} />
    <path d="M-9 0V-6Q-9 -10 -5 -10Q0 -6 6 -9Q17 -10 19 0z" fill={NIGHT} {...ink} />
    <path d="M-6 -10.500Q0 -14 6 -10" fill="none" stroke={NIGHT} strokeWidth="3.600" strokeLinecap="round" />
    <path d="M6 -10v.1" stroke={BRASS} strokeWidth="3" strokeLinecap="round" />
  </>,
];

function Shoe({ kind }: { kind: number }) {
  return SHOES[kind % SHOES.length];
}

/** The leaves of the pineapple, with (0, 0) at the middle of their foot. */
function Leaves({ k = 1 }: { k?: number }) {
  return (
    <g transform={`scale(${k})`} fill={LEAF} {...ink} strokeWidth={3 / Math.max(0.7, k)}>
      <path d="M-4 2C-16 -2 -25 -10 -29 -22C-17 -20 -8 -14 -3 -4z" fill={LEAF_DARK} />
      <path d="M4 2C16 -2 25 -10 29 -22C17 -20 8 -14 3 -4z" fill={LEAF_DARK} />
      <path d="M-6 3C-15 -8 -18 -20 -15 -33C-6 -26 0 -14 1 0z" />
      <path d="M6 3C15 -8 18 -20 15 -33C6 -26 0 -14 -1 0z" />
      <path d="M-8 4C-9 -14 -6 -28 0 -40C6 -28 9 -14 8 4Q0 7 -8 4z" />
      <path d="M0 -28V-10" strokeWidth={2.2 / Math.max(0.7, k)} fill="none" />
    </g>
  );
}

/** The paper alone, with its lower edge on (0, 0). `side` is where we see its back. */
function Paper({ name, f, side, crown = side * -6 }: { name: string; f: Figure; side: -1 | 1; /** How far beside the middle leaves grow. */ crown?: number }) {
  const [w, p] = [f.w / 2, f.p];
  const crook = (n: number) => (whim(`${name}${n}`) - 0.5) * 3;
  const top = `${-w + 5 + crook(1)} ${-p + crook(2)}L${w - 5 + crook(3)} ${-p + crook(4)}`;
  const box = nameBox(f);
  return (
    <>
      {isPineapple(name) && (
        <g transform={`translate(${crown} ${-p + 1})`}>
          <Leaves k={Math.min(1.25, Math.max(0.56, f.p / 78))} />
        </g>
      )}
      <path d={`M${side * (w - 7)} ${-p + 1}L${side * (w + 8)} ${-6}L${side * (w - 2)} -1z`} fill={CREAM_DARK} {...ink} />
      <path d={`M${top}L${w + crook(5) * 0.6} ${crook(6) * 0.5}L${-w + crook(7) * 0.6} ${crook(8) * 0.5}z`} fill={CREAM} {...ink} strokeWidth="3.600" />
      <path d={`M${-w + 10} ${-p + 5.500}Q0 ${-p + 4.500} ${w - 10} ${-p + 5}`} fill="none" stroke="#fffaf0" strokeWidth="3.500" strokeLinecap="round" />
      <path d={`M${-w + 7} -4.500Q0 -3.500 ${w - 7} -5`} fill="none" stroke={CREAM_DARK} strokeWidth="3" strokeLinecap="round" />
      <g transform={`translate(0 ${-p / 2}) rotate(${((whim(name) - 0.5) * 2.2).toFixed(2)})`}>
        <Letters name={name} w={box.w} h={box.h} most={Math.min(f.p * 0.52, f.w * 0.26)} />
      </g>
    </>
  );
}

/** One candidate, with the middle between its feet on (0, 0). It is moved through its parts: see poseCard(). */
export const TentCard = memo(function TentCard({ name, kind, f, side, parts, id, crown }: { name: string; /** Which shoes. */ kind: number; f: Figure; side: -1 | 1; parts: Parts; id: string; crown?: number }) {
  return (
    <Prop>
      <path ref={parts.hold(`${id}:legL`)} fill="none" stroke={INK} strokeWidth={5.4 * f.k ** 0.7} strokeLinecap="round" strokeLinejoin="round" />
      <path ref={parts.hold(`${id}:legR`)} fill="none" stroke={INK} strokeWidth={5.4 * f.k ** 0.7} strokeLinecap="round" strokeLinejoin="round" />
      <g ref={parts.hold(`${id}:paper`)}>
        <Paper name={name} f={f} side={side} crown={crown} />
      </g>
      <g ref={parts.hold(`${id}:shoeL`)}>
        <g transform={`scale(${-f.k} ${f.k})`}>
          <Shoe kind={kind} />
        </g>
      </g>
      <g ref={parts.hold(`${id}:shoeR`)}>
        <g transform={`scale(${f.k})`}>
          <Shoe kind={kind} />
        </g>
      </g>
    </Prop>
  );
});

/** Where a card stood, in the dust of the step. */
export function Prints({ f }: { f: Figure }) {
  return (
    <g fill="#f3d9a2" stroke={WOOD.mid} strokeWidth="1.600" strokeLinejoin="round">
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * f.w * 0.168} 0) scale(${side * f.k} ${f.k})`}>
          <path d="M1 -1.500C6 -5.500 18 -6 20 -3C21 0 8 1.500 1 0.500z" />
          <ellipse cx="-6" cy="-1" rx="4.500" ry="2.200" />
        </g>
      ))}
    </g>
  );
}
