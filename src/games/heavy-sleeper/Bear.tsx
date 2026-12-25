"use client";

/**
 * The bear, his mattress and his things.
 *
 * Everything is drawn in "raft" units, the scene's own units with (0, 0) at
 * the bottom of the mattress, in the middle: x from -300 (his head) to 300
 * (his feet), y negative upwards. Each part that moves by itself is a layer of
 * its own (<Cut>), so that breathing only pushes finished pictures around.
 */

import type { CSSProperties, ReactNode, Ref } from "react";
import { INK } from "@/components/cast/ink";

export const FUR = "#8a5a3c";
const FUR_DARK = "#6b4230";
const BELLY = "#c99a6b";
const PAD_PINK = "#d9a184";
const CREAM = "#f3e6c8";
const STRIPE = "#7f9fd6";
const BLANKET = "#4a68b5";
const BLANKET_LIGHT = "#8fb7ff";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const rem = (n: number) => `${n / 16}rem`;

/** One cut-out: an SVG over the box (x, y, w, h) that turns and stretches around `pin`. */
export function Cut({ x, y, w, h, pin, z, children, ref, className, style }: { x: number; y: number; w: number; h: number; pin?: [number, number]; z?: number; children: ReactNode; ref?: Ref<SVGSVGElement>; className?: string; style?: CSSProperties }) {
  return (
    <svg
      ref={ref}
      className={className}
      viewBox={`${x} ${y} ${w} ${h}`}
      style={{ position: "absolute", left: rem(x), top: rem(y), width: rem(w), height: rem(h), overflow: "visible", zIndex: z, transformOrigin: pin ? `${rem(pin[0] - x)} ${rem(pin[1] - y)}` : undefined, ...style }}
      aria-hidden
    >
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* What he lies on                                                     */
/* ------------------------------------------------------------------ */

/** Half the length of the mattress, and how high its near and far top edges are. */
export const MATTRESS = { half: 300, near: -42, far: -88 } as const;

export function Mattress({ pillow = true }: { pillow?: boolean }) {
  const stripes = Array.from({ length: 13 }, (_, i) => -264 + i * 44);
  return (
    <>
      <path d="M-280 -88H280q12 0 15 10l7 36H-302l7 -36q3 -10 15 -10z" fill="#fff6dd" {...ink} />
      <rect x="-302" y="-44" width="604" height="44" rx="15" fill={CREAM} {...ink} />
      {stripes.map((x) => (
        <path key={x} d={`M${x} -41V-3`} stroke={STRIPE} strokeWidth="5" />
      ))}
      {stripes.map((x) => (
        <path key={x} d={`M${x * 0.94} -85L${x} -47`} stroke={STRIPE} strokeWidth="4" opacity="0.5" />
      ))}
      <rect x="-302" y="-44" width="604" height="44" rx="15" fill="none" {...ink} />
      {pillow && <path d="M-292 -78C-306 -118 -286 -140 -258 -134 -226 -128 -190 -122 -168 -110 -150 -98 -154 -72 -176 -66 -212 -58 -262 -58 -292 -78z" fill="#e7ecff" {...ink} />}
    </>
  );
}

/** A person, the way bears think people look. */
export function Toy() {
  return (
    <g>
      <path d="M-9 22L-15 44M9 22L14 44" {...ink} strokeWidth="13" />
      <path d="M-9 22L-15 44M9 22L14 44" stroke="#39508f" strokeWidth="6" strokeLinecap="round" />
      <path d="M-14 -2L-31 14M14 -2L31 10" {...ink} strokeWidth="13" />
      <path d="M-14 -2L-31 14M14 -2L31 10" stroke="#f1c9a5" strokeWidth="6" strokeLinecap="round" />
      <path d="M-16 -8H16L18 26H-18z" fill="#f4553f" {...ink} strokeWidth="4.5" />
      <circle cy="-26" r="21" fill="#f1c9a5" {...ink} strokeWidth="4.5" />
      <path d="M-20 -31C-16 -52 16 -52 20 -31 8 -38 -8 -38 -20 -31z" fill="#5d3a26" {...ink} strokeWidth="4" />
      <circle cx="-8" cy="-24" r="3.6" fill={INK} />
      <circle cx="8" cy="-24" r="3.6" fill={INK} />
      <path d="M-8 -15q8 7 16 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* His face                                                            */
/* ------------------------------------------------------------------ */

export interface Look {
  /** One or both ears have heard something. */
  ears: "down" | "one" | "both";
  eyes: "shut" | "peek" | "open";
  /** Where open eyes look, -1 to 1. */
  at?: [number, number];
  mouth: "sleep" | "mumble" | "flat" | "smile";
  /** Offended. */
  brow?: boolean;
}

function Ear({ side, up, behind }: { side: -1 | 1; up: boolean; /** Seen from the back. */ behind?: boolean }) {
  return up ? (
    <g transform={`translate(${side * 60} -76) rotate(${side * 10})`}>
      <path d="M-27 26C-36 -10 -22 -34 0 -34 22 -34 36 -10 27 26z" fill={FUR} {...ink} />
      {!behind && <path d="M-14 20C-19 -4 -12 -19 0 -19 12 -19 19 -4 14 20z" fill={BELLY} />}
    </g>
  ) : (
    <g transform={`translate(${side * 66} -58) rotate(${side * 34})`}>
      <ellipse rx="29" ry="20" fill={FUR} {...ink} />
      <ellipse cy="3" rx="16" ry="9" fill={FUR_DARK} />
    </g>
  );
}

function Shut({ x }: { x: number }) {
  return <path d={`M${x - 15} -14q15 14 30 0`} fill="none" {...ink} strokeWidth="6.5" />;
}

/** His head, looking straight at us, with (0, 0) in the middle of it. */
export function Head({ look }: { look: Look }) {
  const [ax, ay] = look.at ?? [0, 0];
  const pupil = (x: number, small: boolean) => <circle cx={x + ax * 6} cy={-14 + ay * 6 + (small ? 4 : 0)} r="7.5" fill={INK} />;
  return (
    <g>
      <Ear side={-1} up={look.ears === "both"} />
      <Ear side={1} up={look.ears !== "down"} />
      <path d="M-88 10C-94 -46 -54 -80 0 -80 54 -80 94 -46 88 10 84 56 46 76 0 76 -46 76 -84 56 -88 10z" fill={FUR} {...ink} />
      <path d="M-16 -74l4 14M0 -77v15M16 -74l-4 14" fill="none" stroke={FUR_DARK} strokeWidth="5" strokeLinecap="round" />
      <ellipse cy="32" rx="46" ry="34" fill={BELLY} />
      {look.eyes === "shut" ? (
        <>
          <Shut x={-42} />
          <Shut x={42} />
        </>
      ) : look.eyes === "peek" ? (
        <>
          <Shut x={-42} />
          <ellipse cx="42" cy="-13" rx="16" ry="14" fill="#fff" {...ink} />
          {pupil(42, true)}
          <path d="M23 -15q0 -17 19 -17t19 17z" fill={FUR} {...ink} />
        </>
      ) : (
        <>
          <ellipse cx="-42" cy="-14" rx="16" ry="17" fill="#fff" {...ink} />
          <ellipse cx="42" cy="-14" rx="16" ry="17" fill="#fff" {...ink} />
          {pupil(-42, false)}
          {pupil(42, false)}
          {look.brow && <path d="M-61 -18q0 -17 19 -17t19 17zM23 -18q0 -17 19 -17t19 17z" fill={FUR} {...ink} />}
        </>
      )}
      {look.brow && <path d="M-68 -45L-26 -38M68 -45L26 -38" fill="none" {...ink} strokeWidth="9" />}
      <path d="M-19 4q19 -11 38 0 3 9 -7 15 -12 8 -24 0 -10 -6 -7 -15z" fill={INK} />
      <path d="M-9 6q6 -4 12 -2" stroke="#fff" strokeOpacity="0.6" strokeWidth="4" strokeLinecap="round" fill="none" />
      {look.mouth === "sleep" && <path d="M0 24V33M-21 33q10 13 21 0 11 13 21 0" fill="none" {...ink} />}
      {look.mouth === "smile" && <path d="M0 24V32M-24 30q24 26 48 0" fill="none" {...ink} />}
      {look.mouth === "flat" && <path d="M0 24V37M-17 39h34" fill="none" {...ink} />}
      {look.mouth === "mumble" && (
        <>
          <path d="M-22 35q22 -9 44 0 -1 27 -22 27t-22 -27z" fill="#7a1030" {...ink} />
          <path d="M-12 53q12 -9 24 0 -4 8 -12 8t-12 -8z" fill="#ff7b92" />
        </>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Lying on his back                                                   */
/* ------------------------------------------------------------------ */

/** The sole of a foot. */
function Sole({ x, y, turn, k = 1 }: { x: number; y: number; turn: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
      <path d="M-40 16C-46 -26 -26 -50 0 -50 26 -50 46 -26 40 16 36 42 18 50 0 50 -18 50 -36 42 -40 16z" fill={FUR} {...ink} />
      <ellipse cy="16" rx="24" ry="20" fill={PAD_PINK} />
      <ellipse cx="-24" cy="-13" rx="8" ry="9" fill={PAD_PINK} />
      <ellipse cx="-9" cy="-27" rx="8" ry="9.5" fill={PAD_PINK} />
      <ellipse cx="9" cy="-27" rx="8" ry="9.5" fill={PAD_PINK} />
      <ellipse cx="24" cy="-13" rx="8" ry="9" fill={PAD_PINK} />
    </g>
  );
}

export function Feet() {
  return (
    <>
      <Sole x={206} y={-150} turn={-6} k={0.94} />
      <Sole x={258} y={-116} turn={20} />
    </>
  );
}

export function Belly() {
  return (
    <>
      <path d="M-186 -66C-212 -130 -160 -196 -92 -204 -44 -212 -8 -238 48 -238 138 -238 206 -168 196 -66z" fill={FUR} {...ink} />
      <path d="M-66 -168C-34 -196 6 -222 52 -222 106 -222 150 -188 160 -146 100 -112 -6 -116 -66 -168z" fill={BELLY} />
    </>
  );
}

/** Too small for him. */
const SPREAD = "M86 -196C132 -186 196 -140 222 -70L230 -22Q213 -11 196 -22 179 -11 162 -22 145 -11 128 -22 111 -11 94 -22 77 -11 60 -22L58 -76C58 -120 66 -164 86 -196z";
export function Blanket() {
  return (
    <>
      <path d={SPREAD} fill={BLANKET} {...ink} />
      <path d="M59 -98C112 -84 172 -84 214 -90L223 -68C176 -62 110 -62 58 -74z" fill={BLANKET_LIGHT} />
      <path d={SPREAD} fill="none" {...ink} />
    </>
  );
}

/** A furry arm along a path, with a paw at its end. `root`: where it grows out of the rest of him, without an outline. */
export function FurArm({ d, x, y, turn = 0, width = 46, root }: { d: string; x: number; y: number; turn?: number; width?: number; root?: readonly [number, number] }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + 10} strokeLinecap="round" />
      <path d={d} fill="none" stroke={FUR} strokeWidth={width} strokeLinecap="round" />
      {root && <circle cx={root[0]} cy={root[1]} r={width / 2 + 6} fill={FUR} />}
      <g transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path d="M-20 -26C6 -36 34 -22 34 0 34 22 6 36 -20 26" fill={FUR} {...ink} />
        <path d="M31 -11q-9 2 -14 0M34 1q-10 2 -16 0M30 13q-8 1 -13 -1" fill="none" {...ink} strokeWidth="4" />
      </g>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sitting up, standing, and turning his back on everybody              */
/* ------------------------------------------------------------------ */

/** His body from the front, without head and arms. It rests at y = -66. */
export function Seat({ legs }: { legs: "sit" | "stand" }) {
  return (
    <>
      {legs === "stand" && (
        <g data-legs="">
          <path d="M-52 -84V-10M52 -84V-10" stroke={INK} strokeWidth="74" strokeLinecap="round" fill="none" />
          <path d="M-52 -84V-10M52 -84V-10" stroke={FUR} strokeWidth="64" strokeLinecap="round" fill="none" />
        </g>
      )}
      <path d="M-124 -70C-150 -128 -118 -208 0 -208 118 -208 150 -128 124 -70 96 -54 -96 -54 -124 -70z" fill={FUR} {...ink} />
      <path d="M-74 -74C-86 -120 -58 -164 0 -164 58 -164 86 -120 74 -74 44 -66 -44 -66 -74 -74z" fill={BELLY} />
      {legs === "sit" && (
        <>
          <Sole x={-128} y={-84} turn={-18} k={0.92} />
          <Sole x={128} y={-84} turn={18} k={0.92} />
        </>
      )}
    </>
  );
}

/** Folded. */
export function Folded() {
  const far = "M98 -172Q142 -112 92 -102L-10 -110";
  const near = "M-98 -172Q-146 -106 -92 -92L44 -106";
  return (
    <>
      <path d={far} fill="none" stroke={INK} strokeWidth="50" strokeLinecap="round" />
      <path d={far} fill="none" stroke={FUR} strokeWidth="40" strokeLinecap="round" />
      <path d={near} fill="none" stroke={INK} strokeWidth="50" strokeLinecap="round" />
      <path d={near} fill="none" stroke={FUR} strokeWidth="40" strokeLinecap="round" />
      <path d="M62 -118q-10 3 -16 1M65 -106q-11 2 -18 0M61 -95q-9 0 -14 -2" fill="none" {...ink} strokeWidth="4" />
    </>
  );
}

/** From behind, with the blanket over one ear. */
const PULLED = "M-134 -196C-60 -232 60 -230 130 -206 208 -178 246 -128 246 -70L250 -18Q230 -7 212 -18 194 -7 176 -18 158 -7 140 -18 122 -7 104 -18 86 -7 68 -18 50 -7 32 -18 14 -7 -4 -18 -22 -7 -40 -18 -58 -7 -76 -18 -94 -7 -112 -18 -130 -7 -148 -18C-150 -60 -118 -90 -112 -120 -106 -150 -118 -178 -134 -196z";
export function Back() {
  return (
    <>
      <g transform="translate(-206 -134)">
        <Ear side={-1} up behind />
        <Ear side={1} up behind />
        <path d="M-84 10C-90 -44 -50 -76 2 -76 56 -76 92 -40 86 12 80 56 42 70 0 70 -44 70 -80 52 -84 10z" fill={FUR} {...ink} />
      </g>
      <Sole x={262} y={-108} turn={24} k={0.8} />
      <path d={PULLED} fill={BLANKET} {...ink} />
      <path d="M-124 -92C-20 -78 150 -78 242 -98L246 -74C150 -54 -30 -54 -136 -68z" fill={BLANKET_LIGHT} />
      <path d={PULLED} fill="none" {...ink} />
    </>
  );
}

/** One of the five letters that say he is asleep. Its size is its height. */
export function Zed({ size }: { size: number }) {
  return (
    <svg viewBox="-16 -16 32 32" style={{ width: rem(size), height: rem(size), overflow: "visible", display: "block" }} aria-hidden>
      <path d="M-10 -11H10L-10 11H10" fill="none" stroke={INK} strokeWidth="13" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M-10 -11H10L-10 11H10" fill="none" stroke="#fff6dd" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
