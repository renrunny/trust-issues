/**
 * Where every hole of the board is. It is a real one, bent once: up the top
 * half, round the end, and back along the lower half to the last hole, with a
 * lane for each player inside the other. Units are pixels on a phone 390 wide.
 */

export interface Spot {
  x: number;
  y: number;
}

export interface Board {
  target: number;
  lanes: number;
  /** Size of the wood. */
  w: number;
  h: number;
  /** The middle of the bend, and the radius of each lane there. */
  bend: Spot;
  radius: number[];
  /** Where the holes begin, on the left. */
  from: number;
  /** The last hole, which everybody shares. */
  finish: Spot;
}

const WIDE = 366;
/** From the edge of the wood to the first lane, between two lanes, and between the way out and the way back. */
const SPACE: Record<number, [number, number, number]> = { 2: [15, 19, 31], 3: [13, 14, 27], 4: [11.5, 11.2, 25] };
/** Holes in five, and then a little gap, so that they can be counted. */
const GAP = 0.55;

export function boardOf(target: number, lanes: number): Board {
  const [edge, lane, middle] = SPACE[Math.min(4, Math.max(2, lanes))];
  const h = 2 * edge + 2 * (lanes - 1) * lane + middle;
  return {
    target,
    lanes,
    w: WIDE,
    h,
    bend: { x: WIDE - h / 2, y: h / 2 },
    radius: Array.from({ length: lanes }, (_, i) => h / 2 - edge - i * lane),
    from: 52,
    finish: { x: 24, y: h / 2 },
  };
}

/** How many holes lie before the bend, and how many in it. */
const plan = (b: Board) => {
  const half = (b.target - 1) / 2;
  const straight = half - (half > 30 ? 4 : 2);
  return { half, straight, bent: 2 * (half - straight) };
};

/** How far the nth hole of a straight is from the first one. */
function along(b: Board, n: number): number {
  const { straight } = plan(b);
  const steps = (k: number) => k - 1 + GAP * Math.floor((k - 1) / 5);
  return ((b.bend.x - 4 - b.from) * steps(n)) / steps(straight);
}

/** Hole `n` of a lane. 0 is where pegs stand before their first point, and -1 is behind that. */
export function holeAt(b: Board, lane: number, n: number): Spot {
  const { straight, bent } = plan(b);
  const r = b.radius[lane];
  if (n >= b.target) return b.finish;
  if (n < 1) return { x: b.from - 13 + n * 10, y: b.bend.y - r };
  if (n <= straight) return { x: b.from + along(b, n), y: b.bend.y - r };
  if (n > straight + bent) return { x: b.from + along(b, b.target - n), y: b.bend.y + r };
  const turn = ((n - straight - 0.5) / bent - 0.5) * Math.PI;
  return { x: b.bend.x + r * Math.cos(turn), y: b.bend.y + r * Math.sin(turn) };
}

/** The groove a lane runs in. */
export function groove(b: Board, lane: number): string {
  const r = b.radius[lane];
  const start = b.from - 27;
  return `M${start} ${b.bend.y - r}H${b.bend.x}A${r} ${r} 0 0 1 ${b.bend.x} ${b.bend.y + r}H${b.from - 4}`;
}

/** How long the groove is, and how much of it lies behind hole `n`. */
export function run(b: Board, lane: number, n: number): { done: number; all: number } {
  const { straight, bent } = plan(b);
  const r = b.radius[lane];
  const start = b.from - 27;
  const out = b.bend.x - start;
  const round = Math.PI * r;
  const all = out + round + b.bend.x - (b.from - 4);
  const at = holeAt(b, lane, n);
  if (n >= b.target) return { done: all, all };
  if (n <= straight) return { done: at.x - start, all };
  if (n > straight + bent) return { done: out + round + b.bend.x - at.x, all };
  return { done: out + (round * (n - straight - 0.5)) / bent, all };
}

/** How far apart two faces have to be, and how far a peg can lean for that. */
const FACE = 22.5;
const LEAN = 13;

/** Faces that would hide each other lean apart, while the pegs stay in their holes: how far each one leans to the right. */
export function leans(spots: readonly Spot[]): number[] {
  const off = spots.map(() => 0);
  for (let round = 0; round < 8; round++) {
    for (let a = 0; a < spots.length; a++) {
      for (let b = a + 1; b < spots.length; b++) {
        const dy = Math.abs(spots[a].y - spots[b].y);
        if (dy >= FACE) continue;
        const need = Math.sqrt(FACE * FACE - dy * dy);
        const dx = spots[b].x + off[b] - spots[a].x - off[a];
        const push = (need - Math.abs(dx)) / 2;
        if (push < 0.1) continue;
        // Side by side in the same hole: every other lane to the left.
        const way = Math.abs(dx) > 0.5 ? Math.sign(dx) : a % 2 ? -1 : 1;
        off[a] -= way * push;
        off[b] += way * push;
      }
    }
  }
  return off.map((x) => Math.round(Math.max(-LEAN, Math.min(LEAN, x)) * 10) / 10);
}

/** The line across the board that tells who is skunked: from where to where. */
export function lineAt(b: Board, first: number): [Spot, Spot] {
  const inner = b.lanes - 1;
  const [a, c] = [first - 1, first].map((n) => [holeAt(b, inner, n), holeAt(b, 0, n)] as const);
  const mid = (i: 0 | 1): Spot => ({ x: (a[i].x + c[i].x) / 2, y: (a[i].y + c[i].y) / 2 });
  // In the bend the middle between two holes lies a little inside the lane.
  if (first - 1 === plan(b).half) return [{ x: b.bend.x + b.radius[inner] - 8, y: b.bend.y }, { x: b.w - 1, y: b.bend.y }];
  return [{ x: mid(0).x, y: mid(0).y - 8 }, { x: mid(1).x, y: b.h - 1 }];
}
