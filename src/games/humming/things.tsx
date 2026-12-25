"use client";

/**
 * The orchestra: eight things that hum. Each is drawn in station units (see
 * figure.tsx) in a few layers, so that a trembling fridge is a picture that
 * gets pushed around and not one that gets painted again.
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { bounce } from "@/party/time";
import type { Voice } from "@/party";
import type { Arms, Seat } from "./figure";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const fine = { ...ink, strokeWidth: 3.5 } as const;
const CREAM = "#f6ead0";
const SOOT = "#2b2233";

export interface Look {
  /** It hums. */
  on: boolean;
  /** Its fuse has blown. */
  broken: boolean;
  /** It falls to pieces in its own way. One of them does that per question. */
  gag: boolean;
  /** They have let go of it, to clap or to cheer. */
  free: boolean;
}

export interface Thing {
  seat: Seat;
  /** Where they are left when the thing has gone without them. */
  dropped?: Seat;
  arms: Arms;
  Back?: (look: Look) => ReactNode;
  Front?: (look: Look) => ReactNode;
  /** A part that moves by itself: the bow, the bee, the scarf. `neck` and `crown` are where the person has theirs. */
  Part?: (look: Look) => ReactNode;
  /** Steam, a draft: only while it hums. */
  Air?: () => ReactNode;
}

/* ------------------------------------------------------------------ */

const fridge: Thing = {
  seat: { x: 0, y: -88, f: 0.82, legs: "dangle" },
  arms: { l: { x: -42, y: -90, bend: -18, turn: 190 }, r: { x: 42, y: -90, bend: 18, turn: 170 } },
  Back: ({ gag }) => (
    <g transform="scale(0.89)">
      <path d="M-40 -4V2M40 -4V2" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <rect x="-58" y="-101" width="116" height="100" rx="17" fill="#bfe0d2" />
      <path d="M36 -101H41a17 17 0 0 1 17 17V-18a17 17 0 0 1 -17 17H36z" fill="#8dbdab" />
      <rect x="-58" y="-101" width="116" height="100" rx="17" fill="none" {...ink} />
      {/* What was behind the door all along. */}
      <g style={{ visibility: gag ? "visible" : "hidden" }}>
        <path d="M-47 -62H47V-20q0 9 -9 9H-38q-9 0 -9 -9z" fill={SOOT} {...ink} />
        <path d="M-46 -35H46" stroke="#8d86a8" strokeWidth="4" />
        <path d="M-30 -37V-50l4 -5h8l4 5V-37z" fill={CREAM} {...fine} />
        <circle cx="16" cy="-43" r="6" fill="#e9b949" {...fine} />
      </g>
      {/* It takes a second to notice. */}
      <g className="hum-door" data-off={gag ? "" : undefined}>
        <path d="M-55.5 -66H55.5V-18q0 14 -14 14H-41.5q-14 0 -14 -14z" fill="#bfe0d2" />
        <path d="M36 -66H55.5V-18q0 14 -14 14H36z" fill="#8dbdab" />
        <path d="M-58 -66H58V-18a17 17 0 0 1 -17 17H-41a17 17 0 0 1 -17 -17z" fill="none" {...ink} />
        <rect x="-46" y="-56" width="10" height="30" rx="5" fill={CREAM} {...fine} />
      </g>
      <rect x="-46" y="-90" width="10" height="14" rx="5" fill={CREAM} {...fine} />
    </g>
  ),
};

