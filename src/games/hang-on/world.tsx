"use client";

/** The lake, the boats and their captain. */

import { useRef, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place, useFrames } from "@/party";
import { ABOARD, showTimes, winners, type Sign } from "./engine";
import type { View } from "./rules";
import { move, put, useScene } from "./scene";
import { BRIDGE, RAMP, SPEED } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* The lake                                                            */
/* ------------------------------------------------------------------ */

/** A strip of scenery repeats after this many scene units. */
const REPEAT = 1280;

export const PINES = Array.from({ length: 26 }, (_, i) => ({ x: i * 49.6 + ((i * 37) % 29) * 0.8, h: 37 + ((i * 53) % 44) * 0.8 }));
const STROKES = Array.from({ length: 34 }, (_, i) => ({ x: ((i * 211) % 1600) * 0.8, y: 331 + ((i * 67) % 270) * 0.8, w: 27 + ((i * 29) % 70) * 0.8 }));

/** A layer of scenery that goes by: the same strip four times, painted once and then only slid along. */
function Strip({ ref, opacity, children }: { ref: Ref<SVGSVGElement>; opacity?: number; children: React.ReactNode }) {
  return (
    <Paint moves ref={ref} style={{ opacity }}>
      {[-1, 0, 1, 2].map((k) => (
        <g key={k} transform={`translate(${k * REPEAT} 0)`}>
          {children}
        </g>
      ))}
    </Paint>
  );
}

/** Late sun on a quiet lake. The hub's title and players sit on top, so the top and the bottom stay dark. */
export function Lake(props: TvProps<View>) {
  const { view, table } = useScene(props.view, props.table);
  const hills = useRef<SVGSVGElement>(null);
  const pines = useRef<SVGSVGElement>(null);
  const water = useRef<SVGSVGElement>(null);
  const cut = view.phase === "show" && view.show ? showTimes(view.show.result, view.sign).cut : null;
  const first = winners(view.scores).length;
  const lap = view.phase === "over" && view.boats === 1 && first > 0 && first <= ABOARD;
  useFrames(table, (t) => {
    const riding = table.calm ? 0 : lap ? performance.now() / 1000 : cut === null ? 0 : Math.max(0, t - cut);
    // The strokes on the water keep up with the bridge.
    for (const [el, k] of [[hills, 0.07], [pines, 0.2], [water, 1]] as const) put(el.current, "transform", move(-((riding * SPEED * k) % REPEAT), 0));
  });
  return (
    <Place sky="#1b1547" ground="#0c2547">
      <Paint>
        <defs>
          <linearGradient id="hang-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1b1547" />
            <stop offset="0.55" stopColor="#6d4b97" />
            <stop offset="1" stopColor="#ffad7d" />
          </linearGradient>
        </defs>
        <rect x="-700" y="-76" width="2600" height="385" fill="url(#hang-sky)" />
        <circle cx="416" cy="277" r="53" fill="#ffe2a8" />
      </Paint>
      <Strip ref={hills}>
        <path d="M0 310V238q96 -42 200 -17t208 -24q120 -56 248 -7t232 21q104 -36 200 16t192 11h3V310z" fill="#4a3c86" />
      </Strip>
      <Strip ref={pines}>
        <g fill="#1f4a5c">
          <rect y="294" width={REPEAT + 3} height="15" />
          {PINES.map((p) => (
            <path key={p.x} d={`M${p.x} 298l18 -${p.h * 0.5}h-7l14 -${p.h * 0.34}h-6l14 -${p.h * 0.4}l14 ${p.h * 0.4}h-6l14 ${p.h * 0.34}h-7l18 ${p.h * 0.5}z`} />
          ))}
        </g>
      </Strip>
      <Paint>
        <defs>
          <linearGradient id="hang-water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3f93ad" />
            <stop offset="0.35" stopColor="#1f6f93" />
            <stop offset="1" stopColor="#0c2547" />
          </linearGradient>
        </defs>
        <rect x="-700" y="304" width="2600" height="341" fill="url(#hang-water)" />
        <rect x="-700" y="644" width="2600" height="300" fill="#0c2547" />
      </Paint>
      <Strip ref={water} opacity={0.28}>
        {STROKES.map((s) => (
          <rect key={`${s.x}:${s.y}`} x={s.x} y={s.y} width={s.w * (0.5 + (s.y - 309) / 304)} height={2.4 + (s.y - 309) / 110} rx="2.4" fill="#bfeaf0" />
        ))}
      </Strip>
    </Place>
  );
}

