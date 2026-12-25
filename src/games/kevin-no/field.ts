/**
 * A field: the pen, the straw in front of its gate, what stands about, and
 * where the sheep are to begin with. Worked out from the field's id alone, so
 * "Nettle Corner" is the same place every time and only its id has to be stored.
 *
 * Pure, and no sines or powers in here (see flock.ts).
 */

import { pickOne, randInt, seededRng, shuffle, type Rng } from "@/game/rng";

export type Spot = [x: number, y: number];

export const FIELD = { w: 1500, h: 1000 } as const;

/** Sheep in a field, whatever the size of the family, plus Kevin. */
export const SHEEP = 20;
/** Kevin is worth this many sheep to the family, and this many more to a dog that brought him. */
export const KEVIN_WORTH = 10;
export const KEVIN_OWN = 5;

/** Sheep that get this close to the gate smell hay and walk in by themselves. */
export const STRAW = 260;
export const GATE_HALF = 75;
/** Sheep keep off the fence by this much, so that there is always room for a dog behind them. */
const HEDGE = 70;

export type Scene = "meadow" | "wedding" | "evening";
export type Side = "left" | "right" | "top" | "bottom";
/** Things people can shout: "I'm behind the bathtub". Never two of a kind in one field. */
export type Landmark = "pond" | "tractor" | "oak" | "haystack" | "bathtub" | "scarecrow" | "cake" | "piano" | "campfire";

