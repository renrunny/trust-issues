/**
 * The hand that writes on the board: an alphabet of single strokes, the way
 * somebody prints with a piece of chalk. Pure: which strokes, how wide, and
 * where a line breaks. chalk.ts turns them into dust.
 *
 * A letter stands on y = 14. Capitals and tall letters start at 0, small ones
 * at 4.7, and tails go down to 18.6. At a size of 19 one of these units is one
 * unit of the stage.
 *
 * A stroke is a list of points that a pen would go through in a soft curve.
 * "^" marks a point where it turns a corner.
 */

export type Point = readonly [number, number];
export interface Stroke {
  /** Where the pen turns a corner: these are the first points of a new curve. */
  corners: number[];
  points: Point[];
}
interface Glyph {
  /** How far it is to the next letter. */
  wide: number;
  strokes: Stroke[];
}

/** Baseline, and the size at which one unit here is one unit there. */
export const BASE = 14;
const UNIT = 19;

const O_SMALL = "5 4.6,2 6,0.8 9.5,2.1 13,5 14.1,8 12.6,8.9 9,7.6 5.5,4.6 4.5";
const O_LARGE = "5.4 0,2 1.8,0.8 7,2.2 12.4,5.6 14,9.2 12,10.2 6.8,8.6 1.6,5 0";
const BOWL = "8.1 6.4,5.2 4.6,2 6.1,0.8 9.7,2.1 13.3,4.8 13.9,7.4 11.6,8.2 7";
const HUMP = "1.2 8.6,3.6 5.3,6.4 4.8,7.8 7,7.9 10.4,8.1 14";