const kettle: Thing = {
  seat: { x: -40, y: 0, f: 0.95, legs: "stand" },
  arms: { l: "hip", r: { x: 24, y: -62, bend: 10 } },
  Front: ({ on, broken }) => (
    <g>
      {/* The camping stove */}
      <rect x="40" y="-28" width="56" height="29" rx="9" fill="#4d8f96" {...ink} />
      <path d="M41 -15H95" stroke={INK} strokeOpacity="0.35" strokeWidth="4" />
      <path d="M34 -39H102" stroke={INK} strokeWidth="14" strokeLinecap="round" />
      <path d="M34 -39H102" stroke="#8d86a8" strokeWidth="5" strokeLinecap="round" />
      {on && <path d="M46 -41q-6 -9 2 -15q1 6 7 8q0 -9 7 -13q0 8 6 11q3 -6 6 -9q4 6 8 8q4 -1 5 -5q7 8 1 15z" fill="#ffb84d" {...fine} strokeWidth={3} />}
      {/* The kettle: handle, spout, belly */}
      <path d="M38 -98Q42 -140 68 -140T98 -98" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
      <path d="M38 -98Q42 -140 68 -140T98 -98" fill="none" stroke="#8a5330" strokeWidth="8" strokeLinecap="round" />
      <path d="M96 -70L122 -100q8 -4 10 6L108 -48z" fill="#a9bccb" {...ink} />
      <path d="M32 -46C20 -78 36 -106 68 -106S116 -78 104 -46z" fill="#c9d8e2" />
      <path d="M86 -102C112 -92 113 -70 104 -46H82C94 -64 96 -84 86 -102z" fill="#a9bccb" />
      <path d="M32 -46C20 -78 36 -106 68 -106S116 -78 104 -46z" fill="none" {...ink} />
      <path d="M42 -78q3 -10 11 -14" stroke="#fff" strokeOpacity="0.8" strokeWidth="6" strokeLinecap="round" fill="none" />
      {broken ? (
        <>
          <path d="M46 -101Q68 -112 90 -101Q68 -92 46 -101z" fill={SOOT} {...ink} />
          <path d="M44 -66q8 -14 24 -10t26 -4q2 16 -14 20t-36 -6z" fill={SOOT} opacity="0.75" />
        </>
      ) : (
        <Lid {...LID} />
      )}
    </g>
  ),
  Air: () => <Puffs at={[[134, -104], [140, -122], [130, -142]]} />,
};

/** Where the lid is while there is nothing wrong. */
export const LID = { x: 68, y: -101 } as const;

/** The kettle's lid. At the pop it goes up, and a good second later it comes down on its owner's head. */
export function Lid({ x = 0, y = 0 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-27 1Q-22 -15 0 -15T27 1z" fill="#c9d8e2" {...ink} />
      <circle cy="-20" r="6.5" fill="#8a5330" {...fine} />
    </g>
  );
}

const cello: Thing = {
  seat: { x: -34, y: 0, f: 0.95, legs: "stand" },
  arms: { l: { x: -2, y: -62, bend: -34, bare: true }, r: { x: 60, y: -144, bend: 22, turn: 78 } },
  Front: ({ gag }) => (
    <g transform="translate(5.8 0) scale(0.9) rotate(5 58 0)">
      <path d="M58 -14V1" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {/* Neck and scroll */}
      <path d="M52 -112V-196h12V-112z" fill="#8a5330" {...ink} />
      <path d="M50 -194q-6 -22 9 -24q12 0 11 12q-1 8 -9 7" fill="#b9713c" {...ink} />
      <path d="M43 -186h10M43 -174h10M63 -186h10M63 -174h10" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {/* The body */}
      <path d="M58 -122C40 -122 28 -112 28 -96C28 -84 36 -80 36 -70C36 -60 16 -54 16 -34C16 -14 34 -8 58 -8S100 -14 100 -34C100 -54 80 -60 80 -70C80 -80 88 -84 88 -96C88 -112 76 -122 58 -122z" fill="#cf7f3f" />
      <path d="M74 -119C84 -114 88 -106 88 -96C88 -84 80 -80 80 -70C80 -60 100 -54 100 -34C100 -16 84 -9 64 -8C82 -18 84 -30 80 -42C76 -54 64 -58 64 -70C64 -82 74 -90 76 -100Q77 -110 74 -119z" fill="#a85c2a" />
      <path d="M58 -122C40 -122 28 -112 28 -96C28 -84 36 -80 36 -70C36 -60 16 -54 16 -34C16 -14 34 -8 58 -8S100 -14 100 -34C100 -54 80 -60 80 -70C80 -80 88 -84 88 -96C88 -112 76 -122 58 -122z" fill="none" {...ink} />
      <path d="M38 -52q-7 6 0 13t0 13M78 -52q7 6 0 13t0 13" fill="none" {...fine} />
      <path d="M46 -48H70" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M50 -24h16l-3 14h-10z" fill={SOOT} />
      {gag ? (
        <>
          <path d="M58 -190V-26" stroke={CREAM} strokeWidth="2.6" />
          <path className="hum-string" d="M54 -196C34 -210 22 -188 36 -180S60 -196 44 -212" fill="none" stroke={CREAM} strokeWidth="3.2" strokeLinecap="round" />
          <path className="hum-string" d="M62 -196C86 -214 100 -192 86 -182S66 -196 84 -214" fill="none" stroke={CREAM} strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <path d="M54 -194V-26M58 -194V-26M62 -194V-26" stroke={CREAM} strokeWidth="2.2" />
      )}
    </g>
  ),
  Part: ({ free }) => (
    <g>
      <path d="M-20 -58L124 -78" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M-20 -58L124 -78" stroke={CREAM} strokeWidth="3" strokeLinecap="round" />
      <path visibility={free ? "hidden" : undefined} d="M-14 6c-8 -2 -10 -12 -4 -16 4 -2 8 0 9 3 0 -12 4 -19 10 -18 4 1 4 5 4 8 5 -5 11 -1 11 5 6 4 5 16 0 21 -8 8 -23 8 -30 -3z" transform="translate(-2 -58) rotate(72) scale(.82)" fill="#fff" stroke={INK} strokeWidth="4.8" strokeLinejoin="round" />
    </g>
  ),
};