export interface Thing {
  kind: Landmark;
  x: number;
  y: number;
  /** Sheep go round this circle. Dogs may stand in it, on it or up it. */
  r: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What is written down about a field (content.ts). The rest is worked out from its seed. */
export interface FieldCard {
  id: string;
  name: string;
  scene: Scene;
  seed: number;
}

export interface Field {
  scene: Scene;
  /** Where sheep can be. The rest of the map, along one edge, is the farmyard with the pen in it. */
  grass: Box;
  pen: Box & {
    side: Side;
    /** The middle of the gate, which is a gap in the hedge between the grass and the yard. */
    gate: Spot;
    /** From the gate straight out into the field, one unit long. */
    out: Spot;
  };
  things: Thing[];
  walls: { x1: number; y1: number; x2: number; y2: number }[];
  /** The marquee, at a wedding. Sheep run through it and come out dressed. */
  tent: Box | null;
}

/** What people call them. */
export const THINGS: Readonly<Record<Landmark, string>> = {
  pond: "pond",
  tractor: "tractor",
  oak: "oak tree",
  haystack: "haystack",
  bathtub: "bathtub",
  scarecrow: "scarecrow",
  cake: "cake",
  piano: "piano",
  campfire: "campfire",
};

const SIZES: Record<Landmark, number> = { pond: 118, tractor: 62, oak: 52, haystack: 58, bathtub: 44, scarecrow: 24, cake: 40, piano: 52, campfire: 40 };
const AROUND: Record<Scene, Landmark[]> = {
  meadow: ["pond", "tractor", "oak", "haystack", "bathtub", "scarecrow"],
  wedding: ["pond", "oak", "cake", "piano", "haystack"],
  evening: ["pond", "tractor", "oak", "campfire", "scarecrow", "bathtub", "haystack"],
};
const WALL_WAYS: readonly Spot[] = [
  [1, 0],
  [0, 1],
  [0.8, 0.6],
  [0.8, -0.6],
];

const far = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const between = (rng: Rng, low: number, high: number) => Math.round(low + rng() * (high - low));

/** How far a point is from a wall. */
function fromWall(w: Field["walls"][number], x: number, y: number): { d: number; nx: number; ny: number } {
  const wx = w.x2 - w.x1;
  const wy = w.y2 - w.y1;
  const k = Math.min(1, Math.max(0, ((x - w.x1) * wx + (y - w.y1) * wy) / (wx * wx + wy * wy)));
  const nx = x - (w.x1 + wx * k);
  const ny = y - (w.y1 + wy * k);
  return { d: Math.sqrt(nx * nx + ny * ny), nx, ny };
}

/** How deep the farmyard is, and how long the pen in it. */
const YARD = 240;
const PEN = 330;

function penOn(side: Side, rng: Rng): Pick<Field, "pen" | "grass"> {
  const { w, h } = FIELD;
  if (side === "left" || side === "right") {
    const left = side === "left";
    const gy = between(rng, 300, h - 300);
    return {
      grass: { x: left ? YARD : 0, y: 0, w: w - YARD, h },
      pen: { side, x: left ? 0 : w - YARD, y: gy - PEN / 2, w: YARD, h: PEN, gate: [left ? YARD : w - YARD, gy], out: [left ? 1 : -1, 0] },
    };
  }
  const top = side === "top";
  const gx = between(rng, 420, w - 420);
  return {
    grass: { x: 0, y: top ? YARD : 0, w, h: h - YARD },
    pen: { side, x: gx - PEN / 2, y: top ? 0 : h - YARD, w: PEN, h: YARD, gate: [gx, top ? YARD : h - YARD], out: [0, top ? 1 : -1] },
  };
}

export function makeField({ scene, seed }: Pick<FieldCard, "scene" | "seed">): Field {
  const rng = seededRng(seed);
  const { pen, grass } = penOn((["left", "right", "right", "left", "top", "bottom"] as const)[randInt(rng, 6)], rng);
  /** A place on the grass, at least `edge` from its hedge. */
  const somewhere = (edge: number): Spot => [between(rng, grass.x + edge, grass.x + grass.w - edge), between(rng, grass.y + edge, grass.y + grass.h - edge)];
  const [gx, gy] = pen.gate;
  const things: Thing[] = [];
  const walls: Field["walls"] = [];
  let tent: Box | null = null;
  const clearOfPen = (x: number, y: number, r: number) => far(x, y, gx, gy) > STRAW + 110 + r;
  const clearOfTent = (x: number, y: number, r: number) => !tent || x < tent.x - r - 60 || x > tent.x + tent.w + r + 60 || y < tent.y - r - 60 || y > tent.y + tent.h + r + 60;

  if (scene === "wedding") {
    // Somewhere the sheep will want to go: between the middle of the field and the gate.
    for (let k = 0; k < 60 && !tent; k++) {
      const w = 230;
      const h = 190;
      const [x, y] = somewhere(270);
      if (clearOfPen(x, y, 60) && far(x, y, gx, gy) < 700) tent = { x: x - w / 2, y: y - h / 2, w, h };
    }
  }
  for (let k = 0; k < 60 && !walls.length; k++) {
    const [ux, uy] = WALL_WAYS[randInt(rng, WALL_WAYS.length)];
    const half = between(rng, 110, 170);
    const [x, y] = somewhere(260);
    const w = { x1: Math.round(x - ux * half), y1: Math.round(y - uy * half), x2: Math.round(x + ux * half), y2: Math.round(y + uy * half) };
    if (clearOfPen(w.x1, w.y1, 30) && clearOfPen(w.x2, w.y2, 30) && clearOfPen(x, y, 30) && clearOfTent(x, y, half)) walls.push(w);
  }
  // Any four, the biggest first, because it needs the most room. The rest are there in case one doesn't fit.
  const kinds = shuffle(AROUND[scene], rng);
  const four = kinds.slice(0, 4).sort((a, b) => SIZES[b] - SIZES[a]);
  for (const kind of [...four, ...kinds.slice(4)]) {
    if (things.length >= 4) break;
    const r = SIZES[kind];
    for (let k = 0; k < 40; k++) {
      const [x, y] = somewhere(140 + r);
      if (!clearOfPen(x, y, r) || !clearOfTent(x, y, r)) continue;
      if (things.some((o) => far(x, y, o.x, o.y) < r + o.r + 130)) continue;
      if (walls.some((w) => fromWall(w, x, y).d < r + 110)) continue;
      things.push({ kind, x, y, r });
      break;
    }
  }
  return { scene, grass, pen, things, walls, tent };
}

/** Sheep stand about like this: two or three rows, with a bit of elbow room. */
const HUDDLE: readonly Spot[] = [
  [0, 0],
  [62, 6],
  [28, 54],
  [-34, 50],
  [-60, -4],
  [-28, -54],
  [34, -52],
  [92, -46],
  [-90, 50],
];

/**
 * Where the sheep are when the family arrives, and which one is Kevin. His
 * number says nothing: the sheep are shuffled. Fewer dogs find the flock in
 * fewer bunches and nearer to the gate.
 */
export function flockIn(field: Field, seed: number, dogs: number): { sheep: Spot[]; kevin: number } {
  const rng = seededRng(seed + 1_000_003);
  const { grass } = field;
  const [gx, gy] = field.pen.gate;
  /** How far from the gate each bunch may be: two within one good bark, the others not. */
  const near: Spot = [STRAW + 150, STRAW + 350];
  const rings: Spot[] = dogs <= 2 ? [near, near, [560, 780], [560, 780]] : dogs === 3 ? [near, near, [600, 860], [600, 860]] : [near, near, [600, 860], [700, 1050], [700, 1050]];
  const middles: Spot[] = [];
  for (const [least, most] of rings) {
    // Not enough room at that distance? Then anywhere, a little closer to the others.
    for (let k = 0; k < 400; k++) {
      const x = between(rng, grass.x + HEDGE + 80, grass.x + grass.w - HEDGE - 80);
      const y = between(rng, grass.y + HEDGE + 80, grass.y + grass.h - HEDGE - 80);
      const d = far(x, y, gx, gy);
      if (d < (k < 200 ? least : near[0]) || d > (k < 200 ? most : 1200)) continue;
      if (field.tent && inBox(field.tent, x, y, 70)) continue;
      if (field.things.some((o) => far(x, y, o.x, o.y) < o.r + 85)) continue;
      if (field.walls.some((w) => fromWall(w, x, y).d < 95)) continue;
      if (middles.some((m) => far(x, y, m[0], m[1]) < 330 - k * 0.6)) continue;
      middles.push([x, y]);
      break;
    }
  }
  // The easy ones are few: three sheep in each of the two near bunches, the others further out.
  const sizes: number[] = middles.map((_, i) => (i < 2 ? 3 : 2));
  for (let left = SHEEP - sizes.reduce((n, k) => n + k, 0); left > 0; left--) {
    const open = sizes.flatMap((k, i) => (i >= 2 && k < 7 ? [i] : []));
    // Never happens with the fields in content.ts, but a sheep must stand somewhere.
    sizes[open.length ? pickOne(open, rng) : sizes.indexOf(Math.min(...sizes))]++;
  }
  // Kevin is with the bunch behind those two: two good barks from the pen, if nobody else calls him.
  // Without his hat he may be with any of the three, or a family that has played before knows where to look.
  const order = middles.map((_, i) => i).sort((a, b) => far(middles[a][0], middles[a][1], gx, gy) - far(middles[b][0], middles[b][1], gx, gy));
  const home = order[Math.min(field.scene === "evening" ? randInt(rng, 3) : 2, order.length - 1)];
  const all: { at: Spot; kevin: boolean }[] = [];
  middles.forEach(([mx, my], b) => {
    const count = sizes[b] + (b === home ? 1 : 0);
    const seats = shuffle(HUDDLE, rng).slice(0, count);
    seats.forEach(([dx, dy], i) => {
      // Not in the piano.
      let p = { x: mx + dx + between(rng, -7, 7), y: my + dy + between(rng, -7, 7) };
      for (let k = 0; k < 3; k++) p = bounce(field, p.x, p.y, 0, 0, false);
      all.push({ at: [Math.round(p.x), Math.round(p.y)], kevin: b === home && i === 0 });
    });
  });
  const mixed = shuffle(all, rng);
  return { sheep: mixed.map((s) => s.at), kevin: mixed.findIndex((s) => s.kevin) };
}

/**
 * How far from the gate Kevin is for the last bark, by the number of dogs. A
 * row of one dog fewer than the family has gets him home, so that one person
 * who has a better idea can't ruin it alone. Two people need each other.
 * Somebody who is left alone can call him from the middle of the pen.
 */
const LAST = [270, 270, 540, 640, 730, 780, 860, 880, 920, 920, 900];

/** Where Kevin stands for the last bark: far out, in the open, and not on top of a sleeping sheep. */
export function lastSpot(field: Field, seed: number, dogs: number, asleep: readonly Spot[]): Spot {
  const rng = seededRng(seed + 2_000_003);
  const { grass } = field;
  const want = LAST[Math.min(dogs, LAST.length - 1)];
  let best: Spot = [grass.x + grass.w / 2, grass.y + grass.h / 2];
  let off = Infinity;
  for (let k = 0; k < 300; k++) {
    const at: Spot = [between(rng, grass.x + HEDGE + 40, grass.x + grass.w - HEDGE - 40), between(rng, grass.y + HEDGE + 40, grass.y + grass.h - HEDGE - 40)];
    if (field.things.some((o) => far(at[0], at[1], o.x, o.y) < o.r + 70)) continue;
    if (field.walls.some((w) => fromWall(w, at[0], at[1]).d < 80)) continue;
    const crowded = asleep.some((s) => far(at[0], at[1], s[0], s[1]) < 80) ? 150 : 0;
    const miss = Math.abs(fromGate(field, at) - want) + crowded;
    if (miss >= off) continue;
    off = miss;
    best = at;
  }
  return best;
}

export const inBox = (b: Box, x: number, y: number, by = 0) => x > b.x - by && x < b.x + b.w + by && y > b.y - by && y < b.y + b.h + by;

export const isInPen = (f: Field, x: number, y: number): boolean => inBox(f.pen, x, y);

/** The half circle of straw in front of the gate. */
export function onStraw(f: Field, x: number, y: number): boolean {
  const [gx, gy] = f.pen.gate;
  const [ox, oy] = f.pen.out;
  return (x - gx) * ox + (y - gy) * oy >= 0 && (x - gx) * (x - gx) + (y - gy) * (y - gy) <= STRAW * STRAW;
}

/** Next to something: "at the pond". Further off, up to `NEARBY`, it is still what people would go by: "left of the pond". */
const AT = 110;
const NEARBY = 300;

/**
 * Where a dog is, the way its owner should shout it. For the phone: "Say it
 * out loud: left of the pond." Left, right, behind (further up) and in front
 * (further down) are as in the picture, because everybody looks at the same one.
 */
export function whereIs(f: Field, [x, y]: Spot): string {
  if (isInPen(f, x, y)) return "in the pen";
  const { grass: g, tent } = f;
  if (x < g.x || y < g.y || x > g.x + g.w || y > g.y + g.h) return "in the yard, not in the pen";
  if (tent && inBox(tent, x, y)) return "in the wedding tent";
  const marks = f.things.map((t) => ({ name: `the ${THINGS[t.kind]}`, x: t.x, y: t.y, d: far(x, y, t.x, t.y) - t.r }));
  if (tent) marks.push({ name: "the tent", x: tent.x + tent.w / 2, y: tent.y + tent.h / 2, d: far(x, y, Math.min(tent.x + tent.w, Math.max(tent.x, x)), Math.min(tent.y + tent.h, Math.max(tent.y, y))) });
  for (const w of f.walls) {
    const { d, nx, ny } = fromWall(w, x, y);
    marks.push({ name: "the wall", x: x - nx, y: y - ny, d });
  }
  const near = marks.sort((a, b) => a.d - b.d)[0];
  if (near && near.d <= AT) return `at ${near.name}`;
  if (onStraw(f, x, y)) return "on the straw";
  if (near && near.d <= NEARBY) {
    const [gx, gy] = f.pen.gate;
    const [dx, dy] = [x - near.x, y - near.y];
    const [toX, toY] = [gx - near.x, gy - near.y];
    const along = (dx * toX + dy * toY) / Math.max(1, far(dx, dy, 0, 0) * far(toX, toY, 0, 0));
    if (along > 0.9 && far(x, y, gx, gy) < far(near.x, near.y, gx, gy)) return `between ${near.name} and the gate`;
    if (Math.abs(dx) > Math.abs(dy)) return `${dx < 0 ? "left" : "right"} of ${near.name}`;
    return `${dy < 0 ? "behind" : "in front of"} ${near.name}`;
  }
  const up = y < FIELD.h / 3 ? "top" : y > (FIELD.h * 2) / 3 ? "bottom" : "";
  const side = x < FIELD.w / 3 ? "left" : x > (FIELD.w * 2) / 3 ? "right" : "";
  return up || side ? `out in the open, ${[up, side].filter(Boolean).join(" ")}` : "right in the middle";
}

export const fromGate = (f: Field, at: Spot): number => far(at[0], at[1], f.pen.gate[0], f.pen.gate[1]);

/** The k-th sheep to go in stands here: the back row first, the middle first. */
export function slot(f: Field, k: number): Spot {
  const row = Math.floor(k / 6);
  const along = [2, 3, 1, 4, 0, 5][k % 6];
  const [gx, gy] = f.pen.gate;
  const [ox, oy] = f.pen.out;
  const deep = ox !== 0 ? f.pen.w : f.pen.h;
  const back = deep - 38 - row * 48;
  const side = -130 + along * 52;
  return [Math.round(gx - ox * back + Math.abs(oy) * side), Math.round(gy - oy * back + Math.abs(ox) * side)];
}

/** Takes a step and slides along whatever is in the way: the hedge, the pen, a wall, the piano. */
export function bounce(f: Field, x: number, y: number, vx: number, vy: number, mayEnter: boolean): { x: number; y: number; vx: number; vy: number } {
  const p = { x, y, vx, vy };
  const [gx, gy] = f.pen.gate;
  const slide = (nx: number, ny: number) => {
    const into = p.vx * nx + p.vy * ny;
    if (into >= 0) return;
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    p.vx -= into * nx;
    p.vy -= into * ny;
    const left = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (speed < 20 || left >= speed * 0.6) return;
    // Ran into it almost head on: turn and follow it, towards the gate if there is nothing to choose.
    const along = left > speed * 0.2 ? (p.vx * -ny + p.vy * nx >= 0 ? 1 : -1) : (gx - p.x) * -ny + (gy - p.y) * nx >= 0 ? 1 : -1;
    p.vx = -ny * along * speed * 0.6;
    p.vy = nx * along * speed * 0.6;
  };

  for (const o of f.things) {
    const need = o.r + 26;
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d >= need) continue;
    const [nx, ny] = d < 1 ? [1, 0] : [dx / d, dy / d];
    p.x = o.x + nx * need;
    p.y = o.y + ny * need;
    slide(nx, ny);
  }
  for (const w of f.walls) {
    const { d, nx, ny } = fromWall(w, p.x, p.y);
    const need = 40;
    if (d >= need) continue;
    const [ux, uy] = d < 1 ? [0, 1] : [nx / d, ny / d];
    p.x += ux * (need - d);
    p.y += uy * (need - d);
    slide(ux, uy);
  }

  // The hedge all round, with one gap in it.
  const [ox, oy] = f.pen.out;
  const aside = (p.x - gx) * oy + (p.y - gy) * ox;
  const throughGate = mayEnter && Math.abs(aside) < GATE_HALF;
  const { grass } = f;
  const edge = (side: Side, over: number, nx: number, ny: number) => {
    const room = side === f.pen.side ? (throughGate ? -Infinity : 34) : HEDGE;
    if (over >= room) return;
    p.x += nx * (room - over);
    p.y += ny * (room - over);
    slide(nx, ny);
  };
  edge("left", p.x - grass.x, 1, 0);
  edge("right", grass.x + grass.w - p.x, -1, 0);
  edge("top", p.y - grass.y, 0, 1);
  edge("bottom", grass.y + grass.h - p.y, 0, -1);
  return p;
}