/**
 * The wash of the boat, from edge to edge of the TV. Whatever changes, changes
 * behind it. Moved by its `ref`, or in two halves by itself: "in" ends with the
 * TV under water, and stays there until the new picture is up and "out" begins.
 */
export function Wave({ ref, half }: { ref?: Ref<HTMLDivElement>; half?: "in" | "out" }) {
  const crest = "Q20 20 54 74Q-4 112 34 176Q-6 236 46 282Q4 338 40 398Q-8 452 36 512Q0 574 50 626Q-4 684 30 744Q0 806 48 856Q12 910 60 970";
  return (
    <div ref={ref} className="hang-wave" data-half={half} aria-hidden>
      {["front", "back"].map((side) => (
        <svg key={side} viewBox="0 0 160 960" preserveAspectRatio="none" data-side={side}>
          <path d={`M170 -10H70${crest}H170z`} fill="#e4f7fa" />
          <path d={`M70 -10${crest}`} fill="none" stroke={INK} strokeWidth="9" />
          <path d="M170 -10H112Q86 42 108 100Q128 160 102 220Q82 282 108 340Q128 402 100 460Q80 526 106 590Q126 652 100 710Q82 772 108 830Q126 902 104 970H170z" fill="#3a97b1" />
        </svg>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Boats                                                               */
/* ------------------------------------------------------------------ */

export type DuckMood = "steady" | "count" | "alone" | "back";

/** The captain. Takes the job seriously. */
function Duck({ mood = "steady" }: { mood?: DuckMood }) {
  return (
    <g>
      <path d="M-34 6c-6 -40 14 -58 38 -58s34 16 32 34c-2 14 -2 16 2 30z" fill="#fff6dd" {...ink} />
      {/* Looks over his shoulder at what he has on the rope. */}
      <g transform={mood === "back" ? "translate(8 0) scale(-1 1)" : undefined}>
        <circle cx="4" cy="-58" r="25" fill="#fff6dd" {...ink} />
        <path d={mood === "count" ? "M25 -62q26 -8 34 2q-14 6 -34 6zM25 -54q22 2 28 8q-16 6 -30 0z" : "M25 -60q28 -6 34 3q-12 8 -35 5z"} fill="#ff9a3d" {...ink} />
        {mood === "alone" || mood === "back" ? <circle cx="12" cy="-64" r="5.5" fill={INK} /> : <path d="M5 -66q7 -7 14 0" fill="none" {...ink} />}
        {/* The hat is a size too big. */}
        <path d="M-25 -76q28 -12 56 0l6 -16q-34 -18 -68 0z" fill="#fff" {...ink} />
        <path d="M-24 -76q27 -12 54 0l-1 8q-26 -10 -52 0z" fill="#22356b" {...ink} strokeWidth={4} />
        <circle cx="3" cy="-90" r="5" fill="#ffcc3d" {...ink} strokeWidth={3.5} />
      </g>
    </g>
  );
}

export const PAINT = { boat: { hull: "#f4553f", stripe: "#fff1d6" }, boat2: { hull: "#3f7bf4", stripe: "#fff1d6" } } as const;

/** 300 x 170 units, waterline at y = 0, stern (where the rope is tied) at x = 0. */
export function Boat({ which, duck }: { which: "boat" | "boat2"; duck?: DuckMood }) {
  const c = PAINT[which];
  return (
    <g>
      <path d="M170 -58l34 -44h16l-22 48z" fill="#bfeaf5" opacity="0.9" {...ink} />
      <g transform="translate(110 -58)">
        <Duck mood={duck} />
      </g>
      {/* Engine */}
      <path d="M-22 -58h34v26l-8 34h-14l-4 -30h-8z" fill="#39405f" {...ink} />
      <path d="M-22 -58h34v12h-34z" fill="#5b6388" {...ink} />
      {/* Hull */}
      <path d="M6 -62H170q70 2 132 30q-26 40 -84 44H26q-16 0 -18 -22z" fill={c.hull} {...ink} />
      <path d="M8 -38H286q-8 9 -18 16H10z" fill={c.stripe} />
      <path d="M6 -62H170q70 2 132 30q-26 40 -84 44H26q-16 0 -18 -22z" fill="none" {...ink} />
      <path d="M30 -52h92" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* What is on the water ahead                                          */
/* ------------------------------------------------------------------ */

/** The bridge from its end: a pier, which everybody passes in front of. `size` is a skier's width. */
export function Pier({ size }: { size: number }) {
  const w = BRIDGE.pier * size;
  return (
    <g>
      <ellipse rx={w * 0.85} ry={size * 0.07} fill="#d9f7fb" opacity="0.5" />
      <path d={`M${-w / 2} 4V${-BRIDGE.from * size - 8}H${w / 2}V4z`} fill="#6b6186" {...ink} />
      <path d={`M${-w * 0.28} ${-size * 0.9}h${w * 0.3}M${w * 0.02} ${-size * 0.62}h${w * 0.26}M${-w * 0.3} ${-size * 0.32}h${w * 0.28}`} stroke={INK} strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

/** And the road on top of it, which not everybody passes under. */
export function Slab({ size }: { size: number }) {
  const w = BRIDGE.wide * size;
  const top = -BRIDGE.to * size;
  const high = (BRIDGE.to - BRIDGE.from) * size;
  return (
    <g>
      <rect x={-w / 2} y={top} width={w} height={high} rx="7" fill="#a79bb8" {...ink} />
      <path d={`M${-w / 2 + 3} ${top + high * 0.72}H${w / 2 - 3}V${top + high - 5}q0 3 -4 3H${-w / 2 + 7}q-4 0 -4 -3z`} fill="#85799c" />
      <path d={`M${-w * 0.36} ${top + high * 0.28}h${w * 0.22}M${w * 0.06} ${top + high * 0.42}h${w * 0.28}`} stroke={INK} strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
      <rect x={-w / 2} y={top} width={w} height={high} rx="7" fill="none" {...ink} />
    </g>
  );
}

export function Ramp({ size }: { size: number }) {
  const w = (RAMP.wide * size) / 2;
  const h = RAMP.high * size;
  return (
    <g>
      <path d={`M${-w} 4L${w} ${-h}V4z`} fill="#f2b44b" {...ink} />
      <path d={`M${-w * 0.35} 0V${-h * 0.3}M${w * 0.12} 0V${-h * 0.54}M${w * 0.58} 0V${-h * 0.77}`} stroke={INK} strokeWidth="5" strokeLinecap="round" opacity="0.4" />
    </g>
  );
}

/** A road sign, for the TV's corner and for phones. */
export function SignBoard({ sign, className }: { sign: NonNullable<Sign>; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <path d="M60 4L116 60L60 116L4 60z" fill="#ffcc3d" {...ink} />
      {sign === "bridge" ? (
        <path d="M30 86V52q0 -8 8 -8H82q8 0 8 8V86H76V70q0 -12 -16 -12t-16 12V86z" fill={INK} />
      ) : (
        <g stroke={INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M26 84H86V56z" fill={INK} />
          <path d="M34 60Q46 34 76 36M66 26l11 10l-10 10" fill="none" />
        </g>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* People in the water                                                 */
/* ------------------------------------------------------------------ */

/** For whoever didn't grab anything: they brought their own. The near half of a rubber ring, clear of the face and of the water. */
export function Ring({ y }: { y: number }) {
  const d = `M22 ${y}a78 17 0 0 0 156 0`;
  return (
    <g fill="none">
      <path d={d} stroke={INK} strokeWidth="32" strokeLinecap="round" />
      <path d={d} stroke="#ff7b8f" strokeWidth="22" strokeLinecap="round" />
      <path d={d} stroke="#fff1d6" strokeWidth="22" strokeDasharray="20 27" strokeDashoffset="-12" />
    </g>
  );
}
