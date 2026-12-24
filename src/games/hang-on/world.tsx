"use client";

/** The lake, the boats and their captain. */

import { useRef, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { easeInOut, ramp, useFrames } from "@/party";
import { showTimes } from "./engine";
import type { View } from "./rules";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** How far the shore has rolled by, in backdrop units, `t` seconds into the show. */
function travelled(t: number, go: number, end: number): number {
  const on = ramp(t, go, go + 0.9);
  const off = ramp(t, end - 1.6, end);
  return Math.max(0, t - go - 0.45) * 420 * easeInOut(on) * (1 - off * 0.35);
}

const PINES = Array.from({ length: 26 }, (_, i) => ({ x: i * 62 + ((i * 37) % 29), h: 46 + ((i * 53) % 44) }));
const SPARKLES = Array.from({ length: 34 }, (_, i) => ({ x: (i * 211) % 1600, y: 508 + ((i * 67) % 270), w: 34 + ((i * 29) % 70) }));

function Shore() {
  return (
    <g>
      <path d="M0 470V392q120 -52 250 -22t260 -30q150 -70 310 -8t290 26q130 -46 250 20t240 14V470z" fill="#4a3c86" />
    </g>
  );
}

function Trees() {
  return (
    <g fill="#1f4a5c">
      <rect y="462" width="1610" height="16" />
      {PINES.map((p) => (
        <path key={p.x} d={`M${p.x} 466l22 -${p.h * 0.5}h-9l18 -${p.h * 0.34}h-7l17 -${p.h * 0.4}l17 ${p.h * 0.4}h-7l18 ${p.h * 0.34}h-9l22 ${p.h * 0.5}z`} />
      ))}
    </g>
  );
}

/** Late sun on a quiet lake. The hub's title and players sit on top, so the top and the bottom stay dark. */
export function Lake({ view, table }: TvProps<View>) {
  const far = useRef<SVGGElement>(null);
  const near = useRef<SVGGElement>(null);
  const water = useRef<SVGGElement>(null);
  const times = view.phase === "show" && view.show ? showTimes(view.show.result.order.length) : null;
  useFrames(
    table,
    (t) => {
      const x = times ? travelled(t, times.go, times.end) : 0;
      far.current?.setAttribute("transform", `translate(${-(x * 0.16) % 1600} 0)`);
      near.current?.setAttribute("transform", `translate(${-(x * 0.42) % 1612} 0)`);
      water.current?.setAttribute("transform", `translate(${-(x * 1.5) % 1600} 0)`);
    },
    times !== null && !table.calm,
  );
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="size-full">
      <defs>
        <linearGradient id="hang-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1547" />
          <stop offset="0.55" stopColor="#6d4b97" />
          <stop offset="1" stopColor="#ffad7d" />
        </linearGradient>
        <linearGradient id="hang-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f93ad" />
          <stop offset="0.35" stopColor="#1f6f93" />
          <stop offset="1" stopColor="#0c2547" />
        </linearGradient>
      </defs>
      <rect width="1600" height="480" fill="url(#hang-sky)" />
      <circle cx="560" cy="440" r="66" fill="#ffe2a8" />
      <g ref={far}>
        <Shore />
        <g transform="translate(1600 0)">
          <Shore />
        </g>
      </g>
      <g ref={near}>
        <Trees />
        <g transform="translate(1612 0)">
          <Trees />
        </g>
      </g>
      <rect y="474" width="1600" height="426" fill="url(#hang-water)" />
      <g ref={water} fill="#bfeaf0" opacity="0.28">
        {[0, 1600].map((dx) => SPARKLES.map((s) => <rect key={`${dx}:${s.x}:${s.y}`} x={s.x + dx} y={s.y} width={s.w * (0.5 + (s.y - 480) / 380)} height={3 + (s.y - 480) / 110} rx="3" />))}
      </g>
    </svg>
  );
}

/** The captain. Takes the job seriously. */
export function Duck({ mood = "steady" }: { mood?: "steady" | "count" | "alone" }) {
  return (
    <g>
      <path d="M-34 6c-6 -40 14 -58 38 -58s34 16 32 34c-2 14 -2 16 2 30z" fill="#fff6dd" {...ink} />
      <circle cx="4" cy="-58" r="25" fill="#fff6dd" {...ink} />
      <path d={mood === "count" ? "M25 -62q26 -8 34 2q-14 6 -34 6zM25 -54q22 2 28 8q-16 6 -30 0z" : "M25 -60q28 -6 34 3q-12 8 -35 5z"} fill="#ff9a3d" {...ink} />
      {mood === "alone" ? (
        <circle cx="12" cy="-64" r="5.5" fill={INK} />
      ) : (
        <path d="M5 -66q7 -7 14 0" fill="none" {...ink} />
      )}
      {/* The hat is a size too big. */}
      <path d="M-25 -76q28 -12 56 0l6 -16q-34 -18 -68 0z" fill="#fff" {...ink} />
      <path d="M-24 -76q27 -12 54 0l-1 8q-26 -10 -52 0z" fill="#22356b" {...ink} strokeWidth={4} />
      <circle cx="3" cy="-90" r="5" fill="#ffcc3d" {...ink} strokeWidth={3.5} />
    </g>
  );
}

const PAINT = { boat: { hull: "#f4553f", stripe: "#fff1d6" }, boat2: { hull: "#3f7bf4", stripe: "#fff1d6" } } as const;

/** 300 x 170 units, waterline at y = 0, stern (where the rope is tied) at x = 0. */
export function Boat({ which, duck, ref }: { which: "boat" | "boat2"; duck?: "steady" | "count" | "alone"; ref?: Ref<SVGGElement> }) {
  const c = PAINT[which];
  return (
    <g ref={ref}>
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

/** What is on the water ahead. Its foot stands at (0, 0). */
export function Bridge() {
  return (
    <g>
      <path d="M-120 0V-210q0 -16 16 -16H104q16 0 16 16V0H70V-120q0 -44 -70 -44t-70 44V0z" fill="#8a7f9d" {...ink} />
      <path d="M-120 -196H120M-96 -150h18M-100 -104h20M-98 -56h22M80 -132h18M82 -84h20M80 -38h20M-20 -180h36" stroke={INK} strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

export function Ramp() {
  return (
    <g>
      <path d="M-90 0L90 -92V0z" fill="#f2b44b" {...ink} />
      <path d="M-60 -2L-34 -28M-14 -2L22 -46M34 -2L76 -72" stroke={INK} strokeWidth="5" strokeLinecap="round" opacity="0.4" />
      <path d="M90 -92V0" {...ink} />
    </g>
  );
}

/** A small painted sign, for the TV's corner and for phones. */
export function SignBoard({ sign, className }: { sign: "bridge" | "ramp"; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <path d="M60 4L116 60L60 116L4 60z" fill="#ffcc3d" {...ink} />
      <g transform={sign === "bridge" ? "translate(60 84) scale(0.24)" : "translate(60 78) scale(0.34)"}>{sign === "bridge" ? <Bridge /> : <Ramp />}</g>
    </svg>
  );
}
