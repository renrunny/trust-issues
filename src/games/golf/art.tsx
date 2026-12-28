/** What Golf draws for itself: the flag, the ball, and everybody's six as coloured tiles. No hooks, so the box art can use it too. */

import { rankLabel, rankName, rankOf, type Card } from "@/cards/cards";
import { INK } from "@/components/cast/ink";
import { pairsOf, pointsOf, type Grid } from "./count";
import "./golf.css";

const line = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** "7", "−2" */
export const points = (n: number): string => String(n).replace("-", "\u2212");
/** "+3", "−8", "0" */
export const change = (n: number): string => (n > 0 ? `+${n}` : points(n));

/** Good is mint, bad is coral, and the rest is just a card. */
export const toneOf = (n: number): "good" | "bad" | "poor" | undefined => (n <= 1 ? "good" : n >= 10 ? "bad" : n >= 7 ? "poor" : undefined);

/** Six cards the size of a fingernail: the rank, and by its colour whether it is any good. A pair is crossed out. */
export function Tiles({ grid, fresh = [] }: { grid: Grid; /** Places in which something has just happened. */ fresh?: readonly number[] }) {
  const pairs = pairsOf(grid);
  return (
    <span className="golf-tiles">
      {grid.map((card, i) => (
        <i
          key={`${i}${card ?? ""}`}
          data-tone={card ? toneOf(pointsOf(card)) : undefined}
          data-down={card ? undefined : ""}
          data-pair={pairs.includes(i % 3) ? "" : undefined}
          data-fresh={fresh.includes(i) ? "" : undefined}
        >
          {card && rankLabel(rankOf(card))}
        </i>
      ))}
    </span>
  );
}

/** A ball with what a card counts on it. 1em wide. */
export function Ball({ n, sign, tone, className }: { n: number; sign?: boolean; tone?: "good" | "bad" | "flat"; className?: string }) {
  const text = sign ? change(n) : points(n);
  return (
    <span className={`golf-ball ${className ?? ""}`} data-tone={tone} data-long={text.length > 2 ? "" : undefined}>
      {text}
    </span>
  );
}

/** The cloth of the flag with a few words on it, 90 by 55 and hanging from (0, 0). `red` for the last turns. */
export function Cloth({ words, red }: { words: string; red?: boolean }) {
  return (
    <g>
      <path d="M0 0C22-10 36 8 58 0 68-4 78-2 86 2L76 22 86 40C72 34 58 48 40 42 24 36 12 46 0 42Z" fill={red ? "#ff5470" : "#ffcc3d"} {...line} />
      <text x="38" y="29" textAnchor="middle" fontSize="22" fontWeight="800" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill={red ? "#fff" : INK}>
        {words}
      </text>
    </g>
  );
}

/** The same flag with room for a shout, 206 by 74. */
export function Banner({ words }: { words: string }) {
  return (
    <g>
      <path d="M0 0C44-16 70 12 112 2 148-7 172-6 206 3L186 35 206 68C172 60 146 60 112 69 70 80 42 54 0 68Z" fill="#ff5470" {...line} strokeWidth={6} />
      <text x="96" y="47" textAnchor="middle" fontSize={words.length > 10 ? 28 : 35} fontWeight="800" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill="#fff" transform="rotate(-2 96 35)">
        {words}
      </text>
    </g>
  );
}

/** The picture at the top of a score card: the hole they have just played. */
export function Vista({ hole }: { hole: number }) {
  return (
    <svg viewBox="0 0 360 112" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`Hole ${hole}`}>
      <rect x="-200" y="-200" width="760" height="360" fill="#a9e0ff" />
      <path d="M52 30C52 20 66 16 72 24 80 14 98 18 96 30ZM150 20C150 12 162 9 167 15 173 8 187 11 186 20Z" fill="#fff" />
      <path d="M-200 60C-60 30 60 72 140 58S300 28 560 60V160H-200Z" fill="#37a866" stroke={INK} strokeWidth="4.5" />
      <path d="M-200 84C-40 62 90 88 200 78S420 62 560 80V160H-200Z" fill="#5fd38d" />
      <ellipse cx="246" cy="93" rx="21" ry="6" fill="#17432b" />
      <path d="M246 92V12" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <path d="M246 91V13" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" />
      <g transform="translate(246 13)">
        <Cloth words={`Hole ${hole}`} red />
      </g>
      <circle cx="206" cy="97" r="7" fill="#fff" stroke={INK} strokeWidth="3.5" />
    </svg>
  );
}

/** The pin beside my cards: a flag with the number of the hole. The pole is in the stylesheet, as long as it has to be. */
export function Pin({ words, red }: { words: string; red?: boolean }) {
  return (
    <span className="golf-pin">
      <svg key={String(red)} viewBox="-4 -8 96 56" role="img" aria-label={`Hole ${words}`}>
        <Cloth words={words} red={red} />
      </svg>
    </span>
  );
}

/** A little flag for whoever had all six open first. 1em tall. */
export function Flaglet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 24" aria-hidden className={className} style={{ display: "inline-block", width: "0.83em", height: "1em", verticalAlign: "-0.12em" }}>
      <path d="M4 22V2L18 7 4 12.5" fill="#ff5470" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** One card on its own, for sentences. */
export const nameOf = (card: Card): string => rankName(rankOf(card));
