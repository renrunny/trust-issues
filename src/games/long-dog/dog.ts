/**
 * The dog himself. He is painted anew for every picture, on one canvas: he
 * bends in the middle, and nothing that is only pushed around on the page can
 * do that. It is a few dozen fat lines, less work for a phone than to repaint
 * one piece of SVG.
 *
 * Every outline is a line in ink with a thinner line in his own colour on it.
 * All the ink goes down first: where two parts meet there is none left between
 * them, so he is one piece.
 *
 * He faces left. (0, 0) is the upper left corner of the canvas, whose lower
 * edge is the lower edge of the phone.
 */

import { INK } from "@/components/cast/ink";
import { GROUND, LINE, PAPER, THICK, TOP } from "./stage";

export const DOG = { coat: "#dc8c4a", dark: "#b4622d", ear: "#96481f", light: "#f6c890", nose: "#2a1538", collar: "#e8445a", tag: "#ffd25a", tongue: "#ff7f92" } as const;

/** One leg. Lengths are points; x is from the middle of the pair, y from the ground up. */
export interface Leg {
  /** Where it starts, from the middle of his body. */
  hip: readonly [number, number];
  /** Where the paw is. */
  x: number;
  y: number;
  /** How far the knee is out of the straight line. */
  knee: number;
  /** The paw's angle in degrees, and its size. */
  turn: number;
  size: number;
  /** In front of his body and not under it. */
  over: number;
  /** Hanging over the edge towards us, instead of standing on its sole. */
  hangs: number;
}

export interface Pair {
  /** Where it is on the dog. */
  g: number;
  near: Leg;
  far: Leg;
  /** Tied in a bow. */
  bow?: boolean;
}

export interface Head {
  /** The middle of his skull, from g = 0 and from the ground. That is the edge of his phone until he goes in at the door. */
  x: number;
  y: number;
  /** Nose up is positive, in degrees. */
  tilt: number;
  /** 1 looks ahead, -1 looks back along himself. In between he is turning. */
  face: number;
  /** 0 is shut. */
  jaw: number;
  /** 0 is a lid that is wide open, 0.4 is proud, 1 is asleep. */
  lid: number;
  look: readonly [number, number];
  /** Degrees. 0 hangs down, positive flies back. */
  ear: number;
  smile: number;
}

export interface Dog {
  /** The height of the middle of him over the ground, at g on the dog. */
  back: (g: number) => number;
  pairs: readonly Pair[];
  /** Null where another phone has it. */
  head: Head | null;
  /** Degrees to either side. Null where another phone has it. */
  tail: { wag: number; up: number } | null;
  /** How much his hair stands up at g, from 0 to 1. */
  hair?: (g: number) => number;
  /** Sausages on their way through him, or at rest. */
  lumps?: readonly { g: number; size: number }[];
}

/** From which g on he is body: where his chest is. And how far his rump goes past where it would end. */
export const CHEST = 0.47;
const RUMP = 0.05;

const legs = (near: Partial<Leg>, far: Partial<Leg>): { near: Leg; far: Leg } => ({
  near: { hip: [14, -14], x: 13, y: 0, knee: 3, turn: 0, size: 1, over: 0, hangs: 0, ...near },
  far: { hip: [-14, -14], x: -15, y: 0, knee: 3, turn: 0, size: 1, over: 0, hangs: 0, ...far },
});

