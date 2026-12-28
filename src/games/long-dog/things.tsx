"use client";

/**
 * What comes his way. Everything is drawn as it is met: (0, 0) is the middle
 * of its lower edge, on the ground or where it hangs. What lies on the ground
 * is low enough to pass under his belly, and what hangs is as high as a
 * rider's nose.
 */

import { memo, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { What } from "./engine";

const ink = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const fine = { ...ink, strokeWidth: 3, fill: "none" } as const;

/* ------------------------------------------------------------------ */
/* Along the bar                                                       */
/* ------------------------------------------------------------------ */

const Nut = ({ x, y, turn, k = 1 }: { x: number; y: number; turn: number; k?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
    <path d="M-20 0C-21 -12 -8 -14 -1 -8C6 -13 21 -12 21 0C21 12 6 12 0 7C-7 13 -20 11 -20 0Z" fill="#e8bd78" {...ink} />
    <path d="M-12 -4l3 8M-5 -5l1 5M8 -5l3 9M15 -4l1 5" {...fine} stroke="#a8743a" strokeWidth="2.6" />
  </g>
);
const Peanuts = (
  <g>
    <Nut x={-30} y={-11} turn={-14} />
    <Nut x={32} y={-11} turn={12} />
    <Nut x={2} y={-29} turn={-24} k={0.94} />
    <Nut x={3} y={-9} turn={6} />
    <path d="M-52 0q-4 -9 5 -10M55 1q6 -6 1 -12" {...fine} stroke="#e8bd78" strokeWidth="4" />
  </g>
);

const Coaster = ({ x, y, turn, fill }: { x: number; y: number; turn: number; fill: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path d="M-34 0C-34 -8 34 -8 34 0V7C34 15 -34 15 -34 7Z" fill="#b98f5c" {...ink} />
    <ellipse rx="34" ry="8" fill={fill} {...ink} />
    <ellipse rx="17" ry="3.8" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="2.6" />
  </g>
);
const Coasters = (
  <g>
    <Coaster x={-8} y={-10} turn={0} fill="#f6e4c0" />
    <Coaster x={5} y={-20} turn={-3} fill="#e8505c" />
    <Coaster x={-4} y={-30} turn={2} fill="#f6e4c0" />
    <g transform="translate(46 -22) rotate(64)">
      <ellipse rx="26" ry="8" fill="#4d9fc4" {...ink} />
      <ellipse rx="13" ry="3.6" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="2.6" />
    </g>
  </g>
);

/** It has come from our side of the bar and is listening to somebody. */
const Elbow = (
  <g>
    <path d="M-46 104C-46 60 -56 6 -30 -30C-14 -52 18 -50 28 -26C40 6 30 60 34 104Z" fill="#3f8f8a" {...ink} />
    <path d="M-47 74C-20 82 10 82 34 74M-49 36C-22 44 8 44 33 36M-43 0C-20 8 12 8 33 -2M-14 -44C-24 0 -22 60 -20 104M10 -44C14 0 12 60 12 104" fill="none" stroke="#2c6a6b" strokeWidth="5" strokeLinecap="round" />
    <path d="M-24 -29C-14 -44 10 -43 18 -27C10 -14 -16 -14 -24 -29Z" fill="#d9a066" {...ink} strokeWidth="3.4" />
    <path d="M-16 -28h4M-4 -31h5M8 -28h4" {...fine} strokeWidth="2.6" />
  </g>
);

const GLASS = "#cfe7ea";
/** A long arm and a round tray. Whoever belongs to it is looking the other way. */
const Tray = (
  <g>
    <path d="M60 -20C74 -60 78 -130 70 -260H124C124 -150 116 -60 88 -6Z" fill="#fff6e4" {...ink} />
    <path d="M69 -48C78 -44 92 -40 101 -40" {...fine} />
    <path d="M44 -10C44 -24 58 -30 72 -26C90 -22 92 -4 82 2C70 8 46 6 44 -10Z" fill="#eeb58d" {...ink} />
    <path d="M-34 -14V-54H-6V-14z" fill={GLASS} {...ink} />
    <path d="M-32 -40H-8V-16H-32z" fill="#e8a33c" />
    <path d="M-34 -14V-54H-6V-14z" fill="none" {...ink} />
    <path d="M6 -14L2 -66H34L30 -14z" fill={GLASS} {...ink} />
    <path d="M5 -44H31L29 -16H7z" fill="#e8505c" />
    <path d="M6 -14L2 -66H34L30 -14zM22 -66L34 -92" fill="none" {...ink} />
    <path d="M-66 -16C-30 -10 30 -10 66 -16L58 -2C24 3 -24 3 -58 -2Z" fill="#c9d3dc" {...ink} />
    <path d="M56 -12C66 -18 76 -14 76 -6" {...fine} />
  </g>
);

/** Low, because of the mood. */
const Lamp = (
  <g>
    <path d="M0 -70V-330" stroke={INK} strokeWidth="5" />
    <path d="M-12 -62h24l-3 -18h-18z" fill="#8a5a2b" {...ink} />
    <path d="M-66 -10C-62 -46 -34 -66 0 -66S62 -46 66 -10Z" fill="#2f7a5c" {...ink} />
    <path d="M-48 -22C-44 -40 -28 -52 -12 -55" fill="none" stroke="#7fc79f" strokeWidth="5" strokeLinecap="round" />
    <path d="M-66 -10C-30 -2 30 -2 66 -10C66 -4 30 6 0 6S-66 -4 -66 -10Z" fill="#ffe08a" {...ink} />
  </g>
);

/* ------------------------------------------------------------------ */
/* Down the street                                                     */
/* ------------------------------------------------------------------ */

const Puddle = (
  <g>
    <path d="M-62 2C-66 -8 -40 -14 -20 -11C-4 -18 30 -16 38 -10C58 -12 70 -2 60 5C44 14 -44 14 -62 2Z" fill="#7fb7f0" {...ink} />
    <path d="M-36 -1h26M4 5h32M20 -6h16" stroke="#ff7fb2" strokeWidth="4" strokeLinecap="round" />
    <path d="M-30 6h18M-4 -4h12" stroke="#e8fbff" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M-12 -24c4 5 5 9 0 10s-5 -5 0 -10M10 -34c5 6 6 11 0 12s-6 -6 0 -12M30 -26c4 5 5 9 0 10s-5 -5 0 -10" fill="#cfeaff" {...ink} strokeWidth="3" />
  </g>
);

const Newspaper = (
  <g>
    <path d="M-58 0C-46 -20 -22 -40 -2 -44L6 -34C22 -30 44 -14 58 0L38 5C16 -8 -14 -8 -34 6Z" fill="#cfc8dc" {...ink} />
    <path d="M-58 0C-46 -20 -22 -40 -2 -44C-8 -30 -22 -10 -34 6Z" fill="#f4eee2" {...ink} />
    <path d="M-42 -6L-16 -30M-34 -2L-12 -23" {...fine} strokeWidth="3" strokeOpacity="0.55" />
    <path d="M12 -26L36 -8M16 -20L28 -11" {...fine} strokeWidth="3" strokeOpacity="0.45" />
    <path d="M-30 -13l7 -7l6 7l-7 7z" fill="#8d86a8" />
  </g>
);

const Hose = (
  <g fill="none" strokeLinecap="round">
    {[["#2b7d4f", "M-66 4C-40 8 -34 -6 -10 -8C26 -12 50 -8 48 -2C46 6 -34 8 -34 -4C-34 -16 40 -20 40 -13M66 0C54 6 50 -30 22 -30C-2 -30 -20 -22 -20 -15"]].map(([colour, d]) => (
      <g key={d}>
        <path d={d} stroke={INK} strokeWidth="17" />
        <path d={d} stroke={colour} strokeWidth="9.5" />
        <path d={d} stroke="#8fe0a4" strokeWidth="2.4" strokeDasharray="12 16" />
      </g>
    ))}
    <path d="M58 -12l16 -4l4 16l-17 4z" fill="#e0a92f" {...ink} strokeWidth="3.4" />
  </g>
);

/** Somebody has lost it. It is having a great time. */
const Umbrella = (
  <g transform="rotate(-13)">
    <path d="M2 -30L20 -104C24 -118 42 -114 39 -100" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
    <path d="M2 -30L20 -104C24 -118 42 -114 39 -100" fill="none" stroke="#8a5a2b" strokeWidth="4.4" strokeLinecap="round" />
    <path d="M-72 -38C-62 0 62 12 74 -26C56 -40 44 -30 34 -22C22 -40 4 -38 -4 -26C-14 -44 -30 -42 -38 -30C-46 -44 -60 -46 -72 -38Z" fill="#e8505c" {...ink} />
    <path d="M-38 -30C-34 -14 -20 0 -4 6C-8 -4 -8 -16 -4 -26C-14 -44 -30 -42 -38 -30Z" fill="#fff1d6" {...ink} />
    <path d="M34 -22C32 -10 22 2 8 7C24 7 60 4 74 -26C56 -40 44 -30 34 -22Z" fill="#fff1d6" {...ink} />
    <path d="M-2 6l-2 9" {...ink} />
  </g>
);

const Awning = (
  <g>
    <path d="M-60 -78V-330M60 -78V-330" stroke={INK} strokeWidth="6" />
    <path d="M-74 -82H74L82 -16C74 2 58 2 49.2 -14C41 2 25 2 16.4 -14C8 2 -8 2 -16.4 -14C-25 2 -41 2 -49.2 -14C-58 2 -74 2 -82 -16Z" fill="#fff1d6" {...ink} />
    <path d="M-74 -82H-44.4L-49.2 -14C-58 2 -74 2 -82 -16ZM-14.8 -82H14.8L16.4 -14C8 2 -8 2 -16.4 -14ZM44.4 -82H74L82 -16C74 2 58 2 49.2 -14Z" fill="#7d5bd6" {...ink} />
    <path d="M-66 6c4 5 5 9 0 10s-5 -5 0 -10M32 4c4 5 5 9 0 10s-5 -5 0 -10" fill="#cfeaff" {...ink} strokeWidth="3" />
  </g>
);

/* ------------------------------------------------------------------ */
/* The front yard                                                      */
/* ------------------------------------------------------------------ */

const Shine = ({ x, y, r = 9, look = 0 }: { x: number; y: number; r?: number; look?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#fff3a6" {...ink} strokeWidth="3.4" />
    <ellipse cx={x + look} cy={y} rx={r * 0.36} ry={r * 0.62} fill={INK} />
  </g>
);

/** Caught with somebody's cookie. */
const Raccoon = (
  <g>
    <path d="M34 -12C52 -10 74 -14 78 -26C82 -40 66 -44 56 -34C48 -26 40 -26 32 -28Z" fill="#8f93a8" {...ink} />
    <path d="M50 -30l7 16M64 -40l9 17" stroke="#3a3752" strokeWidth="8" />
    <path d="M34 -12C52 -10 74 -14 78 -26C82 -40 66 -44 56 -34C48 -26 40 -26 32 -28Z" fill="none" {...ink} />
    <path d="M-44 0C-48 -30 -20 -44 8 -42C34 -40 46 -20 44 0Z" fill="#8f93a8" {...ink} />
    <path d="M-52 -38L-46 -54L-32 -46M-2 -46L12 -54L16 -38" fill="#8f93a8" {...ink} />
    <path d="M-56 -22C-56 -44 -36 -50 -18 -50S20 -44 20 -22C20 -6 0 -2 -18 -2S-56 -6 -56 -22Z" fill="#b9bccd" {...ink} />
    <path d="M-54 -28C-40 -38 -28 -34 -18 -26C-8 -34 6 -38 18 -28C16 -14 0 -12 -8 -18L-18 -14L-28 -18C-38 -12 -52 -14 -54 -28Z" fill="#3a3752" />
    <Shine x={-34} y={-25} />
    <Shine x={-2} y={-25} />
    <path d="M-24 -12h12l-6 6z" fill={INK} />
    <circle cx="26" cy="-8" r="12" fill="#d9a35c" {...ink} strokeWidth="3.4" />
    <path d="M21 -11v1M29 -13v1M28 -4v1" {...ink} />
    <path d="M10 -2C10 -10 18 -12 22 -6" fill="#b9bccd" {...ink} strokeWidth="3.4" />
  </g>
);

const Frog = (
  <g>
    <path d="M-50 0C-62 -20 -44 -34 -32 -24M50 0C62 -20 44 -34 32 -24" fill="#4fa04a" {...ink} />
    <path d="M-42 0C-46 -28 -26 -40 0 -40S46 -28 42 0Z" fill="#6cc05c" {...ink} />
    <path d="M-28 0C-28 -14 28 -14 28 0Z" fill="#dff0b0" />
    <circle cx="-19" cy="-40" r="14" fill="#6cc05c" {...ink} />
    <circle cx="19" cy="-40" r="14" fill="#6cc05c" {...ink} />
    <Shine x={-19} y={-41} r={9} />
    <Shine x={19} y={-41} r={9} />
    <path d="M-26 -20C-10 -12 10 -12 26 -20" {...fine} />
    <path d="M-42 0h16M26 0h16" {...ink} />
  </g>
);

/** Perfectly dead. Look, no hands. */
const Possum = (
  <g>
    <path d="M40 -8C58 -6 76 -10 74 -22C72 -32 58 -30 60 -22" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
    <path d="M40 -8C58 -6 76 -10 74 -22C72 -32 58 -30 60 -22" fill="none" stroke="#f0b3b8" strokeWidth="6" strokeLinecap="round" />
    <path d="M-34 -4C-36 -28 -8 -36 14 -34C38 -32 48 -14 42 -4C36 4 -28 4 -34 -4Z" fill="#a7a4b8" {...ink} />
    <path d="M-10 -34L-14 -50M6 -34L8 -52M24 -31L30 -48" stroke={INK} strokeWidth="11" strokeLinecap="round" />
    <path d="M-10 -34L-14 -50M6 -34L8 -52M24 -31L30 -48" stroke="#f0b3b8" strokeWidth="4.6" strokeLinecap="round" />
    <path d="M-76 -10C-60 -30 -46 -34 -32 -30C-18 -24 -20 0 -36 2C-52 4 -64 0 -76 -10Z" fill="#f4eef2" {...ink} />
    <circle cx="-26" cy="-32" r="9" fill="#5b5670" {...ink} strokeWidth="3.4" />
    <circle cx="-77" cy="-11" r="5" fill="#e87f92" {...ink} strokeWidth="3" />
    <Shine x={-47} y={-17} r={8.5} look={3} />
    <path d="M-62 -1C-60 12 -50 12 -50 1" fill="#ff7f92" {...ink} strokeWidth="3.2" />
  </g>
);

/** He would like a word about the noise. */
const Owl = (
  <g>
    <path d="M-26 -34C-60 -66 -92 -54 -100 -26C-84 -32 -78 -22 -74 -16C-64 -24 -56 -16 -52 -8C-42 -16 -32 -14 -24 -8ZM26 -34C60 -66 92 -54 100 -26C84 -32 78 -22 74 -16C64 -24 56 -16 52 -8C42 -16 32 -14 24 -8Z" fill="#8a5a3c" {...ink} />
    <path d="M-34 -30C-36 -66 -30 -78 -34 -86L-14 -78H14L34 -86C30 -78 36 -66 34 -30C32 -6 16 2 0 2S-32 -6 -34 -30Z" fill="#a8734c" {...ink} />
    <path d="M-20 -22C-20 -34 20 -34 20 -22C18 -8 8 -3 0 -3S-18 -8 -20 -22Z" fill="#f0d5a8" />
    <path d="M-10 -20l4 4l4 -4M4 -20l4 4l4 -4M-4 -11l4 4l4 -4" {...fine} strokeWidth="2.6" />
    <circle cx="-15" cy="-56" r="16" fill="#f0d5a8" {...ink} strokeWidth="3" />
    <circle cx="15" cy="-56" r="16" fill="#f0d5a8" {...ink} strokeWidth="3" />
    <Shine x={-15} y={-56} r={9} />
    <Shine x={15} y={-56} r={9} />
    <path d="M-32 -74L-5 -64M32 -74L5 -64" {...ink} strokeWidth="5" />
    <path d="M-6 -50h12L0 -39z" fill="#ffb03c" {...ink} strokeWidth="3" />
    <path d="M-12 2v7M-6 2v7M6 2v7M12 2v7" {...ink} strokeWidth="3.4" />
  </g>
);

const Bat = (
  <g>
    <path d="M-18 -40C-44 -78 -84 -70 -98 -34C-84 -42 -72 -36 -68 -22C-58 -34 -46 -30 -42 -14C-34 -26 -24 -24 -18 -14ZM18 -40C44 -78 84 -70 98 -34C84 -42 72 -36 68 -22C58 -34 46 -30 42 -14C34 -26 24 -24 18 -14Z" fill="#6a4f9c" {...ink} />
    <path d="M-68 -22C-66 -42 -52 -52 -36 -54M68 -22C66 -42 52 -52 36 -54" {...fine} strokeOpacity="0.5" />
    <path d="M-24 -46L-26 -78L-8 -62H8L26 -78L24 -46Z" fill="#83669f" {...ink} />
    <path d="M-28 -36C-28 -58 -14 -66 0 -66S28 -58 28 -36C28 -12 16 0 0 0S-28 -12 -28 -36Z" fill="#83669f" {...ink} />
    <Shine x={-11} y={-42} r={9} look={2} />
    <Shine x={11} y={-42} r={9} look={-2} />
    <path d="M-12 -22C-6 -16 6 -16 12 -22" {...fine} />
    <path d="M-7 -19l2.5 7l3 -6zM7 -19l-2.5 7l-3 -6z" fill="#fff" {...ink} strokeWidth="2.2" />
  </g>
);

const ART: Readonly<Record<Exclude<What, "cat">, ReactNode>> = { peanuts: Peanuts, coasters: Coasters, elbow: Elbow, tray: Tray, lamp: Lamp, puddle: Puddle, newspaper: Newspaper, hose: Hose, umbrella: Umbrella, awning: Awning, raccoon: Raccoon, frog: Frog, possum: Possum, owl: Owl, bat: Bat };

/** A point on the page with something painted round it, one unit to the point. */
export function Prop({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg className={`long-dog-prop ${className ?? ""}`} viewBox="0 0 10 10" aria-hidden>
      {children}
    </svg>
  );
}

export const ThingArt = memo(function ThingArt({ what }: { what: Exclude<What, "cat"> }) {
  return <Prop>{ART[what]}</Prop>;
});

/* ------------------------------------------------------------------ */
/* The cat                                                             */
/* ------------------------------------------------------------------ */

const FUR = { base: "#8c8fb8", dark: "#676a99", belly: "#f6ecdc", pink: "#f39bab" } as const;

/** What she sleeps on: a bar towel, a flat box, and his own doormat. */
export const Mat = memo(function Mat({ stretch }: { stretch: number }) {
  return (
    <Prop>
      {stretch === 1 ? (
        <>
          <path d="M-84 -2C-60 -9 60 -9 84 -3L76 9C40 13 -44 13 -78 8Z" fill="#f4e6d0" {...ink} />
          <path d="M-62 -5l-5 13M-52 -6l-5 14M54 -6l4 15M64 -5l4 13" stroke="#e8505c" strokeWidth="4" />
        </>
      ) : stretch === 2 ? (
        <>
          <path d="M-88 -3L88 -5L78 10L-80 11Z" fill="#c9945a" {...ink} />
          <path d="M-52 -3L-46 11M50 -5L46 10" {...fine} stroke="#8a5f35" />
        </>
      ) : (
        <>
          <path d="M-90 0C-88 -6 88 -6 90 0V7C88 13 -88 13 -90 7Z" fill="#a9703c" {...ink} />
          <path d="M-90 2l-7 -2M-90 7l-7 2M90 2l7 -2M90 7l7 2M-60 0h120" {...fine} stroke="#7d4f28" strokeWidth="4" />
        </>
      )}
    </Prop>
  );
});

/**
 * Same cat, all evening. She sleeps on her back with everything in the air.
 * `ear` is the group that turns when something has passed over her, `eye` the
 * one that opens when it hasn't.
 */
export function Cat({ ear, shut, open }: { ear?: (el: SVGGElement | null) => void; shut?: (el: SVGGElement | null) => void; open?: (el: SVGGElement | null) => void }) {
  return (
    <Prop>
      <path d="M-58 -14C-78 -14 -88 -2 -76 2C-66 5 -60 -2 -64 -6" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
      <path d="M-58 -14C-78 -14 -88 -2 -76 2C-66 5 -60 -2 -64 -6" fill="none" stroke={FUR.base} strokeWidth="9" strokeLinecap="round" />
      <path d="M-62 -8C-66 -30 -38 -44 -8 -42C22 -40 34 -28 34 -14C34 0 20 3 -14 3S-60 4 -62 -8Z" fill={FUR.base} {...ink} />
      <path d="M-46 -14C-46 -30 -26 -37 -6 -36C14 -35 24 -26 24 -17C18 -10 -40 -6 -46 -14Z" fill={FUR.belly} />
      {/* Paws, dreaming */}
      {[[-40, -34, -20, -54], [-26, -38, -32, -58], [2, -39, 14, -57], [14, -36, 28, -50]].map(([a, b, x, y]) => (
        <g key={a} strokeLinecap="round">
          <path d={`M${a} ${b}Q${(a + x) / 2 - 4} ${(b + y) / 2} ${x} ${y}`} stroke={INK} strokeWidth="16" fill="none" />
          <path d={`M${a} ${b}Q${(a + x) / 2 - 4} ${(b + y) / 2} ${x} ${y}`} stroke={FUR.base} strokeWidth="8" fill="none" />
          <circle cx={x} cy={y} r="7" fill={FUR.belly} {...ink} strokeWidth="3.4" />
        </g>
      ))}
      {/* Her head, the wrong way up */}
      <g ref={ear} style={{ transformOrigin: "66px 2px" }}>
        <path d="M58 -4L66 14L78 -2Z" fill={FUR.base} {...ink} />
        <path d="M64 1L67 8L73 1Z" fill={FUR.pink} />
      </g>
      <path d="M32 -4L34 13L50 1Z" fill={FUR.base} {...ink} />
      <path d="M26 -22C26 -40 40 -46 56 -44C74 -42 84 -32 82 -16C80 0 68 5 52 4C36 3 26 -4 26 -22Z" fill={FUR.base} {...ink} />
      <path d="M38 -34C44 -40 66 -40 72 -32C68 -24 42 -24 38 -34Z" fill={FUR.belly} />
      <path d="M50 -28h9l-4.5 -5z" fill={FUR.pink} {...ink} strokeWidth="2.6" />
      <path d="M54.5 -33Q48 -40 43 -35M54.5 -33Q61 -40 66 -35" {...fine} strokeWidth="2.8" />
      <path d="M34 -33L14 -46M35 -29L12 -34M75 -31L94 -44M75 -27L98 -32" {...fine} strokeWidth="2.4" />
      <g ref={shut}>
        <path d="M34 -14q7 7 14 0M61 -14q7 7 14 0" {...fine} strokeWidth="3.6" />
      </g>
      <g ref={open} visibility="hidden">
        <path d="M34 -14q7 7 14 0" {...fine} strokeWidth="3.6" />
        <circle cx="68" cy="-15" r="9.5" fill="#d8f06a" {...ink} strokeWidth="3.4" />
        <ellipse cx="68" cy="-15" rx="2.6" ry="7" fill={INK} />
      </g>
    </Prop>
  );
}

/** Awake. */
export const CatAwake = memo(function CatAwake() {
  return (
    <Prop>
      <path d="M-46 -52C-66 -56 -72 -78 -62 -112" fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" />
      <path d="M-72 -62l-16 -5M-76 -76l-17 -2M-76 -90l-16 3M-46 -70l12 -8M-48 -86l14 -4M-50 -102l14 0M-66 -122l-4 -14M-56 -122l6 -13" {...ink} />
      <path d="M-46 -52C-66 -56 -72 -78 -62 -112" fill="none" stroke={FUR.base} strokeWidth="21" strokeLinecap="round" />
      {[-44, -28, 26, 42].map((x) => (
        <g key={x} strokeLinecap="round">
          <path d={`M${x * 0.8} -42L${x} -2`} stroke={INK} strokeWidth="18" />
          <path d={`M${x * 0.8} -42L${x} -2`} stroke={FUR.base} strokeWidth="10" />
          <path d={`M${x - 5} 4l-2 6M${x} 5v7M${x + 5} 4l2 6`} {...fine} />
        </g>
      ))}
      <path d="M-54 -36L-50 -58L-40 -62L-38 -78L-24 -76L-18 -92L-6 -84L4 -96L12 -82L26 -84L28 -70L46 -62L48 -36C36 -24 -40 -24 -54 -36Z" fill={FUR.base} {...ink} />
      <path d="M26 -84L22 -118L46 -98H62L84 -118L82 -84Z" fill={FUR.base} {...ink} />
      <path d="M22 -74C22 -94 36 -102 54 -102S86 -94 86 -74C86 -54 72 -46 54 -46S22 -54 22 -74Z" fill={FUR.base} {...ink} />
      <circle cx="41" cy="-78" r="12.5" fill="#d8f06a" {...ink} />
      <circle cx="67" cy="-78" r="12.5" fill="#d8f06a" {...ink} />
      <ellipse cx="41" cy="-78" rx="2.6" ry="8" fill={INK} />
      <ellipse cx="67" cy="-78" rx="2.6" ry="8" fill={INK} />
      <path d="M44 -61C50 -66 58 -66 64 -61C66 -50 60 -46 54 -46S42 -50 44 -61Z" fill="#7a1030" {...ink} strokeWidth="3.4" />
      <path d="M47 -61l3 7l3 -7zM61 -61l-3 7l-3 -7z" fill="#fff" />
      <path d="M28 -66L6 -72M28 -60L6 -58M80 -66L102 -72M80 -60L102 -58" {...fine} strokeWidth="2.6" />
    </Prop>
  );
});

/* ------------------------------------------------------------------ */
/* The sausage, and who gets it otherwise                              */
/* ------------------------------------------------------------------ */

/** (0, 0) is the middle of what it lies on. */
export const SausageArt = memo(function SausageArt() {
  return (
    <Prop>
      <path d="M-56 -22l-13 -7l2 9l-8 5l13 4M56 -22l13 -7l-2 9l8 5l-13 4" fill="#b8402f" {...ink} strokeWidth="3.4" />
      <path d="M-58 -17C-60 -34 -44 -37 -28 -34C-8 -30 10 -30 28 -34C46 -38 60 -32 58 -17C56 -3 40 -2 26 -1C8 1 -10 1 -28 -1C-44 -2 -56 -3 -58 -17Z" fill="#d4573b" {...ink} />
      <path d="M-44 -26C-26 -28 -10 -22 8 -22" fill="none" stroke="#ff9d78" strokeWidth="5" strokeLinecap="round" />
      <path d="M-26 -9l8 5M0 -8l8 5M26 -10l8 5" {...fine} stroke="#8e2c22" strokeWidth="3.4" />
    </Prop>
  );
});

export const Pigeon = memo(function Pigeon() {
  return (
    <Prop>
      <path d="M10 -20C40 -60 78 -58 96 -34C74 -36 62 -24 48 -10ZM-6 -22C-30 -66 -70 -70 -92 -44C-68 -42 -56 -30 -40 -10Z" fill="#8f93b8" {...ink} />
      <path d="M-40 0C-44 -26 -20 -38 4 -34C34 -30 50 -14 68 -2C44 10 20 16 0 14C-20 12 -38 12 -40 0Z" fill="#b1b5d3" {...ink} />
      <circle cx="-38" cy="-24" r="19" fill="#7fc0a8" {...ink} />
      <circle cx="-44" cy="-28" r="7" fill="#ffb03c" {...ink} strokeWidth="3" />
      <circle cx="-45" cy="-28" r="2.6" fill={INK} />
      <path d="M-55 -24l-16 5l15 5z" fill="#4c4a66" {...ink} strokeWidth="3" />
    </Prop>
  );
});

/** What the dark has a hand in. */
export const Paw = memo(function Paw() {
  return (
    <Prop>
      <path d="M-14 0C-22 -80 -20 -160 -8 -340H34C28 -170 26 -80 18 0Z" fill="#33584a" {...ink} />
      <path d="M-24 2C-28 -18 26 -20 24 0C24 12 14 10 12 4C8 14 -4 14 -6 4C-10 12 -22 12 -24 2Z" fill="#33584a" {...ink} />
      <path d="M-18 10l-3 9M0 11v10M17 9l4 9" {...fine} stroke="#fff3a6" />
      <path d="M-30 -84C-34 -116 58 -118 56 -84C54 -58 -28 -58 -30 -84Z" fill="#33584a" {...ink} />
      <Shine x={-3} y={-86} r={12} look={-2} />
      <Shine x={29} y={-86} r={12} look={-2} />
    </Prop>
  );
});
