"use client";

/**
 * The clearing at dusk: two rows of flat pines, the moon, one thick trunk with
 * a hole in it, and a stump so wide that it makes a stage. That is all the
 * scenery there is. Everything is in scene units (see Place in the party kit).
 */

import { INK } from "@/components/cast/ink";

export const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const NIGHT = { top: "#0f262c", sky: "#184048", far: "#12333a", near: "#0b2126", ground: "#0d1f22" } as const;
export const WOOD = { bark: "#8a4b32", dark: "#5e3024", cut: "#e9b27a", ring: "#cf955e", cream: "#f6e7c8" } as const;

/** The woodpecker's front door. */
export const HOLE = { x: 58, y: 176, rx: 50, ry: 56 } as const;
const MOON = { x: 398, y: 168, r: 84 } as const;

function pine(x: number, foot: number, h: number, w: number): string {
  const tier = (k: number, half: number) => `${x + half} ${foot - h * k}`;
  const left = (k: number, half: number) => `${x - half} ${foot - h * k}`;
  return `M${left(0, w)}L${left(0.36, w * 0.42)}H${x - w * 0.72}L${left(0.68, w * 0.3)}H${x - w * 0.5}L${x} ${foot - h}L${x + w * 0.5} ${foot - h * 0.68}H${x + w * 0.3}L${tier(0.36, w * 0.72)}H${x + w * 0.42}L${tier(0, w)}z`;
}

const spread = (n: number, from: number, to: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const wild = ((i * 7919 + seed * 104729) % 97) / 97;
    return { x: from + ((to - from) * (i + 0.5)) / n + (wild - 0.5) * 46, wild };
  });
/** Both rows leave the moon alone. */
const FAR = spread(22, -700, 1900, 3)
  .map(({ x, wild }) => pine(x, 420, Math.abs(x - MOON.x) < 130 ? 120 + wild * 40 : 190 + wild * 110, 66 + wild * 18))
  .join("");
const NEAR = spread(17, -700, 1900, 8)
  .map(({ x, wild }) => pine(x, 450, (Math.abs(x - MOON.x) < 170 ? 130 : 230) + wild * 90, 84 + wild * 20))
  .join("");

export function Sky() {
  return (
    <>
      <rect x="-700" y="-200" width="2600" height="700" fill={NIGHT.top} />
      <path d="M-700 60Q-100 -30 400 10T1900 40V500H-700z" fill={NIGHT.sky} />
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill={WOOD.cream} />
      <g fill="#e3d0a6">
        <circle cx={MOON.x - 34} cy={MOON.y - 26} r="15" />
        <circle cx={MOON.x + 20} cy={MOON.y - 50} r="9" />
        <circle cx={MOON.x - 12} cy={MOON.y + 34} r="11" />
      </g>
    </>
  );
}

export const FarPines = () => <path d={FAR} fill={NIGHT.far} />;
export function NearPines() {
  return (
    <>
      <path d={NEAR} fill={NIGHT.near} />
      <rect x="-700" y="440" width="2600" height="500" fill={NIGHT.near} />
    </>
  );
}

/** Goes up out of the picture. The hub's title is printed on its dark end. */
export function Trunk() {
  return (
    <>
      <path d="M-110 900Q-62 420 -66 200V-200H128V200Q126 380 190 900z" fill={WOOD.dark} />
      <path d="M-66 200V40Q30 70 128 34V200Q126 380 190 900H-110Q-62 420 -66 200z" fill={WOOD.bark} />
      <path d="M-110 900Q-62 420 -66 200V-200M128 -200V200Q126 380 190 900" fill="none" {...ink} />
      <path d="M-40 300q8 70 -8 130M-30 70v36M92 60v50M104 250q-6 80 14 150M34 296q-6 60 4 120" fill="none" stroke={WOOD.dark} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx={HOLE.x} cy={HOLE.y} rx={HOLE.rx + 13} ry={HOLE.ry + 13} fill="#a8623f" {...ink} />
      <ellipse cx={HOLE.x} cy={HOLE.y} rx={HOLE.rx} ry={HOLE.ry} fill="#1b1022" {...ink} />
    </>
  );
}

const TOP = "M14 456Q14 392 330 380H950Q1262 392 1262 456Q1262 540 950 546H330Q14 540 14 456z";

export function Stump() {
  return (
    <>
      <path d="M14 456Q14 392 330 380H950Q1262 392 1262 456Q1262 640 1340 900H-70Q14 640 14 456z" fill={WOOD.dark} {...ink} />
      <path d="M70 548q10 160 -26 352M220 574q0 160 -20 330M390 580v320M560 584q-8 150 6 316M740 584v316M900 580q10 150 0 320M1070 572q0 160 26 328M1210 546q0 170 40 354" fill="none" stroke="#46221c" strokeWidth="9" strokeLinecap="round" />
      <path d={TOP} fill={WOOD.cut} {...ink} strokeWidth={6} />
      <g fill="none" stroke={WOOD.ring} strokeWidth="5" strokeLinecap="round">
        <path d="M120 440Q160 408 360 402H700M1150 430Q1090 404 960 402H820M1170 478Q1080 518 930 522H700M96 470Q150 516 350 522H520" />
        <path d="M250 452Q290 424 440 422H560M1020 446Q980 424 860 422H660M1040 474Q960 502 820 502H640M260 476Q330 500 450 502H540" />
        <path d="M420 460Q450 440 560 440H700M860 460Q840 482 720 484H540" />
      </g>
    </>
  );
}

/** One light through the trees. It falls around x = 0 and is as wide as the table. */
export const Beam = () => (
  <>
    <path d="M-46 -200H46L214 456Q0 500 -214 456z" fill={WOOD.cream} opacity="0.2" />
    <ellipse cy="456" rx="214" ry="36" fill="#ffe9bd" opacity="0.75" />
  </>
);

/** The only cloud of the evening. */
export const Cloud = () => <path d="M210 214q6 -22 34 -20q12 -24 44 -16q26 -20 54 2q34 -8 44 16q30 0 30 18z" fill="#2a5a62" opacity="0.92" />;
