/**
 * The lodge's one and only sign painter. Every candidate is written by hand
 * with the same brush: on its card, on the coin, in the minutes and on the
 * certificate. Capitals, one stroke wide, no two alike.
 *
 * A letter is drawn in a box 100 high; `w` is how wide it is without the brush.
 */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import { whim } from "./scene";

const GLYPHS: Record<string, { w: number; d: string }> = {
  A: { w: 58, d: "M2 100Q17 48 29 2Q42 50 56 99M12 67Q30 62 48 65" },
  B: { w: 47, d: "M4 3Q2 50 4 98M3 4Q44 -5 43 24Q42 45 7 47Q48 45 47 73Q46 101 4 98" },
  C: { w: 52, d: "M49 17Q40 -2 24 3Q3 12 3 52Q3 97 29 98Q43 98 51 82" },
  D: { w: 52, d: "M4 3Q3 50 5 98M2 4Q51 -1 52 50Q51 101 4 98" },
  E: { w: 45, d: "M44 4Q22 2 4 4Q2 50 4 98Q24 100 45 96M4 49Q22 49 37 47" },
  F: { w: 43, d: "M43 4Q22 2 4 4Q3 50 4 100M4 51Q20 51 35 49" },
  G: { w: 55, d: "M50 18Q40 -2 24 3Q3 12 3 52Q3 97 30 98Q46 98 53 84V57Q42 55 31 57" },
  H: { w: 50, d: "M4 2Q3 50 5 100M47 1Q46 50 48 99M5 50Q26 47 46 49" },
  I: { w: 8, d: "M4 2Q3 50 5 99" },
  J: { w: 38, d: "M34 2Q36 50 34 76Q30 100 15 98Q4 94 2 78" },
  K: { w: 49, d: "M4 2Q3 50 5 100M45 2Q30 32 6 55Q28 70 49 99" },
  L: { w: 41, d: "M4 2Q3 50 5 97Q24 99 41 96" },
  M: { w: 68, d: "M2 100Q6 40 9 3Q23 40 34 70Q47 38 59 2Q64 46 67 99" },
  N: { w: 52, d: "M4 99Q3 50 5 3Q27 48 48 97Q49 50 47 2" },
  O: { w: 60, d: "M31 2Q3 5 3 52Q5 98 31 98Q58 96 58 50Q56 4 31 2" },
  P: { w: 46, d: "M4 2Q3 50 5 100M3 5Q46 -4 45 30Q43 58 6 57" },
  Q: { w: 62, d: "M31 2Q3 5 3 52Q5 98 31 98Q58 96 58 50Q56 4 31 2M36 72Q48 84 61 103" },
  R: { w: 49, d: "M4 2Q3 50 5 100M3 5Q46 -4 45 28Q43 52 7 54Q28 70 49 99" },
  S: { w: 45, d: "M42 15Q34 -1 21 3Q4 9 6 28Q10 42 26 50Q43 58 42 76Q39 98 20 98Q7 97 2 83" },
  T: { w: 50, d: "M1 5Q25 2 49 4M25 5Q24 50 26 100" },
  U: { w: 50, d: "M4 2Q2 50 5 70Q10 98 27 98Q44 96 47 68Q48 40 46 2" },
  V: { w: 54, d: "M2 2Q15 60 28 99Q40 56 52 2" },
  W: { w: 76, d: "M2 2Q9 60 19 97Q30 60 38 30Q47 62 57 97Q68 54 74 2" },
  X: { w: 51, d: "M4 2Q27 50 50 99M48 2Q26 48 2 99" },
  Y: { w: 52, d: "M2 2Q15 36 27 54Q40 34 51 2M27 54Q26 78 27 100" },
  Z: { w: 49, d: "M3 5Q26 3 46 4Q24 50 2 96Q26 98 48 95" },
  "0": { w: 48, d: "M25 2Q3 5 3 52Q5 98 25 98Q46 96 46 50Q44 4 25 2" },
  "1": { w: 20, d: "M2 21Q12 14 15 2Q14 50 16 99" },
  "2": { w: 47, d: "M4 21Q9 0 26 3Q45 8 40 32Q32 62 3 97Q26 97 46 96" },
  "3": { w: 45, d: "M4 16Q12 0 27 3Q43 8 39 28Q34 45 16 47Q42 48 43 72Q40 98 20 98Q7 97 2 82" },
  "4": { w: 50, d: "M36 100Q35 50 36 2Q20 40 2 70Q26 70 49 68" },
  "5": { w: 45, d: "M41 4Q24 3 9 4Q7 26 6 46Q42 34 43 68Q42 98 19 98Q7 97 2 84" },
  "6": { w: 47, d: "M36 3Q4 22 4 66Q5 98 25 98Q45 96 45 70Q43 47 25 47Q9 48 4 66" },
  "7": { w: 45, d: "M2 5Q24 3 44 4Q26 48 19 100" },
  "8": { w: 47, d: "M24 47Q7 42 7 24Q9 3 24 3Q41 4 41 24Q40 42 24 47Q3 54 3 75Q5 98 24 98Q45 97 45 75Q44 53 24 47" },
  "9": { w: 47, d: "M12 97Q44 78 43 34Q42 3 23 3Q3 5 3 30Q5 53 22 53Q38 52 43 34" },
  "&": { w: 58, d: "M55 98Q29 62 18 34Q12 5 29 3Q46 5 39 26Q32 42 15 55Q0 70 7 88Q21 106 40 88Q51 74 53 58" },
  "'": { w: 7, d: "M5 0Q6 12 3 25" },
  ".": { w: 6, d: "M3 96v.1" },
  ",": { w: 8, d: "M6 93Q6 106 1 114" },
  "!": { w: 8, d: "M4 2Q3 40 4 67M4 96v.1" },
  "-": { w: 26, d: "M2 53Q14 51 25 52" },
  ":": { w: 6, d: "M3 38v.1M3 92v.1" },
  "É": { w: 45, d: "M44 4Q22 2 4 4Q2 50 4 98Q24 100 45 96M4 49Q22 49 37 47M20 -15Q28 -21 33 -28" },
};
/** Between two letters, between two words, and between two lines. The brush is 19 wide. */
const GAP = 24;
const SPACE = 58;
const LEAD = 142;
const BRUSH = 19;

