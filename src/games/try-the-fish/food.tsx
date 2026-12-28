"use client";

/**
 * Thirteen plates, one for each kind of dish. All of them are built the same
 * way, so that the Fish fits into every one: `Low` is what stays on the plate,
 * `Top` lies on it, and he sleeps in between. When the top is lifted a little
 * there is a dark gap with an eye in it, and when he sits up it is his hat.
 *
 * (0, 0) is the middle of the plate, which is 224 wide. The seam between the
 * two halves is at about y = -28.
 */

import { useId, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { CAVE, FishHead } from "./fish";
import type { Kind } from "./menu";

/** `w` is the width of an outline. */
interface Food {
  Low: (w: number) => ReactNode;
  Top: (w: number) => ReactNode;
  /** Behind the Fish: the far side of a bowl. */
  Back?: (w: number) => ReactNode;
  /** Where a paper flag goes in. */
  peak: { x: number; y: number };
  /** How far the top goes up at first, if it lies deeper in the plate than the others. */
  gap?: number;
  /** Where the top goes when it has become a hat, on top of what all of them do. */
  hat?: { x?: number; y?: number; turn?: number };
}

const GOLD = "#e9a441";
const CRUST = "#b8692c";
const DARK = "#7a3f22";
const CREAM = "#fff3d8";
const CHEESE = "#ffc94f";
const RED = "#e0533c";
const RED_DARK = "#ab3430";
const LEAF = "#7fb356";
const LEAF_DARK = "#4c8248";

const thin = (w: number) => ({ fill: "none", strokeWidth: w * 0.62 }) as const;
/** Paint without an outline: light and shade. */
const flat = { stroke: "none" } as const;

const Parsley = ({ x, y, w, s = 1 }: { x: number; y: number; w: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 10C-2 4 -1 0 0 -4" fill="none" strokeWidth={w * 0.8} />
    <path d="M0 -2C-9 2 -17 -3 -13 -10C-18 -18 -8 -23 -3 -18C0 -26 12 -24 11 -16C19 -14 17 -3 9 -3C6 1 2 1 0 -2z" fill={LEAF} strokeWidth={w * 0.8} />
  </g>
);

const FOOD: Readonly<Record<Kind, Food>> = {
  /* Battered, on a bed of fries, with a slice of lemon. */
  fish: {
    Low: (w) => (
      <>
        {[
          [-70, -12, -24], [-44, -20, 12], [-14, -16, -10], [18, -20, 14], [46, -14, -18], [70, -9, 20],
        ].map(([x, y, turn]) => (
          <rect key={x} x="-20" y="-6.5" width="42" height="14" rx="3" transform={`translate(${x} ${y}) rotate(${turn})`} fill={CHEESE} strokeWidth={w * 0.85} />
        ))}
        {[
          [-82, 0, 8], [-46, 2, -8], [-6, 4, 6], [34, 2, -9], [72, 1, 10],
        ].map(([x, y, turn]) => (
          <rect key={x} x="-22" y="-7" width="46" height="14" rx="3" transform={`translate(${x} ${y}) rotate(${turn})`} fill="#ffdc7d" strokeWidth={w * 0.85} />
        ))}
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-92 -26C-92 -56 -56 -76 -14 -74C16 -73 38 -64 52 -52C66 -62 82 -72 98 -74C94 -60 94 -46 104 -34C88 -32 70 -32 58 -36C40 -20 10 -14 -26 -15C-60 -15 -92 -14 -92 -26z" fill={GOLD} />
        <path d="M-90 -26C-60 -24 -20 -24 12 -32C30 -37 44 -44 54 -50L58 -36C40 -20 10 -14 -26 -15C-60 -15 -90 -15 -90 -26z" fill={CRUST} {...flat} opacity="0.55" />
        <path d="M-66 -52q10 -9 22 -10M-30 -46q8 -5 16 -4M4 -60q9 1 14 6M-58 -34q8 -3 14 -2M22 -44q7 -1 12 -5M76 -58q6 0 9 4" {...thin(w)} stroke={DARK} strokeWidth={w * 0.7} />
        <path d="M-68 -62C-50 -70 -30 -72 -14 -70" fill="none" stroke="#ffe0a0" strokeWidth={w} />
        <g transform="translate(-24 -70) rotate(-14)">
          <path d="M-26 0A26 26 0 0 1 26 0z" fill="#ffd93b" />
          <path d="M-19 -3A19 19 0 0 1 19 -3z" fill="#fff3a6" {...flat} />
          <path d="M0 -3V-20M0 -3L-14 -14M0 -3L14 -14" {...thin(w)} stroke="#e0a92a" />
        </g>
      </>
    ),
    peak: { x: 16, y: -66 },
  },

  /* A whole roast bird with paper on its feet. */
  bird: {
    Low: (w) => (
      <>
        <path d="M-98 -10C-100 -26 -84 -30 -76 -24C-68 -34 -50 -32 -46 -22C-36 -32 -18 -32 -12 -22C-2 -32 16 -32 22 -22C32 -32 50 -32 54 -22C62 -32 82 -30 84 -22C96 -24 100 -10 92 -2C60 10 -60 10 -92 -2C-96 -4 -98 -6 -98 -10z" fill={LEAF} />
        <path d="M-84 -6q10 -8 20 -2M-40 -4q10 -10 22 -2M8 -3q12 -9 22 0M52 -6q12 -8 22 0" {...thin(w)} stroke={LEAF_DARK} strokeWidth={w * 0.8} />
      </>
    ),
    Top: (w) => (
      <>
        {/* far leg */}
        <path d="M44 -66C62 -74 76 -84 86 -92L98 -80C88 -68 76 -56 62 -48z" fill={CRUST} />
        <path d="M84 -96L94 -106L112 -90L100 -78z" fill={CREAM} />
        <path d="M-88 -30C-92 -68 -56 -96 -12 -96C34 -96 68 -74 74 -42C78 -22 40 -14 -8 -14C-50 -14 -86 -14 -88 -30z" fill={GOLD} />
        <path d="M-88 -30C-58 -24 10 -26 40 -44C54 -52 62 -62 66 -66C72 -58 75 -48 74 -40C74 -20 40 -14 -8 -14C-50 -14 -86 -14 -88 -30z" fill={CRUST} {...flat} opacity="0.55" />
        {/* near leg and wing */}
        <path d="M14 -34C10 -56 34 -68 54 -58C74 -50 88 -44 98 -40L94 -26C78 -26 66 -24 50 -20C32 -16 16 -20 14 -34z" fill={GOLD} />
        <path d="M95 -45L112 -42L106 -18L90 -22z" fill={CREAM} />
        <path d="M100 -43l-3 22M107 -41l-4 21" {...thin(w)} strokeWidth={w * 0.5} />
        <path d="M-60 -44C-58 -62 -34 -68 -18 -58C-26 -40 -42 -34 -60 -44z" fill={GOLD} />
        <path d="M-52 -78C-36 -88 -16 -90 2 -88" fill="none" stroke="#ffe0a0" strokeWidth={w * 1.1} />
        <path d="M22 -80q8 2 13 7M42 -46q8 -2 14 2" {...thin(w)} stroke={DARK} />
      </>
    ),
    peak: { x: -18, y: -92 },
    hat: { y: 4 },
  },

  /* A steak with a bone in it, on mashed potatoes. */
  meat: {
    Low: (w) => (
      <>
        <path d="M-94 -8C-98 -22 -84 -34 -66 -30C-54 -40 -30 -38 -20 -32C-6 -40 20 -40 32 -32C48 -40 74 -36 80 -26C96 -26 102 -10 92 -2C60 10 -60 10 -92 -2z" fill={CREAM} />
        <path d="M-92 -4C-60 8 60 8 92 -4C98 2 84 8 56 10C20 13 -30 13 -62 9C-88 6 -98 2 -92 -4z" fill={DARK} />
        <path d="M-60 -18q12 -6 22 0M10 -20q12 -6 24 0" {...thin(w)} stroke="#d9bf93" />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-94 -40C-98 -68 -70 -86 -40 -80C-20 -76 -10 -84 10 -88C46 -94 86 -80 94 -54C100 -34 84 -20 58 -18C34 -16 20 -22 2 -18C-24 -12 -50 -14 -68 -18C-84 -22 -92 -28 -94 -40z" fill={DARK} />
        <path d="M-84 -48C-86 -68 -64 -78 -42 -73C-20 -69 -6 -78 12 -81C42 -86 78 -74 85 -55C90 -38 76 -28 56 -27C32 -25 18 -30 0 -26C-24 -20 -48 -23 -64 -27C-76 -30 -83 -36 -84 -48z" fill="#a8542f" {...flat} />
        <path d="M-8 -77C-2 -62 -10 -44 -2 -27L10 -28C4 -44 10 -60 6 -79z" fill={CREAM} strokeWidth={w * 0.8} />
        <path d="M-68 -66l-10 26M-50 -72l-14 42M-32 -70l-14 44M30 -80l-10 48M52 -80l-12 48M72 -72l-12 42" {...thin(w)} stroke={DARK} strokeWidth={w * 1.1} />
        <g transform="translate(34 -76) rotate(-6)">
          <path d="M-20 0L-12 -14H18L24 0L16 9H-14z" fill="#ffe27a" />
          <path d="M-20 0H24" {...thin(w)} />
        </g>
      </>
    ),
    peak: { x: -34, y: -76 },
  },

  /* Baked, with the cheese still running. */
  pasta: {
    Low: (w) => (
      <>
        <path d="M-88 -30H88L92 0C60 8 -60 8 -92 0z" fill={RED} />
        <path d="M-89 -24C-70 -34 -56 -14 -36 -24S0 -34 20 -24S60 -32 89 -23L90 -13C64 -24 44 -6 22 -14S-14 -24 -34 -14S-70 -6 -91 -14z" fill={CHEESE} strokeWidth={w * 0.8} />
        <path d="M-92 -4C-60 4 -40 -6 -20 0S40 4 92 -5" fill="none" stroke={CREAM} strokeWidth={w * 1.5} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-90 -46C-60 -36 -30 -36 0 -40S60 -36 90 -48L90 -26C64 -20 40 -20 18 -22S-60 -16 -90 -26z" fill={RED} />
        <path d="M-90 -36C-66 -28 -40 -30 -10 -32S60 -28 90 -37" fill="none" stroke={CREAM} strokeWidth={w * 1.6} />
        <path d="M-94 -46C-98 -62 -76 -76 -40 -76C-20 -84 14 -86 34 -78C70 -80 98 -66 94 -48C95 -38 88 -30 82 -38C76 -46 68 -44 66 -34C64 -18 52 -16 48 -28C44 -42 32 -42 22 -38C10 -34 4 -40 -8 -38C-20 -36 -18 -14 -30 -14C-42 -14 -38 -36 -50 -38C-62 -40 -64 -28 -74 -28C-86 -28 -92 -36 -94 -46z" fill={CHEESE} />
        <path d="M-66 -60C-54 -68 -40 -70 -28 -70" fill="none" stroke="#ffe9a8" strokeWidth={w * 1.1} />
        <g fill={CRUST} {...flat}>
          <ellipse cx="-30" cy="-56" rx="9" ry="4.5" />
          <ellipse cx="42" cy="-64" rx="11" ry="5" />
          <ellipse cx="70" cy="-54" rx="6" ry="3.4" />
          <ellipse cx="6" cy="-50" rx="5" ry="2.6" />
        </g>
        <g transform="translate(4 -80)">
          <path d="M0 4C-18 6 -26 -4 -24 -14C-10 -16 0 -8 0 4z" fill={LEAF} strokeWidth={w * 0.85} />
          <path d="M0 4C16 4 24 -6 20 -18C8 -16 -2 -8 0 4z" fill={LEAF} strokeWidth={w * 0.85} />
          <path d="M-4 0L-16 -9M3 -1L13 -11" {...thin(w)} stroke={LEAF_DARK} />
        </g>
      </>
    ),
    peak: { x: 44, y: -74 },
  },

  /* In a bowl with two ears. The bread on it is a raft. */
  soup: {
    Back: (w) => (
      <>
        <ellipse cy="-44" rx="96" ry="22" fill="#2b8f8c" />
        <ellipse cy="-41" rx="85" ry="17" fill="#e98b3a" strokeWidth={w * 0.7} />
      </>
    ),
    Low: (w) => (
      <>
        <path d="M-94 -40C-116 -48 -124 -26 -106 -20C-98 -17 -90 -20 -88 -26M94 -40C116 -48 124 -26 106 -20C98 -17 90 -20 88 -26" fill="none" strokeWidth={w * 3.4} />
        <path d="M-94 -40C-116 -48 -124 -26 -106 -20C-98 -17 -90 -20 -88 -26M94 -40C116 -48 124 -26 106 -20C98 -17 90 -20 88 -26" fill="none" stroke="#2b8f8c" strokeWidth={w * 1.5} />
        <path d="M-96 -44C-92 -34 -50 -24 0 -24S92 -34 96 -44C96 -16 70 8 44 10H-44C-70 8 -96 -16 -96 -44z" fill="#2b8f8c" />
        <path d="M-90 -22C-60 -8 60 -8 90 -22C86 -16 82 -10 78 -5C50 6 -50 6 -78 -5C-82 -10 -86 -16 -90 -22z" fill={CREAM} {...flat} />
        <path d="M-70 -30C-50 -26 -30 -24 -14 -23" fill="none" stroke="#7fd0cc" strokeWidth={w} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-70 -40C-74 -58 -50 -64 -30 -62C-8 -70 34 -70 48 -60C68 -60 76 -46 66 -36C50 -26 -52 -24 -70 -40z" fill={CRUST} />
        <path d="M-68 -44C-70 -60 -46 -66 -28 -64C-6 -72 34 -72 48 -62C66 -62 74 -50 64 -42C58 -36 52 -46 42 -42C34 -38 34 -28 24 -30C16 -32 20 -42 8 -42C-6 -42 -6 -34 -18 -34C-30 -34 -28 -44 -40 -44C-52 -44 -54 -34 -62 -38z" fill={CHEESE} />
        <path d="M-42 -56q10 -5 20 -4" fill="none" stroke="#ffe9a8" strokeWidth={w} />
        <g fill={CRUST} {...flat}>
          <ellipse cx="26" cy="-58" rx="9" ry="4" />
          <ellipse cx="-8" cy="-50" rx="5" ry="2.6" />
        </g>
        <Parsley x={-2} y={-68} w={w} s={0.8} />
      </>
    ),
    peak: { x: 30, y: -62 },
    hat: { y: 14 },
  },

  /* More leaves than anybody asked for. */
  salad: {
    Low: (w) => (
      <>
        <path d="M-96 -36C-60 -26 60 -26 96 -36C92 -8 64 10 36 11H-36C-64 10 -92 -8 -96 -36z" fill="#c98a4b" />
        <path d="M-90 -20C-50 -8 50 -8 90 -20M-78 -4C-40 6 40 6 78 -4" {...thin(w)} stroke="#935a2c" strokeWidth={w * 0.8} />
        <path d="M-96 -36C-60 -26 60 -26 96 -36" fill="none" strokeWidth={w * 1.1} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-94 -36C-110 -54 -96 -72 -80 -70C-82 -90 -56 -98 -44 -86C-36 -106 0 -108 8 -92C22 -106 56 -100 56 -80C78 -88 98 -70 90 -56C104 -52 104 -38 94 -34C60 -22 -60 -22 -94 -36z" fill={LEAF} />
        <path d="M-94 -36C-104 -46 -100 -58 -92 -62C-80 -44 -60 -52 -50 -44C-30 -56 -14 -40 6 -48C24 -40 40 -54 56 -44C70 -52 84 -46 96 -48C100 -44 100 -38 94 -34C60 -22 -60 -22 -94 -36z" fill={LEAF_DARK} {...flat} opacity="0.65" />
        <path d="M-70 -60C-64 -70 -54 -74 -46 -76M-14 -62C-8 -76 -2 -82 4 -84M40 -62C46 -72 52 -76 58 -77M78 -52q4 -8 8 -11" {...thin(w)} stroke={LEAF_DARK} strokeWidth={w * 0.8} />
        <g transform="translate(-30 -60) rotate(-12)">
          <path d="M-26 4C-20 -20 20 -20 26 4C12 12 -12 12 -26 4z" fill={RED} />
          <path d="M-14 -2q4 -6 8 -6M6 -9q6 2 8 7" {...thin(w)} stroke="#ffd9a8" />
        </g>
        <g transform="translate(36 -52) rotate(10)">
          <circle r="17" fill="#d8ecb0" />
          <circle r="11" fill="#eef7d2" {...flat} />
          <path d="M-5 -3v.1M4 -5v.1M6 4v.1M-3 6v.1" stroke={LEAF_DARK} strokeWidth={w * 0.8} />
        </g>
        <path d="M-78 -46L-60 -52L-56 -36L-74 -32z" fill={GOLD} />
        <path d="M2 -96L20 -102L26 -88L8 -82z" fill={GOLD} />
      </>
    ),
    peak: { x: -14, y: -98 },
    hat: { y: 8 },
  },

  /* A burger with everything. */
  sandwich: {
    Low: () => (
      <>
        <path d="M-82 -12C-86 -20 -80 -26 -70 -26H70C80 -26 86 -20 82 -12C80 4 64 9 44 9H-44C-64 9 -80 4 -82 -12z" fill={GOLD} />
        <path d="M-80 -8C-40 0 40 0 80 -8C78 4 62 9 44 9H-44C-62 9 -78 4 -80 -8z" fill={CRUST} {...flat} opacity="0.55" />
        <path d="M-88 -24C-92 -38 -80 -42 -66 -42H66C80 -42 92 -38 88 -24C84 -14 -84 -14 -88 -24z" fill={DARK} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-92 -40C-80 -50 -64 -40 -50 -46C-36 -52 -22 -38 -6 -44S26 -52 42 -44S80 -52 94 -42C98 -34 86 -28 76 -32C62 -36 56 -26 42 -30C26 -36 14 -26 0 -30C-16 -36 -26 -26 -42 -30C-56 -36 -66 -26 -78 -30C-90 -32 -98 -34 -92 -40z" fill={LEAF} />
        <path d="M-84 -52H84L56 -40L44 -24L30 -42H-20L-34 -30L-48 -42z" fill={CHEESE} />
        <path d="M-84 -52C-90 -84 -54 -106 0 -106S90 -84 84 -52C60 -44 -60 -44 -84 -52z" fill={GOLD} />
        <path d="M-84 -52C-60 -48 30 -48 56 -66C70 -76 72 -86 70 -88C84 -78 88 -66 84 -52C60 -44 -60 -44 -84 -52z" fill={CRUST} {...flat} opacity="0.55" />
        <g fill="#fff3d8" strokeWidth={w * 0.55}>
          {[
            [-44, -82, -30], [-18, -92, -10], [12, -94, 8], [40, -84, 26], [-30, -68, -20], [2, -74, 4], [30, -68, 18],
          ].map(([x, y, turn]) => (
            <ellipse key={x} cx={x} cy={y} rx="6.5" ry="4" transform={`rotate(${turn} ${x} ${y})`} />
          ))}
        </g>
      </>
    ),
    peak: { x: 0, y: -104 },
    hat: { y: 4 },
  },

  /* A pie in its tin, with a hole for the steam. */
  pie: {
    Low: (w) => (
      <>
        <path d="M-100 -34H100L80 6C50 12 -50 12 -80 6z" fill="#8fa9b5" />
        <path d="M-92 -20H92L80 6C50 12 -50 12 -80 6z" fill="#64808f" {...flat} opacity="0.6" />
        <path d="M-74 -26l8 28M-46 -26l5 32M-16 -26l2 34M16 -26l-2 34M46 -26l-5 32M74 -26l-8 28" {...thin(w)} stroke={INK} opacity="0.45" />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-90 -42C-84 -78 -44 -94 0 -94S84 -78 90 -42z" fill={GOLD} />
        <path d="M-90 -42C-40 -50 40 -46 64 -76C80 -66 88 -54 90 -42z" fill={CRUST} {...flat} opacity="0.5" />
        <path d="M-58 -70C-46 -80 -30 -85 -14 -86" fill="none" stroke="#ffe0a0" strokeWidth={w * 1.1} />
        <path d="M-10 -80Q0 -70 -2 -56M-34 -72Q-28 -64 -32 -52M14 -80Q26 -72 28 -58M40 -72Q52 -64 56 -54" fill="none" stroke={DARK} strokeWidth={w * 1.1} />
        <path d="M-104 -36C-108 -48 -92 -52 -86 -46C-82 -54 -66 -54 -62 -46C-58 -54 -42 -54 -38 -46C-34 -54 -18 -54 -14 -46C-10 -54 8 -54 12 -46C16 -54 32 -54 36 -46C40 -54 56 -54 60 -46C64 -54 82 -54 86 -46C94 -52 108 -48 104 -36C100 -26 -100 -26 -104 -36z" fill="#f3bb62" />
      </>
    ),
    peak: { x: -8, y: -90 },
  },

  /* Two, sunny side up, with bacon, on toast. */
  egg: {
    Low: (w) => (
      <>
        <path d="M-90 -26C-96 -34 -86 -38 -78 -37H78C88 -38 96 -34 90 -26V-6C94 4 84 8 76 7H-76C-86 8 -94 4 -90 -6z" fill={CRUST} />
        <path d="M-78 -28H78V-2H-78z" fill="#ffd99a" {...flat} />
        <path d="M-54 -18v.1M-20 -10v.1M14 -20v.1M50 -12v.1M-36 -8v.1M34 -22v.1" stroke={CRUST} strokeWidth={w * 1.2} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-98 -44C-78 -58 -62 -34 -40 -46S0 -56 20 -46S66 -54 98 -42L94 -26C68 -38 40 -20 16 -30S-22 -36 -42 -28S-78 -26 -96 -30z" fill={RED_DARK} />
        <path d="M-96 -37C-76 -46 -60 -28 -40 -37S0 -46 18 -38S66 -44 96 -34" fill="none" stroke="#ffc9a3" strokeWidth={w * 1.3} />
        <path d="M-88 -50C-92 -66 -70 -76 -48 -74C-30 -84 -4 -80 4 -70C22 -82 54 -80 64 -70C86 -72 96 -58 86 -48C76 -38 56 -44 44 -40C30 -34 10 -36 0 -42C-16 -34 -34 -36 -46 -40C-62 -36 -84 -38 -88 -50z" fill="#fffaf0" />
        <path d="M-88 -50C-64 -44 -40 -52 -4 -46C24 -52 60 -44 88 -52C86 -40 60 -44 44 -40C30 -34 10 -36 0 -42C-16 -34 -34 -36 -46 -40C-62 -36 -84 -38 -88 -50z" fill="#dcd3dc" {...flat} />
        <path d="M-66 -58A23 19 0 0 1 -20 -58C-20 -48 -66 -48 -66 -58z" fill="#ffb52e" />
        <path d="M16 -60A23 19 0 0 1 62 -60C62 -50 16 -50 16 -60z" fill="#ffb52e" />
        <path d="M-56 -64q4 -7 12 -8M26 -66q4 -7 12 -8" fill="none" stroke="#fff3d8" strokeWidth={w * 0.9} />
      </>
    ),
    peak: { x: 0, y: -70 },
    hat: { y: -14 },
  },

  /* Baked in foil, and overdressed. */
  potato: {
    Low: (w) => (
      <>
        <path d="M-94 -32C-104 -20 -88 6 -56 9H56C88 6 104 -20 94 -32C60 -20 -60 -20 -94 -32z" fill={DARK} />
        <path d="M-108 -26L-90 -18L-78 -28L-60 -14L-40 -24L-18 -12L4 -22L28 -12L46 -24L66 -14L82 -28L94 -18L108 -26C108 -2 84 13 52 13H-52C-84 13 -108 -2 -108 -26z" fill="#c7d5dc" />
        <path d="M-84 -4L-64 2M-34 -6L-22 6M6 -4L0 8M40 -6L34 6M78 -4L62 4" {...thin(w)} stroke="#7f97a3" strokeWidth={w * 0.8} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-94 -34C-100 -64 -60 -76 -40 -70L-14 -52H18L42 -70C64 -76 100 -62 94 -34C60 -22 -60 -22 -94 -34z" fill={CRUST} />
        <path d="M-66 -56v.1M-78 -44v.1M70 -56v.1M80 -42v.1M60 -40v.1" stroke={DARK} strokeWidth={w * 1.2} />
        <path d="M-56 -56C-40 -70 -20 -64 0 -66S42 -70 58 -56C48 -36 -46 -36 -56 -56z" fill="#ffe7a0" />
        <path d="M-44 -62C-50 -78 -30 -84 -20 -80C-14 -98 18 -100 24 -82C38 -88 54 -78 46 -64C50 -50 36 -44 26 -52C20 -40 2 -42 -4 -50C-14 -40 -34 -44 -34 -54C-42 -52 -46 -56 -44 -62z" fill="#fffaf0" />
        <path d="M-24 -70q10 -2 14 4M10 -84q8 0 10 6" {...thin(w)} stroke="#cfc4d4" />
        <path d="M-28 -66l10 -4M-4 -78l9 5M12 -62l10 3M30 -72l7 -6M-12 -58l4 7M2 -90l7 -3" fill="none" stroke={LEAF_DARK} strokeWidth={w * 1.1} />
      </>
    ),
    peak: { x: 6, y: -92 },
    hat: { y: 4 },
  },

  /* For one (large). */
  snack: {
    Low: (w) => (
      <>
        <path d="M-94 2L-60 -34L-34 4z" fill={GOLD} />
        <path d="M94 2L64 -34L36 4z" fill={GOLD} />
        <path d="M-52 7L-22 -38L10 7z" fill="#f3bb62" />
        <path d="M56 7L24 -38L-8 7z" fill="#f3bb62" />
        <path d="M-88 0C-70 10 70 12 90 0" fill="none" stroke={RED} strokeWidth={w * 1.5} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-96 -24L-70 -70L-34 -26z" fill="#f3bb62" />
        <path d="M96 -26L66 -70L34 -26z" fill={GOLD} />
        <path d="M-64 -24L-34 -84L4 -24z" fill={GOLD} />
        <path d="M66 -24L34 -86L-6 -24z" fill="#f3bb62" />
        <path d="M-34 -52L-4 -108L34 -52z" fill={GOLD} />
        <path d="M-74 -40C-70 -54 -54 -50 -46 -62C-36 -74 -20 -58 -10 -70C0 -82 14 -66 24 -72C38 -80 48 -58 62 -58C76 -58 82 -46 78 -36C74 -26 66 -40 58 -36C52 -32 54 -18 44 -20C36 -22 40 -36 30 -38C20 -38 20 -26 10 -28C0 -30 4 -42 -8 -42C-18 -42 -16 -22 -28 -22C-38 -22 -34 -40 -46 -38C-54 -36 -52 -26 -60 -26C-70 -26 -76 -32 -74 -40z" fill={CHEESE} />
        <g fill={LEAF} strokeWidth={w * 0.75}>
          <circle cx="-30" cy="-52" r="9" />
          <circle cx="36" cy="-54" r="9" />
        </g>
        <path d="M-30 -52v.1M36 -54v.1" stroke={CREAM} strokeWidth={w * 1.3} />
        <path d="M-2 -60a9 6 0 1 0 .1 0M62 -46a8 5 0 1 0 .1 0" fill={INK} stroke="none" />
      </>
    ),
    peak: { x: -4, y: -100 },
    hat: { y: 6 },
  },

  /* A cake that has seen birthdays. */
  sweet: {
    Low: (w) => (
      <>
        <path d="M-78 -34H78V0C50 10 -50 10 -78 0z" fill="#f6d79b" />
        <path d="M-78 -8C-50 2 50 2 78 -8V0C50 10 -50 10 -78 0z" fill="#d9a55c" {...flat} />
        <path d="M-78 -34C-50 -26 50 -26 78 -34V-24C50 -16 -50 -16 -78 -24z" fill={RED} strokeWidth={w * 0.8} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-78 -64H78V-34C50 -24 -50 -24 -78 -34z" fill="#f6d79b" />
        <path d="M-82 -76C-82 -90 82 -90 82 -76C84 -62 84 -52 74 -52C66 -52 68 -64 58 -62C48 -60 52 -40 40 -40C28 -40 34 -58 22 -58C10 -58 14 -46 2 -46C-10 -46 -6 -58 -18 -58C-30 -58 -26 -36 -38 -36C-50 -36 -46 -60 -58 -60C-66 -60 -64 -50 -74 -50C-84 -52 -84 -64 -82 -76z" fill="#fffaf0" />
        <ellipse cy="-77" rx="80" ry="11" fill="#fffaf0" {...flat} />
        <path d="M-60 -80C-40 -85 -10 -86 10 -86" fill="none" stroke="#e3d6dd" strokeWidth={w * 0.9} />
        <circle cx="0" cy="-94" r="13" fill={RED} />
        <path d="M2 -106C4 -116 12 -122 22 -124" fill="none" strokeWidth={w * 0.9} />
        <path d="M-5 -98q2 -4 6 -5" fill="none" stroke="#ffd9c8" strokeWidth={w * 0.8} />
      </>
    ),
    peak: { x: -40, y: -84 },
    hat: { y: 4 },
  },

  /* Round, and hanging over the edge. */
  pizza: {
    Low: (w) => (
      <>
        <path d="M-108 -20C-108 -36 -60 -36 0 -36S108 -36 108 -20C108 0 64 12 0 12S-108 0 -108 -20z" fill={CRUST} />
        <path d="M-104 -16C-80 0 -40 4 0 4S80 0 104 -16" {...thin(w)} stroke={DARK} />
      </>
    ),
    Top: (w) => (
      <>
        <path d="M-108 -36C-108 -60 -58 -76 0 -76S108 -60 108 -36C108 -18 60 -10 0 -10S-108 -18 -108 -36z" fill={GOLD} />
        <path d="M-92 -39C-92 -56 -50 -67 0 -67S92 -56 92 -39C92 -30 84 -34 78 -26C70 -18 62 -30 52 -24C40 -16 34 -26 20 -22C8 -14 -2 -24 -14 -20C-28 -14 -36 -26 -48 -22C-60 -18 -66 -30 -76 -26C-86 -26 -92 -32 -92 -39z" fill={CHEESE} strokeWidth={w * 0.8} />
        <g fill={RED} strokeWidth={w * 0.8}>
          <ellipse cx="-50" cy="-46" rx="17" ry="8.5" />
          <ellipse cx="4" cy="-54" rx="15" ry="7" />
          <ellipse cx="52" cy="-44" rx="17" ry="8.5" />
          <ellipse cx="-6" cy="-33" rx="18" ry="8.5" />
        </g>
        <g fill={LEAF} strokeWidth={w * 0.65}>
          <path d="M-34 -34C-30 -42 -20 -42 -16 -38C-20 -32 -28 -30 -34 -34zM24 -40C28 -48 38 -48 42 -44C38 -38 30 -36 24 -40zM-24 -58C-20 -64 -12 -64 -8 -61C-12 -56 -18 -55 -24 -58z" />
        </g>
        <path d="M-98 -42C-94 -56 -58 -68 -20 -71" fill="none" stroke="#ffe0a0" strokeWidth={w} />
      </>
    ),
    peak: { x: 24, y: -66 },
    gap: 62,
    hat: { y: 6, turn: -4 },
  },
};

export const peakOf = (kind: Kind) => FOOD[kind].peak;

/** What it is on. */
export function Plate({ w = 5 }: { w?: number }) {
  return (
    <g stroke={INK} strokeWidth={w} strokeLinejoin="round">
      <path d="M-114 2C-114 20 -62 34 0 34S114 20 114 2z" fill="#cfc4b4" />
      <ellipse cy="2" rx="114" ry="25" fill="#fffaf0" />
      <ellipse cy="1" rx="86" ry="15" fill="#e6dccb" strokeWidth={w * 0.55} />
    </g>
  );
}

const outline = (w: number) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" }) as const;

/** How far the Fish has come: 0 asleep and out of sight, 1 a dark gap with his eye in it, 2 sitting up. `sigh` goes from 0 to 1 and back. */
export function poseAt(kind: Kind, k: number, sigh = 0): { top: string; fish: string; shade: string } {
  const { hat = {}, gap: high = 40 } = FOOD[kind];
  const gap = Math.min(1, k);
  const up = Math.max(0, k - 1);
  const mix = (a: number, b: number) => a + (b - a) * up;
  const y = mix(-high * gap, -110 + (hat.y ?? 0)) + sigh * 7;
  return {
    top: `translate(${mix(-3 * gap, -13 + (hat.x ?? 0)).toFixed(1)} ${y.toFixed(1)}) rotate(${mix(-3 * gap, -11 + (hat.turn ?? 0) + sigh * 2).toFixed(2)})`,
    fish: `translate(${mix(-10, 2).toFixed(1)} ${(mix(-14 - high / 2, -96) + sigh * 8).toFixed(1)}) scale(${mix(0.86, 1).toFixed(3)})`,
    shade: Math.max(0, 1 - up * 1.6).toFixed(2),
  };
}

interface DishRefs {
  top?: Ref<SVGGElement>;
  /** Hidden until there is a gap to see him in. */
  fish?: Ref<SVGGElement>;
  lid?: Ref<SVGGElement>;
  look?: Ref<SVGGElement>;
  dark?: Ref<SVGPathElement>;
}

/**
 * A dish on its plate. `k` is how far the Fish has come (see poseAt); without
 * it there is no Fish. `left`: he looks to the left.
 */
export function Dish({ kind, w = 5, k = 0, left, open = 1, refs, plate = true }: { kind: Kind; w?: number; k?: number; left?: boolean; open?: number; refs?: DishRefs; plate?: boolean }) {
  const food = FOOD[kind];
  const pose = poseAt(kind, k);
  const fish = k > 0 || !!refs?.fish;
  const id = useId();
  return (
    <g>
      {plate && <Plate w={w} />}
      <g {...outline(w)}>
        {food.Back?.(w)}
        {fish && (
          <g transform={left ? "scale(-1 1)" : undefined} clipPath={`url(#${id}in)`}>
            {/* Whatever is further down is in his dinner. */}
            <clipPath id={`${id}in`}>
              <path d="M-160 -400H160V-60L92 -12H-92L-160 -60z" />
            </clipPath>
            <g ref={refs?.fish} transform={pose.fish} style={{ visibility: k > 0 ? "visible" : "hidden" }}>
              <ellipse cx="4" cy="-4" rx="80" ry="42" fill={CAVE} stroke="none" />
              <FishHead body="below" w={w} open={open} shade={Number(pose.shade)} dark={refs?.dark} lid={refs?.lid} look={refs?.look} />
            </g>
          </g>
        )}
        {food.Low(w)}
        <g transform={left ? "scale(-1 1)" : undefined}>
          <g ref={refs?.top} transform={pose.top}>
            {/* Turned back again: only the way it tilts is mirrored, not what is on it. */}
            <g transform={left ? "scale(-1 1)" : undefined}>{food.Top(w)}</g>
          </g>
        </g>
      </g>
    </g>
  );
}
