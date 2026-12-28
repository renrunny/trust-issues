/** Chips for games with small numbers: 1, 5, 10, 25, 50 and 100. Sizes with the font: a chip lying flat is 1em across. */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";

interface Tone {
  worth: number;
  tone: string;
  /** The marks on its edge. */
  mark: string;
  /** Numbers written on it. */
  ink: string;
}

/** What a chip of each colour is worth, the dearest first. */
const TONES: readonly Tone[] = [
  { worth: 100, tone: "#2b2350", mark: "#ffcc3d", ink: "#ffcc3d" },
  { worth: 50, tone: "#9d8cff", mark: "#fff", ink: "#22143f" },
  { worth: 25, tone: "#34e8ad", mark: "#fff", ink: "#22143f" },
  { worth: 10, tone: "#62d2ff", mark: "#fff", ink: "#22143f" },
  { worth: 5, tone: "#ff5470", mark: "#fff", ink: "#fff" },
  { worth: 1, tone: "#fffdf6", mark: "#5b45d6", ink: "#22143f" },
];

const TALLEST = 5;
/** Half a chip across, half its flat side, how thick it is. */
const RX = 20;
const RY = 8.4;
const THICK = 7.6;

/** Where the towers of a pile stand: the back row first. */
const PLACES: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[0, 0], [38, 4]],
  3: [[0, 0], [41, 0], [20, 13]],
  4: [[0, 0], [41, 0], [20, 13], [61, 13]],
};

interface Tower extends Tone {
  count: number;
}

/** The number in as few chips as it takes, the tallest towers first so that they stand at the back. */
function towersOf(amount: number): Tower[] {
  let left = amount;
  const towers: Tower[] = [];
  for (const t of TONES) {
    let count = Math.floor(left / t.worth);
    left -= count * t.worth;
    for (; count > 0; count -= TALLEST) towers.push({ ...t, count: Math.min(count, TALLEST) });
  }
  return towers.slice(0, 4).sort((a, b) => b.count - a.count);
}

/** One chip lying flat, seen from the edge of the table. (0, 0) is the middle of its top. */
function Flat({ x, y, tone, mark }: Pick<Tone, "tone" | "mark"> & { x: number; y: number }) {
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
            <Flat key={k} x={s.x} y={s.y - (k + 1) * THICK} tone={s.tone} mark={s.mark} />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** One chip seen from above, with a number on it. 1em across. Null is a chip nobody may read. */
export function Coin({ worth, all, className }: { worth: number | null; /** Everything somebody has. */ all?: boolean; className?: string }) {
  const { tone, mark, ink } = worth === null ? { tone: "#5b45d6", mark: "#fff", ink: "#fff" } : all ? { tone: "#ffcc3d", mark: "#fff", ink: "#2e2000" } : TONES.find((t) => t.worth <= worth)!;
  const text = worth === null ? "?" : `${worth}`;
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cx("inline-block shrink-0", className)} style={{ width: "1em", height: "1em", overflow: "visible" }}>
      <circle cx="50" cy="53" r="46" fill={INK} opacity="0.5" />
      <circle cx="50" cy="50" r="46" fill={tone} stroke={INK} strokeWidth="5" />
      <g stroke={mark} strokeWidth="13" opacity="0.95">
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <path key={r} d="M50 7V18" transform={`rotate(${r} 50 50)`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="31.5" fill={tone} stroke={INK} strokeWidth="3.5" strokeOpacity="0.55" />
      <text x="50" y={all ? 55 : 62} textAnchor="middle" fontSize={text.length > 2 ? 28 : 34} fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={ink}>
        {text}
      </text>
      {all && (
        <text x="50" y="72" textAnchor="middle" fontSize="16" fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill={ink}>
          all
        </text>
      )}
    </svg>
  );
}
