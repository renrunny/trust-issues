/**
 * Where everything is on the TV, in tenths of a rem: the floor below the strip
 * is 760 wide and 364 high. Everybody stands along the sides of the pond, in
 * playing order clockwise from the bottom left, and one of three or five behind it.
 */

export const WIDTH = 760;
export const HEIGHT = 364;

export interface Point {
  x: number;
  y: number;
}

export interface Spot extends Point {
  /** Which side of the pond: -1 left, 1 right, 0 behind it. `y` is where their feet are. */
  side: -1 | 0 | 1;
  /** Size of the character. */
  size: number;
}

export interface Pool extends Point {
  rx: number;
  ry: number;
}

export interface Layout {
  pond: Pool;
  spots: Spot[];
  /** Everybody's jetty, where their books go. With two or three players it runs along the shore below their name, otherwise it sticks out into the water beside their feet. */
  jetty: { at: "below" | "beside"; width: number };
}

const left = (x: number, y: number, size: number): Spot => ({ x, y, size, side: -1 });
const right = (x: number, y: number, size: number): Spot => ({ x: WIDTH - x, y, size, side: 1 });
const behind = (x: number, y: number, size: number): Spot => ({ x, y, size, side: 0 });

const LAYOUTS: Record<number, Layout> = {
  2: { pond: { x: 380, y: 188, rx: 178, ry: 150 }, jetty: { at: "below", width: 180 }, spots: [left(96, 216, 150), right(96, 216, 150)] },
  3: { pond: { x: 380, y: 234, rx: 190, ry: 110 }, jetty: { at: "below", width: 164 }, spots: [left(80, 230, 122), behind(284, 92, 64), right(80, 230, 122)] },
  4: { pond: { x: 380, y: 188, rx: 222, ry: 150 }, jetty: { at: "beside", width: 146 }, spots: [left(68, 329, 106), left(68, 149, 106), right(68, 149, 106), right(68, 329, 106)] },
  5: { pond: { x: 380, y: 234, rx: 226, ry: 110 }, jetty: { at: "beside", width: 136 }, spots: [left(62, 328, 92), left(62, 168, 92), behind(276, 92, 64), right(62, 168, 92), right(62, 328, 92)] },
  6: { pond: { x: 380, y: 188, rx: 204, ry: 150 }, jetty: { at: "beside", width: 122 }, spots: [left(50, 331, 70), left(50, 211, 70), left(50, 91, 70), right(50, 91, 70), right(50, 211, 70), right(50, 331, 70)] },
};

export const layoutFor = (players: number): Layout => LAYOUTS[Math.min(6, Math.max(2, players))];

/** The way they look, which is towards the water: 1 is to the right. */
export const inward = (s: Spot): 1 | -1 => (s.side === 1 ? -1 : 1);

/** Where somebody holds their cards. */
export const handOf = (s: Spot): Point => ({ x: s.x + inward(s) * s.size * 0.3, y: s.y - s.size * 0.4 });

/** The width of somebody's own jetty. Behind the pond there is a name beside it, and with five players another jetty beyond that. */
export const planksOf = (s: Spot, { width }: Layout["jetty"]): number => (s.side ? width : Math.min(width, 114));

/** How big a book is, in rem, for all `n` of them to fit on somebody's jetty: in one row if they can still be read there, otherwise in two. */
export function bookSize(n: number, s: Spot, jetty: Layout["jetty"]): number {
  const below = s.side !== 0 && jetty.at === "below";
  // Along the shore their feet are in the way.
  const room = planksOf(s, jetty) / 10 - (s.side && !below ? 3.8 : 2);
  const fit = (perRow: number) => room / (Math.max(1, perRow) * 1.2);
  const [one, two] = [Math.min(2.6, fit(n)), Math.min(below ? 2.6 : 2.2, fit(Math.ceil(n / 2)))];
  return !below && one >= 1.7 ? one : Math.max(one, two);
}

/** Where the newest of their `n` books goes, near enough to fly there. */
export function shelfOf(s: Spot, { at }: Layout["jetty"], n: number): Point {
  const along = (Math.min(n, 5) - 0.5) * 29;
  if (!s.side) return { x: s.x + s.size * 1.6 + along, y: s.y + 14 };
  return { x: s.x + inward(s) * (s.size * (at === "below" ? -0.55 : 0.55) + along), y: s.y + (at === "below" ? 60 : -29) };
}

/** Their rod, and where its line meets the water. Whoever stands behind the pond holds it out to the other side of their jetty. */
export function rodOf(s: Spot, { pond, jetty }: Layout): { butt: Point; tip: Point; float: Point } {
  const way = s.side === -1 ? 1 : -1;
  // Never on somebody's own planks.
  const clear = jetty.at === "beside" ? s.size * 0.34 + jetty.width + 14 : 0;
  return {
    butt: { x: s.x + way * s.size * 0.1, y: s.y - s.size * 0.32 },
    tip: { x: s.x + way * s.size * (s.side ? 1.18 : 0.78), y: s.y - s.size * 1.06 },
    float: s.side ? { x: s.x + way * Math.max(clear, Math.abs(pond.x - s.x) * 0.56), y: s.y + (pond.y - s.y) * 0.4 } : { x: s.x - 34, y: pond.y - pond.ry * 0.5 },
  };
}

/** The outline of a pond, `out` further out than the water. */
export function shore({ x, y, rx, ry }: Pool, out = 0): string {
  const n = 20;
  const points = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    // The shore wanders in and out a little on its way round, so that it never looks like a swimming pool.
    const r = 1 + 0.028 * Math.sin(2 * a + 0.8) + 0.022 * Math.sin(3 * a + 2);
    const bulge = (v: number) => Math.sign(v) * Math.abs(v) ** 0.84;
    return { x: x + bulge(Math.cos(a)) * (rx * r + out), y: y + bulge(Math.sin(a)) * (ry * r + out) };
  });
  const at = (i: number) => points[(i + n) % n];
  const f = (v: number) => v.toFixed(1);
  // A smooth curve through all of them.
  const curves = points.map((p, i) => {
    const [before, next, after] = [at(i - 1), at(i + 1), at(i + 2)];
    return `C${f(p.x + (next.x - before.x) / 6)} ${f(p.y + (next.y - before.y) / 6)} ${f(next.x - (after.x - p.x) / 6)} ${f(next.y - (after.y - p.y) / 6)} ${f(next.x)} ${f(next.y)}`;
  });
  return `M${f(points[0].x)} ${f(points[0].y)}${curves.join("")}Z`;
}

/** Where the n-th card in the pond floats, and which way it is swimming. `most` is how many there were at the start. */
export function berth(n: number, most: number, pond: Pool): Point & { turn: number } {
  // The places are spread like the seeds in a sunflower. They empty in an order that never leaves a hole.
  const i = (n * 23 + 7) % most;
  const r = Math.sqrt((i + 0.6) / most);
  const a = i * 2.39996;
  return { x: pond.x + Math.cos(a) * r * (pond.rx - 20), y: pond.y + Math.sin(a) * r * (pond.ry - 24), turn: ((i * 67) % 150) - 75 };
}