/** Around (0, 0), flying to the right. */
const bee: Thing = {
  seat: { x: 0, y: 0, f: 0.98, legs: "stand" },
  arms: { l: "hip", r: "hip" },
  Part: ({ on, broken }) => (
    <g>
      <g className={on ? "hum-wings" : undefined} transform={broken ? "translate(0 -12) scale(1 0.4)" : undefined} fill="#e6f1f6" {...fine}>
        <path d="M-2 -18C-26 -30 -30 -58 -14 -58S6 -34 4 -18z" />
        <path d="M6 -18C0 -40 10 -58 22 -52S20 -26 10 -17z" />
      </g>
      <path d="M-34 0C-34 -16 -18 -22 0 -22S36 -16 36 1S18 22 0 22S-34 16 -34 0z" fill={broken ? SOOT : "#f3c13a"} />
      {!broken && <path d="M-22 -18V17M-6 -22V22M10 -21V21" stroke={INK} strokeWidth="9" />}
      <path d="M-34 0C-34 -16 -18 -22 0 -22S36 -16 36 1S18 22 0 22S-34 16 -34 0z" fill="none" {...ink} />
      <path d="M-35 -3l-11 3l11 4" fill={INK} {...fine} />
      <path d="M22 -20q0 -14 10 -15M28 -18q4 -10 13 -9" fill="none" {...fine} />
      {broken || !on ? (
        <path d="M20 -5q5 5 10 0" fill="none" stroke={broken ? CREAM : INK} strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="24" cy="-5" r="7" fill="#fff" {...fine} strokeWidth={3} />
          <circle cx="26" cy="-4" r="3" fill={INK} />
        </>
      )}
    </g>
  ),
};