/** What legs can do. `low` is how far the middle of his body is over the ground. */
export const LEGS = {
  stand: () => legs({}, {}),
  /** `turn` 0 to 1 is one round of both, `stride` how far a paw goes either way. */
  walk: (turn: number, stride: number) => {
    const paw = (at: number) => {
      const k = ((at % 1) + 1) % 1;
      // On the ground it goes back with it, and then forward through the air.
      return k < 0.56 ? { x: stride * (2 * (k / 0.56) - 1), y: 0, turn: 0 } : { x: stride * (1 - 2 * ((k - 0.56) / 0.44)), y: 13 * Math.sin((Math.PI * (k - 0.56)) / 0.44), turn: 16 * Math.sin((2 * Math.PI * (k - 0.56)) / 0.44) };
    };
    const [a, b] = [paw(turn), paw(turn + 0.5)];
    return legs({ x: 7 + a.x, y: a.y, turn: a.turn }, { x: -7 + b.x, y: b.y, turn: b.turn });
  },
  /** Like the legs of a card table. */
  fold: (low: number) => legs({ hip: [8, -26], x: 54, y: low - 57, knee: 0, turn: 8, over: 1, size: 0.94 }, { hip: [2, -26], x: -56, y: low - 57, knee: 0, turn: -8, over: 1, size: 0.94 }),
  /** Like a rug. */
  splay: () => legs({ hip: [14, -20], x: 74, y: -5, knee: -5, over: 1, size: 1.02 }, { hip: [6, -20], x: -76, y: -5, knee: -5, over: 1, size: 1.02 }),
  tangle: (shake: number) => legs({ x: -17 + 5 * shake, y: 0, knee: 15, turn: -14 }, { x: 18 - 5 * shake, y: 5, knee: -15, turn: 18, over: 0 }),
  tiptoe: (turn: number) => {
    const y = (k: number) => 4 + 15 * Math.max(0, Math.sin(2 * Math.PI * k));
    return legs({ x: 11 + 9 * Math.cos(2 * Math.PI * turn), y: y(turn), turn: 24 }, { x: -13 - 9 * Math.cos(2 * Math.PI * turn), y: y(turn + 0.5), turn: 24 });
  },
  /** Two paws from under him: how a dog lies who has nothing to prove. */
  lie: () => legs({ hip: [-4, -23], x: -26, y: -7, knee: -3, over: 1 }, { hip: [-38, -23], x: -62, y: 0, knee: -3, over: 1 }),
  /** Over the edge, where a thumb can get at them. */
  dangle: (down: number) => legs({ hip: [33, -14], x: 40, y: -62 + 9 * down, knee: 0, over: 1, hangs: 1, size: 1 - 0.07 * down }, { hip: [-33, -14], x: -40, y: -62 + 9 * down, knee: 0, over: 1, hangs: 1, size: 1 - 0.07 * down }),
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixLeg = (a: Leg, b: Leg, k: number): Leg => ({ hip: [mix(a.hip[0], b.hip[0], k), mix(a.hip[1], b.hip[1], k)], x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), knee: mix(a.knee, b.knee, k), turn: mix(a.turn, b.turn, k), size: mix(a.size, b.size, k), over: mix(a.over, b.over, k), hangs: mix(a.hangs, b.hangs, k) });
export const mixLegs = (a: { near: Leg; far: Leg }, b: { near: Leg; far: Leg }, k: number): { near: Leg; far: Leg } => (k <= 0 ? a : k >= 1 ? b : { near: mixLeg(a.near, b.near, k), far: mixLeg(a.far, b.far, k) });

/* ------------------------------------------------------------------ */
/* Drawn once                                                          */
/* ------------------------------------------------------------------ */

export const HEAD = {
  /** Skull and snout. The middle of the skull is (0, 0). */
  skull: "M38 -8C39 -36 16 -49 -8 -45C-24 -42 -34 -33 -43 -23C-60 -17 -84 -18 -100 -17C-114 -16 -118 1 -107 8C-90 17 -60 23 -38 25C-26 38 6 42 22 32C36 23 38 8 38 -8Z",
  /** The lighter half of his snout. */
  muzzle: "M-107 6C-90 15 -60 21 -40 22C-32 20 -30 12 -38 6C-56 0 -84 2 -108 -4C-111 0 -110 4 -107 6Z",
  jaw: "M-88 8C-70 16 -48 20 -30 18C-18 20 -14 34 -26 36C-50 38 -78 28 -90 16C-93 12 -92 8 -88 8Z",
  ear: "M-6 -10C10 -20 34 -10 38 18C42 48 36 76 18 80C0 83 -12 62 -12 36C-12 18 -16 0 -6 -10Z",
} as const;

