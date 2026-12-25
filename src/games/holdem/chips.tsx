/** Chips: piles that grow with the number, and the Loan Shark's briefcase. Sizes with the font: a chip is 1em across. */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import { CHIP_TONES } from "@/games/_shared/Die";
import { cx, fmt } from "@/hub/kit";

const [PAPER, CORAL, , SKY, VIOLET, GOLD] = CHIP_TONES;

/** What a chip of each colour is worth. */
const WORTH = [
  { worth: 1000, tone: GOLD, mark: "#fff" },
  { worth: 500, tone: VIOLET, mark: "#fff" },
  { worth: 100, tone: SKY, mark: "#fff" },
  { worth: 50, tone: CORAL, mark: "#fff" },
  { worth: 10, tone: PAPER, mark: VIOLET },
] as const;

type Tone = { tone: string; mark: string };
type Tower = Tone & { count: number };

const TALLEST = 7;
/** Half a chip across, half its flat side, how thick it is. */
const RX = 20;
const RY = 8.4;
const THICK = 7.4;

/** Where the towers of a pile stand: the back row first. */
const PLACES: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[0, 0], [38, 5]],
  3: [[0, 0], [41, 0], [20, 13]],
  4: [[0, 0], [41, 0], [20, 13], [61, 13]],
  5: [[0, 0], [41, 0], [82, 0], [20, 13], [61, 13]],
};

/** The number in as few chips as it takes, the tallest towers first so that they stand at the back. */
function towersOf(amount: number): Tower[] {
  let left = amount;
  const towers: Tower[] = [];
  for (const { worth, tone, mark } of WORTH) {
    let count = Math.floor(left / worth);
    left -= count * worth;
    for (; count > 0; count -= TALLEST) towers.push({ tone, mark, count: Math.min(count, TALLEST) });
  }
  return towers.slice(0, 5).sort((a, b) => b.count - a.count);
}

/** One chip lying flat, seen from the edge of the table. (0, 0) is the middle of its top. */
export function FlatChip({ x, y, tone, mark }: Tone & { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-RX} 0V${THICK}A${RX} ${RY} 0 0 0 ${RX} ${THICK}V0Z`} fill={tone} stroke={INK} strokeWidth="2.6" />
      <path d={`M-4.5 ${RY - 0.4}h9v${THICK}h-9zM-17 4.4l5.5 2.4v${THICK}l-5.5-2.4zM17 4.4l-5.5 2.4v${THICK}l5.5-2.4z`} fill={mark} />
      <ellipse rx={RX} ry={RY} fill={tone} stroke={INK} strokeWidth="2.6" />
      <ellipse rx="11.5" ry="4.5" fill="none" stroke={mark} strokeWidth="2.4" opacity="0.85" />
    </g>
  );
}

/** A pile of chips worth `amount`. Nothing for nothing. */
export function Pile({ amount, className, style }: { amount: number; className?: string; style?: CSSProperties }) {
  const towers = towersOf(amount);
  if (!towers.length) return null;
  const spots = PLACES[towers.length].map(([x, y], i) => ({ x, y, ...towers[i] }));
  const left = -RX - 2;
  const right = Math.max(...spots.map((s) => s.x)) + RX + 2;
  const top = Math.min(...spots.map((s) => s.y - s.count * THICK)) - RY - 2;
  const bottom = Math.max(...spots.map((s) => s.y)) + RY + 3;
  const [w, h] = [right - left, bottom - top];
  return (
    <svg viewBox={`${left} ${top} ${w} ${h}`} aria-hidden className={cx("inline-block shrink-0", className)} style={{ width: `${w / 40}em`, height: `${h / 40}em`, ...style }}>
      {spots.map((s, i) => (
        <g key={i}>
          <ellipse cx={s.x} cy={s.y + 2.5} rx={RX + 2} ry={RY + 1} fill={INK} opacity="0.35" />
          {Array.from({ length: s.count }, (_, k) => (
            <FlatChip key={k} x={s.x} y={s.y - (k + 1) * THICK} tone={s.tone} mark={s.mark} />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** A pile with its number, on a dark tag so that it reads on the felt. */
export function Chips({ amount, plus, className }: { amount: number; plus?: boolean; className?: string }) {
  return (
    <span className={cx("he-chips", className)}>
      <Pile amount={amount} />
      <b>{`${plus ? "+" : ""}${fmt(amount)}`}</b>
    </span>
  );
}