const engine: Thing = {
  seat: { x: -36, y: -58, f: 0.88, legs: "hidden" },
  dropped: { x: 0, y: -6, f: 0.88, legs: "floor" },
  arms: { l: { x: 0, y: -104, bend: -6, turn: 60 }, r: { x: 20, y: -110, bend: 8, turn: 40 } },
  Back: () => <path d="M-88 -52L-96 -100q0 -10 10 -10h8L-66 -52z" fill="#8a5330" {...ink} />,
  Front: ({ on, broken }) => (
    <g>
      {/* The steering wheel */}
      <path d="M34 -76L10 -106" stroke={INK} strokeWidth="9" />
      <path d="M-10 -96L28 -118" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M-10 -96L28 -118" stroke="#8d86a8" strokeWidth="4" strokeLinecap="round" />
      {/* Hood, nose, headlight */}
      <path d="M22 -84H84q24 2 26 26V-30H14V-76q0 -8 8 -8z" fill="#6fa857" />
      <path d="M14 -46H110V-30H14z" fill="#4c7e3b" />
      <path d="M22 -84H84q24 2 26 26V-30H14V-76q0 -8 8 -8z" fill="none" {...ink} />
      <path d="M34 -68H66M34 -57H66" {...ink} strokeWidth={4} />
      <circle cx="96" cy="-60" r="9" fill={on ? "#ffe9a8" : CREAM} {...fine} />
      {broken && <path d="M36 -84q-4 -9 5 -9q3 -8 12 -5q9 -5 12 4q9 1 5 10z" fill={SOOT} />}
      {/* The blades */}
      <path d="M-10 -26H56l10 17H-18z" fill={CREAM} {...ink} />
      <path d="M-12 -44H26v16H-12z" fill="#4c7e3b" {...ink} />
      {/* The fender over the back wheel, which hides their legs */}
      <path d="M-104 -40Q-100 -78 -62 -78H-16q8 0 8 8V-40z" fill="#6fa857" {...ink} />
      <circle cx="-62" cy="-32" r="33" fill="#4a4263" {...ink} />
      <circle cx="-62" cy="-32" r="15" fill={CREAM} {...ink} />
      <circle cx="78" cy="-19" r="20" fill="#4a4263" {...ink} />
      <circle cx="78" cy="-19" r="8" fill={CREAM} {...fine} />
    </g>
  ),
  Air: () => <Puffs at={[[-116, -40], [-128, -52], [-122, -70]]} />,
};

const theremin: Thing = {
  seat: { x: 0, y: -48, f: 0.88, legs: "hidden" },
  arms: { l: { x: -58, y: -66, bend: -14, turn: 190 }, r: { x: 58, y: -66, bend: 14, turn: 170 } },
  Back: () => <ellipse cy="-58" rx="72" ry="17" fill="#4a4263" {...ink} />,
  Front: ({ on, broken }) => (
    <g>
      <path d="M-52 -22L-62 -1M52 -22L62 -1" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M-58 -26Q0 6 58 -26L40 -13Q0 2 -40 -13z" fill="#6f6993" {...ink} />
      {/* The near rim, in front of whoever is in it */}
      <path d="M-72 -58C-72 -36 72 -36 72 -58C100 -54 118 -46 118 -38C118 -24 66 -14 0 -14S-118 -24 -118 -38C-118 -46 -100 -54 -72 -58z" fill="#b3aed1" />
      <path d="M-118 -38C-118 -24 -66 -14 0 -14S118 -24 118 -38C100 -28 60 -24 0 -24S-100 -28 -118 -38z" fill="#8d86b0" />
      <path d="M-72 -58C-72 -36 72 -36 72 -58C100 -54 118 -46 118 -38C118 -24 66 -14 0 -14S-118 -24 -118 -38C-118 -46 -100 -54 -72 -58z" fill="none" {...ink} />
      {[-84, -44, 0, 44, 84].map((x, i) => (
        <circle key={x} cx={x} cy={[-38, -33, -31, -33, -38][i]} r="6" fill={broken ? SOOT : on ? "#ffe9a8" : "#6f6993"} {...fine} />
      ))}
    </g>
  ),
};

const PIPES = [
  { x: -104, h: 146 },
  { x: -77, h: 180 },
  { x: -50, h: 212 },
  { x: 50, h: 212 },
  { x: 77, h: 180 },
  { x: 104, h: 146 },
];

