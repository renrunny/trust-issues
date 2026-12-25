/**
 * Where everything stands in the restaurant, in scene units (1216 x 528). Pure
 * arithmetic, so that the table, the arrow on it and the light above it agree.
 */

/** The top of the round table, seen from a little above. */
export const TABLE = { x: 608, y: 386, rx: 524, ry: 74 } as const;
/** The plates stand on a smaller circle on it, and so does the arrow. */
const RIM = { rx: 0.86 * TABLE.rx, ry: 48 } as const;

/** The swing door, its round window and the slate beside it. */
export const DOOR = { x: 212, y: 40, w: 178, h: 430, window: { x: 301, y: 112, r: 41 } } as const;
/** High on the left, where nobody's head gets in the way. */
export const SLATE = { x: -12, y: 14, w: 178, h: 112 } as const;
export const LAMP = { x: 608, y: 104 } as const;
export const PAINTING = { x: 940, y: 108 } as const;

export interface Spot {
  x: number;
  /** The soles of their feet. Nobody sees them: they are behind the table. */
  y: number;
  /** How wide a character is, which makes it 1.14 times as high. */
  size: number;
  /** Seven or more people sit in two rows. */
  back: boolean;
  /** Where the legs of the chair end, in figure units. The outer ones of a crowd stand beside the table, so theirs reach the floor. */
  legs: number;
  /** Which way the next one sits: 1 is to the right. */
  look: 1 | -1;
  /** Once it is open it comes `forward`, so that it doesn't hide its waiter. */
  plate: { x: number; y: number; w: number; forward: number };
  /** The place card. */
  tag: { x: number; y: number; room: number };
  /** What is on the plate, in words, once the plate has come forward. */
  caption: { x: number; y: number; room: number };
}

/** Between two rows of cards: name cards, and the larger ones with a dish on them. */
const ROW = { tag: 38, caption: 48 } as const;

/** How far down a character the edge of the table cuts it off, in figure units (their feet are at 222). */
const CUT = 172;

/** In a circle people at the ends would sit closer together than those in the middle. The more there are, the more evenly they spread. */
const EVEN = [0, 0, 1, 1, 0.45, 0.8, 1];

const SIZE = [0, 268, 268, 268, 264, 226, 200, 168, 160, 152, 144];

/** The seats of a table, clockwise from the left. */
export function spotsFor(n: number): Spot[] {
  const crowd = n > 6;
  const half = crowd ? 512 : n < 4 ? 396 : 432;
  const even = EVEN[n] ?? 1;
  const forward = n > 4 ? 7 : 30;
  const size = SIZE[Math.min(n, 10)];
  const spots = Array.from({ length: n }, (_, i): Spot => {
    const k = n === 1 ? 0 : (2 * i) / (n - 1) - 1;
    const round = Math.sin((k * Math.PI * 0.94) / 2) / Math.sin((Math.PI * 0.94) / 2);
    const x = TABLE.x + half * (round + (k - round) * even);
    const back = crowd && i % 2 === 1;
    const edge = TABLE.y - TABLE.ry * Math.sqrt(Math.max(0, 1 - ((x - TABLE.x) / TABLE.rx) ** 2));
    const px = TABLE.x + (x - TABLE.x) * (crowd ? 0.875 : 0.9);
    const py = TABLE.y - RIM.ry * Math.sqrt(Math.max(0, 1 - ((px - TABLE.x) / RIM.rx) ** 2));
    const step = (2 * half * 0.875) / Math.max(1, n - 1);
    return {
      x,
      y: edge + ((222 - CUT) * size) / 200 - (back ? 0.46 * size : 0),
      size,
      back,
      legs: back ? 400 : crowd ? 300 : 222,
      look: i === n - 1 && n > 1 ? -1 : 1,
      plate: { x: px, y: py, w: crowd ? Math.min(96, step - 8) : n > 4 ? 108 : 118, forward },
      tag: { x: px, y: py + 22, room: 2 * step - 12 },
      caption: { x: px, y: py + 20 + forward, room: 2 * step - 14 },
    };
  });
  // A card ends where the next one begins. Where people sit close together, every other one hangs below its neighbors.
  return spots.map((s, i) => {
    if (n < 5) {
      const next = Math.min(...[spots[i - 1], spots[i + 1]].map((o) => (o ? Math.abs(o.plate.x - s.plate.x) : 300)));
      return { ...s, tag: { ...s.tag, room: Math.min(230, next - 8) }, caption: { ...s.caption, room: Math.min(270, next - 8) } };
    }
    if (i % 2 === 0) return s;
    const low = (key: "tag" | "caption") => ({ ...s[key], y: Math.max(...[spots[i - 1], s, spots[i + 1]].map((o) => o?.[key].y ?? 0)) + (crowd ? ROW.tag : ROW[key]) });
    return { ...s, tag: low("tag"), caption: low("caption") };
  });
}

