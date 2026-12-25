/**
 * Dice, dominoes and chips, drawn in code like the cards.
 *
 * Everything is sized by the font: a die is 1em square, a domino 1em wide and
 * 2em tall (2em by 1em lying down), a chip 1em across. No hooks, no layout.
 */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";

/** Where the dots of each number sit, on a 3 by 3 grid. */
const DOTS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  0: [],
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ],
  5: [
    [0, 0],
    [2, 0],
    [1, 1],
    [0, 2],
    [2, 2],
  ],
  6: [
    [0, 0],
    [2, 0],
    [0, 1],
    [2, 1],
    [0, 2],
    [2, 2],
  ],
};

export interface DieProps {
  /** 1 to 6, or null for a die nobody may see. */
  value: number | null;
  /** The body. Defaults to paper. */
  colour?: string;
  dots?: string;
  dim?: boolean;
  /** A coloured rim, e.g. "var(--color-gold)" for one that counts. */
  ring?: string;
  /** Tumbling right now. Delay with `--i` in the style. */
  rolling?: boolean;
  className?: string;
  style?: CSSProperties;
  decorative?: boolean;
}

export function Die({ value, colour = "#fffdf6", dots = "#d9203f", dim, ring, rolling, className, style, decorative }: DieProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : value === null ? "hidden die" : `${value}`}
      className={`${rolling ? "die-roll" : ""} ${className ?? ""}`}
      style={{ display: "inline-block", width: "1em", height: "1em", overflow: "visible", opacity: dim ? 0.45 : undefined, ...style }}
    >
      {ring && <rect x="-6" y="-6" width="112" height="112" rx="28" fill={ring} />}
      <rect x="3" y="3" width="94" height="94" rx="22" fill={value === null ? "#5b45d6" : colour} stroke={INK} strokeWidth="6" />
      {/* The lower edge is in shade: the same lamp that lights the cast. */}
      <path d="M7 74Q50 86 93 74V76Q93 93 76 93H24Q7 93 7 76Z" fill={INK} opacity="0.13" />
      {value === null ? (
        <text x="50" y="71" textAnchor="middle" fontSize="60" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill="#fff">
          ?
        </text>
      ) : (
        DOTS[value]?.map(([x, y]) => <circle key={`${x}${y}`} cx={27 + x * 23} cy={27 + y * 23} r={value === 1 ? 13 : 9.6} fill={value === 1 || value === 4 ? dots : INK} />)
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */

const TILE_TONES = ["#1b1330", "#2f7de1", "#1f9d62", "#d9203f", "#7a4be0", "#e07a12", "#0f8f9c"];

function Half({ n, y }: { n: number; y: number }) {
  return (
    <g>
      {DOTS[n]?.map(([x, row]) => (
        <circle key={`${x}${row}`} cx={26 + x * 24} cy={y + 24 + row * 24} r="9.4" fill={TILE_TONES[n]} />
      ))}
    </g>
  );
}

export interface DominoProps {
  /** Top (or left) half, then bottom (or right) half. */
  a: number;
  b: number;
  lying?: boolean;
  dim?: boolean;
  ring?: string;
  className?: string;
  style?: CSSProperties;
  decorative?: boolean;
}

/** A tile. The numbers have colours as well as dots, so a couch can tell a five from a six. */
export function Domino({ a, b, lying, dim, ring, className, style, decorative }: DominoProps) {
  const art = (
    <>
      {ring && <rect x="-7" y="-7" width="114" height="214" rx="26" fill={ring} />}
      <rect x="3" y="3" width="94" height="194" rx="19" fill="#fffdf6" stroke={INK} strokeWidth="6" />
      <path d="M8 178Q50 188 92 178V180Q92 193 78 193H22Q8 193 8 180Z" fill={INK} opacity="0.13" />
      <path d="M20 100H80" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <circle cx="50" cy="100" r="6" fill="#ffcc3d" stroke={INK} strokeWidth="3" />
      <Half n={a} y={2} />
      <Half n={b} y={102} />
      {dim && <rect x="3" y="3" width="94" height="194" rx="19" fill="#1d1842" opacity="0.5" />}
    </>
  );
  return (
    <svg
      viewBox={lying ? "0 0 200 100" : "0 0 100 200"}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : `${a} and ${b}`}
      className={className}
      style={{ display: "inline-block", width: lying ? "2em" : "1em", height: lying ? "1em" : "2em", overflow: "visible", ...style }}
    >
      {lying ? <g transform="rotate(-90) translate(-100 0)">{art}</g> : art}
    </svg>
  );
}

/** A tile face down. */
export function DominoBack({ lying, className, style }: Pick<DominoProps, "lying" | "className" | "style">) {
  return (
    <svg viewBox={lying ? "0 0 200 100" : "0 0 100 200"} aria-hidden className={className} style={{ display: "inline-block", width: lying ? "2em" : "1em", height: lying ? "1em" : "2em", ...style }}>
      <rect x="3" y="3" width={lying ? 194 : 94} height={lying ? 94 : 194} rx="19" fill="#5b45d6" stroke={INK} strokeWidth="6" />
      <circle cx={lying ? 100 : 50} cy={lying ? 50 : 100} r="17" fill="#ffcc3d" stroke={INK} strokeWidth="5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */

export const CHIP_TONES = ["#fffdf6", "#ff5470", "#34e8ad", "#62d2ff", "#9d8cff", "#ffcc3d"] as const;

export function Chip({ colour = "#ff5470", className, style }: { colour?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", verticalAlign: "-0.14em", ...style }}>
      <circle cx="50" cy="50" r="46" fill={colour} stroke={INK} strokeWidth="7" />
      <g stroke="#fff" strokeWidth="13" opacity="0.92">
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <path key={r} d="M50 9V22" transform={`rotate(${r} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="46" fill="none" stroke={INK} strokeWidth="7" />
      <circle cx="50" cy="50" r="24" fill={colour} stroke={INK} strokeWidth="5" />
      <path d="M36 44a17 17 0 0 1 14-10" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