/** What it looks like, and how wide it is without the space after it. */
const DRAWN: Record<string, readonly [number, ...string[]]> = {
  a: [9.4, BOWL, "8.4 4.8,8.2 9,8.4 12.4,9.6 14"],
  b: [8.8, "1.4 0,1.2 7,1.3 13.7", "1.3 8.1,4 4.8,7.4 5.6,8.6 9.4,7 13.2,3.7 14.2,1.3 12.6"],
  c: [7.9, "7.7 6.1,5 4.5,2 6,0.8 9.6,2.2 13.2,5.2 14,7.9 12.3"],
  d: [8.8, BOWL, "8.5 0,8.3 7,8.6 14"],
  e: [8.2, "1.2 9.7,4.6 9.3,7.7 8.5,7.1 5.8,4.6 4.5,1.9 6.4,0.8 10,2.4 13.3,5.4 14.1,8.1 12.4"],
  f: [6.4, "7 1.2,5.1 0,3.4 1.4,3 6,3.1 14", "0.7 5.7,6.2 5.2"],
  g: [8.8, "8 6.4,5 4.6,2 6,0.8 9.2,2.2 12.4,4.9 12.8,7.4 10.6,8.2 6.6", "8.5 4.9,8.5 12,7.9 16.9,5 18.6,1.7 17.4"],
  h: [8.6, "1.3 0,1.1 7,1.2 14", HUMP],
  i: [2.6, "1.4 5,1.3 9.6,1.5 14", "1.4 1.2,1.6 1.5"],
  j: [4, "3 5,3 13,2.3 17.3,0.1 18.2", "3 1.2,3.2 1.5"],
  k: [8, "1.3 0,1.1 7,1.3 14", "7.5 4.9,3.9 8.3,1.4 9.9", "3.1 9,5.5 11.4,8.2 14"],
  l: [2.6, "1.5 0,1.3 7,1.6 14"],
  m: [13, "1.2 4.9,1.2 14", "1.2 8.4,3.3 5.1,5.6 4.9,6.7 7.2,6.7 14", "6.8 8.2,8.9 5,11.2 4.9,12.3 7.2,12.5 14"],
  n: [8.6, "1.2 4.9,1.2 14", HUMP],
  o: [9.2, O_SMALL],
  p: [8.8, "1.3 5,1.2 12,1.4 18.6", "1.3 8.1,4 4.8,7.4 5.6,8.6 9.3,7.1 13.1,3.8 14,1.3 12.4"],
  q: [8.8, BOWL, "8.5 4.9,8.3 12,8.6 18.6"],
  r: [5.8, "1.2 4.9,1.2 14", "1.2 9,3 5.7,6.1 4.8"],
  s: [7.6, "7.2 5.7,4.5 4.5,1.7 5.4,1.7 7.6,4.4 9.1,7.2 10.6,6.9 13,4 14.1,0.9 12.9"],
  t: [6.8, "3.4 1.5,3.2 7,3.6 12.4,5.5 14,7 13.3", "0.6 5.4,6.5 4.9"],
  u: [8.6, "1.2 4.9,1.1 10,2.3 13.4,4.8 14,7.2 11.8,8 8", "8.2 4.8,8.1 10,8.5 14"],
  v: [8.4, "0.8 4.9,^4.5 14,8.2 4.7"],
  w: [12.4, "0.7 4.9,^3.5 14,^6.4 6.8,^9.2 14,12.2 4.8"],
  x: [8.2, "0.9 4.9,8 14", "7.8 4.7,0.7 14"],
  y: [8.4, "0.9 4.9,4.7 12.7", "8.3 4.8,5.7 11,3.4 16.4,0.9 18.5"],
  z: [8, "0.9 5.2,^7.5 4.9,^0.9 13.8,8 13.6"],

  A: [10, "0.6 14,^5.1 0,^9.9 14", "2.3 9.5,8.3 9.1"],
  B: [8.8, "1.3 0.2,1.2 14", "1.3 0.3,5.7 0.2,7.5 3,5.7 6,1.4 6.6", "1.4 6.6,6.7 7,8.6 10.4,6.7 13.4,1.2 14"],
  C: [9, "8.9 2.3,5.8 0,2.4 1.6,0.8 6.8,2.2 12.2,5.6 14,9.1 12"],
  D: [9.4, "1.3 0.2,1.2 14", "1.3 0.3,5.6 0.8,9 4.4,8.9 9.6,5.9 13.4,1.2 14"],
  E: [8, "7.8 0.2,^1.3 0.3,1.2 7,^1.2 13.9,8.1 13.7", "1.3 6.8,6.7 6.6"],
  F: [7.6, "7.9 0.2,^1.3 0.3,1.2 7,1.3 14", "1.3 6.9,6.5 6.6"],
  G: [9.4, "8.9 2.3,5.8 0,2.4 1.6,0.8 6.8,2.2 12.2,5.6 14,8.9 12.2,^9.1 8,5.8 8"],
  H: [10, "1.3 0,1.2 14", "8.9 0,8.9 14", "1.3 7,8.9 6.7"],
  I: [2.8, "1.5 0,1.4 7,1.5 14"],
  J: [7.4, "6.5 0,6.5 9.8,4.7 13.6,1.9 13.6,0.7 11.2"],
  K: [9, "1.3 0,1.2 14", "8.5 0,1.4 8.2", "3.7 5.9,9 14"],
  L: [7.8, "1.3 0,^1.2 13.8,7.9 13.6"],
  M: [12, "0.9 14,^1.9 0.2,^6.1 9.8,^10.3 0.2,11.3 14"],
  N: [10, "1.2 14,^1.2 0.2,^8.9 13.8,8.9 0"],
  O: [10.6, O_LARGE],
  P: [8.4, "1.3 0.2,1.2 14", "1.3 0.3,6.1 0.2,8.3 3.6,6.2 7.2,1.4 7.8"],
  Q: [11, O_LARGE, "6.4 10.4,10.6 15"],
  R: [9, "1.3 0.2,1.2 14", "1.3 0.3,6.1 0.2,8.3 3.6,6.2 7.2,1.4 7.8", "4.2 7.8,9 14"],
  S: [8.8, "8.3 1.9,5 0,1.9 1.4,1.7 4.6,4.8 6.6,8.1 8.8,8.3 12,5 14,1 12.5"],
  T: [9.4, "0.4 0.4,9.6 0.2", "5 0.3,4.9 14"],
  U: [10, "1.2 0,1.1 8.6,2.6 13,5.2 14,8 12.4,9.1 8,9.1 0"],
  V: [9.6, "0.5 0,^5 14,9.6 0"],
  W: [14, "0.5 0,^3.9 14,^7.1 3,^10.5 14,13.8 0"],
  X: [9.4, "0.8 0,9.1 14", "8.9 0,0.8 14"],
  Y: [9.2, "0.6 0,4.9 7", "9.1 0,^4.9 7,4.8 14"],
  Z: [9, "1 0.4,^8.7 0.2,^0.9 13.8,9.1 13.6"],

  0: [9.8, "5.1 0,2 1.8,0.8 7,2 12.2,5.1 14,8.2 12,9.2 7,8.1 1.8,4.7 0"],
  1: [6.2, "1.3 3.2,^4.5 0.2,4.4 7,4.5 14"],
  2: [9, "1 3.8,2.6 0.7,5.4 0,8.1 1.8,7.7 5.2,4.5 9.2,^0.9 13.8,8.9 13.5"],
  3: [8.8, "1.2 1.9,4.4 0,7.7 1.6,7.3 5,^4 6.6,7.7 8,8.6 11.2,5.7 13.9,2.5 13.8,0.7 11.8"],
  4: [9.4, "6.4 0,^0.7 9.7,9.3 9.4", "6.8 4.6,6.7 14"],
  5: [8.8, "8.2 0.2,^2.3 0.4,^1.6 6.5,4.7 5.2,7.9 6.6,8.5 10.4,6.1 13.6,2.7 14,0.7 12.2"],
  6: [8.8, "7.6 0.5,4 2.4,1.3 7.6,1.7 12.2,4.7 14,7.9 12.4,8.2 8.9,5.5 6.8,2.5 7.8,1.3 10.4"],
  7: [8.4, "0.7 0.4,^8.5 0.2,5.5 6.6,3.4 14"],
  8: [9, "7.7 2.2,5 0,2 1.4,2 4.4,4.9 6.7,8 9.1,8.2 12,5.1 14,1.7 12.5,1.4 9.5,4.1 7,7.2 4.7,7.7 2.2"],
  9: [8.6, "7.9 4.6,5.4 7,2.2 6.2,1.1 3.4,2.8 0.6,5.6 0,7.9 2,8.1 6,6.7 10.6,4.6 14"],

  "“": [5.6, "2.3 0,1 1.9,1.5 3.9", "5 0,3.7 1.9,4.2 3.9"],
  "”": [5.4, "1.3 0,1.9 2,0.5 4.1", "4.1 0,4.7 2,3.3 4.1"],
  "’": [2.4, "1.2 0,1.8 2,0.4 4.1"],
  "'": [1.8, "1 0,0.9 3.8"],
  "?": [7.6, "0.9 3,2.6 0.6,5 0,7.4 1.8,6.8 4.8,4.5 6.8,4 9.8", "3.9 13.4,4.1 13.7"],
  "!": [2.4, "1.4 0,1.2 9.6", "1.2 13.4,1.4 13.7"],
  ".": [2.2, "1 13.4,1.2 13.8"],
  ",": [2.4, "1.5 12.8,1.6 14.6,0.4 16.6"],
  ":": [2.2, "1 6.8,1.2 7.1", "1 13.3,1.2 13.6"],
  "-": [5.6, "0.7 9.1,5 8.8"],
  "–": [8, "0.7 9.1,7.4 8.8"],
  "/": [6, "5.6 -0.6,0.6 15"],
  "+": [8, "4 5,4 13", "0.4 9.1,7.8 8.9"],
  "&": [9.6, "9.2 14,3.5 5.6,3.1 2.2,5.1 0.4,6.9 2,6.1 4.6,2 7.8,0.9 11,3.4 14,6.9 12.4,9.2 8.2"],
  "%": [10, "9 0.4,1 13.8", "2.8 0.4,0.9 2.6,2.8 4.8,4.7 2.6,2.8 0.4", "7.4 9.4,5.6 11.6,7.4 13.8,9.2 11.6,7.4 9.4"],
};

