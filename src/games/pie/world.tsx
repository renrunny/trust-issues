"use client";

/** The pie barn at the county fair, after the judging: what stands still in it. */

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import type { Kind } from "./engine";
import { Dent, ink, Splat } from "./props";
import type { Miss } from "./rules";
import { BEAM, BOARD, WIDE, type Plan, type Spot } from "./stage";

export const LOFT = "#37202f";
const WALL = "#935a3f";
const WALL_DARK = "#85503a";
const SEAM = "#653a2c";
const WOOD = "#7a4932";
const WOOD_LIGHT = "#a9704a";
const WOOD_DARK = "#54301f";
const PINK = "#ff9fb2";
const PINK_LIGHT = "#ffd3da";
const FLOOR = "#46272a";
/** The barn goes on beyond the edges of a phone, for when the camera goes close to whoever sits at the end. */
const FROM = -300;
const TO = 700;

/** Scene units as a length, and as a move. */
export const u = (n: number): string => `${(n / 16).toFixed(3)}rem`;
export const at = (x: number, y: number, more = ""): string => `translate(${u(x)}, ${u(y)})${more}`;

/** A layer of paint in scene units around its own (0, 0). */
export function Art({ z, x, y, k, ref, className, style, children }: { z?: number; x?: number; y?: number; k?: number; ref?: Ref<SVGSVGElement>; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg ref={ref} className={cx("pie-art", className)} viewBox="0 0 16 16" style={{ zIndex: z, transform: x === undefined && y === undefined && k === undefined ? undefined : at(x ?? 0, y ?? 0, k === undefined ? "" : ` scale(${k})`), ...style }} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The wall and what hangs from the beam                                */
/* ------------------------------------------------------------------ */

const BOARDS = Array.from({ length: 21 }, (_, i) => ({ x: FROM + i * 48 + ((i * 29) % 9) - 4, dark: i % 3 === 1, knot: (i * 71) % 120 }));

/** Old boards, nailed on by somebody with other things to do. */
export const Wall = memo(function Wall({ plan }: { plan: Plan }) {
  const end = plan.hem;
  return (
    <Art z={0}>
      <rect x={FROM} width={TO - FROM} height={end + 260} fill={WALL} />
      {BOARDS.map(({ x, dark, knot }, i) => (
        <g key={x}>
          {dark && <rect x={x} width={BOARDS[i + 1] ? BOARDS[i + 1].x - x : 48} height={end} fill={WALL_DARK} />}
          <path d={`M${x} 0Q${x + 2.4} ${end * 0.3} ${x} ${end * 0.55}T${x + 1} ${end}`} fill="none" stroke={SEAM} strokeWidth="2.6" />
          <circle cx={x + 7} cy={BEAM + 14} r="1.7" fill={SEAM} />
          {i % 2 === 0 && <path d={`M${x + 20} ${BEAM + 46 + knot}q7 -8 13 0q-6 9 -13 0M${x + 24} ${BEAM + 20 + knot}q-6 26 -7 40`} fill="none" stroke={SEAM} strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />}
        </g>
      ))}
    </Art>
  );
});

/** Above the beam it gets dark, and there are three more rafters. */
export const Loft = memo(function Loft({ plan }: { plan: Plan }) {
  const top = -plan.look.loft - 420;
  return (
    <Art z={1}>
      <rect x={FROM} y={top} width={TO - FROM} height={-top + 2} fill={LOFT} />
      {BOARDS.map(({ x }) => (
        <path key={x} d={`M${x} ${top}V0`} stroke="#2c1826" strokeWidth="2.4" />
      ))}
      {plan.rafters.slice(1).map(({ y }, i) => (
        <g key={y}>
          <path d={`M${FROM} ${y + 1}H${TO}V${y + 9 + (i % 2)}H${FROM}z`} fill={WOOD_DARK} stroke={INK} strokeWidth="2.6" />
          <path d={`M${FROM} ${y + 2.6}H${TO}`} stroke={WOOD} strokeWidth="2.4" />
        </g>
      ))}
    </Art>
  );
});

export const BULBS = 8;
const bulbX = (i: number) => 26 + i * 48.3;

/** The beam, a string of warm bulbs, and what round it is. `hold` collects the light of each bulb, because the last round takes it away. */
export const Beam = memo(function Beam({ hold }: { hold: (name: string) => (el: SVGGElement | null) => void }) {
  const hooks = Array.from({ length: 5 }, (_, i) => -46 + i * 120.7);
  const cord = `M${hooks[0]} ${BEAM}${hooks.slice(1).map((x) => `Q${x - 60} ${BEAM + 17} ${x} ${BEAM}`).join("")}`;
  const hang = (i: number) => BEAM + ([4, 8, 8, 4, 4, 8, 8, 4][i] ?? 6);
  return (
    <Art z={3}>
      <path d={`M${FROM} 0H${TO}V${BEAM - 1}Q200 ${BEAM + 1.5} ${FROM} ${BEAM - 1}z`} fill={WOOD} {...ink} strokeWidth={3} />
      <path d={`M${FROM} 3H${TO}`} stroke={WOOD_LIGHT} strokeWidth="3" />
      <path d="M-20 12q50 -5 96 0M330 14q46 -5 90 1" fill="none" stroke={WOOD_DARK} strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
      <path d={cord} fill="none" stroke={INK} strokeWidth="2.6" />
      {Array.from({ length: BULBS }, (_, i) => (
        <g key={i} transform={`translate(${bulbX(i)} ${hang(i)})`}>
          <path d="M-5 5C-5 9 -7 10 -7 15A7 7 0 0 0 7 15C7 10 5 9 5 5z" fill="#6f5a63" {...ink} strokeWidth={2.4} />
          <g ref={hold(`bulb:${i}`)}>
            <circle cy="15" r="19" fill="#ffdf8a" opacity="0.2" />
            <path d="M-5 5C-5 9 -7 10 -7 15A7 7 0 0 0 7 15C7 10 5 9 5 5z" fill="#ffe28f" {...ink} strokeWidth={2.4} />
          </g>
          <rect x="-4.5" y="-1" width="9" height="7" rx="1.6" fill={INK} />
        </g>
      ))}
    </Art>
  );
});

/* ------------------------------------------------------------------ */
/* What the wall remembers                                              */
/* ------------------------------------------------------------------ */

const AROUND = [[0.72, -0.5], [-0.76, -0.36], [0.5, 0.3], [-0.54, -0.98], [0.3, -1.06], [-0.6, 0.34], [0.95, 0.02], [-1, 0.06]] as const;

/** Where the nth pie that missed somebody hit the wall. Beside their head, so that it can be seen when they are back. */
function markAt(plan: Plan, spot: Spot, n: number): { x: number; y: number; k: number } {
  const [side, dy] = AROUND[n % AROUND.length];
  const wide = Math.min(82 * spot.k, plan.pitch * 0.62);
  // On their other side if this one is outside the picture.
  const dx = Math.min(spot.x + side * wide, WIDE - spot.x - side * wide) < 45 ? -side : side;
  // Behind the front row of a choir there is only the bench that the others sit at.
  const top = plan.tier !== null && !spot.back ? plan.tier + 26 * spot.k : BEAM + 34 * spot.k;
  const y = Math.max(top, spot.y - 92 * spot.k + dy * 58 * spot.k);
  return { x: spot.x + dx * wide + (n >= AROUND.length ? 9 : 0), y, k: spot.k * (0.86 + ((n * 7) % 5) * 0.05) };
}

/** Each pie on the wall with its place, oldest first. */
export function marksOf(plan: Plan, wall: readonly Miss[]): { key: string; kind: Kind; n: number; x: number; y: number; k: number; /** On that bench. */ low: boolean }[] {
  const count: Record<string, number> = {};
  return wall.flatMap(({ at: id, kind }, i) => {
    const n = (count[id] = (count[id] ?? -1) + 1);
    const spot = plan.spots.find((s) => s.id === id);
    return spot ? [{ key: `${id}:${n}`, kind, n: i, low: plan.tier !== null && !spot.back, ...markAt(plan, spot, n) }] : [];
  });
}

export function Mark({ kind, n }: { kind: Kind; n: number }) {
  return kind === "cream" ? <Splat n={n} /> : <Dent />;
}

/** A duck, and a stroke for every time that somebody ducked at nothing, five to a bundle. Around the middle of it all. */
export const Chalk = memo(function Chalk({ n, k = 1 }: { n: number; k?: number }) {
  const wide = 40 + Math.ceil(n / 5) * 26 - 6 - (n % 5 ? (5 - (n % 5)) * 5 : 0);
  const strokes = Array.from({ length: n }, (_, i) => {
    const x = 42 + Math.floor(i / 5) * 26;
    const j = i % 5;
    return j < 4 ? `M${x + j * 6 + (j % 2)} -9L${x + j * 6 - 1} 10` : `M${x - 5} 7L${x + 23} -6`;
  });
  const d = `M3 -5L-4 -2.500L3 0C3 3 1 5 3 9C8 15 24 15 29 9C32 5 33 1 32 -2C28 2 20 2 15 0C18 -4 17 -12 10 -12C5 -12 3 -9 3 -5zM9 -6.500h1${strokes.join("")}`;
  return (
    <g transform={`scale(${k}) translate(${-wide / 2} 0)`} strokeLinecap="round" strokeLinejoin="round" fill="none">
      {/* Dark underneath, for when there is cream behind it. */}
      <path d={d} stroke={SEAM} strokeWidth="9" />
      <path d={d} stroke="#ffeeda" strokeWidth="3.4" />
    </g>
  );
});

/** Where that is: on the bare wall, over their head or beside it if they are tall. In a choir there is only wall between the heads of the back row. */
export function chalkAt(plan: Plan, spot: Spot): { x: number; y: number; k: number } {
  const y = BEAM + 40;
  if (plan.n <= 3) return { x: spot.x + Math.min(plan.pitch / 2 - 24, 74 * spot.k) * (spot.x > WIDE / 2 ? -1 : 1), y: y + 8, k: 1.15 };
  const k = Math.min(0.95, plan.pitch / 74);
  if (!spot.back) return { x: spot.x, y, k };
  const gap = spot.x + plan.pitch < WIDE ? plan.pitch : -plan.pitch;
  return { x: spot.x + gap * 0.92, y: y + 25 * k, k: k * 0.9 };
}

/* ------------------------------------------------------------------ */
/* The table                                                            */
/* ------------------------------------------------------------------ */

/** What the back row sits behind: a bench of planks across the barn. */
export const Tier = memo(function Tier({ plan }: { plan: Plan }) {
  if (plan.tier === null) return null;
  const y = plan.tier;
  return (
    <Art z={12}>
      <rect x={FROM} y={y + 6} width={TO - FROM} height={plan.table - y + 20} fill={WOOD_DARK} />
      <path d={`M${FROM} ${y + 34}H${TO}M${FROM} ${y + 62}H${TO}`} stroke={INK} strokeWidth="2" opacity="0.6" />
      <path d={`M${FROM} ${y}H${TO}V${y + 9}H${FROM}z`} fill={WOOD_LIGHT} {...ink} strokeWidth={3} />
    </Art>
  );
});

/** One long table, and a pink cloth down to the floor. */
export const Table = memo(function Table({ plan }: { plan: Plan }) {
  const { table, hem } = plan;
  const front = table + BOARD;
  const waves = Array.from({ length: 25 }, () => "q-20 7 -40 0").join("");
  return (
    <Art z={24}>
      <defs>
        <pattern id="pie-check" width="26" height="26" patternUnits="userSpaceOnUse" y={front}>
          <rect width="26" height="26" fill={PINK} />
          <rect width="13" height="26" fill="#fff" opacity="0.34" />
          <rect width="26" height="13" fill="#fff" opacity="0.34" />
        </pattern>
      </defs>
      <rect x={FROM} y={hem - 10} width={TO - FROM} height="600" fill={FLOOR} />
      <path d={`M${FROM} ${front}H${TO}V${hem}${waves}z`} fill="url(#pie-check)" {...ink} strokeWidth={3} />
      <g fill="none" stroke="#e0697f" strokeWidth="3" strokeLinecap="round" opacity="0.75">
        {[-190, -96, 14, 96, 206, 288, 384, 480, 590].map((x, i) => (
          <path key={x} d={`M${x} ${front + 8 + (i % 3) * 9}Q${x + 5} ${(front + hem) / 2} ${x - 2} ${hem - 6}`} />
        ))}
      </g>
      <path d={`M${FROM} ${table}H${TO}V${front}H${FROM}z`} fill={PINK_LIGHT} {...ink} strokeWidth={3} />
    </Art>
  );
});

/** Somebody behind the cloth, and the slit that they look through. (0, 0) is on the hem. */
export function Lump({ high, children }: { high: number; children: ReactNode }) {
  return (
    <g>
      <g className="pie-scheme">
        <path d={`M-54 -2C-60 ${-high * 0.5} -44 ${-high} 0 ${-high}S60 ${-high * 0.5} 54 -2z`} fill="#c2305c" opacity="0.24" />
        <path d={`M-40 ${-high * 0.62}Q-50 ${-high * 0.4} -50 -8M41 ${-high * 0.6}Q50 ${-high * 0.4} 49 -10M-12 ${-high * 0.86}Q-24 ${-high * 0.7} -29 ${-high * 0.5}`} fill="none" stroke="#e0697f" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <path d="M-50 3C-34 -4 -24 -32 0 -33S34 -4 50 3Q30 14 0 13T-50 3z" fill={FLOOR} />
      <path d="M-50 1C-34 -5 -24 -33 0 -34S34 -5 50 1" fill="none" {...ink} />
      <g transform="translate(0 -6)">{children}</g>
    </g>
  );
}

/** What somebody has sat on. Its seat shows over the edge when they are gone. */
export const Stool = memo(function Stool() {
  return (
    <g>
      <path d="M-7 -12V60M7 -12V60" stroke={INK} strokeWidth="13" />
      <path d="M-7 -12V60M7 -12V60" stroke="#8791ac" strokeWidth="6" />
      <path d="M-46 -30Q-46 -43 0 -43T46 -30V-20Q46 -9 0 -9T-46 -20z" fill="#c23149" {...ink} />
      <path d="M-46 -30Q-46 -20 0 -20T46 -30Q46 -43 0 -43T-46 -30z" fill="#e4526a" {...ink} />
    </g>
  );
});
