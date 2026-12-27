"use client";

/** The same small county fair, painted for a phone that is held upright. */

import { useMemo, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { Course } from "./engine";
import { ink } from "./props";
import { PER, W } from "./pocket-stage";
import { BigTop, BigWheel, WEATHER, type Weather } from "./world";

/** A painting of its own size, with (0, 0) at its top left corner. What moves is moved by its ref. */
export function Sheet({ w = W, h, x = 0, y = 0, z, moves, ref, className, children }: { w?: number; h: number; x?: number; y?: number; z?: number; moves?: boolean; ref?: Ref<SVGSVGElement>; className?: string; children: ReactNode }) {
  return (
    <svg ref={ref} viewBox={`0 0 ${w} ${h}`} className={`fix-p-sheet ${className ?? ""}`} data-moves={moves ? "" : undefined} style={{ left: `${x / 16}rem`, top: `${y / 16}rem`, width: `${w / 16}rem`, height: `${h / 16}rem`, zIndex: z }} aria-hidden>
      {children}
    </svg>
  );
}

/** Straight up from the horizon: it is always as far away as it was. */
const FAIR = { w: 760, h: 170 } as const;

/** Sky, tents and a big wheel. They stand on `far`, where the rail is. The top of the sky stays dark: that is where the words are. */
export function PhoneSky({ course, h, far, tents, bleed = 0 }: { course: Course; h: number; far: number; /** The tents move past, slowly, during a race. */ tents?: Ref<SVGSVGElement>; /** So much more of everything on all sides, for a camera that steps back. */ bleed?: number }) {
  const w = WEATHER[course.id];
  const id = `fix-p-sky-${course.id}`;
  return (
    <>
      <Sheet h={h} z={0}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset={Math.min(0.62, 78 / far).toFixed(2)} stopColor={w.sky} />
            <stop offset="1" stopColor={w.haze} />
          </linearGradient>
        </defs>
        <rect x={-bleed} width={W + 2 * bleed} height={far} fill={`url(#${id})`} />
        {bleed > 0 && <rect x={-bleed} y={-bleed} width={W + 2 * bleed} height={bleed + 1} fill={w.sky} />}
        <rect x={-bleed} y={far - 26} width={W + 2 * bleed} height={h - far + 26 + bleed} fill={w.grass} />
        {course.id === "night" && (
          <g fill="#fff6dd" opacity="0.7">
            {Array.from({ length: 16 }, (_, i) => (
              <circle key={i} cx={(i * 149 + 20) % W} cy={6 + ((i * 47) % Math.max(20, far - 90))} r={1.2 + (i % 3) * 0.6} />
            ))}
          </g>
        )}
      </Sheet>
      <Sheet ref={tents} w={FAIR.w} h={FAIR.h} x={-bleed} y={far - FAIR.h - 14} z={1} moves>
        <Fairground w={w} />
      </Sheet>
      {course.id === "mud" && (
        <div className="fix-p-rain" aria-hidden>
          <svg viewBox="0 0 390 800">
            <g stroke="#dfe9ea" strokeOpacity="0.34" strokeWidth="2" strokeLinecap="round">
              {Array.from({ length: 22 }, (_, i) => {
                const [x, y] = [(i * 97) % 400, (i * 151) % 400];
                return <path key={i} d={`M${x} ${y}l-5 24M${x} ${y + 400}l-5 24`} />;
              })}
            </g>
          </svg>
        </div>
      )}
    </>
  );
}

function Fairground({ w }: { w: Weather }) {
  const { h } = FAIR;
  // The tents are the TV's, at two thirds of the size. There they stand on 214.
  const k = 0.66;
  return (
    <g>
      <path d={`M0 ${h}V${h - 34}q70 -20 150 -5t140 -9q90 -24 170 0t150 3q80 -20 150 -4V${h}z`} fill={w.hill} />
      <g transform="translate(316 74)">
        <path d={`M0 0L-40 ${h - 82}M0 0L40 ${h - 82}`} stroke={w.far} strokeWidth="5" strokeLinecap="round" />
        <g transform="scale(0.64)">
          <BigWheel w={w} />
        </g>
      </g>
      <g transform={`translate(0 ${h - 214 * k}) scale(${k})`}>
        <BigTop x={120} w={250} h={134} dark={w.far} light={w.farLight} />
        <BigTop x={318} w={150} h={84} dark={w.far} light={w.farLight} />
        <BigTop x={760} w={220} h={120} dark={w.far} light={w.farLight} />
        <BigTop x={960} w={150} h={90} dark={w.far} light={w.farLight} />
      </g>
    </g>
  );
}

/** The dirt repeats after this many units, and so does the rail. */
export const REPEAT = 480;
const POSTS = 120;

const marks = (far: number, near: number) => Array.from({ length: 16 }, (_, i) => ({ x: (i * 101) % (REPEAT - 30), y: far + 16 + ((i * 67) % Math.max(20, near - far - 30)), w: 11 + ((i * 31) % 16) }));

/** `size` 1 is the rail behind a race; the tape is closer to it. */
function Rail({ w, far, wide, lamps, size }: { w: Weather; far: number; wide: number; lamps: boolean; size: number }) {
  const n = Math.ceil(wide / (POSTS * size));
  const [a, b, c, d] = [-36, -26, -18, -8].map((y) => far + y * size);
  return (
    <g>
      {Array.from({ length: n + 1 }, (_, i) => (
        <path key={i} d={`M${i * POSTS * size + 54 * size} ${far - (lamps ? 60 : 42) * size}h${12 * size}V${far + 6}h${-12 * size}z`} fill="#fffaf0" {...ink} strokeWidth={3.2 * size} />
      ))}
      <path d={`M0 ${a}H${wide}V${b}H0zM0 ${c}H${wide}V${d}H0z`} fill="#fffaf0" />
      <path d={`M0 ${a}H${wide}M0 ${b}H${wide}M0 ${c}H${wide}M0 ${d}H${wide}`} stroke={INK} strokeWidth={3.2 * size} fill="none" />
      {lamps &&
        Array.from({ length: n + 1 }, (_, i) => {
          const x = (i * POSTS + 60 - POSTS) * size;
          const y = far - 57 * size;
          return (
            <g key={i}>
              <path d={`M${x} ${y}q${60 * size} ${27 * size} ${POSTS * size} 0`} fill="none" stroke={INK} strokeWidth={2.4 * size} />
              {[0.14, 0.38, 0.62, 0.86].map((k) => (
                <g key={k}>
                  <circle cx={x + POSTS * k * size} cy={y + (54 * k * (1 - k) + 5) * size} r={11 * size} fill="#ffd96a" opacity="0.22" />
                  <circle cx={x + POSTS * k * size} cy={y + (54 * k * (1 - k) + 5) * size} r={5 * size} fill="#ffe9a6" />
                </g>
              ))}
            </g>
          );
        })}
      <path d={`M0 ${far}H${wide}V${far + 9 * size}H0z`} fill={w.dark} />
    </g>
  );
}

/** The grass in front, with an edge that somebody forgot to mow. */
function Front({ w, near, h, wide }: { w: Weather; near: number; h: number; wide: number }) {
  const n = Math.ceil(wide / 30);
  return <path d={`M0 ${near}${"q15 -10 30 0".repeat(n)}V${h}H0z`} fill={w.front} />;
}

/** The ground of every scene that stands still. */
export function PhoneDirt({ course, far, near, h, z = 2, size = 1.1, bleed = 0 }: { course: Course; far: number; near: number; h: number; z?: number; size?: number; bleed?: number }) {
  const w = WEATHER[course.id];
  const wide = W + 2 * bleed;
  return (
    <Sheet h={h} z={z}>
      <rect x={-bleed} y={far} width={wide} height={near - far + 4} fill={w.dirt} />
      <g fill={w.dark} opacity="0.55">
        {marks(far, near).map((m) => (
          <rect key={`${m.x}:${m.y}`} x={m.x} y={m.y} width={m.w} height="4" rx="2" />
        ))}
      </g>
      {course.id === "mud" && (
        <g>
          {[
            [70, 0.2, 60],
            [316, 0.52, 74],
            [96, 0.86, 66],
          ].map(([x, k, r]) => (
            <g key={x} transform={`translate(${x} ${far + (near - far) * k})`}>
              <ellipse rx={r} ry={r * 0.17} fill="#5f3e25" />
              <ellipse rx={r * 0.74} ry={r * 0.1} fill="#8ba2a6" />
            </g>
          ))}
        </g>
      )}
      <g transform={`translate(${-bleed} 0)`}>
        <Rail w={w} far={far} wide={wide} lamps={course.id === "night"} size={size} />
        <Front w={w} near={near} h={h + bleed} wide={wide} />
      </g>
    </Sheet>
  );
}

/** Lanes that go by: moved with `move(-(cam % REPEAT), 0)`. */
export function PhoneTrack({ course, far, near, h, lanes, ref }: { course: Course; far: number; near: number; h: number; lanes: readonly { y: number }[]; ref: Ref<SVGSVGElement> }) {
  const w = WEATHER[course.id];
  // Wide enough for one repeat, and for the grass at the sides that shows while the camera is closer.
  const wide = W + REPEAT;
  const spots = useMemo(() => marks(far, near), [far, near]);
  return (
    <Sheet ref={ref} w={wide} h={h} z={5} moves>
      <rect y={far} width={wide} height={near - far + 4} fill={w.dirt} />
      <g fill={w.dark} opacity="0.55">
        {[0, 1].flatMap((k) => spots.map((m) => <rect key={`${k}:${m.x}:${m.y}`} x={m.x + k * REPEAT} y={m.y} width={m.w} height="4" rx="2" />))}
      </g>
      {lanes.slice(1).map((r, i) => (
        <path key={r.y} d={`M10 ${(lanes[i].y + r.y) / 2 + 6}H${wide}`} stroke={w.chalk} strokeOpacity="0.6" strokeWidth="3.2" strokeDasharray="34 26" fill="none" />
      ))}
      <Rail w={w} far={far} wide={wide} lamps={course.id === "night"} size={1} />
      <Front w={w} near={near} h={h} wide={wide} />
    </Sheet>
  );
}

/** What the rain left, along the track. */
export function PhoneMud({ course, far, near, ref }: { course: Course; far: number; near: number; ref: Ref<SVGSVGElement> }) {
  if (!course.mud) return null;
  const deep = near - far - 14;
  const long = (course.mud[1] - course.mud[0]) * PER;
  const haze = WEATHER[course.id].haze;
  return (
    <Sheet ref={ref} w={long + 80} h={deep} y={far + 9} z={5} moves>
      <path d={`M40 0Q10 ${deep * 0.25} 46 ${deep * 0.4}T30 ${deep * 0.7}T50 ${deep}H${long + 40}Q${long + 74} ${deep * 0.8} ${long + 34} ${deep * 0.6}T${long + 52} ${deep * 0.3}T${long + 40} 0z`} fill="#5f3e25" />
      {[
        [0.16, 0.16, 44],
        [0.42, 0.56, 58],
        [0.6, 0.2, 50],
        [0.76, 0.84, 62],
        [0.24, 0.88, 46],
        [0.9, 0.44, 40],
      ].map(([k, y, r]) => (
        <g key={k} transform={`translate(${40 + long * k} ${deep * y})`}>
          <ellipse rx={r} ry={r * 0.17} fill="#8ba2a6" />
          <path d={`M${-r * 0.5} -2h${r * 0.5}`} stroke={haze} strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* The hedge                                                           */
/* ------------------------------------------------------------------ */

export const LEAF = { light: "#3f8a45", mid: "#2f7440", dark: "#235c34", deep: "#17432a" } as const;

/** A lump of hedge around (0, 0): `n` bumps, this far out. */
export function clump(r: number, n = 11): string {
  const at = (i: number, by: number) => {
    const a = (i / n) * 2 * Math.PI;
    return `${(Math.sin(a) * by).toFixed(1)} ${(-Math.cos(a) * by).toFixed(1)}`;
  };
  const out = r * (Math.PI / n) * 1.16;
  return `M${at(0, r)}${Array.from({ length: n }, (_, i) => `A${out.toFixed(1)} ${out.toFixed(1)} 0 0 1 ${at(i + 1, r)}`).join("")}z`;
}

/** The whole phone is a hedge. Its upper edge is at 0. */
export function HedgeWall({ h, z }: { h: number; z?: number }) {
  const leaves = Array.from({ length: Math.round(h / 9) }, (_, i) => ({ x: (i * 157 + 23) % (W - 20), y: 34 + ((i * 89) % Math.max(40, h - 40)), k: 0.8 + ((i * 7) % 5) * 0.12 }));
  const top = "M-40 26q4 -34 50 -26q14 -26 46 -14q22 -24 54 -4q24 -20 52 2q26 -26 56 -4q26 -22 54 0q26 -18 50 4q40 -16 70 6q40 -14 44 24";
  return (
    <Sheet h={h} z={z}>
      <path d={`${top}V${h + 30}H-40z`} transform="translate(8 12)" fill={LEAF.mid} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <g fill={LEAF.dark} opacity="0.5">
        {Array.from({ length: Math.ceil(h / 105) + 1 }, (_, i) => (
          <path key={i} d={clump(62, 9)} transform={`translate(${i % 2 ? 320 : 74} ${96 + i * 105}) rotate(${i * 25})`} />
        ))}
      </g>
      <g fill="none" stroke={LEAF.dark} strokeWidth="4.5" strokeLinecap="round">
        {leaves.map((l, i) => (
          <path key={i} d="M0 0q8 -10 18 -6" transform={`translate(${l.x} ${l.y}) scale(${l.k})`} />
        ))}
      </g>
    </Sheet>
  );
}