/** A point on the rim. 0 is on the right, and it goes round clockwise: 0.25 is right in front of us. */
const onRim = (turn: number) => ({ x: TABLE.x + RIM.rx * Math.cos(turn * 2 * Math.PI), y: TABLE.y + RIM.ry * Math.sin(turn * 2 * Math.PI) });

export interface Head {
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}

/** The line along which orders go round: one closed curve, beginning at the first plate, with an arrowhead in front of every plate. */
export function arrowFor(spots: readonly Spot[]): { d: string; heads: Head[] } {
  const turnOf = (s: Spot) => {
    const a = Math.atan2((s.plate.y - TABLE.y) / RIM.ry, (s.plate.x - TABLE.x) / RIM.rx) / (2 * Math.PI);
    return a < 0 ? a + 1 : a;
  };
  const start = turnOf(spots[0]);
  const points = Array.from({ length: 97 }, (_, i) => onRim(start + i / 96));
  const heads = spots.map((_, i) => {
    const next = spots[(i + 1) % spots.length];
    // Just before the plate, whatever its size.
    let t = turnOf(next);
    const clear = next.plate.w / 2 + 13;
    for (let k = 0; k < 60; k++) {
      const p = onRim(t);
      if (Math.hypot(p.x - next.plate.x, (p.y - next.plate.y) * 2.4) >= clear) break;
      t -= 0.004;
    }
    const at = onRim(t);
    const ahead = onRim(t + 0.004);
    return { ...at, turn: (Math.atan2(ahead.y - at.y, ahead.x - at.x) * 180) / Math.PI };
  });
  return { d: `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}`, heads };
}

/** Everybody who sits this one out, in the corners in front. One or two get a card, more just squeeze in: their names are below. */
export function stoolFor(i: number, of: number): { x: number; y: number; size: number; room: number } {
  const few = of < 3;
  const from = few ? 66 : 4 + 42 * Math.floor(i / 2);
  return { x: i % 2 ? 1216 - from : from, y: few ? 520 : 512 + (Math.floor(i / 2) % 2 ? 10 : 0), size: few ? 104 : 70, room: few ? 160 : 0 };
}

/* ------------------------------------------------------------------ */
/* One mistake, close up                                               */
/* ------------------------------------------------------------------ */

export const CLOSE = {
  /** Where the plates stand, and the edge of the table in front of them. */
  y: 379,
  edge: 412,
  ordered: 330,
  brought: 796,
  /** Dish units (see dishes.tsx) to scene units. */
  scale: 1.34,
  /** Whatever somebody looks like further down, it is behind the table. */
  guest: { x: 78, y: 450, size: 316 },
  waiter: { x: 1150, y: 450, size: 316 },
  /** Where the lid ends up, held high, but not over the hub's buttons. */
  lifted: { x: 968, y: 150, scale: 0.78, turn: 16 },
} as const;

/** Between two mistakes the plates and their people leave and the next ones come in. */
export const ENTER = 0.32;
export const LEAVE = 0.2;