type Paths = Record<"skull" | "muzzle" | "jaw" | "ear" | "paw" | "toes" | "mitt" | "fingers", Path2D>;
let drawn: Paths | null = null;
const paths = (): Paths =>
  (drawn ??= {
    skull: new Path2D(HEAD.skull),
    muzzle: new Path2D(HEAD.muzzle),
    jaw: new Path2D(HEAD.jaw),
    ear: new Path2D(HEAD.ear),
    // Its sole is y = 0, under the leg.
    paw: new Path2D("M16 0C21 -9 15 -20 2 -21C-12 -22 -26 -16 -29 -7C-30 -2 -28 0 -24 0Z"),
    toes: new Path2D("M-20 -1Q-21 -7 -17 -10M-10 -1Q-11 -8 -7 -12"),
    // Its lowest point is y = 0.
    mitt: new Path2D("M-19 -52C-25 -42 -36 -28 -34 -12C-33 1 -18 4 -11 -3C-7 5 7 5 11 -3C18 4 33 1 34 -12C36 -28 25 -42 19 -52Z"),
    fingers: new Path2D("M-11 -3Q-13 -12 -9 -18M11 -3Q13 -12 9 -18"),
  });

type Ink = CanvasRenderingContext2D;

function stroke(c: Ink, path: Path2D, colour: string, w: number): void {
  c.strokeStyle = colour;
  c.lineWidth = w;
  c.stroke(path);
}
function shape(c: Ink, path: Path2D, fill: string, line: number = LINE): void {
  c.fillStyle = fill;
  c.fill(path);
  if (line) stroke(c, path, INK, line);
}

/** A soft line through a few points. */
function curve(points: readonly (readonly [number, number])[]): Path2D {
  const p = new Path2D();
  p.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length - 1; i++) p.quadraticCurveTo(points[i][0], points[i][1], (points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2);
  const last = points[points.length - 1];
  p.lineTo(last[0], last[1]);
  return p;
}

/* ------------------------------------------------------------------ */
/* The whole of him                                                    */
/* ------------------------------------------------------------------ */

/**
 * As much of him as is on a phone that is `w` wide and shows the dog from
 * `from` to `from + 1`. `n` is how many phones long he is. `span`: more than
 * one of them, for the small one at the top.
 */