const glyph = (c: string) => GLYPHS[c] ?? GLYPHS.I;
const wideOf = (line: string): number => [...line].reduce((x, c, i) => x + (c === " " ? SPACE - GAP : glyph(c).w + (i ? GAP : 0)), 0) + BRUSH;

/** Two lines as even as they can be, or one. */
function split(name: string): [string, string] | null {
  const words = name.split(" ");
  let best: [string, string] | null = null;
  for (let i = 1; i < words.length; i++) {
    const cut: [string, string] = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (!best || Math.max(...cut.map(wideOf)) < Math.max(...best.map(wideOf))) best = cut;
  }
  return best;
}

interface Lettering {
  lines: string[];
  /** How high a capital is, in units. */
  cap: number;
}
const roomFor = (lines: readonly string[], w: number, h: number): number => Math.min((w / Math.max(...lines.map(wideOf))) * 100, (h / (100 + BRUSH + (lines.length - 1) * LEAD)) * 100);

/** The largest way to write a name into a box: on one line, or on two. */
function lettering(name: string, w: number, h: number, most: number): Lettering {
  const text = name.toUpperCase();
  const two = split(text);
  const [one, both] = [roomFor([text], w, h), two ? roomFor(two, w, h) : 0];
  // One line is easier to read, as long as it isn't a lot smaller.
  return two && Math.min(both, most) > Math.min(one, most) * 1.12 ? { lines: two, cap: Math.min(both, most) } : { lines: [text], cap: Math.min(one, most) };
}

/** A name, with (0, 0) in the middle of it. */
export const Letters = memo(function Letters({ name, w, h, most = 40, fill = INK, bold = 1 }: { name: string; w: number; h: number; most?: number; fill?: string; bold?: number }) {
  const { lines, cap } = lettering(name, w, h, most);
  const k = cap / 100;
  const high = 100 + (lines.length - 1) * LEAD;
  return (
    <g fill="none" stroke={fill} strokeWidth={BRUSH * bold} strokeLinecap="round" strokeLinejoin="round" transform={`scale(${k.toFixed(4)})`}>
      {lines.map((line, row) => {
        let x = -(wideOf(line) - BRUSH) / 2;
        return [...line].map((c, i) => {
          if (c === " ") {
            x += SPACE - GAP;
            return null;
          }
          const { w: wide, d } = glyph(c);
          if (i) x += GAP;
          const at = x;
          x += wide;
          const odd = whim(`${name}${row}${i}`);
          return <path key={`${row}:${i}`} d={d} transform={`translate(${at.toFixed(1)} ${(row * LEAD - high / 2 + (odd - 0.5) * 7).toFixed(1)}) rotate(${((whim(`${i}${name}`) - 0.5) * 5).toFixed(1)} ${wide / 2} 50)`} />;
        });
      })}
    </g>
  );
});
