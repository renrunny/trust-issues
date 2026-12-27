"use client";

/** The same lake, boats and captain as on the TV, seen from behind the boat and painted for a phone held upright. */

import type { ReactNode, Ref } from "react";
import { INK } from "@/components/cast/ink";
import { DECK, SLOPE, WAVE, WIDE, type Shore } from "./pocket-stage";
import { PAINT, PINES } from "./world";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The colours above and below the painting: behind the hub's bar, and under the edge of the phone. */
export const SKY = "linear-gradient(#1b1547 50%, #0c2547 50%)";

/* ------------------------------------------------------------------ */
/* The lake                                                            */
/* ------------------------------------------------------------------ */

const STROKES = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 211) % 430) - 20, far: ((i * 67) % 100) / 100, w: 14 + ((i * 29) % 30) }));

/** Late sun on a quiet lake. The words stand in the dark part of the sky. `under`: we are on our way, and the water goes by. */
export function Evening({ shore, under }: { shore: Shore; under?: boolean }) {
  const { horizon: h, tall } = shore;
  return (
    <svg className="party-paint absolute inset-0 size-full" viewBox={`0 0 ${WIDE} ${tall}`} aria-hidden>
      <defs>
        <linearGradient id="hang-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1547" />
          <stop offset="0.62" stopColor="#5a4089" />
          <stop offset="0.8" stopColor="#8a5b94" />
          <stop offset="1" stopColor="#ffad7d" />
        </linearGradient>
        <linearGradient id="hang-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f93ad" />
          <stop offset="0.35" stopColor="#1f6f93" />
          <stop offset="1" stopColor="#0c2547" />
        </linearGradient>
      </defs>
      <rect x="0" y="-60" width={WIDE} height={h + 62} fill="url(#hang-dusk)" />
      <circle cx="318" cy={h - 20} r="23" fill="#ffe2a8" />
      <path d={`M0 ${h + 2}V${h - 26}q38 -17 78 -7t82 -10q46 -20 96 -3t90 8q26 -9 44 -4V${h + 2}z`} fill="#4a3c86" />
      <g fill="#1f4a5c">
        <rect x="0" y={h - 4} width={WIDE} height="7" />
        {PINES.slice(0, 17).map((p) => (
          <path key={p.x} d={`M${p.x * 0.5 - 10} ${h - 2}l9 -${p.h * 0.25}h-3.5l7 -${p.h * 0.17}h-3l7 -${p.h * 0.2}l7 ${p.h * 0.2}h-3l7 ${p.h * 0.17}h-3.5l9 ${p.h * 0.25}z`} />
        ))}
      </g>
      <rect x="0" y={h} width={WIDE} height={tall - h + 40} fill="url(#hang-deep)" />
      <g fill="#bfeaf0" opacity="0.28">
        {(under ? STROKES.filter((s) => s.far < 0.12) : STROKES).map((s, i) => (
          <rect key={i} x={s.x} y={h + 8 + s.far * (tall - h - 20)} width={s.w * (0.5 + 1.3 * s.far)} height={1.8 + 3 * s.far} rx="2" />
        ))}
      </g>
    </svg>
  );
}

/** What the boat leaves behind: foam in two lines that open towards us. `half`: how far they are apart at the bottom of the phone. */
export function Wake({ x, half, shore }: { x: number; half: number; shore: Shore }) {
  const { far, tall } = shore;
  const low = tall + 10;
  const line = (side: 1 | -1) => {
    const at = (u: number, extra: number) => `${(x + side * (17 + (half - 17) * u ** 1.5 + extra)).toFixed(1)} ${(far + (low - far) * u).toFixed(1)}`;
    const steps = Array.from({ length: 9 }, (_, i) => i / 8);
    // Wavy on the outside, where it breaks.
    return `M${steps.map((u) => at(u, -2 - 9 * u)).join("L")}L${[...steps].reverse().map((u, i) => at(u, 2 + 9 * u + (i % 2 ? 7 * u : 0))).join("L")}z`;
  };
  return <path d={`${line(1)}${line(-1)}`} fill="#d9f7fb" opacity="0.42" stroke="#d9f7fb" strokeWidth="5" strokeLinejoin="round" />;
}

/* ------------------------------------------------------------------ */
/* Boats                                                               */
/* ------------------------------------------------------------------ */

export type SternMood = "wait" | "count" | "look" | "alone" | "drive";