export function paintDog(c: Ink, w: number, from: number, n: number, dog: Dog, span = 1): void {
  const floor = PAPER - GROUND;
  const X = (g: number) => (g - from) * w;
  const Y = (g: number) => floor - dog.back(g);
  const chest = Math.max(from - 0.15, CHEST);
  const rump = Math.min(from + span + 0.15, n - 0.25 + RUMP);
  c.lineCap = "round";
  c.lineJoin = "round";
  if (rump < from - 0.2 || chest > from + span + 0.2) return;
  const head = dog.head && { ...dog.head, x: dog.head.x + X(0) };

  const points: [number, number][] = [];
  const steps = Math.max(2, Math.ceil((rump - chest) * 30));
  for (let i = 0; i <= steps; i++) {
    const g = chest + ((rump - chest) * i) / steps;
    points.push([X(g), Y(g)]);
  }
  const body = curve(points);

  // His shadow stays on the ground when he doesn't.
  const dim = new Path2D();
  dim.moveTo(X(chest) - (head ? 6 : 0), floor + 2);
  dim.lineTo(X(rump) + (dog.tail ? 26 : 0), floor + 2);
  stroke(c, dim, "#1a0d2e55", 15);

  if (dog.tail) paintTail(c, X(n - 0.25 + RUMP) + 36, Y(n - 0.25 + RUMP) - 14, dog.tail);
  for (const p of dog.pairs) if (!p.bow && p.far.over < 0.5) paintLeg(c, X(p.g), floor, Y(p.g), p.far, DOG.dark);

  const under = dog.pairs.filter((p) => !p.bow && p.near.over < 0.5);
  for (const p of under) stroke(c, leg(X(p.g), floor, Y(p.g), p.near), INK, 27 + 2 * LINE);

  if (dog.hair) paintHair(c, points, X, from, dog.hair);
  const neck = head && neckOf(X(CHEST), Y(CHEST), head, floor);
  const lumps = (dog.lumps ?? []).filter((l) => l.g > from - 0.2 && l.g < from + 1.2 && l.g < rump && l.g > chest);
  stroke(c, body, INK, THICK + 2 * LINE);
  if (neck) stroke(c, neck, INK, 62 + 2 * LINE);
  for (const l of lumps) lump(c, X, Y, l, w, INK, LINE);
  stroke(c, body, DOG.coat, THICK);
  if (neck) stroke(c, neck, DOG.coat, 62);
  for (const l of lumps) lump(c, X, Y, l, w, DOG.coat, 0);

  // His belly, and the lamp on his back.
  c.save();
  c.translate(0, 30);
  c.lineCap = "butt";
  stroke(c, body, DOG.light, 17);
  c.restore();
  if (head) {
    // The belly goes up into his chest.
    c.beginPath();
    c.fillStyle = DOG.light;
    c.ellipse(X(CHEST) - 19, Y(CHEST) + 22, 17, 21, 0.75, 0, 2 * Math.PI);
    c.fill();
  }
  paintShine(c, X, Y, Math.max(from - 0.05, CHEST + 0.06), Math.min(from + span + 0.05, rump - 0.02));

  for (const p of under) {
    stroke(c, leg(X(p.g), floor, Y(p.g), p.near), DOG.coat, 27);
    paintPaw(c, X(p.g), floor, p.near, DOG.coat);
  }
  for (const p of dog.pairs) {
    if (p.bow) paintBow(c, X(p.g), floor, Y(p.g));
    for (const one of [p.far, p.near]) if (!p.bow && one.over >= 0.5) paintLeg(c, X(p.g), floor, Y(p.g), one, one === p.far && !one.hangs ? DOG.dark : DOG.coat, true);
  }
  if (head && neck) {
    paintCollar(c, X(CHEST), Y(CHEST), head, floor);
    paintHead(c, head, floor);
  }
}

