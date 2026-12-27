"use client";

/** The painted place: one dirt track at one small county fair, in three kinds of weather. */

import { useMemo, useRef, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place } from "@/party";
import type { Course } from "./engine";
import { ink } from "./props";
import type { View } from "./rules";
import { move, put, sceneOf, ticking, useDrawing, useScene } from "./scene";
import { direct, FAR, lanesOf, LEAN, PER, tapeAt } from "./track";

/** The near edge of the dirt. */
const NEAR = 526;
/** A strip of track repeats after this many scene units. */
const REPEAT = 1280;
/** The point the track turns around when it goes downhill: the lower right corner, or it would dip into the players' names. */
export const PIVOT = "76rem 32.9rem";

export interface Weather {
  sky: string;
  haze: string;
  /** Hills, and what stands on them. */
  hill: string;
  far: string;
  farLight: string;
  grass: string;
  /** In front, under the players' names. */
  front: string;
  dirt: string;
  dark: string;
  chalk: string;
}

export const WEATHER: Record<Course["id"], Weather> = {
  dry: { sky: "#2e6786", haze: "#f8e6b8", hill: "#a8c29c", far: "#7fa58f", farLight: "#c5d3ab", grass: "#76a552", front: "#29522f", dirt: "#c08a56", dark: "#9f6a3a", chalk: "#f7ead0" },
  mud: { sky: "#33404f", haze: "#a9b4b2", hill: "#84948f", far: "#61747a", farLight: "#94a3a1", grass: "#5b7c50", front: "#213f2c", dirt: "#94683f", dark: "#6f4a2a", chalk: "#d9cbb0" },
  night: { sky: "#131238", haze: "#4b4486", hill: "#2f2d62", far: "#211f4d", farLight: "#3b3873", grass: "#2c5048", front: "#132a31", dirt: "#83605a", dark: "#5f4247", chalk: "#d8c6c0" },
};

/* ------------------------------------------------------------------ */
/* Far away                                                            */
/* ------------------------------------------------------------------ */

const WHEEL = { x: 934, y: 92, r: 104 } as const;

export function BigTop({ x, w, h, dark, light }: { x: number; w: number; h: number; dark: string; light: string }) {
  const y = 200;
  const wall = y - h * 0.42;
  return (
    <g transform={`translate(${x} 0)`} fill={dark}>
      <path d={`M0 ${y - h}Q${w * 0.12} ${wall - 8} ${w / 2} ${wall}V${y + 20}H${-w / 2}V${wall}Q${-w * 0.12} ${wall - 8} 0 ${y - h}z`} />
      <path d={`M0 ${y - h}Q${w * 0.04} ${wall - 4} ${w * 0.17} ${wall}V${y + 20}H${-w * 0.17}V${wall}Q${-w * 0.04} ${wall - 4} 0 ${y - h}z`} fill={light} />
      <path d={`M0 ${y - h + 2}v-22l22 7l-22 7z`} />
    </g>
  );
}

/** Around its own hub. */
export function BigWheel({ w }: { w: Weather }) {
  return (
    <g stroke={w.far} strokeWidth="4" fill="none">
      <circle r={WHEEL.r} strokeWidth="8" />
      <circle r={WHEEL.r * 0.62} />
      {Array.from({ length: 10 }, (_, i) => {
        const [x, y] = [WHEEL.r * Math.cos((i * Math.PI) / 5), WHEEL.r * Math.sin((i * Math.PI) / 5)];
        return (
          <g key={i}>
            <path d={`M0 0L${x.toFixed(1)} ${y.toFixed(1)}`} />
            <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r="13" fill={i % 2 ? w.far : w.farLight} />
          </g>
        );
      })}
      <circle r="10" fill={w.far} />
    </g>
  );
}

