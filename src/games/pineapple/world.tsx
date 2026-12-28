"use client";

/**
 * The committee room of a small lodge behind a bar. Oxblood, wood, cream paper,
 * lamp yellow and ink, and nothing else: the only green in the house grows out
 * of the pineapple. Flat, with thick outlines, in the units of <PocketScene>.
 */

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { move, u, type Parts } from "./scene";
import { WIDE, type Riser } from "./stage";

export const OXBLOOD = { base: "#7b2033", dark: "#661829", deep: "#4a0f1f", light: "#94293e", bright: "#b8394c" };
export const WOOD = { light: "#dba662", mid: "#aa6c3b", dark: "#6f4027", deep: "#45261b" };
export const CREAM = "#fbf0d4";
export const CREAM_DARK = "#dcc592";
export const BRASS = "#ffd23f";
export const BRASS_DARK = "#cf951f";
export const LEAF = "#5a9a55";
export const LEAF_DARK = "#3b7443";
const CARDBOARD = "#ecca92";

export const ink = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A drawing that stands somewhere: (0, 0) is where it is put, and a unit is a unit of the stage. */
export function Prop({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" className="pineapple-prop" aria-hidden>
      {children}
    </svg>
  );
}

/** Something at (x, y). Moved through its ref. */
export function Spot({ x = 0, y = 0, z, ref, near, style, children }: { x?: number; y?: number; z?: number; ref?: Ref<HTMLDivElement>; /** On this side of everything, and in the next picture as well. */ near?: boolean; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div ref={ref} className="pineapple-spot" data-near={near ? "" : undefined} style={{ transform: x || y ? move(x, y) : undefined, zIndex: z, ...style }}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

/** The paper on the wall: a pineapple, sown thinly. Quiet enough to write on. */
function Motif({ x, y }: { x: number; y: number }) {
  return <path transform={`translate(${x} ${y})`} d="M0 -7C7 -7 9 0 8 6C7 13 3 16 0 16S-7 13 -8 6C-9 0 -7 -7 0 -7zM0 -9C-2 -14 -7 -18 -12 -19C-8 -14 -6 -11 -3 -8zM0 -9C2 -14 7 -18 12 -19C8 -14 6 -11 3 -8zM-2.500 -10Q-4 -18 0 -24Q4 -18 2.500 -10z" fill={OXBLOOD.dark} />;
}

/** The wall, from the ceiling down. `wood` is where the paneling begins. */
export const Wall = memo(function Wall({ h, wood }: { h: number; wood: number }) {
  const rows = Math.ceil(wood / 62) + 1;
  return (
    <svg className="pineapple-paper" viewBox={`0 0 ${WIDE} ${h}`} style={{ height: u(h) }} aria-hidden>
      <path d={`M-4 -4H394V${h + 4}H-4z`} fill={OXBLOOD.base} />
      {Array.from({ length: rows }, (_, r) => Array.from({ length: 6 }, (_, c) => <Motif key={`${r}:${c}`} x={(r % 2 ? 0 : 39) + c * 78} y={30 + r * 62} />))}
      <path d={`M-4 ${wood}H394V${h + 4}H-4z`} fill={WOOD.deep} />
      <path d={Array.from({ length: 5 }, (_, i) => `M${8 + i * 78} ${wood + 22}h62v${Math.max(30, h - wood)}h-62z`).join("")} fill="none" stroke="#331a14" strokeWidth="4" />
      <path d={`M-6 ${wood}H396V${wood + 11}H-6z`} fill={WOOD.dark} {...ink} />
      {/* The edge of the ceiling */}
      <path d="M-6 -6H396V5H-6z" fill={WOOD.dark} {...ink} />
    </svg>
  );
});

/** The steps that a choir would stand on, from the back to the front. `y` of a riser is the ground its cards stand on. */
export const Steps = memo(function Steps({ risers, h }: { risers: readonly Riser[]; h: number }) {
  return (
    <svg className="pineapple-paper" viewBox={`0 0 ${WIDE} ${h}`} style={{ height: u(h) }} aria-hidden>
      {risers.map(({ y, x, w }, i) => {
        const end = risers[i + 1]?.y ?? h + 30;
        const [l, r] = [x, x + w];
        return (
          <g key={i}>
            <path d={`M${l + 4} ${y + 7}H${r - 4}V${end}H${l + 4}z`} fill={WOOD.mid} {...ink} />
            <path d={`M${l + 4} ${y + 9}H${r - 4}V${y + 17}H${l + 4}z`} fill={WOOD.dark} />
            <path d={[0.27, 0.73].map((k) => `M${l + w * k} ${y + 18}V${end}`).join("")} stroke={WOOD.dark} strokeWidth="3" />
            <path d={`M${l + 24 + i * 9} ${y + 33}q34 -4 58 1M${l + 40} ${y + 47}q20 -3 34 0M${r - 96} ${y + 30 + i * 4}q30 4 62 -1M${r - 70} ${y + 46}q18 2 30 0`} fill="none" stroke={WOOD.dark} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <path d={`M${l + 9} ${y - 13}H${r - 9}L${r} ${y + 6}V${y + 11}H${l}V${y + 6}z`} fill={WOOD.light} {...ink} />
            <path d={`M${l + 2} ${y + 6.500}H${r - 2}`} stroke={WOOD.mid} strokeWidth="3" />
            <path d={`M${l + 30} ${y - 6}q60 -3 104 0M${r - 120} ${y - 7}q40 3 88 0`} fill="none" stroke="#c98f4d" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
});

/** The bar, seen from this side of it. (0, 0) is the left end of its far edge. */
export const Bar = memo(function Bar({ h }: { h: number }) {
  return (
    <Prop>
      <path d={`M-6 0H396V${h + 40}H-6z`} fill={WOOD.dark} {...ink} strokeWidth="3.600" />
      <path d="M-6 3.500H396" stroke={WOOD.mid} strokeWidth="5" />
      <path d={`M14 ${h * 0.24}q90 -7 170 0M210 ${h * 0.34}q80 6 176 -1M-4 ${h * 0.58}q70 5 130 0M190 ${h * 0.66}q60 -6 120 0M30 ${h * 0.86}q120 8 210 0M270 ${h * 0.92}q60 -4 118 0`} fill="none" stroke={WOOD.deep} strokeWidth="2.400" strokeLinecap="round" opacity="0.65" />
    </Prop>
  );
});

/* ------------------------------------------------------------------ */
/* The lamp                                                            */
/* ------------------------------------------------------------------ */

/** The light under the lamp: three flat rounds of it. */
export function Shining({ r }: { r: number }) {
  return (
    <Prop>
      {[1, 0.72, 0.46].map((k) => (
        <circle key={k} r={r * k} fill={BRASS} opacity="0.12" />
      ))}
    </Prop>
  );
}

/** Brass, in the shape of what the house believes in. It hangs from (0, 0) by a cord `cord` long. `note` is the plate under it. */
export function Lamp({ cord, k = 1, note }: { cord: number; k?: number; note?: boolean }) {
  const line = { ...ink, strokeWidth: 3 / k } as const;
  return (
    <Prop>
      <path d={`M0 -10V${cord}`} stroke={INK} strokeWidth="4" />
      <g transform={`translate(0 ${cord}) scale(${k})`}>
        <g fill={BRASS_DARK} {...line}>
          <path d="M-3 21C-13 18 -20 11 -22 1C-13 3 -6 9 -2 17zM3 21C13 18 20 11 22 1C13 3 6 9 2 17z" />
          <path d="M-6 22C-12 14 -13 4 -9 -5C-3 1 0 11 0 20zM6 22C12 14 13 4 9 -5C3 1 0 11 0 20z" />
          <path d="M-5 23C-6 12 -4 3 0 -5C4 3 6 12 5 23z" />
        </g>
        <path d="M-9 80H9L12 86Q0 93 -12 86z" fill="#fff6cf" {...line} />
        <path d="M0 21C18 20 25 32 25 48C25 66 16 81 0 81S-25 66 -25 48C-25 32 -18 20 0 21z" fill={BRASS} {...line} />
        <path d="M-21 36L4 80M-11 24L18 72M6 22L24 53M21 36L-4 80M11 24L-18 72M-6 22L-24 53" stroke={BRASS_DARK} strokeWidth={2.6 / k} />
        <path d="M-17 40C-17 34 -14 30 -10 28" fill="none" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" />
        <path d="M0 21C18 20 25 32 25 48C25 66 16 81 0 81S-25 66 -25 48C-25 32 -18 20 0 21z" fill="none" {...line} />
      </g>
      {note && (
        <g transform={`translate(0 ${cord + 88 * k})`}>
          <path d="M-14 -2V9M14 -2V9" stroke={INK} strokeWidth="2.400" />
          <path d="M-33 8H33V37H-33z" fill={BRASS} {...ink} />
          <path d="M-28 13v.1M28 13v.1M-28 32v.1M28 32v.1" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
    </Prop>
  );
}

/* ------------------------------------------------------------------ */
/* What lies about                                                     */
/* ------------------------------------------------------------------ */

/** A vote: a ball of black wood. (0, 0) is its middle. */
export function Ball({ r }: { r: number }) {
  return (
    <Prop>
      <circle r={r} fill="#2b1b45" stroke={INK} strokeWidth="2.600" />
      <circle cx={-r * 0.34} cy={-r * 0.36} r={r * 0.25} fill="#a592c9" />
    </Prop>
  );
}

/** The back of a coaster, 100 across. All of them are alike. */
export function CoasterBack() {
  return (
    <>
      <path d="M50 0C50 28 28 50 0 50S-50 28 -50 0S-28 -50 0 -50S50 -28 50 0z" fill={CARDBOARD} {...ink} strokeWidth="5" />
      <circle r="40" fill="none" stroke={OXBLOOD.base} strokeWidth="3.500" />
      <g fill={OXBLOOD.base}>
        <path d="M0 -8C13 -8 17 2 16 11C14 24 7 30 0 30S-14 24 -16 11C-17 2 -13 -8 0 -8z" />
        <path d="M0 -8C-4 -17 -12 -23 -21 -24C-17 -16 -11 -10 -5 -7zM0 -8C4 -17 12 -23 21 -24C17 -16 11 -10 5 -7zM-5 -9Q-8 -23 0 -34Q8 -23 5 -9z" />
      </g>
      <path d="M-13 1L7 28M-4 -7L15 17M13 1L-7 28M4 -7L-15 17" stroke={CARDBOARD} strokeWidth="2.600" />
      <path d="M-22 26C-6 40 20 36 30 16" fill="none" stroke="#c59a5c" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
    </>
  );
}

/** A coaster seen from the side. */
export function CoasterEdge({ w }: { w: number }) {
  return <path d={`M${-w / 2} -6H${w / 2}V0H${-w / 2}z`} fill={CARDBOARD} {...ink} strokeWidth="2.600" />;
}

/** The bar towel. It is one thick line: play-room.ts bends it, and the stripes come along. */
export function Towel({ parts }: { parts: Parts }) {
  return (
    <Prop>
      <g fill="none" strokeLinejoin="round">
        <path ref={parts.hold("towel:0")} stroke={INK} strokeWidth="25" strokeLinecap="round" />
        <path ref={parts.hold("towel:1")} stroke={CREAM} strokeWidth="19" strokeLinecap="round" />
        <path ref={parts.hold("towel:2")} stroke={OXBLOOD.bright} strokeWidth="19" strokeDasharray="6 13" strokeDashoffset="-4" />
        <path ref={parts.hold("towel:3")} stroke={BRASS} strokeWidth="19" strokeDasharray="2.500 16.500" strokeDashoffset="-13" />
      </g>
      <g fill="#9ecbe0" stroke={INK} strokeWidth="1.600">
        <path d="M-15 -3q4 5 0 7q-5 -1 0 -7zM12 -2q4 5 0 7q-5 -1 0 -7z" />
      </g>
    </Prop>
  );
}

/** The gavel, about to strike straight down: (0, 0) is where it hits, and the handle leaves to the right. */
export function Gavel() {
  return (
    <Prop>
      <path d="M26 -62H260V-44H26z" fill={WOOD.mid} {...ink} strokeWidth="4" />
      <path d="M36 -57H250" stroke={WOOD.light} strokeWidth="4" strokeLinecap="round" />
      <path d="M-33 0C-38 -34 -38 -72 -33 -106H33C38 -72 38 -34 33 0z" fill={WOOD.mid} {...ink} strokeWidth="4" />
      <path d="M-21 -98C-25 -70 -25 -36 -21 -8" fill="none" stroke={WOOD.light} strokeWidth="6" strokeLinecap="round" />
      <path d="M-36 -86H36V-74H-36zM-36 -32H36V-20H-36z" fill={BRASS} {...ink} strokeWidth="3.400" />
      <path d="M-34 -5H34V1H-34zM-34 -106H34V-100H-34z" fill={WOOD.dark} {...ink} strokeWidth="3.400" />
    </Prop>
  );
}

/** A gilt frame round a hole of `w` by `h`, with (0, 0) in its middle. */
export function Gilt({ w, h, d = 15, fancy }: { w: number; h: number; /** How wide the gilding is. */ d?: number; fancy?: boolean }) {
  const [x, y] = [w / 2, h / 2];
  const [X, Y] = [x + d, y + d];
  return (
    <>
      <path fillRule="evenodd" d={`M${-X} ${-Y}H${X}V${Y}H${-X}zM${-x} ${-y}V${y}H${x}V${-y}z`} fill={BRASS} {...ink} strokeWidth="3.600" />
      <path d={`M${-X} ${Y}L${-x} ${y}H${x}L${X} ${Y}zM${X} ${-Y}L${x} ${-y}V${y}L${X} ${Y}z`} fill={BRASS_DARK} opacity="0.75" />
      <rect x={-x - d * 0.52} y={-y - d * 0.52} width={w + d * 1.04} height={h + d * 1.04} fill="none" stroke={INK} strokeWidth="1.800" opacity="0.55" />
      <path d={`M${-X} ${-Y}L${-x} ${-y}M${X} ${-Y}L${x} ${-y}M${-X} ${Y}L${-x} ${y}M${X} ${Y}L${x} ${y}`} stroke={INK} strokeWidth="2.400" />
      <path fillRule="evenodd" d={`M${-X} ${-Y}H${X}V${Y}H${-X}zM${-x} ${-y}V${y}H${x}V${-y}z`} fill="none" {...ink} strokeWidth="3.600" />
      {fancy &&
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([sx, sy]) => (
          <path key={`${sx}${sy}`} transform={`translate(${sx * X} ${sy * Y}) scale(${-sx} ${-sy})`} d={`M-5 -5C4 -8 ${d * 1.5} -7 ${d * 1.9} 0C${d * 1.5} 3 ${d * 1.2} 1 ${d} 3C${d * 1.2} ${d * 0.7} ${d * 0.7} ${d * 1.2} 3 ${d}C1 ${d * 1.2} 3 ${d * 1.5} 0 ${d * 1.9}C-7 ${d * 1.5} -8 4 -5 -5z`} fill={BRASS} {...ink} strokeWidth="3" />
        ))}
    </>
  );
}

/** A flat cloud, for whatever lands hard. Scaled through its ref. */
export function Dust() {
  return (
    <g fill="#e9cfa4" opacity="0.9">
      <circle cx="-30" cy="-5" r="9" />
      <circle cx="-17" cy="-9" r="7" />
      <circle cx="29" cy="-5" r="10" />
      <circle cx="16" cy="-10" r="6" />
      <circle cx="-42" cy="-3" r="5" />
      <circle cx="43" cy="-4" r="5" />
    </g>
  );
}
