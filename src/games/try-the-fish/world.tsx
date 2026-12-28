"use client";

/**
 * The Low Tide, a small seafood restaurant at the end of a pier, five minutes
 * before closing. Teal tiles, going dark towards the top, and chairs already
 * up on the tables. The one warm thing is the hatch to the kitchen, and in the
 * hatch are two hands. Nobody has ever seen the rest.
 */

import { useId, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { WIDE } from "./stage";

export const NIGHT = { deep: "#0a2029", dark: "#0f303b", wall: "#1d5a61", light: "#3a8f8c", grout: "#0c2a34" } as const;
export const WARM = { light: "#ffc56b", hatch: "#ff9a3c", deep: "#c75f1f", red: "#d9482f" } as const;
export const PAPER = { base: "#fbeed2", shade: "#e6d3ac", line: "#b79d6e" } as const;
export const CLOTH = { base: "#f4e8d2", shade: "#d9c6a8" } as const;

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A layer of paint as wide as the phone, with (0, 0) at its top left. */
export function Paper({ h, className, style, ref, children }: { h: number; className?: string; style?: CSSProperties; ref?: Ref<SVGSVGElement>; children: ReactNode }) {
  return (
    <svg ref={ref} className={`try-the-fish-paper ${className ?? ""}`} viewBox={`0 0 ${WIDE} ${h}`} style={{ height: `${h / 16}rem`, ...style }} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The hatch                                                           */
/* ------------------------------------------------------------------ */

/** What the hands are up to. */
export type Chef = "rest" | "shut" | "best" | "shrug";

/** In its own units: 184 wide and 128 high, (0, 0) in the middle of the sill. */
const HATCH = { w: 184, h: 128 } as const;

/** A big hand on the sill, four fingers over the edge. */
function Hand({ side }: { side: -1 | 1 }) {
  return (
    <g transform={side < 0 ? undefined : "scale(-1 1)"}>
      <path d="M-34 -52C-30 -40 -24 -30 -18 -20L12 -26C8 -38 4 -50 2 -60z" fill="#fff3dc" {...ink} />
      <path d="M-24 -26L10 -34L14 -22L-19 -13z" fill="#e8d5b2" {...ink} strokeWidth={3.5} />
      <path d="M-20 -17C-28 -12 -29 0 -26 9C-24 16 -14 16 -12 9C-10 17 0 18 2 10C4 17 14 16 15 8C19 13 27 10 27 3C27 -8 24 -19 12 -23z" fill="#fff" {...ink} />
      <path d="M-12 9V-1M2 10V-1M15 8L14 -2" fill="none" {...ink} strokeWidth={3} />
    </g>
  );
}

/** Palm up. "What do you want me to say?" */
function Palm({ side }: { side: -1 | 1 }) {
  return (
    <g transform={side < 0 ? undefined : "scale(-1 1)"}>
      <path d="M-6 6L-22 -26L6 -38L24 -6z" fill="#fff3dc" {...ink} />
      <path d="M-26 -28C-40 -32 -52 -44 -47 -50C-41 -55 -34 -46 -30 -43C-36 -54 -38 -66 -31 -67C-24 -68 -22 -56 -19 -49C-20 -60 -16 -70 -10 -68C-3 -66 -7 -54 -6 -46C-2 -54 6 -58 9 -53C12 -46 6 -36 2 -30C-4 -22 -14 -22 -26 -28z" fill="#fff" {...ink} />
    </g>
  );
}

/** Finger and thumb together, the way chefs mean it. */
function Kiss() {
  return (
    <g>
      <path d="M-14 12L-10 -30L20 -32L26 8z" fill="#fff3dc" {...ink} />
      <path d="M-14 -32C-26 -44 -24 -58 -12 -62C-18 -76 -14 -92 -6 -92C1 -92 1 -78 2 -70C2 -84 8 -98 15 -96C23 -94 17 -78 16 -68C20 -78 28 -86 33 -81C38 -75 30 -62 27 -54C24 -42 22 -34 16 -30C8 -26 -6 -26 -14 -32z" fill="#fff" {...ink} />
      <circle cx="-12" cy="-52" r="10" fill={WARM.hatch} {...ink} />
      <path d="M2 -68V-58M16 -66L14 -56" fill="none" {...ink} strokeWidth={3} />
    </g>
  );
}

function Ticket({ x, turn, lines = 3 }: { x: number; turn: number; lines?: number }) {
  return (
    <g transform={`translate(${x} -116) rotate(${turn})`}>
      <path d="M-11 0H11V30L6 26L1 30L-4 26L-11 30z" fill={PAPER.base} {...ink} strokeWidth={3} />
      <path d={Array.from({ length: lines }, (_, i) => `M-6 ${7 + i * 6}h${i % 2 ? 8 : 12}`).join("")} fill="none" stroke={PAPER.line} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

/** Drawn once for every state, so that the hands only have to be moved. */
function Hatch({ chef = "rest", calm }: { chef?: Chef; calm?: boolean }) {
  const id = useId();
  const go = (when: boolean, away: string): CSSProperties => ({ transform: when ? "none" : away, opacity: when ? 1 : 0, transition: calm ? undefined : "transform 0.28s cubic-bezier(0.3, 1.4, 0.5, 1), opacity 0.12s" });
  const { w, h } = HATCH;
  const shut = chef === "shut";
  return (
    <g>
      <clipPath id={`${id}h`}>
        <rect x={-w / 2} y={-h} width={w} height={h} rx="5" />
      </clipPath>
      {/* A frame of old steel */}
      <path d={`M${-w / 2 - 12} ${-h - 13}H${w / 2 + 12}V4H${-w / 2 - 12}z`} fill="#24525c" {...ink} />
      <g clipPath={`url(#${id}h)`}>
        <rect x={-w / 2} y={-h} width={w} height={h} fill={WARM.hatch} />
        <path d={`M${-w / 2} ${-h}H${w / 2}V${-h + 40}Q0 ${-h + 58} ${-w / 2} ${-h + 40}z`} fill={WARM.deep} opacity="0.55" />
        {/* All anybody has seen of the chef: a hat on the wall */}
        <g style={{ transform: shut ? "translate(0, 24px)" : "none", transition: calm ? undefined : "transform 0.2s" }}>
          <path d="M-22 -58V-74C-40 -74 -42 -98 -24 -98C-22 -114 2 -116 8 -104C22 -114 42 -100 32 -86C34 -78 28 -74 22 -74V-58C26 -52 26 -42 22 -36C34 -28 54 -22 58 6H-58C-54 -22 -34 -28 -22 -36C-26 -42 -26 -52 -22 -58z" fill={WARM.deep} opacity="0.8" />
          <path d="M-22 -60H22" stroke={WARM.hatch} strokeWidth="3" opacity="0.7" />
        </g>
        <path d={`M${-w / 2} -30H${w / 2}`} stroke={WARM.light} strokeWidth="3" opacity="0.6" />
      </g>
      {/* The rail with the orders */}
      <path d={`M${-w / 2 + 2} -116H${w / 2 - 2}`} stroke="#d6e4e4" strokeWidth="6" />
      <path d={`M${-w / 2 + 2} -119H${w / 2 - 2}M${-w / 2 + 2} -113H${w / 2 - 2}`} stroke={INK} strokeWidth="2.4" />
      <Ticket x={-62} turn={-3} />
      <Ticket x={-34} turn={4} lines={2} />
      <Ticket x={58} turn={-5} lines={4} />
      {/* Something somebody doesn't want to have been asked about */}
      <g clipPath={`url(#${id}h)`}>
        <g style={{ transform: shut ? "none" : `translate(0, ${-h - 6}px)`, transition: calm ? undefined : "transform 0.16s cubic-bezier(0.5, 0, 0.9, 0.6)" }}>
          <rect x={-w / 2} y={-h - 4} width={w} height={h - 8} fill="#24525c" />
          <path d={Array.from({ length: 9 }, (_, i) => `M${-w / 2} ${-h + 8 + i * 13}H${w / 2}`).join("")} stroke={INK} strokeWidth="3" opacity="0.65" />
          <path d={`M${-w / 2} -13H${w / 2}`} stroke={INK} strokeWidth="7" />
          <path d="M-16 -22h32" stroke="#d6e4e4" strokeWidth="6" strokeLinecap="round" />
        </g>
      </g>
      {/* The hands */}
      <g style={go(chef === "rest", "translate(0, 26px)")}>
        <g transform="translate(-52 -8)">
          <Hand side={-1} />
        </g>
        <g transform="translate(52 -8)">
          <Hand side={1} />
        </g>
      </g>
      <g style={go(chef === "shrug", "translate(0, 40px)")}>
        <g transform="translate(-46 0)">
          <Palm side={-1} />
        </g>
        <g transform="translate(46 0)">
          <Palm side={1} />
        </g>
      </g>
      <g style={go(chef === "best", "translate(0, 60px)")}>
        <g transform="translate(40 2) rotate(6)">
          <Kiss />
        </g>
        <g transform="translate(-52 -8)">
          <Hand side={-1} />
        </g>
      </g>
      {/* The sill */}
      <path d={`M${-w / 2 - 22} 0H${w / 2 + 22}L${w / 2 + 16} 13H${-w / 2 - 16}z`} fill="#9fbcbd" {...ink} />
      <path d={`M${-w / 2 - 8} 6H${w / 2 - 40}`} stroke="#dbe9e8" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

/** A table that is done for today: its chair stands on it with its legs in the air. */
function Closed({ x, y, k, flip }: { x: number; y: number; k: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`} stroke="#0a2029" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-58 0H58L54 10H-54z" fill="#123b45" />
      <path d="M-4 10V84M-26 84H20" fill="none" strokeWidth="9" />
      <path d="M-34 -14H26V-4H-34z" fill="#17464f" />
      <path d="M-30 -14L-38 -70M22 -14L30 -70M-14 -14L-20 -58M8 -14L14 -58" fill="none" strokeWidth="6.5" />
      <path d="M26 -8C40 -4 42 18 40 40M34 6h8M34 22h8" fill="none" strokeWidth="6" />
    </g>
  );
}

const TILE = { w: 48, h: 26 };

/** The back wall down to `floor`, with the hatch in it. `x`, `y` and `k`: the middle of its sill, and its size. */
export function Room({ h, floor, hatch, chef, calm, chairs }: { h: number; floor: number; hatch?: { x: number; y: number; k: number }; chef?: Chef; calm?: boolean; chairs?: readonly { x: number; k: number; flip?: boolean }[] }) {
  const id = useId();
  const rows = Math.ceil((floor + 60) / TILE.h);
  return (
    <>
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={NIGHT.deep} />
          <stop offset="0.3" stopColor={NIGHT.dark} />
          <stop offset="1" stopColor={NIGHT.light} />
        </linearGradient>
      </defs>
      <rect x="-2" y="-60" width={WIDE + 4} height={floor + 62} fill={`url(#${id}w)`} />
      <path
        d={Array.from({ length: rows }, (_, i) => {
          const y = floor - i * TILE.h;
          const off = i % 2 ? 0 : TILE.w / 2;
          return `M0 ${y}H${WIDE}${Array.from({ length: 9 }, (_, j) => `M${j * TILE.w + off} ${y}v${-TILE.h}`).join("")}`;
        }).join("")}
        fill="none"
        stroke={NIGHT.grout}
        strokeWidth="2.2"
        opacity="0.55"
      />
      {/* A few that caught the light, and two that fell off */}
      <g opacity="0.5">
        <rect x={49} y={floor - TILE.h * 4 + 1} width="46" height="24" fill={NIGHT.light} />
        <rect x={313} y={floor - TILE.h * 5 + 1} width="46" height="24" fill={NIGHT.light} />
        <rect x={337} y={floor - TILE.h * 2 + 1} width="46" height="24" fill={NIGHT.dark} />
        <rect x={25} y={floor - TILE.h * 7 + 1} width="46" height="24" fill={NIGHT.wall} />
      </g>
      {hatch && (
        <path d={`M${hatch.x - 100 * hatch.k} ${hatch.y}H${hatch.x + 100 * hatch.k}L${hatch.x + 190 * hatch.k} ${h}H${hatch.x - 190 * hatch.k}z`} fill={WARM.hatch} opacity="0.16" />
      )}
      {chairs?.map((c) => (
        <Closed key={c.x} y={floor - 84 * c.k} {...c} />
      ))}
      {hatch && (
        <g transform={`translate(${hatch.x} ${hatch.y}) scale(${hatch.k})`}>
          <Hatch chef={chef} calm={calm} />
        </g>
      )}
      <rect x="-2" y={floor} width={WIDE + 4} height={Math.max(0, h - floor + 4)} fill={NIGHT.deep} />
    </>
  );
}

/** The table that is still open, from its far edge down. */
export function Cloth({ h, edge }: { h: number; edge: number }) {
  return (
    <>
      <path d={`M-10 ${edge + 16}C-6 ${edge + 2} 10 ${edge} 30 ${edge}H360C380 ${edge} 396 ${edge + 2} 400 ${edge + 16}V${h + 10}H-10z`} fill={CLOTH.base} {...ink} />
      <path d={`M-10 ${edge + 60}C20 ${edge + 90} 26 ${h - 40} 14 ${h + 10}H-10zM400 ${edge + 40}C372 ${edge + 90} 366 ${h - 60} 380 ${h + 10}H400z`} fill={CLOTH.shade} />
      <path d={`M60 ${edge + 26}C110 ${edge + 18} 160 ${edge + 20} 210 ${edge + 16}M300 ${edge + 22}C320 ${edge + 20} 340 ${edge + 22} 356 ${edge + 28}`} fill="none" stroke={CLOTH.shade} strokeWidth="4" strokeLinecap="round" />
      <path d={`M40 ${h - 6}C70 ${h - 40} 74 ${h - 70} 66 ${h - 96}M346 ${h}C330 ${h - 30} 330 ${h - 54} 338 ${h - 80}`} fill="none" stroke={CLOTH.shade} strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* What stands on it                                                   */
/* ------------------------------------------------------------------ */

/** The lid of a plate, in the units of the plate: 212 wide, with its rim at y = 8. The hatch is in it, bent. */
export function Lid({ w = 5 }: { w?: number }) {
  const line = { stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g>
      <path d="M-12 -138C-12 -150 12 -150 12 -138L9 -124H-9z" fill="#dbe7ea" {...line} />
      <ellipse cy="-150" rx="15" ry="13" fill="#dbe7ea" {...line} />
      <path d="M-7 -155q3 -4 8 -4" fill="none" stroke="#fff" strokeWidth={w} strokeLinecap="round" />
      <path d="M-100 0C-104 -78 -60 -128 0 -128S104 -78 100 0z" fill="#b9ccd2" {...line} />
      <path d="M60 -106C88 -84 100 -46 98 -2H52C68 -34 72 -74 60 -106z" fill="#7c98a4" />
      <path d="M-97 -14C-60 -4 60 -4 97 -14L98 -2H-98z" fill="#64808f" />
      {/* The hatch, and in it a hat */}
      <path d="M-74 -40C-74 -66 -62 -88 -42 -102C-26 -108 -14 -110 -4 -110C-14 -90 -18 -64 -18 -42C-36 -38 -58 -36 -74 -40z" fill={WARM.light} />
      <path d="M-46 -41C-48 -52 -52 -60 -46 -68C-44 -80 -30 -84 -28 -74C-20 -70 -26 -58 -32 -52L-30 -42z" fill={WARM.hatch} />
      <path d="M-84 -52C-82 -70 -74 -88 -62 -100" fill="none" stroke="#fff" strokeWidth={w * 1.2} strokeLinecap="round" />
      <path d="M-100 0C-104 -78 -60 -128 0 -128S104 -78 100 0z" fill="none" {...line} />
      <path d="M-108 -4H108C112 6 104 12 96 12H-96C-104 12 -112 6 -108 -4z" fill="#dbe7ea" {...line} />
      <path d="M-88 3H20" stroke="#fff" strokeWidth={w * 0.8} strokeLinecap="round" />
    </g>
  );
}

/** What says so on a paper flag: a chef's hat. (0, 0) is where the stick goes in. */
export function Flag({ w = 5 }: { w?: number }) {
  const line = { stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g>
      <path d="M0 6V-74" fill="none" {...line} strokeWidth={w * 1.4} />
      <path d="M0 4V-74" fill="none" stroke="#e8c98f" strokeWidth={w * 0.6} strokeLinecap="round" />
      <path d="M2 -76C24 -84 44 -70 70 -78C66 -64 66 -50 72 -36C46 -28 24 -42 2 -34z" fill={WARM.red} {...line} />
      <path d="M24 -44L23 -52C14 -54 15 -67 25 -67C27 -74 41 -74 43 -66C53 -66 53 -54 45 -52L45 -43C38 -41 30 -42 24 -44z" fill="#fff" stroke="none" />
      <path d="M26 -49C32 -48 38 -47 44 -48" fill="none" stroke={WARM.red} strokeWidth={w * 0.5} />
    </g>
  );
}

/** A round tray seen from the front, a little from above. 330 wide, (0, 0) in its middle. */
export function Tray() {
  return (
    <g>
      <path d="M-168 0C-168 14 -96 58 0 58S168 14 168 0z" fill="#4e6d78" {...ink} />
      <ellipse rx="168" ry="50" fill="#b9ccd2" {...ink} />
      <ellipse cy="2" rx="146" ry="40" fill="#8ba7b2" {...ink} strokeWidth={3} />
      <path d="M-120 -8C-104 -24 -60 -32 -20 -34" fill="none" stroke="#dbe9ec" strokeWidth="5" strokeLinecap="round" />
      <path d="M104 14C90 24 66 30 44 33" fill="none" stroke="#64808f" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

/** What fingers leave behind. */
export function Print() {
  return (
    <svg viewBox="-60 -76 120 152" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" aria-hidden>
      <path d="M-46 34C-52 2 -50 -28 -34 -46S20 -66 38 -44S52 6 46 38" />
      <path d="M-29 52C-37 18 -37 -14 -24 -29S14 -42 25 -27S36 18 27 54" />
      <path d="M-11 64C-21 28 -22 0 -13 -11S9 -20 14 -9S20 26 9 66" />
      <path d="M0 6C2 22 1 40 -2 56" />
    </svg>
  );
}