/** Sky, fair and field. The hub's title and players sit on top, so the top and the bottom stay dark. */
export function Fair(props: TvProps<View>) {
  const { view, table } = useScene(props.view, props.table);
  const { course, run, field, replay, phase, backers } = view;
  const w = WEATHER[course.id];
  const far = useRef<SVGSVGElement>(null);
  const wheel = useRef<SVGSVGElement>(null);
  const stage = useMemo(() => (run && sceneOf({ phase, race: 0 }).place === "track" ? direct(field.map((r) => r.id), run, course, table.seats.length) : null), [run, field, course, phase, table.seats.length]);
  const clips = replay?.clips;
  useDrawing(table, (t) => {
    const at = !stage ? 0 : stage.cam(phase === "replay" && clips ? tapeAt(stage.times, clips, t, table.calm) : t) + 290;
    const by = move(table.calm ? 0 : -at * 0.09, 0);
    put(far.current, "transform", by);
    // Once around in a minute and a half.
    put(wheel.current, "transform", table.calm ? by : `${by} rotate(${((ticking() * 4) % 360).toFixed(2)}deg)`);
  });
  return (
    <Place sky={w.sky} ground={w.front}>
      <Paint>
        <defs>
          <linearGradient id={`fix-sky-${course.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.12" stopColor={w.sky} />
            <stop offset="1" stopColor={w.haze} />
          </linearGradient>
        </defs>
        <rect x="-700" y="-80" width="2600" height="290" fill={`url(#fix-sky-${course.id})`} />
        {course.id === "night" && (
          <g fill="#fff6dd" opacity="0.7">
            {Array.from({ length: 26 }, (_, i) => (
              <circle key={i} cx={-300 + ((i * 367) % 1800)} cy={-60 + ((i * 61) % 170)} r={1.4 + (i % 3) * 0.7} />
            ))}
          </g>
        )}
      </Paint>
      <Paint moves ref={far}>
        <path d="M-700 230V168q180 -34 380 -8t360 -14q200 -40 420 0t380 4q220 -40 420 -6t460 6V230z" fill={w.hill} />
        <g stroke={w.far} strokeWidth="7" strokeLinecap="round" fill="none">
          <path d={`M${WHEEL.x} ${WHEEL.y}L${WHEEL.x - 62} 214M${WHEEL.x} ${WHEEL.y}L${WHEEL.x + 62} 214`} />
        </g>
        <BigTop x={330} w={250} h={134} dark={w.far} light={w.farLight} />
        <BigTop x={560} w={150} h={84} dark={w.far} light={w.farLight} />
        {/* The water tower. */}
        <g fill={w.far}>
          <path d="M1186 214l12 -96h8l-8 96zM1262 214l-12 -96h-8l8 96zM1220 214v-96h8v96z" />
          <path d="M1180 60h88v58q-44 14 -88 0zM1172 62q52 -44 104 0z" />
          <path d="M-60 214l12 -80h8l-8 80zM-4 214l-12 -80h-8l8 80z" />
          <path d="M-66 84h70v50q-35 12 -70 0zM-74 86q43 -38 86 0z" />
        </g>
        <BigTop x={1440} w={220} h={120} dark={w.far} light={w.farLight} />
      </Paint>
      <Paint moves ref={wheel} style={{ transformOrigin: `${WHEEL.x / 16}rem ${WHEEL.y / 16}rem` }}>
        <g transform={`translate(${WHEEL.x} ${WHEEL.y})`}>
          <BigWheel w={w} />
        </g>
      </Paint>
      <Paint>
        <rect x="-700" y="196" width="2600" height="340" fill={w.grass} />
        <rect x="-700" y={NEAR - 8} width="2600" height="500" fill={w.front} />
      </Paint>
      <div className="fix-dusk" data-on={phase === "fix" || (phase === "lock" && backers) ? "" : undefined} />
      {course.id === "mud" && !table.calm && (
        <Paint moves style={{ animation: "fix-rain 1.5s linear infinite" }}>
          <g stroke="#dfe9ea" strokeOpacity="0.32" strokeWidth="2.5" strokeLinecap="round">
            {Array.from({ length: 70 }, (_, i) => {
              const [x, y] = [-650 + ((i * 397) % 2500), -900 + ((i * 263) % 960)];
              return <path key={i} d={`M${x} ${y}l-7 34M${x} ${y + 960}l-7 34`} />;
            })}
          </g>
        </Paint>
      )}
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* The track                                                           */
/* ------------------------------------------------------------------ */

const MARKS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 211) % REPEAT, y: FAR + 14 + ((i * 97) % (NEAR - FAR - 26)), w: 14 + ((i * 31) % 22) }));