const organ: Thing = {
  seat: { x: 0, y: 0, f: 0.95, legs: "stand" },
  arms: { l: { x: -26, y: -78, bend: -24, turn: 175 }, r: { x: 26, y: -78, bend: 24, turn: -175 } },
  Back: ({ gag }) => (
    <g>
      {PIPES.map(({ x, h }, i) => (
        <g key={x} className="hum-pipe" style={gag ? { transform: `rotate(${[-26, -13, -7, 12, 9, 34][i]}deg)` } : undefined}>
          <path d={`M${x - 12} -40V${-h}q12 -7 24 0V-40z`} fill="#d3a052" />
          <path d={`M${x + 3} -40V${-h - 3}q5 0 9 3V-40z`} fill="#a87532" />
          <path d={`M${x - 12} -40V${-h}q12 -7 24 0V-40z`} fill="none" {...ink} />
          <path d={`M${x - 6} ${-h * 0.4 - 38}q6 -12 12 0z`} fill={SOOT} />
        </g>
      ))}
      <path d="M-120 -52H-34V0H-120zM34 -52H120V0H34z" fill="#8a5330" {...ink} />
    </g>
  ),
  Front: () => (
    <g>
      <path d="M-58 -66H58V0H-58z" fill="#a8683a" {...ink} />
      <path d="M-44 -50H44V-14H-44z" fill="#8a5330" {...fine} />
      <path d="M-66 -80H66V-62H-66z" fill={CREAM} {...ink} />
      <path d="M-50 -78V-70M-37 -78V-70M-18 -78V-70M-5 -78V-70M8 -78V-70M29 -78V-70M42 -78V-70" stroke={INK} strokeWidth="6" />
    </g>
  ),
};

const wind: Thing = {
  seat: { x: 42, y: 0, f: 0.95, legs: "stand" },
  arms: { l: "hip", r: "hip" },
  Back: ({ gag }) => (
    <g>
      <path d="M-126 2V-206H-14V2" fill="none" stroke={INK} strokeWidth="20" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M-126 2V-206H-14V2" fill="none" stroke="#a8683a" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      <g className="hum-leaf" data-off={gag ? "" : undefined}>
        <path d="M-117 -198H-23V-13H-117z" fill="#4d8f96" />
        <path d="M-40 -198H-23V-13H-40z" fill="#36707a" />
        <path d="M-117 -198H-23V-13H-117z" fill="none" {...ink} strokeWidth={4} />
        <path d="M-104 -184H-52V-122H-104zM-104 -106H-52V-30H-104z" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="-38" cy="-104" r="7" fill="#e9b949" {...fine} />
      </g>
    </g>
  ),
  /** Around (0, 0), which is their neck. */
  Part: ({ on, broken }) => (
    <g>
      <path d={on ? "M26 -2C48 -16 58 12 80 -2S104 -12 112 -6L108 16C92 8 82 28 62 20S40 16 26 14z" : "M18 2C30 6 32 28 30 58L52 56C54 26 46 4 30 -4z"} fill={broken ? SOOT : "#e9b949"} {...ink} />
      <path d="M-36 -8Q0 10 36 -8Q42 4 36 14Q0 32 -36 14Q-42 4 -36 -8z" fill={broken ? SOOT : "#e9b949"} {...ink} />
      {on && <path d="M66 -4L60 19M92 -8L88 11" {...fine} strokeOpacity="0.5" />}
    </g>
  ),
  Air: () => (
    <g fill="none" stroke={CREAM} strokeWidth="5" strokeLinecap="round" className="hum-draft">
      <path d="M-104 -5H-36" />
      <path d="M86 -30q12 -9 24 0t24 0M80 -9q10 -7 20 0t20 0" />
    </g>
  ),
};

export const THINGS: Readonly<Record<Voice, Thing>> = { fridge, kettle, cello, bee, engine, theremin, organ, wind };

