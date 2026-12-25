/** The farm: grass, hedge, pen, and what people navigate by. Painted in scene units, 880 x 587 for the whole field. */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { lerp } from "@/party/time";
import { HAT, KevinHole, puffs } from "./animals";
import { STRAW, type Field, type Landmark, type Scene } from "./field";
import { K, VIEW, type At } from "./scene";
import { houseAt, penOf } from "./yard";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...ink, strokeWidth: 3 } as const;

export interface Paints {
  grass: string;
  stripe: string;
  hedge: string;
  hedgeLight: string;
  straw: string;
  strawDark: string;
  yard: string;
  yardDark: string;
  hay: string;
  wood: string;
  woodDark: string;
  /** The wool of a sheep in this light. */
  wool: string;
  /** What lies beyond the field, behind the hub's bars and the kennels. */
  beyond: string;
  beyondLight: string;
  beyondHedge: string;
  shade: string;
}

export const PAINTS: Record<Scene, Paints> = {
  meadow: {
    grass: "#7bd66f",
    stripe: "#6dc961",
    hedge: "#2f7d4f",
    hedgeLight: "#3f9560",
    straw: "#f2cf63",
    strawDark: "#d6a63c",
    yard: "#c98d5b",
    yardDark: "#b67b4a",
    hay: "#e8b94c",
    wood: "#dba066",
    woodDark: "#7d4826",
    wool: "#ffffff",
    beyond: "#1d5743",
    beyondLight: "#23634c",
    beyondHedge: "#143f34",
    shade: "#0c3a2a",
  },
  wedding: {
    grass: "#98d766",
    stripe: "#89ca59",
    hedge: "#3f8346",
    hedgeLight: "#549a55",
    straw: "#f6cf5c",
    strawDark: "#dba53a",
    yard: "#d0905a",
    yardDark: "#bd7d49",
    hay: "#ecb84a",
    wood: "#dba066",
    woodDark: "#7d4826",
    wool: "#ffffff",
    beyond: "#33593a",
    beyondLight: "#3c6643",
    beyondHedge: "#23432d",
    shade: "#1f3d1c",
  },
  evening: {
    grass: "#4f8791",
    stripe: "#477c88",
    hedge: "#26485f",
    hedgeLight: "#345c73",
    straw: "#c7a86f",
    strawDark: "#a4835a",
    yard: "#82657c",
    yardDark: "#74586f",
    hay: "#b8935f",
    wood: "#a77f86",
    woodDark: "#573b4c",
    wool: "#e4e3fa",
    beyond: "#26305f",
    beyondLight: "#2d386c",
    beyondHedge: "#1b2249",
    shade: "#141a44",
  },
};

/* ------------------------------------------------------------------ */
/* Ground                                                              */
/* ------------------------------------------------------------------ */

/** A hedge is a string of bushes: the same path is drawn twice, first with the outline and then without. */
function bushes(ax: number, ay: number, bx: number, by: number, r = 15): string {
  const long = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.round(long / (r * 1.35)));
  let d = "";
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n;
    const y = ay + ((by - ay) * i) / n;
    const q = r * (i % 3 === 1 ? 1.12 : i % 3 === 2 ? 0.94 : 1);
    d += `M${(x - q).toFixed(1)} ${y.toFixed(1)}a${q.toFixed(1)} ${q.toFixed(1)} 0 1 1 ${(2 * q).toFixed(1)} 0a${q.toFixed(1)} ${q.toFixed(1)} 0 1 1 ${(-2 * q).toFixed(1)} 0z`;
  }
  return d;
}

/** A little hay, always the same bits. */
function wisps(x: number, y: number, w: number, h: number, n: number): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const px = x + ((i * 0.7549 + 0.21) % 1) * w;
    const py = y + ((i * 0.5698 + 0.37) % 1) * h;
    const lean = ((i * 5) % 7) - 3;
    d += `M${px.toFixed(1)} ${py.toFixed(1)}l${7 + (i % 3)} ${lean}`;
  }
  return d;
}