/** The captain from the front, waiting for everybody, or from behind, on his way. */
function Captain({ mood }: { mood: SternMood }) {
  const drives = mood === "drive";
  return (
    <g>
      <path d="M-40 24c-6 -52 10 -72 40 -72s46 20 40 72z" fill="#fff6dd" {...ink} />
      <circle cy="-60" r="28" fill="#fff6dd" {...ink} />
      {!drives && (
        <>
          {mood === "wait" || mood === "count" ? (
            <path d="M-19 -62q7 -8 14 0M5 -62q7 -8 14 0" fill="none" {...ink} />
          ) : (
            <g fill={INK}>
              <circle cx="-12" cy="-63" r={mood === "alone" ? 7 : 6} />
              <circle cx="12" cy="-63" r={mood === "alone" ? 7 : 6} />
            </g>
          )}
          {mood === "count" || mood === "alone" ? <path d="M-15 -52q15 -9 30 0q-1 20 -15 20t-15 -20z" fill="#7a1030" {...ink} strokeWidth={4.5} /> : null}
          <path d={mood === "count" || mood === "alone" ? "M-18 -48q0 -12 18 -13q18 1 18 13q-18 -8 -36 0z" : "M-19 -46q2 -13 19 -13t19 13q-4 9 -19 9t-19 -9z"} fill="#ff9a3d" {...ink} strokeWidth={4.5} />
        </>
      )}
      {/* The hat is a size too big. */}
      <path d="M-30 -79q30 -12 60 0l7 -18q-37 -19 -74 0z" fill="#fff" {...ink} />
      <path d="M-29 -79q29 -12 58 0l-1 9q-28 -11 -56 0z" fill="#22356b" {...ink} strokeWidth={4} />
      {!drives && <circle cy="-95" r="6" fill="#ffcc3d" {...ink} strokeWidth={3.5} />}
    </g>
  );
}

/** A boat from behind, 210 units wide, waterline at y = 0. `plate`: what is painted to the left and the right of the engine. */
export function Stern({ which, mood, plate }: { which: "boat" | "boat2"; mood: SternMood; plate?: readonly [string, string] }) {
  const { hull, stripe } = PAINT[which];
  const letters = { fill: INK, fontSize: 21, fontWeight: 800, textAnchor: "middle", style: { fontFamily: "var(--ff-display), var(--ff-body), sans-serif", letterSpacing: "-0.01em" } } as const;
  return (
    <g>
      <path d="M-70 -46L-58 -86H58L70 -46z" fill="#bfeaf5" opacity="0.9" {...ink} />
      <g transform="translate(0 -40)">
        <Captain mood={mood} />
      </g>
      <path d="M-98 -56H98q8 0 7 8L95 -8q-3 14 -18 14H-77q-15 0 -18 -14L-105 -48q-1 -8 7 -8z" fill={hull} {...ink} />
      <path d="M-103 -41H103L97 -14H-97z" fill={stripe} />
      <path d="M-98 -56H98q8 0 7 8L95 -8q-3 14 -18 14H-77q-15 0 -18 -14L-105 -48q-1 -8 7 -8z" fill="none" {...ink} />
      {plate && (
        <g {...letters}>
          <text x="-59" y="-20">
            {plate[0]}
          </text>
          <text x="59" y="-20">
            {plate[1]}
          </text>
        </g>
      )}
      <path d="M-10 -26h20l-3 38h-14z" fill="#39405f" {...ink} />
      <path d="M-19 -66q0 -8 8 -8h22q8 0 8 8l-3 42h-32z" fill="#39405f" {...ink} />
      <path d="M-19 -66q0 -8 8 -8h22q8 0 8 8l-1 12h-36z" fill="#5b6388" {...ink} />
    </g>
  );
}

