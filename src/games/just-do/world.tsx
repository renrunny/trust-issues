"use client";

/**
 * The lobby of the Hotel Incognito, a quarter to midnight. Painted once and
 * then left alone: a phone lies there with it for a quarter of an hour.
 */

import type { Ref } from "react";
import { INK } from "@/components/cast/ink";
import { Folded, Heap, LAMP } from "./papers";
import { WIDE, type Lower, type Plan, type Thing } from "./stage";

export const NIGHT = {
  wall: "#143a35",
  wallDark: "#0e2c2a",
  wallLight: "#1c4a42",
  wood: "#3a2230",
  woodDark: "#27161f",
  woodLight: "#543443",
  tile: "#1a2329",
  tileLight: "#33413f",
  brass: "#c8963e",
  brassDark: "#8d6326",
  amber: "#ff9d3c",
} as const;

const ink = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Wall and floor                                                      */
/* ------------------------------------------------------------------ */

/** One flower of the wallpaper: a peacock feather, or an eye. The hotel says it's a feather. */
const feather = (x: number, y: number) => `M${x} ${y - 15}c9 7 11 18 0 29c-11 -11 -9 -22 0 -29zM${x} ${y + 14}v9`;

function Wallpaper({ to }: { to: number }) {
  const all = Array.from({ length: Math.ceil((to + 20) / 44) * 9 }, (_, i) => ({ x: (i % 9) * 48 + (Math.floor(i / 9) % 2) * 24 + 3, y: Math.floor(i / 9) * 44 + 8 }));
  return (
    <>
      <path d={all.map(({ x, y }) => feather(x, y)).join("")} fill={NIGHT.wallLight} stroke={NIGHT.wallLight} strokeWidth="2.4" strokeLinecap="round" />
      <g fill={NIGHT.wallDark}>
        {all.map(({ x, y }) => (
          <circle key={`${x}:${y}`} cx={x} cy={y - 2} r="3.4" />
        ))}
      </g>
    </>
  );
}