/** Steam and exhaust: a few round puffs that come and go. */
function Puffs({ at }: { at: [number, number][] }) {
  return (
    <g fill={CREAM} opacity="0.85">
      {at.map(([x, y], i) => (
        <circle key={i} className="hum-puff" cx={x} cy={y} r={6 + i * 2.5} style={{ animationDelay: `${-i * 0.45}s`, transformOrigin: `${x}px ${y}px` }} />
      ))}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* How they move                                                       */
/* ------------------------------------------------------------------ */

export interface Pose {
  back: string;
  figure: string;
  front: string;
  part: string;
  /** The bee goes behind them half of the time. */
  partBehind: boolean;
}

const still = "translate(0,0)";
const at = (x: number, y: number, turn = 0, more = "") => `translate(${(x / 16).toFixed(3)}em,${(y / 16).toFixed(3)}em) rotate(${turn.toFixed(2)}deg)${more}`;

/** The saucer flies this high. */
const HOVER = 13;

/**
 * Where the layers of a thing are at second `now` of any clock. `shake` goes
 * from 0 to 1 while it hums and knows nothing but seconds. `crown` and `neck`
 * are its owner's, in station units. `gagFor` is how long ago it started to
 * fall to pieces.
 */
export function poseOf(voice: Voice, now: number, { on, broken, gag, free }: Look, shake: number, crown: { x: number; y: number }, neck: { x: number; y: number }, calm: boolean, gagFor: number | null, leftHalf: boolean): Pose {
  const tremble = on && !calm ? shake : 0;
  const j = Math.sin(now * 71) * tremble;
  const q = Math.sin(now * 53 + 1) * tremble;
  const p: Pose = { back: still, figure: still, front: still, part: still, partBehind: false };
  if (voice === "fridge") {
    p.back = at(j * 2, 0, q * 0.7);
    p.figure = at(j * 2, -Math.abs(q) * 2, q * 0.7);
  } else if (voice === "kettle") p.front = at(j * 1.4, -Math.abs(q) * 3, q * 0.6);
  else if (voice === "cello") {
    p.front = at(j * 1.2, 0, 0);
    p.part = at(on && !calm ? Math.sin(now * 6) * 15 : 0, on && !calm ? Math.sin(now * 6) * -2 : 0, broken ? 9 : 0);
  } else if (voice === "engine") {
    p.back = p.front = at(j * 1.2, -Math.abs(q) * 2, q * 0.6);
    p.figure = at(j * 1.2, -Math.abs(q) * 3, 0);
    if (gagFor !== null) {
      // It drives off without them, by the shortest way. They hang in the air a moment longer.
      p.back = p.front = at(calm ? 9999 : (leftHalf ? -1 : 1) * 1500 * Math.min(1, gagFor / 1.2) ** 2, 0, 0);
      p.figure = at(0, calm ? 0 : -50 * (1 - bounce(Math.min(1, Math.max(0, (gagFor - 0.3) / 0.55)))), 0);
    }
  } else if (voice === "theremin") {
    const up = on ? (calm ? HOVER : HOVER + Math.sin(now * 2.2) * 3) : 0;
    const lean = broken ? (gag ? 13 : 6) : on && !calm ? Math.sin(now * 1.5) * 2.5 : 0;
    p.back = p.figure = p.front = at(j * 1.4, -up + (broken ? 4 : 0), lean);
  } else if (voice === "organ") {
    p.back = at(j * 1.3, -Math.abs(q) * 1.5, 0);
    p.figure = at(0, 0, on && !calm ? Math.sin(now * 3) * 1.6 : 0);
  } else if (voice === "wind") {
    p.back = at(j * 0.9, 0, 0);
    p.part = `${at(neck.x, neck.y, on && !calm ? Math.sin(now * 7) * 3 : 0)} skewY(${on && !calm ? (Math.sin(now * 9 + 1) * 5).toFixed(2) : 0}deg)`;
  } else {
    // The bee: rounds and rounds, and a nap on their head as soon as it is off duty.
    if (broken) p.part = at(88, -27, 176);
    // Off duty and pleased with somebody: there is something else on that head.
    else if (free) p.part = at(crown.x + 84, crown.y + 44 + (calm ? 0 : Math.sin(now * 3) * 5), 0, " scale(-1,1)");
    else if (!on) p.part = at(crown.x, crown.y - 14, 0);
    else if (calm) p.part = at(crown.x + 78, crown.y + 24, 0);
    else {
      // Over the forehead and never over the eyes: everybody is looking at those.
      const a = now * 2.7;
      const x = Math.cos(a) * 100;
      const y = Math.sin(a) * 20;
      p.partBehind = y < 0;
      p.part = at(crown.x + x + j * 3, crown.y - 14 + y + q * 3, 0, ` scale(${y > 0 ? -1 : 1},1)`);
    }
  }
  return p;
}
