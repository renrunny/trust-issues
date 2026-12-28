/**
 * Chalk on slate, painted on a canvas: strokes of uneven width, holes where the
 * chalk has skipped over the tooth of the slate, dust beside them, and the
 * ghosts of what was wiped away. Everything is painted once, when it is
 * written, and then only lies there: nothing in here runs while the board rests.
 *
 * Every canvas is painted in stage units. The caller has scaled it (see
 * easel()), and the tooth is laid over it at the end, pixel by pixel.
 */

import { BASE, GAP, glyphOf, luck, scaleOf, SPACE, type Point, type Stroke } from "./letters";

export const CHALK = { white: "#f6f1e4", yellow: "#ffd97a", amber: "#ffb35c", ghost: "#c9d6cf" } as const;

/** How thick the piece of chalk is, at a size of 19. */
const WEIGHT = 2.3;

/* ------------------------------------------------------------------ */
/* Lines                                                               */
/* ------------------------------------------------------------------ */

/** One soft curve through all of them, in steps of `step`. */
function soften(points: readonly Point[], step: number): Point[] {
  if (points.length < 3) {
    const [a, b = a] = points;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return Array.from({ length: n + 1 }, (_, i): Point => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  }
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n;
      const f = (d: 0 | 1) => 0.5 * (2 * a[d] + (b[d] - p[d]) * t + (2 * p[d] - 5 * a[d] + 4 * b[d] - q[d]) * t * t + (3 * a[d] - p[d] - 3 * b[d] + q[d]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

/** The whole way of the chalk, corners kept sharp. */
export function wayOf({ points, corners }: Stroke, step: number): Point[] {
  const cuts = [0, ...corners.filter((c) => c > 0 && c < points.length - 1), points.length - 1];
  return cuts.slice(1).flatMap((to, i) => soften(points.slice(cuts[i], to + 1), step));
}

type Pen = CanvasRenderingContext2D;

/** A line as wide as the chalk was pressed: it starts and ends a little thinner, and it is never the same twice. */
function ribbon(ctx: Pen, way: readonly Point[], weight: number, rng: () => number): void {
  if (!way.length) return;
  const n = way.length;
  const press = Array.from({ length: Math.ceil(n / 7) + 2 }, () => 0.84 + rng() * 0.34);
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(n - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const k = i / 7;
    const low = Math.floor(k);
    const pressed = press[low] + (press[low + 1] - press[low]) * (k - low);
    const end = Math.min(1, 0.78 + 0.11 * Math.min(i, n - 1 - i));
    const half = (weight * pressed * end) / 2;
    left.push([way[i][0] + nx * half * (0.9 + rng() * 0.2), way[i][1] + ny * half * (0.9 + rng() * 0.2)]);
    right.push([way[i][0] - nx * half * (0.9 + rng() * 0.2), way[i][1] - ny * half * (0.9 + rng() * 0.2)]);
  }
  ctx.beginPath();
  ctx.moveTo(...left[0]);
  for (const p of left) ctx.lineTo(...p);
  for (const p of right.reverse()) ctx.lineTo(...p);
  ctx.closePath();
  const cap = weight * 0.4;
  for (const [x, y] of [way[0], way[n - 1]]) {
    ctx.moveTo(x + cap, y);
    ctx.arc(x, y, cap, 0, 7);
  }
  ctx.fill();
}

const trace = (ctx: Pen, way: readonly Point[]) => {
  ctx.beginPath();
  way.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.stroke();
};

/** What crumbles off beside a line. */
function crumbs(ctx: Pen, way: readonly Point[], weight: number, rng: () => number, much: number): void {
  for (const [x, y] of way) {
    if (rng() > much) continue;
    const far = weight * (0.55 + rng() * rng() * 1.9) * (rng() < 0.5 ? -1 : 1);
    const turn = rng() * 7;
    const s = weight * (0.1 + rng() * 0.2);
    ctx.globalAlpha = 0.2 + rng() * 0.4;
    ctx.fillRect(x + Math.cos(turn) * far, y + Math.sin(turn) * far, s, s);
  }
  ctx.globalAlpha = 1;
}

interface Hand {
  colour?: string;
  /** Thickness of the line, in stage units. */
  weight?: number;
  seed?: string | number;
  /** 0 to 1: how much crumbles. */
  dust?: number;
  /** For firm(): how well the thin line covers. A ballpoint covers fully. */
  covers?: number;
}

/** Any lines, in stage units: haze first, then crumbs, then the line itself. Lay the tooth() over it when everything is written. */
export function draw(ctx: Pen, ways: readonly (readonly Point[])[], { colour = CHALK.white, weight = WEIGHT, seed = "line", dust = 0.16 }: Hand = {}): void {
  const rng = luck(seed);
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = colour;
  ctx.lineCap = ctx.lineJoin = "round";
  // Three thin layers: one alone would show its edge.
  ctx.globalAlpha = 0.022;
  for (const wide of [4.2, 3, 2]) {
    ctx.lineWidth = weight * wide;
    for (const way of ways) trace(ctx, way);
  }
  for (const way of ways) crumbs(ctx, way, weight, rng, dust);
  for (const way of ways) ribbon(ctx, way, weight, rng);
  ctx.restore();
}

/** The middle of every line once more, thin, after the tooth: however much the chalk has skipped, the letters hold together. */
export function firm(ctx: Pen, ways: readonly (readonly Point[])[], { colour = CHALK.white, weight = WEIGHT, covers = 0.5 }: Hand = {}): void {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.globalAlpha = covers;
  ctx.lineWidth = weight * 0.5;
  for (const way of ways) trace(ctx, way);
  ctx.restore();
}

/** One line of handwriting. (x, y) is the left end of its baseline. No two letters are quite alike. */
export function lettersOf(text: string, x: number, y: number, size: number, seed: string | number = text): Point[][] {
  const rng = luck(seed);
  const k = scaleOf(size);
  const out: Point[][] = [];
  let at = x;
  for (const c of text.normalize("NFC")) {
    const glyph = c === " " ? null : glyphOf(c);
    if (glyph) {
      const turn = (rng() - 0.5) * 0.07;
      const [sx, sy] = [k * (0.97 + rng() * 0.07), k * (0.96 + rng() * 0.08)];
      const up = (rng() - 0.5) * 0.9 * k;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      for (const s of glyph.strokes) {
        const way = wayOf(s, 0.55);
        out.push(
          way.map(([px, py]): Point => {
            const [dx, dy] = [px * sx, (py - BASE) * sy];
            return [at + dx * cos - dy * sin, y + up + dx * sin + dy * cos];
          }),
        );
      }
    }
    at += (glyph ? glyph.wide + GAP : SPACE) * k;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The slate                                                           */
/* ------------------------------------------------------------------ */

const TILE = 192;
let teeth: HTMLCanvasElement | null = null;

/** The grain of the slate: how much of the chalk every pixel turns away. Made once. */
function tile(): HTMLCanvasElement {
  if (teeth) return teeth;
  teeth = document.createElement("canvas");
  teeth.width = teeth.height = TILE;
  const ctx = teeth.getContext("2d")!;
  const img = ctx.createImageData(TILE, TILE);
  const rng = luck("slate");
  const net = (n: number) => {
    const v = Array.from({ length: n * n }, rng);
    return (x: number, y: number) => {
      const [fx, fy] = [(x / TILE) * n, (y / TILE) * n];
      const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
      const [tx, ty] = [fx - ix, fy - iy];
      const p = (a: number, b: number) => v[(b % n) * n + (a % n)];
      return (p(ix, iy) * (1 - tx) + p(ix + 1, iy) * tx) * (1 - ty) + (p(ix, iy + 1) * (1 - tx) + p(ix + 1, iy + 1) * tx) * ty;
    };
  };
  const [coarse, fine] = [net(48), net(110)];
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const v = coarse(x, y) * 0.34 + fine(x, y) * 0.4 + rng() * 0.26;
      const i = (y * TILE + x) * 4;
      img.data[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (v - 0.51) * 5.5)));
    }
  ctx.putImageData(img, 0, 0);
  return teeth;
}

/** Takes the chalk off wherever the slate has a hollow. The holes are as large on a sharp screen as on a coarse one. */
export function tooth(ctx: Pen, px: number, much = 0.62): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const grain = ctx.createPattern(tile(), "repeat")!;
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = much;
  ctx.fillStyle = grain;
  const k = Math.max(1, px / 2.5);
  ctx.scale(k, k);
  ctx.fillRect(0, 0, ctx.canvas.width / k, ctx.canvas.height / k);
  ctx.restore();
}

/** Gets a canvas ready to be painted in stage units, empty. `px`: device pixels to a unit. */
export function easel(canvas: HTMLCanvasElement, wide: number, high: number, px: number): Pen | null {
  const [w, h] = [Math.ceil(wide * px), Math.ceil(high * px)];
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(px, 0, 0, px, 0, 0);
  return ctx;
}

/** What a wiped line leaves: the same strokes, dragged sideways, hardly there. */
export function ghost(ctx: Pen, ways: readonly (readonly Point[])[], { colour = CHALK.ghost, weight = WEIGHT, drag = 7, strength = 1 }: { colour?: string; weight?: number; drag?: number; strength?: number } = {}): void {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineCap = ctx.lineJoin = "round";
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = (i ? 0.028 : 0.085) * strength;
    ctx.lineWidth = weight * (i ? 1.5 : 1);
    ctx.save();
    ctx.translate((i * drag) / 4, i * 0.35);
    for (const way of ways) trace(ctx, way);
    ctx.restore();
  }
  ctx.restore();
}

/** A streak that an eraser or a hand has left: many thin lines side by side, all fading out. */
export function streak(ctx: Pen, way: readonly Point[], wide: number, { colour = CHALK.ghost, strength = 1, seed = "streak" }: { colour?: string; strength?: number; seed?: string | number } = {}): void {
  const rng = luck(seed);
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const off = (i / 15 - 0.5) * wide;
    ctx.globalAlpha = (0.012 + rng() * 0.03) * strength;
    ctx.lineWidth = wide * (0.06 + rng() * 0.16);
    const [from, to] = [Math.floor(rng() * way.length * 0.15), way.length - Math.floor(rng() * way.length * 0.2)];
    ctx.save();
    ctx.translate(0, off);
    trace(ctx, way.slice(from, to));
    ctx.restore();
  }
  ctx.restore();
}

/** A ring as somebody draws it who has drawn a hundred today: not round, and it goes past its own beginning. */
export function ringOf(cx: number, cy: number, r: number, seed: string | number): Point[] {
  const rng = luck(seed);
  const from = -1.9 + rng() * 0.8;
  const [a, b, tilt] = [r * (1.01 + rng() * 0.05), r * (0.95 + rng() * 0.05), rng() * 3];
  const n = 46;
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const t = from + (i / n) * (Math.PI * 2 + 0.42);
    const grow = 1 + ((i / n) * 0.09 - 0.045);
    const [x, y] = [Math.cos(t - tilt) * a * grow, Math.sin(t - tilt) * b * grow];
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
  });
}
