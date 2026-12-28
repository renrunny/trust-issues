"use client";

/**
 * The back of an apartment house at two in the morning, seen from the alley.
 * Night, brick, fence, the yellow of the windows, and lilac for whatever has to
 * do with NO WAY. Flat, with thick outlines, in the units of <PocketScene>.
 */

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import { move, u, type Parts } from "./scene";
import { WIDE } from "./stage";

export const NIGHT = "#2b2364";
const HAZE = "#392f7d";
const BRICK = { base: "#74405c", dark: "#653451", light: "#844c68" };
export const LIGHT = "#ffd25a";
const BLIND = { base: "#e5a54c", line: "#b9782f", hem: "#c98838" };
const FENCE = ["#a9693f", "#9d5f39", "#b27247"];
const GRAIN = "#7b4527";
export const LILAC = "#c79bff";
const STONE = "#cdb9de";
const STONE_DARK = "#9c86bb";
export const PAPER = "#fff1d6";
export const DARK = "#241a4c";

export const ink = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A drawing that stands somewhere: (0, 0) is where it is put, and a unit is a unit of the stage. */
export function Prop({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" className={cx("nine-cats-prop", className)} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The house                                                           */
/* ------------------------------------------------------------------ */

/** Here and there a few bricks. A whole wall of them would be louder than the people. */
const COURSES = [
  [18, 34, 3],
  [250, 26, 2],
  [120, 74, 2],
  [330, 92, 2],
  [-8, 128, 2],
  [186, 150, 3],
  [300, 196, 3],
  [60, 214, 2],
  [160, 262, 2],
  [350, 282, 2],
  [10, 300, 3],
  [240, 330, 2],
  [100, 366, 3],
  [312, 392, 2],
  [30, 440, 2],
  [200, 452, 3],
  [340, 486, 2],
  [90, 520, 2],
  [260, 556, 3],
] as const;

function Bricks() {
  return (
    <>
      {COURSES.map(([x, y, n], i) => (
        <g key={i} fill={i % 3 ? BRICK.dark : BRICK.light}>
          {Array.from({ length: n }, (_, k) => (
            <path key={k} d={`M${x + k * 23} ${y + (k % 2)}l19 -1l1 9l-20 1z`} />
          ))}
          <path d={`M${x + 11} ${y + 13}l${n > 2 ? 21 : 18} 0l0 9l-${n > 2 ? 20 : 19} 0z`} />
        </g>
      ))}
    </>
  );
}

/** What is far away: the moon, and the roofs of the next street. Quiet enough to write on. */
export const Distance = memo(function Distance() {
  return (
    <svg className="nine-cats-paper" viewBox={`0 0 ${WIDE} 140`} style={{ height: u(140) }} aria-hidden>
      <circle cx="318" cy="52" r="37" fill="#5547a6" />
      <path d="M-2 140V66l26 -3v-9h13v8l31 2v14h38v-22l22 -13l22 13v18h46v-9h52v14h31v-24h8v24h38v-10h30v12h39V140z" fill={HAZE} />
      {/* A water tower on somebody else's roof */}
      <path d="M276 72l3 -18M296 72l-3 -18" stroke={HAZE} strokeWidth="4" />
      <path d="M271 55V33l15 -11l15 11V55z" fill={HAZE} />
    </svg>
  );
});

/** Our house, from the edge of the roof down to where nobody looks. */
export function House({ children }: { children?: ReactNode }) {
  return (
    <svg className="nine-cats-paper" viewBox={`0 0 ${WIDE} 760`} style={{ height: u(760) }} aria-hidden>
      {children}
      <rect x="-6" y="8" width={WIDE + 12} height="760" fill={BRICK.base} />
      <Bricks />
      <path d="M-6 0H396V9H-6z" fill={STONE_DARK} {...ink} />
      <path d={Array.from({ length: 14 }, (_, i) => `M${8 + i * 28.6} 10h14l-2 7h-10z`).join("")} fill={STONE_DARK} {...ink} strokeWidth="2.6" />
    </svg>
  );
}

/** A chimney, and an antenna that nobody took down. Where words need the night they are left out. */
export const Chimney = () => (
  <>
    <path d="M22 4V-13h24V4zM18 -12h32v-7H18z" fill={BRICK.dark} {...ink} />
    <path d="M368 3V-24M358 -20h20M361 -13h14" fill="none" {...ink} strokeWidth="3" />
  </>
);

/* ------------------------------------------------------------------ */
/* A window                                                            */
/* ------------------------------------------------------------------ */

/** The hole in the wall, with a flat arch. */
export const opening = (w: number, h: number): string => `M0 9Q${w / 2} -5 ${w} 9V${h}H0z`;

/** What is in the window when the blind is up. */
export function Room({ w, h, lit = true, plain }: { w: number; h: number; lit?: boolean; plain?: boolean }) {
  return (
    <Prop>
      <rect width={w} height={h} fill={lit ? LIGHT : DARK} />
      {lit && !plain && <path d={`M0 ${h}V${h * 0.62}Q${w * 0.5} ${h * 0.5} ${w} ${h * 0.62}V${h}z`} fill="#ffbf45" />}
    </Prop>
  );
}

/** The blind is as long as the window is high. Slats, a rail, a hem, and two tapes. */
export function Blind({ w, h, step = 10 }: { w: number; h: number; step?: number }) {
  const slats = Math.floor((h - 8) / step);
  return (
    <Prop>
      <rect width={w} height={h} fill={BLIND.base} />
      <path d={Array.from({ length: slats }, (_, i) => `M0 ${(i + 1) * step}H${w}`).join("")} stroke={BLIND.line} strokeWidth="2.2" />
      <path d={`M${w * 0.1} 0V${h}M${w * 0.9} 0V${h}`} stroke={BLIND.line} strokeWidth="2" />
      <rect y={h - 8} width={w} height="8" fill={BLIND.hem} />
      <path d={`M-4 0H${w + 4}M-4 ${h - 8}H${w + 4}M-4 ${h}H${w + 4}`} stroke={INK} strokeWidth="3" />
    </Prop>
  );
}

/** The stones round the hole. `parts` and `name` let a number that is too wide push the sides apart. */
export function Stones({ w, h, sill, parts, name = "", lip = 6, low }: { w: number; h: number; sill: number; parts?: Parts; name?: string; lip?: number; /** Small stones, for a small window. */ low?: boolean }) {
  const up = low ? 0 : -6;
  return (
    <Prop>
      {[-1, 1].map((side) => (
        <g key={side} ref={parts?.hold(`${name}:jamb${side}`)} style={{ transformOrigin: `${side < 0 ? 0 : w}px ${h}px` }}>
          <path d={side < 0 ? `M-${lip} 8H0V${h}H-${lip}z` : `M${w} 8h${lip}V${h}h-${lip}z`} fill={STONE_DARK} {...ink} />
        </g>
      ))}
      <path d={`M-${lip + 2} ${low ? 10 : 14}V${up}Q${w / 2} ${up - 15} ${w + lip + 2} ${up}V${low ? 10 : 14}H${w}V9Q${w / 2} -5 0 9V${low ? 10 : 14}z`} fill={STONE} {...ink} />
      {!low && <path d={`M${w / 2 - 7} -13.5h14l-2.5 15.5h-9z`} fill={STONE_DARK} {...ink} strokeWidth="2.6" />}
      {sill > 0 && <Sill w={w} h={h} sill={sill} lip={lip} />}
    </Prop>
  );
}

/** What shines past the edges when a number has pushed the sides apart: `out` at the top. */
export function Glow({ w, h, out }: { w: number; h: number; out: number }) {
  return (
    <Prop>
      <path d={`M0 ${h}L${-out} 0H${w + out}L${w} ${h}z`} fill={LIGHT} />
    </Prop>
  );
}

/** The front of a sill, which is where the name goes. */
export function Sill({ w, h, sill, lip = 6 }: { w: number; h: number; sill: number; lip?: number }) {
  return (
    <>
      <path d={`M-${lip} ${h}H${w + lip}V${h + sill}H-${lip}z`} fill={STONE} {...ink} />
      <path d={`M-${lip - 2} ${h + sill - 3.5}H${w + lip - 2}`} stroke={STONE_DARK} strokeWidth="4" />
      <path d={`M-${lip} ${h}H${w + lip}V${h + sill}H-${lip}z`} fill="none" {...ink} />
    </>
  );
}

/** The glass that comes down when a shoe hits it. */
export function Sash({ w, h }: { w: number; h: number }) {
  return (
    <Prop>
      <rect width={w} height={h} fill="#8f7fd6" opacity="0.45" />
      <path d={`M${w * 0.18} ${h * 0.42}L${w * 0.42} ${h * 0.12}M${w * 0.3} ${h * 0.46}L${w * 0.48} ${h * 0.24}`} stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      <path d={`M0 ${h - 11}H${w}V${h}H0zM0 ${h * 0.5 - 3}H${w}v7H0z`} fill={PAPER} {...ink} strokeWidth="3" />
      {/* Not in the upper half: that is where the number is. */}
      <path d={`M${w / 2 - 3} ${h * 0.5 + 4}h6V${h - 11}h-6z`} fill={PAPER} {...ink} strokeWidth="3" />
    </Prop>
  );
}

/* ------------------------------------------------------------------ */
/* The fence                                                           */
/* ------------------------------------------------------------------ */

const PLANK = 37;
/** How each plank ends, how it has weathered, and where it is missing a knot. */
const PLANKS = [
  { top: "V4L6 0H30L37 3", knot: 0 },
  { top: "V-3H37", knot: 70 },
  { top: "V2L37 -2", knot: 0 },
  { top: "V-1L8 -5H31L37 0", knot: 0 },
  { top: "V3H12L15 9L22 3H37", knot: 108 },
  { top: "V-4L37 0", knot: 0 },
  { top: "V0H37", knot: 0 },
  { top: "V-3L7 -6H37", knot: 84 },
  { top: "V2L37 5", knot: 0 },
  { top: "V-2L30 -4L37 2", knot: 0 },
  { top: "V3L9 0H37", knot: 60 },
] as const;
export const plankX = (i: number): number => -9 + i * PLANK + PLANK / 2;
export const PLANK_COUNT = PLANKS.length;

/** The fence. Each plank is its own piece, because it gives way under cats. (0, 0) is the left end of its top edge. */
export const Fence = memo(function Fence({ parts }: { parts?: Parts }) {
  return (
    <Prop>
      <rect x="-9" y="14" width={WIDE + 18} height="320" fill={GRAIN} />
      {PLANKS.map(({ top, knot }, i) => (
        <g key={i} ref={parts?.hold(`plank:${i}`)}>
          <g transform={`translate(${-9 + i * PLANK} 0)`}>
            <path d={`M0 330${top}V330z`} fill={FENCE[i % 3]} {...ink} />
            <path d={`M${9 + (i % 3) * 3} 12c2 40 -3 70 1 118M${26 - (i % 2) * 5} 30c-3 30 2 60 -1 150`} fill="none" stroke={GRAIN} strokeWidth="2" strokeLinecap="round" opacity="0.65" />
            <path d="M12 15v.1M25 15v.1" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            {knot > 0 && <ellipse cx="19" cy={knot} rx="5" ry="7" fill={INK} />}
          </g>
        </g>
      ))}
    </Prop>
  );
});

/** A board that somebody nailed to the fence. */
export function Board({ w, h, fill = PAPER }: { w: number; h: number; fill?: string }) {
  return (
    <Prop>
      <path d={`M3 2L${w - 5} 0L${w} ${h - 4}L${w * 0.5} ${h}L0 ${h - 2}z`} fill={fill} {...ink} strokeWidth="4" />
      <path d={`M9 9v.1M${w - 11} 8v.1`} stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
    </Prop>
  );
}

/* ------------------------------------------------------------------ */
/* Things                                                              */
/* ------------------------------------------------------------------ */

/** The shoe. (0, 0) is its middle, it is 100 units long and points to the right. */
export function Shoe({ k = 1 }: { k?: number }) {
  return (
    <g transform={`scale(${k})`}>
      <path d="M-50 21V32q0 4 5 4H44q9 0 9 -9q0 -5 -5 -7z" fill="#6d4aa8" {...ink} strokeWidth={4 / Math.max(0.6, k)} />
      <path d="M-49 22C-52 4 -50 -16 -44 -30q12 -7 27 -3C-14 -23 -8 -14 4 -9C18 -4 44 -1 50 21z" fill={LILAC} {...ink} strokeWidth={4 / Math.max(0.6, k)} />
      {/* The tongue, and laces that nobody tied */}
      <path d="M-19 -33C-10 -45 4 -40 2 -30C1 -24 3 -14 6 -9C-6 -13 -15 -22 -19 -33z" fill="#e7d2ff" {...ink} strokeWidth={3.4 / Math.max(0.6, k)} />
      <path d="M-13 -22L4 -26M-8 -14L9 -18M-1 -8L15 -13" stroke={PAPER} strokeWidth="5" strokeLinecap="round" />
      <path d="M4 -26C18 -40 30 -34 26 -46M9 -18C24 -24 30 -14 42 -22" fill="none" stroke={PAPER} strokeWidth="4" strokeLinecap="round" />
      <path d="M30 20C31 10 38 7 47 11" fill="none" stroke="#6d4aa8" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M-43 -14C-42 -20 -41 -24 -39 -26" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

const SHEET = { base: "#f3ecff", fold: "#dccff5" };

/** A bed sheet on the line across the yard, with two pegs. The number goes on it. */
export function Sheet({ w, h }: { w: number; h: number }) {
  const wave = w / 6;
  const shape = `M1 6Q${w / 2} 15 ${w - 1} 5C${w + 3} ${h * 0.3} ${w - 5} ${h * 0.7} ${w + 1} ${h - 3}q${-wave / 2} 7 ${-wave} 0t${-wave} 1t${-wave} -2t${-wave} 2t${-wave} -1t${-wave - 1} 1C5 ${h * 0.7} -4 ${h * 0.3} 1 6z`;
  return (
    <Prop>
      <path d={shape} fill={SHEET.base} />
      <path d={`M12 15C18 ${h * 0.3} 6 ${h * 0.6} 13 ${h - 3}L27 ${h - 1}C19 ${h * 0.6} 27 ${h * 0.3} 12 15zM${w - 20} 13C${w - 12} ${h * 0.4} ${w - 24} ${h * 0.7} ${w - 18} ${h - 4}l10 1C${w - 14} ${h * 0.7} ${w - 5} ${h * 0.4} ${w - 20} 13z`} fill={SHEET.fold} />
      <path d={shape} fill="none" {...ink} strokeWidth="4" />
      {[26, w - 30].map((x) => (
        <path key={x} d={`M${x - 4} -7l9 -1l-1 21l-6 1z`} fill="#e0a15a" {...ink} strokeWidth="3" />
      ))}
    </Prop>
  );
}

/** The mark that a shoe leaves: big enough to cover any number, because the number may still change. */
export function Bang({ w, h }: { w: number; h: number }) {
  const spikes = 15;
  const points = Array.from({ length: spikes * 2 }, (_, i) => {
    const a = (i / (spikes * 2)) * Math.PI * 2 - 0.2;
    const far = i % 2 ? 0.86 : 1.06 + ((i * 7) % 5) * 0.025;
    return `${(Math.cos(a) * far * (w / 2)).toFixed(1)} ${(Math.sin(a) * far * (h / 2)).toFixed(1)}`;
  });
  return (
    <Prop>
      <path d={`M${points.join("L")}z`} fill={LILAC} {...ink} strokeWidth="5" />
    </Prop>
  );
}

/** Something at (x, y). Moved through its ref. */
export function Spot({ x = 0, y = 0, z, ref, style, children }: { x?: number; y?: number; z?: number; ref?: Ref<HTMLDivElement>; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div ref={ref} className="nine-cats-spot" style={{ transform: x || y ? move(x, y) : undefined, zIndex: z, ...style }}>
      {children}
    </div>
  );
}

/** A flashlight, held at (0, 0) and shining to the right. */
export function Flashlight() {
  return (
    <g>
      <path d="M-30 -9H14V9H-30Q-35 0 -30 -9z" fill={LILAC} {...ink} strokeWidth="4" />
      <path d="M14 -9L30 -17V17L14 9z" fill={STONE_DARK} {...ink} strokeWidth="4" />
      <path d="M30 -17Q38 0 30 17z" fill="#fff3c4" {...ink} strokeWidth="4" />
      <path d="M-8 -9v-5h10v5" fill={PAPER} {...ink} strokeWidth="3.5" />
    </g>
  );
}