/** It goes where his back goes, and has no corner where it begins. */
function lump(c: Ink, X: (g: number) => number, Y: (g: number) => number, l: { g: number; size: number }, w: number, colour: string, more: number): void {
  const wide = (74 * l.size) / w;
  const steps = 12;
  c.beginPath();
  for (let i = 0; i <= 2 * steps + 1; i++) {
    const over = i <= steps;
    const u = over ? (2 * i) / steps - 1 : 1 - (2 * (i - steps - 1)) / steps;
    const h = 15 * l.size * 0.5 * (1 + Math.cos(Math.PI * u));
    c.lineTo(X(l.g + u * wide), Y(l.g + u * wide) + (over ? -1 : 1) * (THICK / 2 + more) + (over ? -h : 0.6 * h));
  }
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

/** Two strokes of light on every phone's worth of back. */
function paintShine(c: Ink, X: (g: number) => number, Y: (g: number) => number, a: number, b: number): void {
  c.strokeStyle = DOG.light;
  c.lineWidth = 5;
  c.globalAlpha = 0.75;
  for (let k = Math.floor(a); k <= b; k++)
    for (const [from, to] of [[k + 0.12, k + 0.34], [k + 0.385, k + 0.41]]) {
      if (to < a || from > b) continue;
      const line: [number, number][] = [];
      for (let i = 0; i <= 5; i++) {
        const g = Math.min(b, Math.max(a, from + ((to - from) * i) / 5));
        line.push([X(g), Y(g) - 32]);
      }
      c.stroke(curve(line));
    }
  c.globalAlpha = 1;
}

/** Straight up, all along his back. */
function paintHair(c: Ink, points: readonly [number, number][], X: (g: number) => number, from: number, hair: (g: number) => number): void {
  const w = X(from + 1);
  const at = (x: number): number => {
    const i = Math.min(points.length - 2, Math.max(0, points.findIndex((p) => p[0] >= x) - 1));
    const [a, b] = [points[i], points[i + 1]];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
  };
  const p = new Path2D();
  let any = false;
  const [first, last] = [Math.max(-14, points[0][0]), Math.min(w + 14, points[points.length - 1][0])];
  for (let x = Math.ceil(first / 13) * 13; x < last - 13; x += 13) {
    const k = hair(from + x / w);
    if (k < 0.04) continue;
    any = true;
    const y = at(x) - TOP + 8;
    p.moveTo(x - 3, y);
    p.lineTo(x + 4, y - 8 - 21 * k - ((x / 13) % 2) * 5 * k);
    p.lineTo(x + 13, y);
    p.closePath();
  }
  if (!any) return;
  stroke(c, p, INK, 2 * LINE);
  c.fillStyle = DOG.coat;
  c.fill(p);
}

function paintTail(c: Ink, x: number, y: number, { wag, up }: NonNullable<Dog["tail"]>): void {
  // From the root to the tip, bending more and more.
  const joints: [number, number, number][] = [];
  let [px, py, turn] = [x - 26, y + 14, -0.5 + up];
  for (let i = 0; i <= 18; i++) {
    joints.push([px, py, 23 - i * 0.8]);
    turn += -0.066 + (wag / 180) * (i / 18);
    px += Math.cos(turn) * 6.6;
    py += Math.sin(turn) * 6.6;
  }
  for (const [colour, more] of [[INK, 2 * LINE], [DOG.coat, 0]] as const) {
    c.strokeStyle = colour;
    for (let i = 1; i < joints.length; i++) {
      c.beginPath();
      c.moveTo(joints[i - 1][0], joints[i - 1][1]);
      c.lineTo(joints[i][0], joints[i][1]);
      c.lineWidth = joints[i][2] + more;
      c.stroke();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Legs                                                                */
/* ------------------------------------------------------------------ */

function leg(x: number, floor: number, middle: number, l: Leg): Path2D {
  const p = new Path2D();
  const [ax, ay] = [x + l.hip[0], middle - l.hip[1]];
  const [bx, by] = [x + l.x, floor - l.y - (l.hangs > 0.5 ? 40 : 18)];
  p.moveTo(ax, ay);
  p.quadraticCurveTo((ax + bx) / 2 - l.knee, (ay + by) / 2 - l.knee * 0.3, bx, by);
  return p;
}

function paintPaw(c: Ink, x: number, floor: number, l: Leg, colour: string): void {
  const it = paths();
  c.save();
  c.translate(x + l.x, floor - l.y);
  c.rotate((l.turn * Math.PI) / 180);
  c.scale(l.size, l.size);
  if (l.hangs > 0.5) {
    c.scale(1.2, 1.2);
    shape(c, it.mitt, colour, LINE / 1.2);
    stroke(c, it.fingers, INK, 3.2);
  } else {
    // The fold looks the other way behind him.
    if (l.turn > 0 && l.x > 40) c.scale(-1, 1);
    shape(c, it.paw, colour);
    stroke(c, it.toes, INK, 3);
  }
  c.restore();
}

/** One leg with everything. `over`: in front of his body, and grown together with it at the hip. */
function paintLeg(c: Ink, x: number, floor: number, middle: number, l: Leg, colour: string, over = false): void {
  const w = l.hangs > 0.5 ? 40 : 27;
  const path = leg(x, floor, middle, l);
  stroke(c, path, INK, w + 2 * LINE);
  stroke(c, path, colour, w);
  if (over) {
    c.beginPath();
    c.arc(x + l.hip[0], middle - l.hip[1], w / 2 + LINE + 0.5, 0, 2 * Math.PI);
    c.fillStyle = DOG.coat;
    c.fill();
    stroke(c, path, colour, w);
  }
  paintPaw(c, x, floor, l, colour);
  // From the arm into the hand there is no line.
  if (l.hangs > 0.5) stroke(c, path, colour, w - 3);
}

/** "Not now." Both legs, once round each other, and two loops. */
function paintBow(c: Ink, x: number, floor: number, middle: number): void {
  const knot = floor - 30;
  const belly = middle + THICK / 2 - 4;
  const down = new Path2D(`M${x - 15} ${belly}Q${x - 14} ${knot - 22} ${x} ${knot}Q${x + 12} ${floor - 16} ${x + 25} ${floor - 9}M${x + 15} ${belly}Q${x + 14} ${knot - 22} ${x} ${knot}Q${x - 12} ${floor - 16} ${x - 25} ${floor - 9}`);
  const loops = new Path2D(`M${x} ${knot}C${x - 22} ${knot - 34} ${x - 68} ${knot - 30} ${x - 64} ${knot - 4}C${x - 60} ${knot + 18} ${x - 20} ${knot + 10} ${x} ${knot}C${x + 22} ${knot - 34} ${x + 68} ${knot - 30} ${x + 64} ${knot - 4}C${x + 60} ${knot + 18} ${x + 20} ${knot + 10} ${x} ${knot}`);
  for (const path of [down, loops]) {
    stroke(c, path, INK, 17 + 2 * LINE);
    stroke(c, path, path === down ? DOG.dark : DOG.coat, 17);
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(x + side * 27, floor);
    c.scale(-side * 0.9, 0.9);
    shape(c, paths().paw, DOG.coat);
    stroke(c, paths().toes, INK, 3);
    c.restore();
  }
  c.beginPath();
  c.ellipse(x, knot, 13, 12, 0, 0, 2 * Math.PI);
  c.fillStyle = DOG.coat;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = LINE;
  c.stroke();
}

/* ------------------------------------------------------------------ */
/* His face                                                            */
/* ------------------------------------------------------------------ */

const nape = (head: Head, floor: number): [number, number] => [head.x + 12 * head.face, floor - head.y + 10];

function neckOf(x: number, y: number, head: Head, floor: number): Path2D {
  const p = new Path2D();
  const [bx, by] = nape(head, floor);
  p.moveTo(x + 14, y + 6);
  p.quadraticCurveTo(x - 24, y - 2, bx + 4, by);
  return p;
}

/** Across his neck, below the ears. */
function paintCollar(c: Ink, x: number, y: number, head: Head, floor: number): void {
  const [bx, by] = nape(head, floor);
  const k = 0.52;
  const [mx, my] = [x - 24, y - 2];
  const px = (1 - k) ** 2 * (x + 14) + 2 * k * (1 - k) * mx + k * k * (bx + 4);
  const py = (1 - k) ** 2 * (y + 6) + 2 * k * (1 - k) * my + k * k * by;
  const turn = Math.atan2(2 * (1 - k) * (my - y - 6) + 2 * k * (by - my), 2 * (1 - k) * (mx - x - 14) + 2 * k * (bx + 4 - mx));
  c.save();
  c.translate(px, py);
  c.rotate(turn + Math.PI / 2);
  c.lineCap = "butt";
  for (const [colour, w, half] of [[INK, 17 + 2 * LINE, 35.5], [DOG.collar, 17, 31.5]] as const) {
    c.beginPath();
    c.moveTo(-half, 0);
    c.quadraticCurveTo(0, 7, half, 0);
    c.strokeStyle = colour;
    c.lineWidth = w;
    c.stroke();
  }
  c.restore();
  // The tag always hangs straight down from his throat.
  const [tx, ty] = [px - Math.sin(turn) * -30, py + Math.cos(turn) * -30];
  c.beginPath();
  c.arc(tx, ty + 12, 10, 0, 2 * Math.PI);
  c.fillStyle = DOG.tag;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 3.5;
  c.stroke();
}

function paintHead(c: Ink, head: Head, floor: number): void {
  const it = paths();
  c.save();
  c.translate(head.x, floor - head.y);
  // Edge on he is never quite as thin as paper.
  c.scale(Math.abs(head.face) < 0.24 ? (head.face < 0 ? -0.24 : 0.24) : head.face, 1);
  c.rotate((head.tilt * Math.PI) / 180);
  // The jaw hangs from the corner of his mouth.
  c.save();
  c.translate(-28, 24);
  c.rotate((-head.jaw * 30 * Math.PI) / 180);
  c.translate(28, -24);
  shape(c, it.jaw, DOG.light);
  if (head.jaw > 0.15) {
    c.beginPath();
    c.ellipse(-56, 17, 25, 6.5, 0.16, 0, 2 * Math.PI);
    c.fillStyle = DOG.tongue;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.stroke();
  }
  c.restore();
  if (head.jaw > 0.15) {
    c.beginPath();
    c.moveTo(-84, 14);
    c.lineTo(-28, 24);
    c.lineTo(-84 + 22 * head.jaw, 14 + 34 * head.jaw);
    c.fillStyle = "#6d1230";
    c.fill();
  }
  shape(c, it.skull, DOG.coat);
  c.fillStyle = DOG.light;
  c.fill(it.muzzle);
  // The corner of his mouth goes up as far as he is pleased.
  c.beginPath();
  c.moveTo(-98, 11);
  c.quadraticCurveTo(-64, 21, -36, 22);
  if (head.jaw < 0.2) c.quadraticCurveTo(-22, 20, -20, 20 - 13 * head.smile);
  c.strokeStyle = INK;
  c.lineWidth = 3.6;
  c.stroke();
  // Nose
  c.beginPath();
  c.ellipse(-106, -10, 12, 10, -0.2, 0, 2 * Math.PI);
  c.fillStyle = DOG.nose;
  c.fill();
  c.beginPath();
  c.ellipse(-109, -14, 4, 2.6, -0.3, 0, 2 * Math.PI);
  c.fillStyle = "#fff";
  c.fill();
  paintEye(c, head);
  // Ear
  c.save();
  c.translate(13, -24);
  c.rotate((-head.ear * Math.PI) / 180);
  shape(c, it.ear, DOG.ear);
  c.beginPath();
  c.moveTo(-1, 6);
  c.quadraticCurveTo(-3, 30, 2, 48);
  c.strokeStyle = "#b9632f";
  c.lineWidth = 5;
  c.stroke();
  c.restore();
  c.restore();
}

function paintEye(c: Ink, { lid, look }: Head): void {
  const [x, y] = [-24, -19];
  if (lid > 0.92) {
    c.beginPath();
    c.arc(x, y - 4, 11, 0.35, Math.PI - 0.35);
    c.strokeStyle = INK;
    c.lineWidth = 4.4;
    c.stroke();
    return;
  }
  const high = 13.5;
  c.save();
  c.beginPath();
  c.ellipse(x, y, 11.5, high, 0, 0, 2 * Math.PI);
  c.fillStyle = "#fff";
  c.fill();
  c.clip();
  c.beginPath();
  c.arc(x + look[0] * 5.5, y + 1 + look[1] * 6, 6.8, 0, 2 * Math.PI);
  c.fillStyle = INK;
  c.fill();
  c.beginPath();
  c.arc(x + look[0] * 5.5 - 2.4, y - 1.6 + look[1] * 6, 2.3, 0, 2 * Math.PI);
  c.fillStyle = "#fff";
  c.fill();
  // The lid comes down over it. A proud dog never opens his eyes all the way.
  const edge = y - high + 2 * high * lid;
  c.fillStyle = DOG.dark;
  c.fillRect(x - 14, y - high - 3, 28, edge - (y - high) + 3);
  c.beginPath();
  c.moveTo(x - 14, edge - 1);
  c.lineTo(x + 14, edge + 1.5);
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.stroke();
  c.restore();
  c.beginPath();
  c.ellipse(x, y, 11.5, high, 0, 0, 2 * Math.PI);
  c.strokeStyle = INK;
  c.lineWidth = 3.8;
  c.stroke();
  // Every dachshund has this spot above his eye. It does the work of an eyebrow.
  c.beginPath();
  c.ellipse(x - 1, y - 20 - (1 - lid) * 2, 7, 3.6, -0.28, 0, 2 * Math.PI);
  c.fillStyle = DOG.light;
  c.fill();
}
