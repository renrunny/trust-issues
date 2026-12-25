/** Where things lie on the felt. All numbers are rem on the TV's canvas, or em of a card where it says so. */

/** The whole table: as wide as the TV part, as high as what a two-line headline leaves of it. */
export const TABLE = { w: 76, h: 35.4 } as const;

export interface Spot {
  x: number;
  y: number;
}

/** How far one card in a fan sticks out from under the next, in em: enough for its corner. */
export const STEP = 0.45;

/** How wide a fan of `n` cards is, in em. */
export const fanWidth = (n: number): number => 1 + (n - 1) * STEP;

/** Middles of the plates in a row of one, two or three. */
const COLUMNS = [[], [38], [21.5, 54.5], [13.4, 38, 62.6]];
const ROW_Y = { top: 3.1, bottom: 32.3 };

/**
 * Where seat `i` of `n` sits: along the two long sides, clockwise from the bottom right,
 * because rummy needs the whole width of the felt for what is laid down.
 */
export function seatAt(i: number, n: number): Spot & { top: boolean } {
  const below = Math.floor(n / 2);
  if (i < below) return { x: COLUMNS[below][below - 1 - i], y: ROW_Y.bottom, top: false };
  return { x: COLUMNS[n - below][i - below], y: ROW_Y.top, top: true };
}

/** The free felt between the plates. */
const FREE = { top: 7.7, bottom: 27.6 };
const MIDDLE = (FREE.top + FREE.bottom) / 2;

/** Stock and discards: in the middle and large until something is laid down, then out of the way on the left. */
export function pilesAt(started: boolean): { stock: Spot; pile: Spot; size: number } {
  const size = started ? 5.8 : 8;
  const x = started ? 13.4 : TABLE.w / 2;
  const apart = size * 0.62;
  const y = MIDDLE - 0.6;
  return { stock: { x: x - apart, y }, pile: { x: x + apart, y }, size };
}

/** Cards never get larger than this, however few there are. */
const LARGEST = 7;
/** Between two groups side by side and above each other, in em. */
const GAP = { x: 0.42, y: 0.24 };

/** Splits `widths` into `rows` rows, in order, so that the widest row is as narrow as can be. Gives the index each row starts at. */
function split(widths: readonly number[], rows: number): number[] {
  const n = widths.length;
  const width = (from: number, to: number) => widths.slice(from, to).reduce((sum, w) => sum + w, 0) + GAP.x * (to - from - 1);
  let best: number[] = [];
  let least = Infinity;
  const place = (starts: number[], widest: number) => {
    if (widest >= least) return;
    const from = starts.at(-1)!;
    if (starts.length === rows) {
      const all = Math.max(widest, width(from, n));
      if (all < least) [best, least] = [starts, all];
      return;
    }
    for (let to = from + 1; to <= n - (rows - starts.length); to++) place([...starts, to], Math.max(widest, width(from, to)));
  };
  place([0], 0);
  return best;
}

/**
 * Lays groups of cards out in tidy rows, oldest first, as large as they fit.
 * `sizes` says how many cards each has. Gives the middle of each group.
 */
export function arrange(sizes: readonly number[], box = { x: 22.8, y: FREE.top, w: 47.2, h: FREE.bottom - FREE.top }): { size: number; at: Spot[] } {
  const widths = sizes.map(fanWidth);
  let found = { size: 0, at: [] as Spot[] };
  for (let rows = 1; rows <= sizes.length; rows++) {
    const starts = split(widths, rows);
    const lines = starts.map((from, r) => widths.slice(from, starts[r + 1]));
    const long = lines.map((l) => l.reduce((sum, w) => sum + w, 0) + GAP.x * (l.length - 1));
    const high = rows * 1.4 + (rows - 1) * GAP.y;
    const size = Math.min(LARGEST, box.w / Math.max(...long), box.h / high);
    // Another row has to be worth it.
    if (size < found.size * 1.06) continue;
    const at = lines.flatMap((l, r) => {
      let x = box.x + (box.w - long[r] * size) / 2;
      const y = box.y + (box.h - high * size) / 2 + (r * (1.4 + GAP.y) + 0.7) * size;
      return l.map((w) => {
        const spot = { x: x + (w * size) / 2, y };
        x += (w + GAP.x) * size;
        return spot;
      });
    });
    found = { size, at };
  }
  return found;
}