function Farmhouse({ x, y, lit, c }: { x: number; y: number; lit: boolean; c: Paints }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-44 0V-48H44V0z" fill={lit ? "#a89cc4" : "#f3e3c8"} {...ink} />
      <path d="M-54 -44L-34 -86H34L54 -44z" fill={lit ? "#3b3f70" : "#5c6a94"} {...ink} />
      <path d="M20 -88V-104H34V-82" fill={c.woodDark} {...ink} />
      <path d="M-30 0V-30H-8V0z" fill={c.woodDark} {...thin} />
      <rect x="8" y="-34" width="24" height="20" rx="2" fill={lit ? "#ffd76a" : "#8ec7de"} {...thin} />
      <path d="M20 -34V-14" {...thin} strokeWidth={2.5} />
    </g>
  );
}

const YARD_ON = 200;

/** Everything that lies flat: once painted, it is never touched again. `bold` thickens what a small phone would lose. */
export function Ground({ map, bold = 1 }: { map: Field; bold?: number }) {
  const c = PAINTS[map.scene];
  const p = penOf(map);
  // It goes on beyond the edge of the map, for a camera that wants to see the pen from close by.
  const yard = p.upright ? { x: p.side === "left" ? -YARD_ON : p.x, y: 0, w: p.w + YARD_ON, h: VIEW.h } : { x: 0, y: p.side === "top" ? -YARD_ON : p.y, w: VIEW.w, h: p.h + YARD_ON };
  const g = { x: map.grass.x * K, y: map.grass.y * K, w: map.grass.w * K, h: map.grass.h * K };
  const stripes = Array.from({ length: 7 }, (_, i) => i);
  const r = STRAW * K;
  const [ox, oy] = map.pen.out;
  // Half a circle, out from the gate.
  const half = p.upright ? `M${p.gx} ${p.gy - r}A${r} ${r} 0 0 ${ox > 0 ? 1 : 0} ${p.gx} ${p.gy + r}z` : `M${p.gx - r} ${p.gy}A${r} ${r} 0 0 ${oy > 0 ? 0 : 1} ${p.gx + r} ${p.gy}z`;
  const straw = Array.from({ length: 46 }, (_, i) => {
    const a = (((i * 0.618) % 1) - 0.5) * Math.PI * 0.94;
    const far = Math.sqrt((i + 1.5) / 48) * r * 0.93;
    const [ax, ay] = p.upright ? [Math.cos(a) * ox, Math.sin(a)] : [Math.sin(a), Math.cos(a) * oy];
    return `M${(p.gx + ax * far).toFixed(1)} ${(p.gy + ay * far).toFixed(1)}l${8 + (i % 4)} ${((i * 5) % 9) - 4}`;
  }).join("");
  // The hedge, with a gap at the gate.
  const { x, y, w, h } = g;
  const gap = p.half + 9;
  const sides: [number, number, number, number][] = [];
  if (p.upright) {
    const outer = p.side === "left" ? x + w : x;
    sides.push([x, y - 2, x + w, y - 2], [x, y + h + 2, x + w, y + h + 2], [outer, y, outer, y + h], [p.gx, y, p.gx, p.gy - gap], [p.gx, p.gy + gap, p.gx, y + h]);
  } else {
    const outer = p.side === "top" ? y + h : y;
    sides.push([x - 2, y, x - 2, y + h], [x + w + 2, y, x + w + 2, y + h], [x, outer, x + w, outer], [x, p.gy, p.gx - gap, p.gy], [p.gx + gap, p.gy, x + w, p.gy]);
  }
  const hedge = sides.map(([ax, ay, bx, by]) => bushes(ax, ay, bx, by)).join("");
  return (
    <g>
      <rect x={yard.x - 8} y={yard.y - 8} width={yard.w + 16} height={yard.h + 16} fill={c.yard} />
      <path d={wisps(yard.x + 6, yard.y + 6, yard.w - 20, yard.h - 20, 54)} stroke={c.yardDark} strokeWidth="4" strokeLinecap="round" fill="none" />
      <rect {...{ x, y }} width={w} height={h} fill={c.grass} />
      {stripes.map((i) => (w > h ? <rect key={i} x={x + (i * w) / 7} y={y} width={w / 14} height={h} fill={c.stripe} /> : <rect key={i} x={x} y={y + (i * h) / 7} width={w} height={h / 14} fill={c.stripe} />))}
      <path d={half} fill={c.straw} stroke={c.strawDark} strokeWidth={4 * bold} />
      <path d={straw} stroke={c.strawDark} strokeWidth={3.4 * bold} strokeLinecap="round" fill="none" />
      <path d={hedge} fill={c.hedge} stroke={INK} strokeWidth="9" />
      <path d={hedge} fill={c.hedge} />
      <path d={sides.map(([ax, ay, bx, by]) => bushes(ax - 4, ay - 5, bx - 4, by - 5, 6)).join("")} fill={c.hedgeLight} />
      <Farmhouse {...houseAt(map)} lit={map.scene === "evening"} c={c} />
      {/* The floor of the pen. */}
      <rect x={p.x} y={p.y} width={p.w} height={p.h} fill={c.hay} />
      <path d={wisps(p.x + 8, p.y + 10, p.w - 24, p.h - 20, 34)} stroke={c.strawDark} strokeWidth={3.4 * bold} strokeLinecap="round" fill="none" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The pen                                                             */
/* ------------------------------------------------------------------ */

/** Seen from the front: posts and two rails. */
function Rails({ x1, x2, y, c, bold = 1 }: { x1: number; x2: number; y: number; c: Paints; bold?: number }) {
  const n = Math.max(1, Math.round((x2 - x1) / 47));
  const posts = Array.from({ length: n + 1 }, (_, i) => x1 + ((x2 - x1) * i) / n);
  const rails = `M${x1} ${y - 17}H${x2}M${x1} ${y - 7}H${x2}`;
  return (
    <g strokeLinecap="round">
      <path d={rails} stroke={INK} strokeWidth={9 * bold} />
      <path d={rails} stroke={c.wood} strokeWidth={4 * bold} />
      {posts.map((x) => (
        <rect key={x} x={x - 4.5 * bold} y={y - 25} width={9 * bold} height="28" rx="2.5" fill={c.wood} stroke={INK} strokeWidth={3 * bold} />
      ))}
    </g>
  );
}

/** Seen from its end: one rail on top, and the posts under it. */
function Edge({ x, y1, y2, c, bold = 1 }: { x: number; y1: number; y2: number; c: Paints; bold?: number }) {
  const n = Math.max(1, Math.round((y2 - y1) / 40));
  const posts = Array.from({ length: n + 1 }, (_, i) => y1 + ((y2 - y1) * i) / n);
  return (
    <g strokeLinecap="round">
      <path d={`M${x} ${y1 - 14}V${y2 - 14}`} stroke={INK} strokeWidth={10 * bold} />
      <path d={`M${x} ${y1 - 14}V${y2 - 14}`} stroke={c.wood} strokeWidth={5 * bold} />
      {posts.map((y) => (
        <rect key={y} x={x - 4.5 * bold} y={y - 25} width={9 * bold} height="28" rx="2.5" fill={c.wood} stroke={INK} strokeWidth={3 * bold} />
      ))}
    </g>
  );
}

/** The fence behind the sheep, and at their sides. */
export function FenceBack({ map, bold }: { map: Field; bold?: number }) {
  const p = penOf(map);
  const c = PAINTS[map.scene];
  const [l, r, t, b] = [p.x + 5, p.x + p.w - 5, p.y + 26, p.y + p.h];
  // The side with the gate is only as long as the hedge leaves it.
  const sides = p.side === "left" ? [l] : p.side === "right" ? [r] : [l, r];
  const gate: ReactNode = p.upright ? (
    <>
      <Edge x={p.gx} y1={t} y2={p.gy - p.half - 6} c={c} bold={bold} />
      <Edge x={p.gx} y1={p.gy + p.half + 14} y2={b} c={c} bold={bold} />
    </>
  ) : p.side === "bottom" ? (
    <>
      <Rails x1={l} x2={p.gx - p.half - 4} y={p.gy + 12} c={c} bold={bold} />
      <Rails x1={p.gx + p.half + 4} x2={r} y={p.gy + 12} c={c} bold={bold} />
    </>
  ) : null;
  return (
    <g>
      {p.side !== "bottom" && <Rails x1={l} x2={r} y={t} c={c} bold={bold} />}
      {sides.map((x) => (
        <Edge key={x} x={x} y1={t} y2={b} c={c} bold={bold} />
      ))}
      {gate}
    </g>
  );
}

/** The fence in front of them. */
export function FenceFront({ map, bold }: { map: Field; bold?: number }) {
  const p = penOf(map);
  const c = PAINTS[map.scene];
  const [l, r] = [p.x + 5, p.x + p.w - 5];
  if (p.side === "top")
    return (
      <g>
        <Rails x1={l} x2={p.gx - p.half - 4} y={p.gy + 6} c={c} bold={bold} />
        <Rails x1={p.gx + p.half + 4} x2={r} y={p.gy + 6} c={c} bold={bold} />
      </g>
    );
  return <Rails x1={l} x2={r} y={Math.min(p.y + p.h, VIEW.h - 5)} c={c} bold={bold} />;
}

/** The hedge next to the pen has a hole in it. It is exactly as big as Kevin. */
export function WayOut({ map, to }: { map: Field; to: At }) {
  const p = penOf(map);
  const c = PAINTS[map.scene];
  const aside = p.half + 46;
  const at = p.upright ? { x: p.gx, y: p.gy + (p.gy > VIEW.h / 2 ? -aside : aside) + 34 } : { x: p.gx + (p.gx > VIEW.w / 2 ? -aside : aside), y: p.gy + 24 };
  const bush = puffs(0, -34, 40, 34, 11, 0.6);
  const n = 7;
  return (
    <g>
      <path d={Array.from({ length: n }, (_, i) => `M${(lerp(at.x, to.x, (i + 1.2) / (n + 1.6)) + (i % 2 ? 7 : -8)).toFixed(1)} ${(lerp(at.y - 10, to.y, (i + 1.2) / (n + 1.6)) + (i % 3) * 5).toFixed(1)}l${11 - (i % 3) * 3} ${(i % 2) * 8 - 4}`).join("")} stroke={c.straw} strokeWidth="5" strokeLinecap="round" fill="none" />
      <g transform={`translate(${at.x} ${at.y})`}>
        <path d={bush} fill={c.hedge} {...ink} />
        <g transform="translate(0 -4) scale(0.5)" fill={INK}>
          <KevinHole />
        </g>
      </g>
    </g>
  );
}

/** The two halves of the gate, when it is shut: put data-shut on anything around them. Open, they have folded away behind their posts. */
export function Gate({ map }: { map: Field }) {
  const p = penOf(map);
  const c = PAINTS[map.scene];
  if (p.upright)
    return (
      <g>
        <g className="kevin-no-leaf" data-way="y" style={{ transformOrigin: `${p.gx}px ${p.gy - p.half}px` }}>
          <Edge x={p.gx} y1={p.gy - p.half + 14} y2={p.gy + 12} c={c} />
        </g>
        <g className="kevin-no-leaf" data-way="y" style={{ transformOrigin: `${p.gx}px ${p.gy + p.half}px` }}>
          <Edge x={p.gx} y1={p.gy + 16} y2={p.gy + p.half + 10} c={c} />
        </g>
      </g>
    );
  const y = p.gy + (p.side === "top" ? 6 : 12);
  return (
    <g>
      <g className="kevin-no-leaf" data-way="x" style={{ transformOrigin: `${p.gx - p.half}px ${y}px` }}>
        <Rails x1={p.gx - p.half + 2} x2={p.gx - 3} y={y} c={c} />
      </g>
      <g className="kevin-no-leaf" data-way="x" style={{ transformOrigin: `${p.gx + p.half}px ${y}px` }}>
        <Rails x1={p.gx + 3} x2={p.gx + p.half - 2} y={y} c={c} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* What people shout: "left of the bathtub"                            */
/* ------------------------------------------------------------------ */

const CROWN = puffs(0, -34, 36, 26, 9, 0.6, 0.2);

/** One landmark, its foot at (0, 0). */
export function Thing({ kind, scene }: { kind: Landmark; scene: Scene }) {
  const dim = scene === "evening";
  switch (kind) {
    case "pond":
      return (
        <g>
          <path d="M-84 4C-88 -30 -58 -62 -14 -60C34 -66 84 -44 85 -6C88 36 52 62 4 62C-46 64 -82 40 -84 4z" fill={dim ? "#3d6fa8" : "#59b9ea"} {...ink} />
          <path d="M-62 2C-64 -22 -40 -42 -10 -42M58 -8C60 14 40 36 12 40" fill="none" stroke={dim ? "#6c9bd0" : "#a8def6"} strokeWidth="5" strokeLinecap="round" />
          <path d="M-22 8q9 -6 18 0t18 0M16 -16q7 -5 14 0" fill="none" stroke={dim ? "#6c9bd0" : "#a8def6"} strokeWidth="4" strokeLinecap="round" />
          <path d="M-74 -32V-62M-64 -40V-76M-82 -20V-44" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M-74 -62v10M-64 -76v12" stroke="#8f5427" strokeWidth="8" strokeLinecap="round" />
        </g>
      );
    case "oak":
      return (
        <g>
          <path d="M-9 4C-5 -8 -6 -18 -8 -28H8C6 -18 5 -8 10 4z" fill={dim ? "#5d4557" : "#8f5a34"} {...ink} />
          <path d={CROWN} fill={dim ? "#2f6470" : "#3f9a4f"} {...ink} />
          <path d="M-24 -44C-20 -54 -10 -60 2 -60M-30 -30q-2 5 0 9" fill="none" stroke={dim ? "#4a8290" : "#6cc06c"} strokeWidth="6" strokeLinecap="round" />
        </g>
      );
    case "tractor":
      return (
        <g transform="translate(0 14)">
          <path d="M-50 -40H-6V-68H28L36 -38V-14H-50z" fill={dim ? "#4a5fa8" : "#3f7bf4"} {...ink} />
          <path d="M0 -62H23L29 -42H0z" fill={dim ? "#ffd76a" : "#bfe6f5"} {...thin} />
          <path d="M-40 -40V-58" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M-46 -30h16M-46 -22h16" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="-34" cy="-10" r="12" fill="#463a63" {...ink} />
          <circle cx="-34" cy="-10" r="4" fill="#ffcc3d" />
          <circle cx="24" cy="-19" r="21" fill="#463a63" {...ink} />
          <circle cx="24" cy="-19" r="9" fill="#ffcc3d" {...thin} />
        </g>
      );
    case "haystack":
      return (
        <g transform="translate(0 16)">
          <path d="M-42 0C-46 -22 -30 -56 0 -60C30 -56 46 -22 42 0Q0 10 -42 0z" fill={dim ? "#b8935f" : "#f0b93f"} {...ink} />
          <path d="M-26 -8l4 -14M-8 -4l2 -16M12 -6l-2 -16M28 -10l-5 -12M-14 -32l4 -10M8 -34l-3 -12" stroke={dim ? "#8a6a4a" : "#bb7f1f"} strokeWidth="4" strokeLinecap="round" />
          <path d="M-9 -58L-2 -72L4 -60L12 -70L10 -56" fill={dim ? "#b8935f" : "#f0b93f"} {...thin} />
        </g>
      );
    case "bathtub":
      return (
        <g transform="translate(0 14)">
          <path d="M-26 -6L-31 2M26 -6L31 2" stroke={INK} strokeWidth="8" strokeLinecap="round" />
          <path d="M24 -34V-62Q24 -70 14 -70Q6 -70 6 -62" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M24 -34V-62Q24 -70 14 -70Q6 -70 6 -62" fill="none" stroke={dim ? "#9a94b8" : "#c3ccd9"} strokeWidth="3.500" strokeLinecap="round" />
          <path d={puffs(-10, -40, 18, 6, 7, 0.62)} fill={dim ? "#cfd3f2" : "#fff"} {...thin} />
          <path d="M-38 -36H38C38 -14 30 -4 18 -4H-18C-30 -4 -38 -14 -38 -36z" fill={dim ? "#c9c3e4" : "#fdf6ea"} {...ink} />
          <path d="M-42 -37H42" stroke={INK} strokeWidth="11" strokeLinecap="round" />
          <path d="M-42 -37H42" stroke={dim ? "#c9c3e4" : "#fdf6ea"} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "scarecrow":
      return (
        <g transform="translate(0 10)">
          <path d="M0 0V-46M-32 -38H32" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M0 0V-46M-32 -38H32" stroke="#a9673a" strokeWidth="4" strokeLinecap="round" />
          <path d="M-28 -46L-14 -47H14L28 -46V-31L14 -33L16 -12L6 -16L0 -11L-6 -16L-16 -12L-14 -33L-28 -31z" fill={dim ? "#6a5aa0" : "#8a6fd6"} {...ink} />
          <circle cx="0" cy="-60" r="13" fill={dim ? "#cbb58f" : "#f6dfae"} {...ink} />
          <path d="M-6 -62h.01M6 -62h.01" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M-5 -54l3 2l2 -2l2 2l3 -2" fill="none" {...thin} strokeWidth={2.5} />
          <path d="M-22 -68Q0 -75 22 -68L12 -73C10 -90 -10 -90 -12 -73z" fill={dim ? "#a4835a" : "#e0a83a"} {...ink} />
        </g>
      );
    case "cake":
      return (
        <g transform="translate(0 14)">
          <path d="M-34 -12H34L30 2H-30z" fill={dim ? "#9a86b0" : "#f4b8c9"} {...ink} />
          <path d="M-28 -32H28V-12H-28z" fill="#fff" {...ink} />
          <path d="M-19 -52H19V-32H-19z" fill="#fff" {...ink} />
          <path d="M-10 -68H10V-52H-10z" fill="#fff" {...ink} />
          <path d="M-26 -30q4.500 9 9 0t9 0t9 0t9 0t9 0t7 0M-17 -50q4 8 8.500 0t8.500 0t8.500 0t8 0" fill="none" stroke="#ff9fbe" strokeWidth="4.500" strokeLinecap="round" />
          <path d="M-5 -74a5 5 0 0 1 5 -5a5 5 0 0 1 5 5q-1 4 -5 6q-4 -2 -5 -6z" fill={HAT} {...thin} />
        </g>
      );
    case "piano":
      return (
        <g transform="translate(0 16)">
          <path d="M-32 -22V0M32 -22V0M6 -22V-2" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <path d="M-38 -44C-30 -76 6 -88 34 -72L40 -40z" fill="#5a4a80" {...ink} />
          <path d="M34 -72L36 -42" stroke={INK} strokeWidth="4" />
          <path d="M-42 -40C-20 -50 22 -50 42 -40V-22H-42z" fill="#3b2f57" {...ink} />
          <path d="M-42 -34H-6V-24H-42z" fill="#fff" {...thin} />
          <path d="M-35 -33v5M-28 -33v5M-21 -33v5M-14 -33v5" stroke={INK} strokeWidth="3" />
        </g>
      );
    case "campfire":
      return (
        <g transform="translate(0 10)">
          <path d="M-26 0L18 -14M26 0L-18 -14" stroke={INK} strokeWidth="15" strokeLinecap="round" />
          <path d="M-26 0L18 -14M26 0L-18 -14" stroke={dim ? "#7a5560" : "#8f5a34"} strokeWidth="7" strokeLinecap="round" />
          <g className="kevin-no-flame">
            <path d="M-19 -14C-26 -34 -10 -40 -8 -62C6 -56 8 -46 8 -40C14 -42 14 -48 13 -52C26 -40 26 -18 14 -10C4 -5 -14 -5 -19 -14z" fill="#ff9a3d" {...ink} />
            <path d="M-8 -14C-12 -26 -2 -30 0 -40C10 -32 12 -18 6 -12C2 -9 -6 -10 -8 -14z" fill="#ffe27a" />
          </g>
        </g>
      );
  }
}

/** Seen from above, it gets no wider than its circle says, and a fifth more. */
export function ThingShade({ kind, scene }: { kind: Landmark; scene: Scene }) {
  if (kind === "pond") return null;
  const w = { tractor: 48, oak: 40, haystack: 46, bathtub: 44, scarecrow: 22, cake: 38, piano: 46, campfire: 34 }[kind];
  return scene === "evening" ? <ellipse cx={w * 0.9} cy="10" rx={w * 1.7} ry="13" fill={PAINTS[scene].shade} opacity="0.3" /> : <ellipse cx="4" cy="12" rx={w * 1.1} ry="13" fill={PAINTS[scene].shade} opacity="0.2" />;
}

/** A dry stone wall. */
export function Wall({ wall, scene }: { wall: Field["walls"][number]; scene: Scene }) {
  const [ax, ay, bx, by] = [wall.x1 * K, wall.y1 * K, wall.x2 * K, wall.y2 * K];
  const long = Math.hypot(bx - ax, by - ay);
  const flat = Math.abs(bx - ax) / long;
  const n = Math.max(3, Math.round(long / (15 + 9 * flat)));
  const grey = scene === "evening" ? ["#7b7a9e", "#8f8eb2", "#6b6a90"] : ["#b7b3c4", "#cfccd8", "#a29eb2"];
  // From the back to the front, so that the nearer stones lie on the further ones.
  const order = Array.from({ length: n + 1 }, (_, i) => (by >= ay ? i : n - i));
  return (
    <g>
      {order.map((i) => {
        const x = ax + ((bx - ax) * i) / n;
        const y = ay + ((by - ay) * i) / n;
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} strokeLinejoin="round">
            <rect x="-15" y="-9" width="30" height="21" rx="8" fill={grey[i % 3]} stroke={INK} strokeWidth="4" />
            <rect x={i % 2 ? -10 : -14} y="-23" width="25" height="17" rx="7" fill={grey[(i + 1) % 3]} stroke={INK} strokeWidth="4" />
          </g>
        );
      })}
    </g>
  );
}

/** The marquee. Its box is on the ground; (0, 0) is the box's top left corner. */
export function Marquee({ w, h }: { w: number; h: number }) {
  const n = 6;
  const step = w / n;
  const eave = h * 0.42;
  const scallops = Array.from({ length: n }, () => `a${step / 2} ${step / 2.6} 0 0 1 ${-step} 0`).join("");
  return (
    <g>
      <path d={`M2 ${eave}V${h - 2}H${w - 2}V${eave}z`} fill="#f7ecda" {...ink} />
      {[1, 3].map((i) => (
        <path key={i} d={`M${(i * w) / 5 + 3} ${eave}V${h - 5}H${((i + 1) * w) / 5 - 3}V${eave}z`} fill="#ecd9bd" />
      ))}
      {/* Open at both ends. */}
      <path d={`M-1 ${h - 2}V${h * 0.62}Q9 ${h * 0.55} 15 ${h * 0.66}Q20 ${h * 0.82} 18 ${h - 2}zM${w + 1} ${h - 2}V${h * 0.62}Q${w - 9} ${h * 0.55} ${w - 15} ${h * 0.66}Q${w - 20} ${h * 0.82} ${w - 18} ${h - 2}z`} fill="#6b4a5f" {...ink} />
      <path d={`M-7 ${eave}C${w * 0.12} ${eave - 12} ${w * 0.2} ${eave * 0.2} ${w * 0.28} -8C${w * 0.36} ${eave * 0.34} ${w * 0.64} ${eave * 0.34} ${w * 0.72} -8C${w * 0.8} ${eave * 0.2} ${w * 0.88} ${eave - 12} ${w + 7} ${eave}`} fill="#fff" {...ink} />
      <path d={`M${w} ${eave - 3}h7${scallops.replaceAll(`${-step} 0`, `${-(w + 14) / n} 0`)}z`} fill="#fff" {...ink} />
      <path d={`M${w * 0.28} -8V-20M${w * 0.72} -8V-20`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/** "x2", in gold, on the marquee's roof. */
export function DoubleFlag({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 8V-44" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M2 -44H52L42 -28L52 -12H2z" fill="#ffcc3d" {...ink} />
      <text x="23" y="-19" fontSize="25" fontWeight="800" textAnchor="middle" fill={INK} fontFamily="var(--ff-display), sans-serif">
        x2
      </text>
    </g>
  );
}

/** A light, and who it belongs to: lamps in a row show how far Kevin has got. */
export function Lamp({ n, lit }: { n?: number; lit: boolean }) {
  return (
    <g>
      {lit && <circle cy="-20" r="34" fill="#ffd76a" opacity="0.28" />}
      <path d="M-11 -36Q0 -52 11 -36" fill="none" stroke={INK} strokeWidth="4" />
      <rect x="-14" y="-38" width="28" height="34" rx="7" fill={lit ? "#ffd76a" : "#4a4f7d"} {...ink} />
      <path d="M-16 -3H16M-13 -38H13" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      {n !== undefined && (
        <text y="-12" fontSize="25" fontWeight="800" textAnchor="middle" fill={lit ? INK : "#c1bbe3"} fontFamily="var(--ff-display), sans-serif">
          {n}
        </text>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Beyond the field                                                    */
/* ------------------------------------------------------------------ */

/** More fields, darker, behind the hub's title and the kennels. */
export function Beyond({ scene, night }: { scene: Scene; night: boolean }) {
  const c = PAINTS[scene];
  const [base, light, hedge] = night ? ["#151b45", "#1a2150", "#0f1437"] : [c.beyond, c.beyondLight, c.beyondHedge];
  const lanes: [number, number, number, number][] = [[-20, 210, 250, 168], [250, 168, 560, 130], [560, 130, 900, 40], [250, 168, 330, 760], [900, 40, 1300, 90], [-20, 560, 300, 520], [1040, 60, 1120, 760]];
  return (
    <svg className="kevin-no-beyond" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect x="-400" y="-200" width="2100" height="1200" fill={base} />
      <path d="M-20 210L250 168L330 760H-20zM560 130L900 40L880 -40H500z" fill={light} />
      <path d="M1040 60L1300 90V760H1120z" fill={light} />
      <path d={lanes.map(([ax, ay, bx, by]) => bushes(ax, ay, bx, by, 9)).join("")} fill={hedge} />
    </svg>
  );
}