/** The edge of the grass in front, from right to left. */
const TUFTS = `v-9q-16 -10 -32 0${"t-32 0".repeat(REPEAT / 32 - 1)}`;

/** The rail at the back. Something to lean on, and something to put a hedge in front of. */
function Rail({ w, lamps }: { w: Weather; lamps: boolean }) {
  return (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${i * 160 + 72} ${lamps ? 146 : 170}h16V${FAR + 8}h-16z`} fill="#fffaf0" {...ink} strokeWidth={4} />
      ))}
      <path d={`M0 178H${REPEAT + 2}V191H0zM0 202H${REPEAT + 2}V215H0z`} fill="#fffaf0" />
      <path d={`M0 178H${REPEAT + 2}M0 191H${REPEAT + 2}M0 202H${REPEAT + 2}M0 215H${REPEAT + 2}`} stroke={INK} strokeWidth="4" fill="none" />
      {lamps &&
        Array.from({ length: 8 }, (_, i) => {
          const x = i * 160 + 80;
          return (
            <g key={i}>
              <path d={`M${x} 150Q${x + 80} 186 ${x + 160} 150`} fill="none" stroke={INK} strokeWidth="3" />
              {[0.14, 0.38, 0.62, 0.86].map((k) => {
                const y = 150 + 72 * k * (1 - k) + 6;
                return (
                  <g key={k}>
                    <circle cx={x + 160 * k} cy={y} r="15" fill="#ffd96a" opacity="0.22" />
                    <circle cx={x + 160 * k} cy={y} r="6.5" fill="#ffe9a6" />
                  </g>
                );
              })}
            </g>
          );
        })}
      <path d={`M0 ${FAR}H${REPEAT + 2}V${FAR + 12}H0z`} fill={w.dark} />
    </g>
  );
}

/**
 * Dirt, lanes and rail, as wide as two TVs and more. Moved with
 * `move(-(cam % 1280), 0)`. The feet of whoever runs in lane i are at
 * lanesOf(n)[i].y.
 */
export function Dirt({ course, lanes, ref }: { course: Course; lanes: number; ref?: Ref<SVGSVGElement> }) {
  const w = WEATHER[course.id];
  const rows = lanesOf(lanes || 4);
  const strip: ReactNode = (
    <>
      <rect y={FAR} width={REPEAT + 1} height={NEAR - FAR} fill={w.dirt} />
      <g fill={w.dark} opacity="0.55">
        {MARKS.map((m) => (
          <rect key={`${m.x}:${m.y}`} x={m.x} y={m.y} width={m.w} height="4.5" rx="2.2" />
        ))}
      </g>
      {lanes > 0 && rows.slice(1).map((r, i) => <path key={r.i} d={`M20 ${(rows[i].y + r.y) / 2 + 8}H${REPEAT}`} stroke={w.chalk} strokeOpacity="0.62" strokeWidth={4 + i * 0.5} strokeDasharray="46 34" fill="none" />)}
      <Rail w={w} lamps={course.id === "night"} />
      <path d={`M0 ${NEAR}H${REPEAT}${TUFTS}z`} fill={w.front} />
      <rect y={NEAR - 1} width={REPEAT + 1} height="4" fill={w.front} />
    </>
  );
  return (
    <Paint moves ref={ref}>
      {[-1, 0, 1].map((k) => (
        <g key={k} transform={`translate(${k * REPEAT} 0)`}>
          {strip}
        </g>
      ))}
    </Paint>
  );
}

/** How much larger everything is on the tape. */
const CLOSE = 1.6;
/** Where the dirt begins there. */
const CLOSE_FAR = 286;

/** A few yards of the same track, from close by. */
export function CloseUp({ course }: { course: Course }) {
  const w = WEATHER[course.id];
  const wet = course.id === "mud";
  return (
    <Paint>
      <rect x="-200" y={CLOSE_FAR} width="1700" height={NEAR - CLOSE_FAR} fill={wet ? "#5f3e25" : w.dirt} />
      <g fill={w.dark} opacity="0.55">
        {MARKS.slice(0, 18).map((m, i) => (
          <rect key={i} x={((i * 283) % 1600) - 150} y={CLOSE_FAR + 26 + ((i * 53) % 190)} width={m.w * CLOSE} height="7" rx="3.5" />
        ))}
      </g>
      {wet && (
        <g fill="#8ba2a6">
          <ellipse cx="120" cy="352" rx="120" ry="16" />
          <ellipse cx="900" cy="330" rx="150" ry="16" />
        </g>
      )}
      <path d="M-180 498H1400" stroke={w.chalk} strokeOpacity="0.62" strokeWidth="8" strokeDasharray="74 54" fill="none" />
      <g transform={`translate(-300 ${CLOSE_FAR - FAR * CLOSE}) scale(${CLOSE})`}>
        <Rail w={w} lamps={course.id === "night"} />
      </g>
      <path d={`M-60 ${NEAR + 3}H${REPEAT - 60}v-3${TUFTS}z`} fill={w.front} />
    </Paint>
  );
}

/** What shows under the track where it has gone up on the left. Drawn at its highest; flatten it with the slope. */
export function Bank({ course, ref }: { course: Course; ref?: Ref<SVGSVGElement> }) {
  if (!course.hill) return null;
  return (
    <Paint moves ref={ref} style={{ transformOrigin: PIVOT }}>
      <path d={`M1300 ${NEAR - 2}H-740L-740 ${NEAR + 108}z`} fill={WEATHER[course.id].front} />
    </Paint>
  );
}

/** What the rain left. Along the track, from the start. */
export function Mud({ course, ref }: { course: Course; ref?: Ref<SVGSVGElement> }) {
  if (!course.mud) return null;
  const w = WEATHER[course.id];
  const [a, b] = [course.mud[0] * PER, course.mud[1] * PER];
  return (
    <Paint moves ref={ref}>
      <path d={`M${a} ${FAR + 12}Q${a - 60} 290 ${a + 10} 330T${a - 20} 420T${a + 20} ${NEAR - 8}H${b}Q${b + 60} 470 ${b - 10} 420T${b + 24} 330T${b} ${FAR + 12}z`} fill="#5f3e25" />
      <g fill="#8ba2a6">
        {[
          [0.12, 268, 70],
          [0.38, 392, 96],
          [0.55, 286, 84],
          [0.72, 474, 110],
          [0.2, 480, 80],
          [0.86, 350, 76],
        ].map(([k, y, r]) => (
          <g key={k}>
            <ellipse cx={a + (b - a) * k} cy={y} rx={r} ry={r * 0.17} />
            <path d={`M${a + (b - a) * k - r * 0.5} ${y - 3}h${r * 0.5}`} stroke={w.haze} strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
      </g>
    </Paint>
  );
}

/** A puddle or two for the paddock, so that everybody sees what the day has in store. */
export function Puddles() {
  return (
    <Paint>
      <g>
        <ellipse cx="250" cy="300" rx="150" ry="22" fill="#5f3e25" />
        <ellipse cx="250" cy="300" rx="112" ry="13" fill="#8ba2a6" />
        <ellipse cx="850" cy="268" rx="170" ry="18" fill="#5f3e25" />
        <ellipse cx="850" cy="268" rx="126" ry="10" fill="#8ba2a6" />
      </g>
    </Paint>
  );
}

/* ------------------------------------------------------------------ */
/* Along the track, each around its own (0, 0) at the far edge         */
/* ------------------------------------------------------------------ */

const DEEP = NEAR - FAR;
/** Straight across a track that leans to the left by so much. */
const across = (lean: number): string => `matrix(1 0 ${-lean} 1 0 0)`;

/** The bar in front of everybody's nose. It is on a hinge at the far end; `swing()` lays it across the track. `deep` is how wide that is on screen. */
export function GateBar({ deep = DEEP }: { deep?: number }) {
  return (
    <g>
      <path d={`M-9 0H9V${deep - 14}H-9z`} fill="#fff6dd" />
      <path d={Array.from({ length: Math.floor(deep / 48) }, (_, i) => `M-9 ${i * 48 + 8}L9 ${i * 48 - 2}V${i * 48 + 22}L-9 ${i * 48 + 32}z`).join("")} fill="#e2503f" />
      <path d={`M-9 0H9V${deep - 14}H-9z`} fill="none" {...ink} />
    </g>
  );
}

/** 0 is shut, 1 is straight up. */
export const swing = (open: number, lean: number = LEAN): string => ` matrix(1,0,${(-lean * (1 - open)).toFixed(3)},${(1 - 1.62 * open).toFixed(3)},0,0)`;

export function GatePost() {
  return <path d="M-13 -84H13V14H-13zM-18 -84Q0 -108 18 -84z" fill="#fff6dd" {...ink} />;
}

const CHECKS = (cols: number, rows: number, w: number, h: number) => {
  const d: string[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r + c) % 2) d.push(`M${(c * w).toFixed(1)} ${(r * h).toFixed(1)}h${w}v${h}h${-w}z`);
  return d.join("");
};

/** On the ground. */
export function FinishLine({ deep = DEEP, lean = LEAN }: { deep?: number; lean?: number }) {
  const rows = Math.round(deep / 25);
  return (
    <g transform={`${across(lean)} translate(-30 12)`}>
      <rect width="60" height={deep - 22} fill="#fff6dd" />
      <path d={CHECKS(2, rows, 30, (deep - 22) / rows)} fill={INK} />
      <path d={`M0 0V${deep - 22}M60 0V${deep - 22}`} {...ink} strokeWidth={4} />
    </g>
  );
}

/** And over it. */
export function Banner() {
  return (
    <g>
      <path d="M-140 -128V14M140 -128V14" {...ink} strokeWidth="18" />
      <path d="M-140 -128V12M140 -128V12" stroke="#fff6dd" strokeWidth="8" strokeLinecap="round" />
      <path d="M-140 -122Q0 -108 140 -122V-74Q0 -60 -140 -74z" fill="#fff6dd" />
      <path d={Array.from({ length: 14 }, (_, i) => { const x = -140 + i * 20; const y = -122 + 14 * (1 - ((i - 6.5) / 7) ** 2); return `M${x} ${(y + (i % 2 ? 24 : 0)).toFixed(1)}h20v24h-20z`; }).join("")} fill={INK} />
      <path d="M-140 -122Q0 -108 140 -122V-74Q0 -60 -140 -74z" fill="none" {...ink} />
    </g>
  );
}

/** Two planks to stand on, behind the rail. `w` is half as wide as it is. */
export function Bleachers({ w }: { w: number }) {
  return (
    <g>
      <path d={`M${-w} -56H${w}V-34H${-w}z`} fill="#b57a45" {...ink} />
      <path d={`M${-w + 24} -34V10M0 -34V10M${w - 24} -34V10`} {...ink} strokeWidth="12" />
      <path d={`M${-w - 12} -22H${w + 12}V6H${-w - 12}z`} fill="#c98a4e" {...ink} />
    </g>
  );
}