/** The near side of the boat from the TV (Boat in world.tsx), for in front of people who stand in it. */
export function Hull() {
  const { hull, stripe } = PAINT.boat;
  const side = "M6 -62H170q70 2 132 30q-26 40 -84 44H26q-16 0 -18 -22z";
  return (
    <g>
      <path d={side} fill={hull} {...ink} />
      <path d="M8 -38H286q-8 9 -18 16H10z" fill={stripe} />
      <path d={side} fill="none" {...ink} />
      <path d="M30 -52h92" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/** Foam on both sides of whatever is pulled through the water, around its feet at (0, 0). `wide` is half of it. */
export function Foam({ wide }: { wide: number }) {
  const w = wide;
  return <path d={`M${-w * 0.2} ${w * 0.1}Q${-w * 0.7} ${-w * 0.42} ${-w * 1.18} ${-w * 0.2}Q${-w * 1.02} ${w * 0.02} ${-w * 1.3} ${w * 0.16}Q${-w * 0.8} ${w * 0.46} 0 ${w * 0.4}Q${w * 0.8} ${w * 0.46} ${w * 1.3} ${w * 0.16}Q${w * 1.02} ${w * 0.02} ${w * 1.18} ${-w * 0.2}Q${w * 0.7} ${-w * 0.42} ${w * 0.2} ${w * 0.1}z`} fill="#e9fbff" />;
}

/** What everybody stands on, in figure units: a board, with their feet on it. */
export function Plank() {
  return (
    <g>
      <path d="M36 221q64 -9 128 0q9 1 6 9q-3 8 -14 8H44q-11 0 -14 -8q-3 -8 6 -9z" fill="#ffcc3d" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* What is on the water ahead                                          */
/* ------------------------------------------------------------------ */

/** Drawn this large, and only ever made smaller: then it stays sharp. */
export const DRAWN = 190;

/** The low bridge, from the front. Its foot is at (0, 0) and it is made for skiers of DRAWN. */
export function Deck() {
  const s = DRAWN;
  const [low, top, half] = [-DECK.from * s, -DECK.to * s, 2.75 * s];
  const pier = (x: number) => (
    <g key={x}>
      <ellipse cx={x} cy="2" rx="62" ry="12" fill="#d9f7fb" opacity="0.5" />
      <path d={`M${x - 34} 4L${x - 28} ${low - 6}H${x + 28}L${x + 34} 4z`} fill="#6b6186" {...ink} strokeWidth={8} />
      <path d={`M${x - 14} ${low * 0.74}h22M${x - 4} ${low * 0.5}h22M${x - 18} ${low * 0.26}h20`} stroke={INK} strokeOpacity="0.35" strokeWidth="8" strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      {[-1.62 * s, 1.62 * s].map(pier)}
      <path d={`M${-half} ${top + 4}V${top - 34}M${-half * 0.66} ${top}V${top - 34}M${-half * 0.33} ${top}V${top - 34}M0 ${top}V${top - 34}M${half * 0.33} ${top}V${top - 34}M${half * 0.66} ${top}V${top - 34}M${half} ${top + 4}V${top - 34}M${-half} ${top - 34}H${half}`} fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <rect x={-half} y={top} width={2 * half} height={low - top} rx="10" fill="#a79bb8" />
      <rect x={-half + 4} y={low - 24} width={2 * half - 8} height="20" fill="#85799c" />
      <path d={`M${-half * 0.8} ${top + 26}h70M${-half * 0.5} ${top + 48}h54M${-half * 0.2} ${top + 22}h60M${half * 0.22} ${top + 44}h74M${half * 0.55} ${top + 24}h48M${half * 0.8} ${top + 48}h50`} stroke={INK} strokeOpacity="0.35" strokeWidth="8" strokeLinecap="round" />
      <rect x={-half} y={top} width={2 * half} height={low - top} rx="10" fill="none" {...ink} strokeWidth={9} />
    </g>
  );
}

/** A ramp from behind: the low edge is towards us. `half` is half of its width, as a part of a skier's. */
export function Slope({ half }: { half: number }) {
  const [w, h] = [half * DRAWN, SLOPE * DRAWN];
  const [t, d] = [w * 0.8, h * 0.34];
  return (
    <g>
      <ellipse cy={d} rx={w * 1.12} ry="16" fill="#d9f7fb" opacity="0.5" />
      <path d={`M${-w} ${d}L${-t} ${-h}H${t}L${w} ${d}z`} fill="#f2b44b" {...ink} strokeWidth={9} />
      <path d={`M${-w * 0.93} ${d - (h + d) * 0.3}H${w * 0.93}M${-w * 0.87} ${d - (h + d) * 0.64}H${w * 0.87}`} stroke={INK} strokeWidth="7" strokeLinecap="round" opacity="0.35" />
      <path d={`M${-w * 0.24} ${d * 0.2}L0 ${-h * 0.42}L${w * 0.24} ${d * 0.2}`} fill="none" stroke="#fff1d6" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Waves                                                               */
/* ------------------------------------------------------------------ */

/** One row of rolling foam from edge to edge: lobes that hang down from y = 0, each so wide and so deep. */
const lobes = (list: readonly (readonly [number, number])[]) => list.map(([w, h]) => `q${w * 0.04} ${h * 1.35} ${w / 2} ${h * 1.35}t${w / 2} ${-h * 1.35}`).join("");
const FOAM = lobes([[58, 26], [44, 18], [70, 34], [50, 22], [40, 15], [66, 31], [48, 20], [60, 27]]);
const DEEP = lobes([[40, 14], [62, 22], [48, 13], [72, 24], [46, 14], [58, 20], [44, 13], [70, 22]]);

/** The wash of the boat from edge to edge of the phone, on its way from the horizon over our heads. Whatever changes, changes behind it. Moved by its `ref`, or in two halves by itself. */
export function Surge({ ref, half }: { ref?: Ref<HTMLDivElement>; half?: "in" | "out" }) {
  return (
    <div ref={ref} className="hang-surge" data-half={half} style={{ height: `${WAVE / 16}rem` }} aria-hidden>
      {(["front", "back"] as const).map((side) => (
        <svg key={side} viewBox="0 0 390 70" data-side={side}>
          <path d={`M-22 -6V22${FOAM}V-6z`} fill="#e4f7fa" {...ink} strokeWidth={6} />
          <path d={`M-22 -9V4${DEEP}V-9z`} fill="#3a97b1" />
        </svg>
      ))}
    </div>
  );
}

/** The little one, for whoever is still standing there. As wide as the phone, crest at y = 0. */
export function Wash(): ReactNode {
  return (
    <g>
      <path d="M-240 6Q-190 -30 -150 -8Q-120 -34 -76 -12Q-40 -38 4 -12Q44 -36 84 -10Q126 -36 160 -8Q200 -30 240 6Q180 34 120 22Q60 38 0 24Q-60 38 -120 22Q-180 34 -240 6z" fill="#e4f7fa" {...ink} />
      <path d="M-170 10Q-110 22 -60 10M20 12Q70 22 130 8" fill="none" stroke="#3a97b1" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}