/** Black and not quite so black, running away to the wall. */
function Checkers({ from, to }: { from: number; to: number }) {
  // The camera is above the middle of the wall; a tile is 66 units wide where the phone ends.
  const eye = from - Math.max(70, (to - from) * 0.55);
  const deep = to - eye;
  const near = 66;
  const at = (x: number, y: number) => WIDE / 2 + (x * near * (y - eye)) / deep;
  const rows: number[] = [];
  // Lines that are equally far apart on the floor: 1 / distance grows evenly.
  for (let i = -1; i < 40; i++) {
    const y = eye + deep / (1 + i * 0.17);
    if (y < from) break;
    rows.push(y);
  }
  rows.push(from);
  let d = "";
  rows.slice(1).forEach((y2, i) => {
    const y1 = rows[i];
    for (let c = -9; c < 9; c++) if ((c + i) % 2 === 0) d += `M${at(c, y1).toFixed(1)} ${y1.toFixed(1)}L${at(c + 1, y1).toFixed(1)} ${y1.toFixed(1)}L${at(c + 1, y2).toFixed(1)} ${y2.toFixed(1)}L${at(c, y2).toFixed(1)} ${y2.toFixed(1)}z`;
  });
  return (
    <>
      <rect x="-10" y={from} width={WIDE + 20} height={to - from + 60} fill={NIGHT.tile} />
      <path d={d} fill={NIGHT.tileLight} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Furniture                                                           */
/* ------------------------------------------------------------------ */

const stand = ({ x, y, k }: Thing) => `translate(${x} ${y}) scale(${k})`;

/** The keys nobody has asked for, and the desk in front of them. 164 wide, its top 62 above the floor. */
function Desk({ at }: { at: Plan["desk"] }) {
  const holes = Array.from({ length: 21 }, (_, i) => ({ x: -63 + (i % 7) * 18, y: -134 + Math.floor(i / 7) * 19, key: (i * 5) % 3 !== 0 }));
  return (
    <g transform={stand(at)}>
      {at.rack && (
        <>
          <path d="M-72 -142H72V-70H-72z" fill={NIGHT.wood} {...ink} />
          <path d="M-80 -152Q0 -166 80 -152V-142H-80z" fill={NIGHT.woodLight} {...ink} />
          {holes.map(({ x, y, key }, i) => (
            <g key={i}>
              <path d={`M${x} ${y + 15}v-9q0 -7 7 -7t7 7v9z`} fill={NIGHT.woodDark} />
              {key && <path d={`M${x + 7} ${y + 4}v7M${x + 7} ${y + 13}v1`} stroke={NIGHT.brass} strokeWidth="3" strokeLinecap="round" />}
            </g>
          ))}
        </>
      )}
      <path d="M-74 -54H74V0H-74z" fill={NIGHT.wood} {...ink} />
      <path d="M-62 -44H-26V-8H-62zM-18 -44H18V-8H-18zM26 -44H62V-8H26z" fill={NIGHT.woodLight} stroke={NIGHT.woodDark} strokeWidth="3" />
      <path d="M-44 -38l12 12l-12 12l-12 -12zM0 -38l12 12l-12 12l-12 -12zM44 -38l12 12l-12 12l-12 -12z" fill={NIGHT.wood} />
      <path d="M-84 -62H84L79 -52H-79z" fill={NIGHT.woodLight} {...ink} />
      {/* The guest book. Everybody signed as Smith. */}
      <path d="M34 -63l22 -5l20 4l-22 3z" fill="#d8cdae" {...ink} strokeWidth="2.4" />
    </g>
  );
}

/** What ends the evening. (0, 0) is the counter under it. */
function Bell({ lit }: { lit?: boolean }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-15 0H15V-4H-15z" fill={NIGHT.brassDark} stroke={INK} strokeWidth="2.6" />
      <path d="M-13 -4C-13 -15 -7 -19 0 -19S13 -15 13 -4z" fill={lit ? LAMP : NIGHT.brass} stroke={INK} strokeWidth="2.6" />
      <path d="M-8 -8q1 -6 5 -7" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.4" />
      <path d="M0 -19v-3" stroke={INK} strokeWidth="5" />
    </g>
  );
}

/** Taller than any guest. (0, 0) is its foot, 156 high. `turn` are the hands: hours and minutes, in degrees. */
function Clock({ at, hands, pendulum }: { at: Thing; hands: [number, number]; pendulum: Ref<SVGGElement> }) {
  return (
    <g transform={stand(at)}>
      <path d="M-24 0H24V-24H-24z" fill={NIGHT.wood} {...ink} />
      <path d="M-18 -24H18V-104H-18z" fill={NIGHT.woodLight} {...ink} />
      <path d="M-11 -31H11V-92Q0 -100 -11 -92z" fill="#0d1a1c" stroke={INK} strokeWidth="2.4" />
      <g ref={pendulum} className="just-do-pendulum">
        <path d="M0 -94V-48" stroke={NIGHT.brass} strokeWidth="2.4" />
        <circle cy="-44" r="6.5" fill={NIGHT.brass} stroke={INK} strokeWidth="2.2" />
      </g>
      <path d="M-24 -104H24V-140Q0 -164 -24 -140z" fill={NIGHT.wood} {...ink} />
      <path d="M-5 -150q5 -14 10 0z" fill={NIGHT.brass} {...ink} strokeWidth="2.4" />
      <circle cy="-125" r="16.5" fill="#ead9ac" {...ink} />
      <g stroke={INK} strokeWidth="1.8">
        <path d="M0 -138.5v3M0 -114.5v3M13.5 -125h-3M-13.5 -125h3" />
      </g>
      <path d="M0 -125v-7.5" transform={`rotate(${hands[0]} 0 -125)`} {...ink} strokeWidth="3.4" />
      <path d="M0 -125v-11.5" transform={`rotate(${hands[1]} 0 -125)`} {...ink} strokeWidth="2.6" />
    </g>
  );
}

/** The founder. He has seen it all, and his eyes are not quite in the painting. */
function Portrait({ at, pupils }: { at: Thing; pupils: Ref<SVGGElement> }) {
  return (
    <g transform={stand(at)}>
      <path d="M-32 -40H32V40H-32z" fill={NIGHT.brass} {...ink} />
      <path d="M-25 -33H25V33H-25z" fill="#24494a" stroke={INK} strokeWidth="2.6" />
      <path d="M-25 33V25Q-20 12 0 12T25 25V33z" fill="#331d2b" />
      <path d="M-7 14L0 24L7 14z" fill="#e6dcc0" />
      <path d="M-13 -6Q-14 15 0 16T13 -6z" fill="#d79c78" stroke={INK} strokeWidth="2.6" />
      <path d="M-19 -8Q0 -2 19 -8L15 -11Q15 -29 0 -29T-15 -11z" fill="#331d2b" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M-11 9Q-6 3 0 7Q6 3 11 9Q5 11 0 9Q-5 11 -11 9z" fill="#5c3626" />
      <g fill="#fff">
        <circle cx="-5" cy="0" r="3.2" />
        <circle cx="5" cy="0" r="3.2" />
      </g>
      <g ref={pupils} className="just-do-pupils" fill={INK}>
        <circle cx="-5" r="1.7" />
        <circle cx="5" r="1.7" />
      </g>
    </g>
  );
}

/** A brass standard lamp, 200 high, and what it throws on the floor and the wall. */
function StandLamp({ at, amber }: { at: Thing; amber: boolean }) {
  const light = amber ? NIGHT.amber : LAMP;
  return (
    <g transform={stand(at)}>
      <path d="M-14 0Q0 -8 14 0z" fill={NIGHT.brassDark} {...ink} />
      <path d="M0 -5V-160" stroke={INK} strokeWidth="8" />
      <path d="M0 -5V-160" stroke={NIGHT.brass} strokeWidth="3.5" />
      <path d="M-34 -152L-20 -198H20L34 -152Q0 -144 -34 -152z" fill={light} {...ink} />
      <path d="M-22 -154l9 -40M0 -150v-46M22 -154l-9 -40" stroke={amber ? "#d97418" : "#d9a92c"} strokeWidth="2.6" />
    </g>
  );
}

function Pool({ at, amber }: { at: Thing; amber: boolean }) {
  const light = amber ? NIGHT.amber : LAMP;
  return (
    <g transform={stand(at)} fill={light}>
      <path d="M-34 -152Q0 -144 34 -152L118 12H-118z" opacity=".09" />
      <ellipse cy="10" rx="128" ry="17" opacity=".17" />
      <path d="M-20 -198H20L66 -262H-66z" opacity=".08" />
    </g>
  );
}

/** What the lamps leave over: the further from a lamp, the darker. The guests sit in front of it. */
function Dusk({ plan: { h, lamps, floor }, amber }: { plan: Plan; amber: boolean }) {
  const one = lamps.length === 1;
  const x = one ? lamps[0].x + 40 : WIDE / 2;
  const y = lamps[0].y - 130 * lamps[0].k;
  const glow = amber ? "#ff8a2a" : LAMP;
  return (
    <>
      <defs>
        <radialGradient id="just-do-dusk" gradientUnits="userSpaceOnUse" cx={x} cy={y} r={one ? 390 : 300}>
          <stop offset=".12" stopColor="#040a10" stopOpacity="0" />
          <stop offset="1" stopColor="#040a10" stopOpacity=".78" />
        </radialGradient>
        <radialGradient id="just-do-glow">
          <stop offset="0" stopColor={glow} stopOpacity={amber ? ".55" : ".42"} />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-10" y="-80" width={WIDE + 20} height={Math.max(h, floor) + 140} fill="url(#just-do-dusk)" />
      {lamps.map((at) => (
        <circle key={at.x} cx={at.x} cy={at.y - 172 * at.k} r={150 * at.k} fill="url(#just-do-glow)" />
      ))}
    </>
  );
}

/** A table in front of everybody, with what the last guests have left on it. */
function NearTable({ y, h }: { y: number; h: number }) {
  const edge = `M-30 ${y + 34}Q195 ${y - 32} 420 ${y + 34}`;
  const mid = y + 74;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d={`${edge}V${h + 60}H-30z`} fill="#170d15" />
      <path d={`M-30 ${y + 52}Q195 ${y - 12} 420 ${y + 52}V${h + 60}H-30z`} fill={NIGHT.woodDark} />
      <ellipse cx="96" cy={mid + 30} rx="190" ry="62" fill={NIGHT.wood} opacity=".8" />
      <path d={edge} fill="none" stroke={INK} strokeWidth="9" />
      <path d={edge} fill="none" stroke={NIGHT.brassDark} strokeWidth="3.5" />
      <ellipse cx="206" cy={mid + 6} rx="25" ry="8" fill="none" stroke={NIGHT.woodLight} strokeWidth="3" />
      <ellipse cx="226" cy={mid + 17} rx="25" ry="8" fill="none" stroke={NIGHT.woodLight} strokeWidth="3" opacity=".6" />
      <g transform={`translate(88 ${mid + 22}) rotate(-9) scale(1 .62)`}>
        <Folded dim />
        <path d="M-62 -30H60M-62 -18H34" stroke={INK} strokeWidth="6" opacity=".75" />
        <path d="M-62 -2h52M-62 10h52M-62 22h52M4 -2h56M4 10h56M4 22h40" stroke="#a3977a" strokeWidth="4" />
      </g>
      <g transform={`translate(316 ${mid + 26})`}>
        <ellipse cy="8" rx="56" ry="10" fill="#0d070c" opacity=".7" />
        <path d="M-48 -26Q0 -12 48 -26Q42 8 16 9H-16Q-42 8 -48 -26z" fill={NIGHT.brassDark} stroke={INK} strokeWidth="4" />
        <ellipse cy="-26" rx="48" ry="11" fill="#3b2416" stroke={INK} strokeWidth="4" />
        <g transform="translate(0 -20)">
          <Heap n={8} />
        </g>
        <path d="M-48 -26Q0 -8 48 -26Q42 8 16 9H-16Q-42 8 -48 -26z" fill={NIGHT.brass} stroke={INK} strokeWidth="4" />
        <path d="M-38 -12Q-33 2 -20 4" fill="none" stroke={LAMP} strokeWidth="4" opacity=".8" />
      </g>
      <rect x="-30" y={y - 20} width="450" height={h - y + 80} fill="#040a10" opacity=".34" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

/** The lobby, without anybody in it. `late`: last call. `hands` of the clock. What moves is moved from outside: the pendulum, and the founder's eyes. */
export function Room({ plan, late, lit, hands, pendulum, founder }: { plan: Plan; late: boolean; /** The bell. */ lit: boolean; hands: [number, number]; pendulum: Ref<SVGGElement>; founder: Ref<SVGGElement> }) {
  const { h, horizon, desk, clock, lamps, portrait, bell, near } = plan;
  return (
    <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
      <rect x="-10" y="-80" width={WIDE + 20} height={horizon + 90} fill={NIGHT.wall} />
      <Wallpaper to={horizon} />
      <path d={`M-10 -80H${WIDE + 10}V${Math.min(34, horizon * 0.3)}Q195 ${Math.min(10, horizon * 0.1)} -10 ${Math.min(34, horizon * 0.3)}z`} fill={NIGHT.wallDark} opacity=".6" />
      {/* Panelling along the foot of the wall */}
      <path d={`M-10 ${horizon - 34}H${WIDE + 10}V${horizon}H-10z`} fill={NIGHT.woodDark} />
      <path d={`M-10 ${horizon - 34}H${WIDE + 10}`} stroke={NIGHT.woodLight} strokeWidth="4" />
      <path d={Array.from({ length: 11 }, (_, i) => `M${i * 40 - 8} ${horizon - 25}h26v18h-26z`).join("")} fill={NIGHT.wood} />
      <Checkers from={horizon} to={plan.floor} />
      <path d={`M-10 ${horizon}H${WIDE + 10}`} stroke={INK} strokeWidth="4" />
      {portrait && <Portrait at={portrait} pupils={founder} />}
      <Desk at={desk} />
      <g transform={stand(bell)}>
        <Bell lit={lit} />
      </g>
      <Clock at={clock} hands={hands} pendulum={pendulum} />
      <Dusk plan={plan} amber={late} />
      {lamps.map((at) => (
        <Pool key={at.x} at={at} amber={late} />
      ))}
      {lamps.map((at) => (
        <StandLamp key={at.x} at={at} amber={late} />
      ))}
      {near !== null && <NearTable y={near} h={h} />}
    </svg>
  );
}

/** Last call: the lamps go down and the bell doesn't. In front of everybody. */
export function BellInTheLight({ plan: { h, bell }, calm }: { plan: Plan; calm: boolean }) {
  const { x, y, k } = bell;
  const light = NIGHT.amber;
  return (
    <svg className={calm ? "just-do-paint just-do-spot animate-fade" : "just-do-paint just-do-spot just-do-goes-on"} viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
      <path d={`M${x - 16} -40H${x + 16}L${x + 64 * k} ${y + 7}Q${x} ${y + 22} ${x - 64 * k} ${y + 7}z`} fill={light} opacity=".3" />
      <ellipse cx={x} cy={y + 5} rx={62 * k} ry="11" fill={light} opacity=".55" />
      <g transform={`translate(${x} ${y + 4}) scale(${k * 1.35})`}>
        <Bell lit />
        <path d="M-24 -13l-10 -3M-19 -25l-8 -7M24 -13l10 -3M19 -25l8 -7M0 -32v-10" stroke={LAMP} strokeWidth="3.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const tableEdge = (top: number) => `M-30 ${top + 27}Q195 ${top - 20} 420 ${top + 27}`;

/** The table in front of my own chair, seen from in it. */
export function MyTable({ h, at }: { h: number; at: Lower }) {
  const top = at.line - 8;
  const edge = tableEdge(top);
  return (
    <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
      <path d={`${edge}V${h + 60}H-30z`} fill={NIGHT.woodDark} />
      <ellipse cx="195" cy={at.who + at.whoHigh * 0.55} rx="236" ry={(h - top) * 0.47} fill={NIGHT.wood} />
      <ellipse cx="195" cy={at.who + at.whoHigh * 0.5} rx="180" ry={(h - top) * 0.33} fill="#472b3a" />
      <path d={edge} fill="none" stroke={INK} strokeWidth="9" />
      <path d={edge} fill="none" stroke={NIGHT.brassDark} strokeWidth="3.5" />
    </svg>
  );
}

/** The light over my table goes out, whatever lies on it. */
export function TableDark({ h, at, dark }: { h: number; at: Lower; dark: number }) {
  return (
    <svg className="just-do-paint just-do-dark" viewBox={`0 0 ${WIDE} ${h}`} style={{ opacity: dark }} aria-hidden>
      <path d={`${tableEdge(at.line - 8)}V${h + 60}H-30z`} fill="#050b10" />
    </svg>
  );
}