/** Marks over and under a letter, from its middle: a room has a José in it sooner or later. */
const MARKS: Record<string, string> = {
  "\u0300": "-1.8 -4.6,1.2 -2.2",
  "\u0301": "1.8 -4.6,-1.2 -2.2",
  "\u0302": "-2.4 -2.2,^0 -4.6,2.4 -2.2",
  "\u0303": "-3 -2.6,-1.2 -4,1.2 -2.6,3 -4",
  "\u0308": "-2 -3.4,-1.8 -3.1|2 -3.4,2.2 -3.1",
  "\u030a": "0 -5.2,-1.6 -3.7,0 -2.2,1.6 -3.7,0 -5.2",
  "\u030c": "-2.4 -4.6,^0 -2.2,2.4 -4.6",
  "\u0327": "0.4 14.4,1.4 16.4,-1.2 17.6",
};

export const GAP = 1.7;
export const SPACE = 5;

function strokeOf(text: string, dx = 0, dy = 0): Stroke {
  const corners: number[] = [];
  const points = text.split(",").map((p, i): Point => {
    if (p[0] === "^") corners.push(i);
    const [x, y] = p.replace("^", "").split(" ").map(Number);
    return [x + dx, y + dy];
  });
  return { corners, points };
}

const ready = new Map<string, Glyph>();

