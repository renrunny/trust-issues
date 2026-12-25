"use client";

/** A small town museum after closing time, and everything in it that isn't alive. */

import { useRef, type CSSProperties, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { cx, ems } from "@/hub/kit";
import { Paint, Place, useFrames } from "@/party";
import { Blob } from "./Blob";
import { drawing, facing, recipe, seedOf, twistOf, type BlobId } from "./blobs";
import { BODIES } from "./parts";
import type { View } from "./rules";
import { FLOOR, FRAME, LEDGE } from "./stage";

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const CREAM = "#fff3dc";
const WALL = "#4f7f86";
const DEEP = "#2f5058";
const HONEY = "#c99a5b";
const WOOD = "#a9693a";
const BRASS = "#d9a441";
const RED = "#b0423c";

/** Where the wall's rail is: pictures come down from behind it. */
const RAIL = -4;

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

/** One long plain wall. The only visitor is a moth, and it is here for the lamps. */
export function Museum({ table }: TvProps<View>) {
  const moth = useRef<SVGSVGElement>(null);
  const wings = useRef<SVGGElement>(null);
  useFrames(table, () => {
    if (table.calm || !moth.current) return;
    const s = performance.now() / 1000;
    // Slow loops that never quite repeat, and that stay clear of the seconds in the final's corner.
    const x = 560 + 500 * Math.sin(s * 0.11) + 46 * Math.sin(s * 0.9);
    const y = 46 + 24 * Math.sin(s * 0.47) + 10 * Math.sin(s * 2.1);
    moth.current.style.transform = `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)`;
    if (wings.current) wings.current.style.transform = `scaleY(${(0.35 + 0.65 * Math.abs(Math.sin(s * 9))).toFixed(2)})`;
  });
  return (
    <Place sky={DEEP} ground={HONEY}>
      {/* This game's scene begins a little higher than the usual one. */}
      <Paint>
        <g transform="translate(0 -9.6)">
          <rect x="-700" y="-200" width="2600" height="900" fill={WALL} />
          <rect x="-700" y="-200" width="2600" height={200 + RAIL - 12} fill={DEEP} />
          <rect x="-700" y={RAIL - 12} width="2600" height="12" fill="#1f3a42" />
          <rect x="-700" y={RAIL} width="2600" height="5" fill="#3f6a72" />
          <rect x="-700" y={FLOOR - 26} width="2600" height="26" fill={DEEP} />
          <rect x="-700" y={FLOOR - 26} width="2600" height="5" fill="#41707a" />
          <rect x="-700" y={FLOOR} width="2600" height="500" fill={HONEY} />
          <rect x="-700" y={FLOOR} width="2600" height="9" fill="#a87d45" />
          <path d={`M-700 ${FLOOR + 48}H1900M-700 ${FLOOR + 112}H1900M-700 ${FLOOR + 194}H1900M-560 ${FLOOR + 9}v39M120 ${FLOOR + 48}v64M760 ${FLOOR + 9}v39M1130 ${FLOOR + 48}v64M430 ${FLOOR + 112}v82M980 ${FLOOR + 112}v82M1620 ${FLOOR + 9}v39`} stroke="#b98a4d" strokeWidth="3.5" fill="none" />
        </g>
      </Paint>
      {!table.calm && (
        <Paint moves ref={moth}>
          <g ref={wings} fill="#e9dcc0">
            <path d="M0 0c-3 -12 -15 -16 -19 -9s6 12 19 9z" />
            <path d="M0 0c3 -12 15 -16 19 -9s-6 12 -19 9z" />
            <path d="M0 -4v11" stroke="#8a7a5c" strokeWidth="4" strokeLinecap="round" />
          </g>
        </Paint>
      )}
    </Place>
  );
}

/** Something drawn in scene units around its own (0, 0): the point it stands on or hangs from. */
export function Prop({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 16 16" className={cx("sad-prop", className)} style={style} aria-hidden>
      {children}
    </svg>
  );
}

/** The ledge along the bottom of the TV, for the collection. */
export function Ledge() {
  return (
    <Prop>
      <rect x="-700" y={LEDGE} width="2600" height="700" fill="#7c4a2a" {...ink} />
      <rect x="-700" y={LEDGE} width="2600" height="13" fill="#a4693c" {...ink} />
    </Prop>
  );
}

/** The upper half of a large family stands on this. */
export function Landing({ y }: { y: number }) {
  return (
    <Prop>
      <path d={`M150 ${y}v44M1066 ${y}v44M608 ${y}v44`} stroke={INK} strokeWidth="22" strokeLinecap="round" />
      <path d={`M150 ${y}v44M1066 ${y}v44M608 ${y}v44`} stroke="#7c4a2a" strokeWidth="13" strokeLinecap="round" />
      <rect x="-700" y={y - 9} width="2600" height="24" fill="#a4693c" {...ink} />
    </Prop>
  );
}

/** Two lines of about the same length, or one if there is nowhere to break it. */
export function halves(name: string): string[] {
  const words = name.split(" ");
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longer = (lines: string[]) => Math.max(...lines.map(ems));
  return cuts.reduce((best, cut) => (longer(cut) < longer(best) ? cut : best), [name]);
}

/**
 * What the family's words are printed on. The type is as large as the longest
 * word allows; a long name takes two lines where there is room for them.
 */
export function Brass({ children, size = 1.9, width, two, shown = 1, className, style }: { children: string; /** In rem. */ size?: number; /** The most a plate may take: in scene units on the TV, a CSS length on a phone. */ width: number | string; /** May go over two lines. */ two?: boolean; /** The share of its letters that are up already. */ shown?: number; className?: string; style?: CSSProperties }) {
  const longest = (lines: string[]) => Math.max(...lines.map(ems)) * 1.06;
  const fits = (lines: string[]) => (typeof width === "string" ? size : Math.min(size, (width / 16 - 1.5) / longest(lines)));
  const pair = halves(children);
  const lines = two && fits([children]) < 0.85 * fits(pair) ? pair : [children];
  const letters = [...children];
  // Somebody may have set large type on their phone, so the width decides there and not the rem.
  const fontSize = typeof width === "string" ? `min(${size}rem, ${width} / ${(longest(lines) + 1.4).toFixed(2)})` : `${fits(lines).toFixed(2)}rem`;
  return (
    <span className={cx("sad-brass", className)} style={{ fontSize, ...style }}>
      {shown >= 1 ? (
        lines.map((line, i) => <span key={i}>{line}</span>)
      ) : (
        <span>
          {letters.map((c, i) => (
            <span key={i} style={{ opacity: i < shown * letters.length ? 1 : 0 }}>
              {c}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Pictures                                                            */
/* ------------------------------------------------------------------ */

/** "day": the lamp is off, and everything can be seen anyway. "none": it stands somewhere without a lamp. */
export type Light = "off" | "day" | "none" | "warm" | "mint" | "coral";

/** The same creature as nothing but a shadow. */
function Shade({ id }: { id: BlobId }) {
  const b = drawing(id);
  const side = Math.max(96, b.box.w, b.box.h);
  return (
    <svg viewBox={`${b.box.x + b.box.w / 2 - side / 2} ${b.box.y + b.box.h / 2 - side / 2} ${side} ${side}`} aria-hidden>
      <g stroke="#41585e" strokeLinecap="round" strokeLinejoin="round">
        {[...b.base, ...b.over].map((s, i) => (
          <path key={i} d={s.d} fill={s.w ? "none" : "#41585e"} strokeWidth={s.w + 9} />
        ))}
        {b.hat && <path d={b.hat} fill="#41585e" strokeWidth={9} />}
      </g>
    </svg>
  );
}

/** Nobody has touched this one in a while. */
function Cobweb() {
  return (
    <g fill="none" stroke="#8f8772" strokeWidth="2.6" strokeLinecap="round" opacity="0.85">
      <path d="M17 17L88 34M17 17L70 70M17 17L34 88" />
      <path d="M48 24q0 12 -7 17t-17 7M66 29q0 20 -12 25t-25 12M82 33q-2 28 -20 29t-28 20" />
      <path d="M150 17v46" />
      <circle cx="150" cy="69" r="6" fill="#5b5545" stroke="none" />
      <path d="M144 66l-7 -5M144 71l-8 3M156 66l7 -5M156 71l8 3" />
    </g>
  );
}

/**
 * A wooden frame with a lamp above it. FRAME units wide at full size; size it
 * with a scale() around it. In the dark there is only a shadow to be seen.
 */
export function Picture({ blob, light, cord, bare }: { blob: BlobId | null; light: Light; /** Hangs on a cord that goes up as far as anybody can see. */ cord?: boolean; /** Empty, and has been for some time. */ bare?: boolean }) {
  const s = FRAME;
  return (
    <div className="sad-picture" data-light={light}>
      {light !== "none" && (
        <svg viewBox={`0 0 ${s} ${s}`} className="sad-cone" aria-hidden>
          <path d={`M72 -20H154L${s + 34} ${s + 22}H-34z`} />
        </svg>
      )}
      <svg viewBox={`0 0 ${s} ${s}`} aria-hidden>
        {light === "none" ? null : cord ? <path d={`M38 6L${s / 2} -62L${s - 38} 6M${s / 2} -62V-900`} fill="none" stroke="#1d2f36" strokeWidth="4" /> : <path d={`M46 6L${s / 2} -40L${s - 46} 6`} fill="none" stroke="#1d2f36" strokeWidth="4" />}
        <rect x="3" y="3" width={s - 6} height={s - 6} rx="7" fill={WOOD} {...ink} />
        <path d={`M9 ${s - 10}V9H${s - 10}`} fill="none" stroke="#cf9459" strokeWidth="4" strokeLinecap="round" />
        <rect x="17" y="17" width={s - 34} height={s - 34} rx="2" fill="#93a7a5" {...ink} />
        {bare && <Cobweb />}
      </svg>
      {blob && (
        <div className="sad-art">
          <Shade id={blob} />
        </div>
      )}
      <div className="sad-lit">
        <svg viewBox={`0 0 ${s} ${s}`} aria-hidden>
          <rect x="17" y="17" width={s - 34} height={s - 34} rx="2" fill={CREAM} {...ink} />
          {bare && <Cobweb />}
        </svg>
        {blob && (
          <div className="sad-art">
            <Blob id={blob} />
          </div>
        )}
      </div>
      {light !== "none" && (
        <svg viewBox={`0 0 ${s} ${s}`} aria-hidden>
          <path d={`M${s / 2} 8V-14`} stroke={INK} strokeWidth="13" strokeLinecap="round" />
          <path d={`M${s / 2} 8V-14`} stroke={BRASS} strokeWidth="5" strokeLinecap="round" />
          <path d="M70 -8q0 -20 20 -20h46q20 0 20 20z" fill={BRASS} {...ink} />
          <path className="sad-bulb" d="M78 -7h70" strokeWidth="6" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

/** What hangs over the empty frames until somebody pulls. FRAME units wide. */
export function Cloth() {
  const s = FRAME;
  return (
    <svg viewBox={`0 0 ${s} ${s}`} className="sad-cloth" aria-hidden>
      <path d={`M-10 -4Q${s / 2} -14 ${s + 10} -4L${s + 15} ${s + 8}q-22 17 -42 0t-42 0t-41 0t-42 0t-42 0t-42 0z`} fill={RED} {...ink} />
      <path d={`M28 20q-6 90 -10 190M76 28q2 90 -4 172M${s - 78} 26q-2 96 8 178M${s - 28} 20q4 90 12 186`} fill="none" stroke={INK} strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** A phone, held up: this is where it was, the whole time. 78 x 114 units around its bottom middle. */
export function LitPhone({ at, blob }: { at: number; blob: BlobId }) {
  return (
    <div className="sad-phone">
      <Prop>
        <rect x="-39" y="-114" width="78" height="114" rx="11" fill="#2a2350" {...ink} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={i % 2 ? 2 : -32} y={-105 + Math.floor(i / 2) * 33} width="30" height="30" rx="4" fill={i === at ? CREAM : "#4a4279"} />
        ))}
      </Prop>
      <div className="sad-phone-here" style={{ left: `${(at % 2 ? 3.5 : -30.5) / 16}rem`, top: `${(-103.5 + Math.floor(at / 2) * 33) / 16}rem` }}>
        <Blob id={blob} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Creatures off the wall                                              */
/* ------------------------------------------------------------------ */

/** Those that never had legs are given some for the occasion. And socks. */
const bareBottomed = (id: BlobId): boolean => recipe(seedOf(id)).legs === null && twistOf(id) !== "leg";
/** How far such legs reach below the creature, in its own units. */
const LEGS = 25;

/** Where legs would join the body, had it been given any. */
function joints(id: BlobId): [number, number][] {
  const r = recipe(seedOf(id));
  const { box } = drawing(id);
  const twist = twistOf(id);
  // Upside down it stands on whatever is lowest.
  if (twist === "upside") return [-13, 13].map((dx) => [box.x + box.w / 2 + dx, box.y + box.h * 0.55]);
  const flip = r.flip !== (twist === "mirror") ? -1 : 1;
  return BODIES[r.body].feet.map(([x, y]): [number, number] => [x * flip, y - 6]).sort((a, b) => a[0] - b[0]);
}

/** One of the loaned legs: thin, black, and in a sock that points where the creature is going. */
function LoanLeg({ x, y, to, face }: { x: number; y: number; to: number; face: 1 | -1 }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${x} ${y}V${to - 3}`} stroke={INK} strokeWidth="5.5" />
      <path d={`M${x} ${to - 15}V${to - 5}h${8 * face}`} stroke={INK} strokeWidth="14" />
      <path d={`M${x} ${to - 15}V${to - 5}h${8 * face}`} stroke="#fff" strokeWidth="7.5" />
      <path d={`M${x - 3.6} ${to - 14}h7.2`} stroke="#e0523f" strokeWidth="4.5" strokeLinecap="butt" />
    </g>
  );
}

/**
 * A creature standing on its own feet at (0, 0). `unit` is how many scene
 * units one of its own is worth, the same for all of them, so that long legs
 * look long.
 */
export function Creature({ id, unit, legs, walking, children }: { id: BlobId; unit: number; /** Lend it legs if it has none. */ legs?: boolean; walking?: boolean; children?: ReactNode }) {
  const { box } = drawing(id);
  const side = Math.max(96, box.w, box.h);
  const loan = legs && bareBottomed(id);
  const below = (side - box.h) / 2 - (loan ? LEGS : 0);
  const width = (side * unit) / 16;
  const view = `${box.x + box.w / 2 - side / 2} ${box.y + box.h / 2 - side / 2} ${side} ${side}`;
  return (
    <div className="sad-creature" data-walking={walking ? "" : undefined} style={{ width: `${width}rem`, marginLeft: `${-width / 2}rem`, transform: `translateY(${(below * unit) / 16}rem)` }}>
      {loan && (
        <svg viewBox={view} className="sad-loan" aria-hidden>
          {joints(id).map(([x, y], i) => (
            <g key={i} className="sad-leg" style={{ transformOrigin: `${x}px ${y}px` }}>
              <LoanLeg x={x} y={y} to={box.y + box.h + LEGS} face={facing(id)} />
            </g>
          ))}
        </svg>
      )}
      <Blob id={id} />
      {children}
    </div>
  );
}

/** How tall it is on its feet, in scene units. */
export const tall = (id: BlobId, unit: number, legs = false): number => (drawing(id).box.h + (legs && bareBottomed(id) ? LEGS : 0)) * unit;

/** For whatever has no name yet: the plate on it is still empty. Its top is at (0, 0). */
export function Plinth() {
  return (
    <Prop>
      <path d="M-104 6L-116 116H116L104 6z" fill="#e8dcc4" {...ink} />
      <path d="M62 8L72 114H113L102 8z" fill="#c9b999" />
      <path d="M-104 6L-116 116H116L104 6z" fill="none" {...ink} />
      <rect x="-128" y="-8" width="256" height="22" rx="5" fill="#fff3dc" {...ink} />
      <rect x="-62" y="38" width="124" height="44" rx="6" fill={BRASS} {...ink} />
    </Prop>
  );
}

/** A small stage, and somebody has found a carpet for it. The top is at (0, 0). A plank leads up to it from wherever the star comes in. */
export function Podium({ from }: { from: 1 | -1 }) {
  return (
    <Prop>
      <rect x={from < 0 ? -860 : 240} y="0" width="620" height="26" fill="#a4693c" {...ink} />
      <path d="M-262 6V180q0 26 262 26t262 -26V6z" fill="#7c4a2a" {...ink} />
      <ellipse cx="0" cy="6" rx="262" ry="26" fill={RED} {...ink} />
      <ellipse cx="0" cy="5" rx="226" ry="18" fill="none" stroke="#e3a24a" strokeWidth="4" />
    </Prop>
  );
}

/** Light on the floor around whoever it is about. */
export function Pool({ wide, bad }: { wide: number; bad?: boolean }) {
  return (
    <Prop>
      <ellipse cx="0" cy="0" rx={wide} ry="26" fill={bad ? "var(--color-coral)" : "#fff6dc"} opacity={bad ? 0.6 : 0.5} />
    </Prop>
  );
}

/** One lamp somewhere above, and what it lights. `to` is the middle of the pool on the floor. */
export function Beam({ x, to, wide, warm }: { x: number; to: number; wide: number; warm?: boolean }) {
  return (
    <Prop>
      <path d={`M${x - 26} -4H${x + 26}L${x + wide} ${to}q0 26 ${-wide} 26t${-wide} -26z`} fill={warm ? "#ffe9a8" : "#fff6dc"} opacity="0.26" />
      <ellipse cx={x} cy={to} rx={wide} ry="26" fill="#fff6dc" opacity="0.22" />
    </Prop>
  );
}

/** Long enough for whoever shares the win. The seat is at (0, 0). */
export function Bench({ width }: { width: number }) {
  const half = width / 2;
  return (
    <Prop>
      <path d={`M${-half + 26} 10v66M${half - 26} 10v66`} stroke={INK} strokeWidth="24" strokeLinecap="round" />
      <path d={`M${-half + 26} 10v66M${half - 26} 10v66`} stroke="#7c4a2a" strokeWidth="14" strokeLinecap="round" />
      <rect x={-half} y="-4" width={width} height="24" rx="6" fill="#a4693c" {...ink} />
    </Prop>
  );
}

/** The blue hat of the lookalikes, on a person. (0, 0) is the crown of their head. */
export function BlueHat() {
  return <path d="M-46 8V-7H-28L-25 -62H26L29 -7H47V8z" fill="#4f6bd8" {...ink} strokeWidth={5} transform="rotate(-5)" />;
}