/** Null for something this hand can't write. */
export function glyphOf(char: string): Glyph | null {
  const known = ready.get(char);
  if (known) return known;
  const [base, ...marks] = char.normalize("NFD");
  const drawn = DRAWN[base];
  if (!drawn || marks.some((m) => !MARKS[m])) return null;
  const [wide, ...strokes] = drawn;
  // Over a small letter the marks sit lower, and an i loses its dot to them.
  const small = /[a-z]/.test(base);
  const kept = marks.length && (base === "i" || base === "j") ? strokes.slice(0, -1) : strokes;
  const glyph = { wide, strokes: [...kept.map((s) => strokeOf(s)), ...marks.flatMap((m) => MARKS[m].split("|").map((s) => strokeOf(s, wide / 2, m === "\u0327" ? 0 : small ? 4.6 : 0)))] };
  ready.set(char, glyph);
  return glyph;
}

/** Whether every letter of it can be written on the board. If not, it has to be set in ordinary type. */
export const canWrite = (text: string): boolean => [...text.normalize("NFC")].every((c) => c === " " || glyphOf(c) !== null);

/** How wide a text is at a size of `size`. */
export function widthOf(text: string, size = UNIT): number {
  let w = 0;
  for (const c of text.normalize("NFC")) w += c === " " ? SPACE : (glyphOf(c)?.wide ?? SPACE) + GAP;
  return ((w - GAP) * size) / UNIT;
}

export const scaleOf = (size: number): number => size / UNIT;

export interface Script {
  lines: string[];
  size: number;
}

/**
 * Finds the largest size at which a text fits into `lines` lines of `wide`, and
 * where to break it: the lines as even as they can be, but never a first line
 * that is a stump.
 */
export function fitText(text: string, wide: number, { lines = 2, max = 23, min = 15 }: { lines?: number; max?: number; min?: number } = {}): Script {
  const words = text.split(" ");
  let best: Script = { lines: [text], size: Math.min(max, (UNIT * wide) / widthOf(text)) };
  /** A little smaller is all right if the lines come out even. */
  let rank = best.size + 2.5;
  const widest = (all: readonly string[]) => Math.max(...all.map((l) => widthOf(l)));
  const cut = (from: number, left: number): string[][] => {
    if (left === 1) return [[words.slice(from).join(" ")]];
    const out: string[][] = [];
    for (let to = from + 1; to <= words.length - left + 1; to++) for (const rest of cut(to, left - 1)) out.push([words.slice(from, to).join(" "), ...rest]);
    return out;
  };
  for (let n = 2; n <= Math.min(lines, words.length); n++) {
    if (best.size >= max) break;
    rank = best.size + 1;
    for (const all of cut(0, n)) {
      const size = Math.min(max, (UNIT * wide) / widest(all));
      const even = Math.min(...all.map((l) => widthOf(l))) / widest(all);
      if (size + 2.5 * even > rank + 0.01) [best, rank] = [{ lines: all, size }, size + 2.5 * even];
    }
  }
  return { ...best, size: Math.max(min, best.size) };
}

/** A steady stream of accidents: the same words always come out the same. */
export function luck(seed: string | number): () => number {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
