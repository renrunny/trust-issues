"use client";

/** The Museum of This House: the hall, the frames, and what lies about in it. */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place, useBeats } from "@/party";
import { RAISE } from "./engine";
import type { Picture } from "./museum";
import { CANVAS, PictureArt } from "./pictures";
import type { View } from "./rules";
import { FRAME, PLINTH } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* The hall                                                            */
/* ------------------------------------------------------------------ */

const PANELS = Array.from({ length: 16 }, (_, i) => -696 + i * 163);

/** A quiet green wall, dark wood from the waist down, a red rug that has seen things. The hub's bars sit on top of both ends. */
export function Hall({ view, table }: TvProps<View>) {
  const raise = view.phase === "raise";
  // Dark for three, two, one. Somebody hits the switch together with SHOW IT.
  const up = useBeats(table, raise ? [RAISE.up] : [], undefined, table.step) > 0;
  const dark = view.phase === "brief" ? 0.5 : raise && !up ? 0.62 : 0;
  return (
    <Place sky="#12302f" ground="#1c1420">
      <Paint>
        <defs>
          <linearGradient id="potato-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#12302f" />
            <stop offset="0.3" stopColor="#1b423e" />
            <stop offset="1" stopColor="#24564f" />
          </linearGradient>
          <linearGradient id="potato-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c9b391" />
            <stop offset="0.36" stopColor="#a48c70" />
            <stop offset="0.62" stopColor="#4a3a3a" />
            <stop offset="1" stopColor="#1c1420" />
          </linearGradient>
        </defs>
        <rect x="-700" y="-80" width="2600" height="412" fill="url(#potato-wall)" />
        {/* Panelling */}
        <rect x="-700" y="330" width="2600" height="104" fill="#5b3a29" />
        {PANELS.map((x) => (
          <g key={x}>
            <rect x={x} y="350" width="135" height="60" rx="3" fill="#4d2f22" />
            <path d={`M${x} 410V350H${x + 135}`} fill="none" stroke="#3a2119" strokeWidth="4" strokeLinejoin="round" />
          </g>
        ))}
        <rect x="-700" y="322" width="2600" height="15" fill="#7a5136" />
        <path d="M-700 322H1900M-700 337H1900" stroke={INK} strokeWidth="4" />
        <rect x="-700" y="420" width="2600" height="16" fill="#7a5136" />
        <path d="M-700 420H1900M-700 436H1900" stroke={INK} strokeWidth="4" />
        {/* Floor */}
        <rect x="-700" y="436" width="2600" height="470" fill="url(#potato-floor)" />
        <path d="M-700 452H1900M-700 476H1900M-700 512H1900" stroke={INK} strokeOpacity="0.13" strokeWidth="3" />
        {/* Rug */}
        <g stroke="#f0dfbd" strokeWidth="5" strokeLinecap="round">
          {Array.from({ length: 9 }, (_, i) => {
            const y = 462 + i * 9.6;
            const x = 66 - i * 6.4;
            return <path key={i} d={`M${x} ${y}h-19M${1216 - x} ${y}h19`} />;
          })}
        </g>
        <path d="M70 457H1146L1208 546H8z" fill="#a9473f" {...ink} strokeWidth="4.5" />
        <path d="M98 466H1118L1163 536H53z" fill="none" stroke="#e8c79a" strokeOpacity="0.55" strokeWidth="4" />
        <path d="M190 492h70l14 12h-92zM888 516h112l8 10H880z" fill="#b85a4e" opacity="0.7" />
      </Paint>
      <Paint style={{ opacity: dark, transition: `opacity ${up && !table.calm ? 0.1 : 0.6}s` }}>
        <rect x="-700" y="-100" width="2600" height="1100" fill="#07151a" />
      </Paint>
    </Place>
  );
}

/** What the guides stand on. The brass plate on its front is for one short remark. */
export function Plinth({ children }: { children?: ReactNode }) {
  const { x, top, bottom, w } = PLINTH;
  const l = x - w / 2;
  return (
    <>
      <svg className="party-paint absolute inset-0" viewBox="0 0 1216 528" aria-hidden>
        <ellipse cx={x} cy={bottom + 3} rx={w / 2 + 16} ry="9" fill="#000" opacity="0.25" />
        <path d={`M${l + 20} ${top - 12}H${l + w - 20}L${l + w} ${top + 4}V${bottom}H${l}V${top + 4}z`} fill="#e9dfcb" {...ink} strokeWidth="4.5" />
        <path d={`M${l + 2} ${top + 6}H${l + w - 2}V${bottom - 2}H${l + 2}z`} fill="#cbbda2" />
        <path d={`M${l} ${top + 4}H${l + w}`} {...ink} strokeWidth="4" />
        <path d={`M${l + 20} ${top - 12}H${l + w - 20}L${l + w} ${top + 4}V${bottom}H${l}V${top + 4}z`} fill="none" {...ink} strokeWidth="4.5" />
      </svg>
      {children && (
        <span className="potato-brass potato-tag" style={{ left: `${x / 16}rem`, top: `${(top + 6) / 16}rem` }}>
          {children}
        </span>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

const OPEN = { x: 18, y: 18 } as const;

/** Gold, a little too grand for what goes in it. `mat` is what you see while it is empty. */
export function Frame({ of, mat = "#17383a", children }: { of?: Picture; mat?: string; children?: ReactNode }) {
  const { w, h } = FRAME;
  const corner = (x: number, y: number) => <circle key={`${x}:${y}`} cx={x} cy={y} r="7" fill="#f6d277" {...ink} strokeWidth="3.4" />;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="potato-frame-art" aria-hidden>
      <svg x={OPEN.x} y={OPEN.y} width={CANVAS.w} height={CANVAS.h} viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}>
        <rect width={CANVAS.w} height={CANVAS.h} fill={mat} />
        {of && <PictureArt of={of} />}
      </svg>
      <path fillRule="evenodd" d={`M8 2H${w - 8}Q${w - 2} 2 ${w - 2} 8V${h - 8}Q${w - 2} ${h - 2} ${w - 8} ${h - 2}H8Q2 ${h - 2} 2 ${h - 8}V8Q2 2 8 2zM18 18V${h - 18}H${w - 18}V18z`} fill="#e8b84a" />
      <path d={`M10 10H${w - 10}V${h - 10}H10z`} fill="none" stroke="#b98429" strokeWidth="3.5" />
      <path d={`M8 2H${w - 8}Q${w - 2} 2 ${w - 2} 8V${h - 8}Q${w - 2} ${h - 2} ${w - 8} ${h - 2}H8Q2 ${h - 2} 2 ${h - 8}V8Q2 2 8 2zM18 18V${h - 18}H${w - 18}V18z`} fill="none" {...ink} strokeWidth="4" />
      {corner(9, 9)}
      {corner(w - 9, 9)}
      {corner(9, h - 9)}
      {corner(w - 9, h - 9)}
      {children}
    </svg>
  );
}

/** An old bedsheet over a frame. Nobody is supposed to look. */
export function Sheet({ children }: { children?: ReactNode }) {
  return (
    <svg viewBox="0 0 168 118" className="potato-frame-art" aria-hidden>
      <path d="M-5 6C20 -9 60 -5 84 -6S150 -9 173 6C177 40 172 84 178 122L160 116L144 128L122 117L100 129L80 118L58 129L36 117L18 127L-10 121C-4 84 -9 42 -5 6z" fill="#ddd3bf" {...ink} strokeWidth="4.5" />
      <path d="M173 6C177 40 172 84 178 122L160 116L144 128L134 122C146 84 150 40 146 -3C158 -2 168 2 173 6z" fill="#b8ac97" opacity="0.75" />
      <path d="M18 12C24 50 18 82 20 108M52 4C48 44 58 80 56 112M112 3C116 40 106 78 110 110" fill="none" stroke="#a99d88" strokeWidth="4" strokeLinecap="round" />
      {children}
    </svg>
  );
}

/** A picture lamp and the light it throws. Drawn around the top middle of a frame. */
export function Lamp({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 168 30" className="potato-lamp" data-on={on ? "" : undefined} aria-hidden>
      <path className="potato-glow" d="M50 14H118L176 150H-8z" fill="#ffeeb0" />
      <path d="M84 30V12" stroke={INK} strokeWidth="9" />
      <path d="M84 30V12" stroke="#b98429" strokeWidth="3" />
      <rect x="46" y="3" width="76" height="13" rx="6.5" fill={on ? "#ffe9a3" : "#b98429"} {...ink} strokeWidth="4" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Things                                                              */
/* ------------------------------------------------------------------ */

const LUMPS = [
  "M-30 -4C-40 -20 -34 -44 -16 -48C-6 -62 16 -58 22 -46C38 -42 40 -20 30 -6C20 4 -20 4 -30 -4z",
  "M-34 -6C-36 -26 -30 -34 -20 -38C-16 -60 8 -66 16 -52C30 -52 40 -30 32 -8C22 2 -24 4 -34 -6z",
  "M-26 -4C-42 -14 -40 -36 -26 -42C-18 -56 -2 -54 6 -56C26 -58 32 -40 34 -28C38 -10 24 0 8 1C-6 2 -18 2 -26 -4z",
  "M-32 -4C-38 -22 -28 -30 -26 -44C-16 -58 4 -50 10 -56C28 -56 28 -38 34 -28C38 -12 28 2 6 1C-10 2 -24 2 -32 -4z",
];

/**
 * Something wrapped in brown paper: the TV has no idea what anybody has brought. Stands on (0, 0), about 72 wide and 60 high.
 * `small`: one of several still in the pile, with nothing on it and an outline that survives being drawn at a third of its size.
 */
export function Parcel({ shape = 0, small, mark = "?" }: { shape?: number; small?: boolean; mark?: string }) {
  return (
    <g>
      <path d={LUMPS[shape % LUMPS.length]} fill="#b98a58" {...ink} strokeWidth={small ? 10 : 4.5} />
      {small ? (
        <path d="M-32 -26Q0 -34 32 -26M2 -56Q-4 -30 0 -2" fill="none" stroke="#e9d3a6" strokeWidth="7" />
      ) : (
        <>
          <path d="M-24 -30l8 -6M20 -12l8 4M-20 -10l6 3" stroke="#8a6238" strokeWidth="4" strokeLinecap="round" />
          <Mark>{mark}</Mark>
        </>
      )}
    </g>
  );
}

/** On the paper: a question mark, or whose turn it is. */
function Mark({ children }: { children: string }) {
  return (
    <text x="1" y="-12" textAnchor="middle" fontSize="42" fontWeight="800" fill="#fff6dd" stroke={INK} strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" fontFamily="var(--ff-display), sans-serif">
      {children}
    </text>
  );
}

/** When the pile is empty there is always this. Stands on (0, 0). */
export function Sock({ colour = "#e9eef2", band = "#d8503f", mark }: { colour?: string; band?: string; mark?: string }) {
  return (
    <g>
      <path d="M-22 -56H4V-26C4 -18 10 -17 20 -13C32 -8 30 0 18 0H-4C-16 0 -23 -7 -22 -18z" fill={colour} {...ink} strokeWidth="4.5" />
      <path d="M-20 -50H2V-42H-20z" fill={band} />
      <path d="M-20 -14q10 1 12 12" fill="none" {...ink} strokeWidth="3.4" />
      {mark && <Mark>{mark}</Mark>}
    </g>
  );
}

/** What came back from the kitchen. */
export function Sack() {
  return (
    <g>
      <path d="M-34 -3C-48 -26 -30 -48 -12 -58L-16 -76Q0 -68 14 -77L10 -58C32 -48 44 -24 34 -3C22 5 -22 5 -34 -3z" fill="#c9b48c" {...ink} strokeWidth="4.5" />
      <path d="M-14 -58H12" {...ink} strokeWidth="6" />
      <path d="M-22 -30q6 -8 14 -4M6 -14q10 2 16 -8" fill="none" stroke="#8f7a52" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

export function Shoe() {
  return (
    <g>
      <path d="M-32 -38C-22 -34 -10 -34 -4 -40C4 -26 14 -22 28 -20C40 -18 42 -8 40 -2H-34C-38 -16 -34 -28 -32 -38z" fill="#5b7fd1" {...ink} strokeWidth="4.5" />
      <path d="M-36 -6H41V1H-36z" fill="#fff6dd" {...ink} strokeWidth="4" />
      <path d="M2 -30l-8 7M11 -25l-8 7" stroke="#fff6dd" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

export function Megaphone() {
  return (
    <g>
      <path d="M-6 -9L40 -30V30L-6 9z" fill="#ff7b5c" {...ink} strokeWidth="4.5" />
      <path d="M-22 -9H-6V9H-22Q-28 0 -22 -9z" fill="#fff6dd" {...ink} strokeWidth="4.5" />
      <path d="M40 -30q9 30 0 60" fill="#c94f36" {...ink} strokeWidth="4.5" />
    </g>
  );
}

/** Ready to print: its head is at (0, 0), the handle points down. */
export function Hammer() {
  return (
    <g>
      <path d="M-4 0H5V58H-4z" fill="#b98a58" {...ink} strokeWidth="4.5" />
      <path d="M-22 -14H18L26 -4L18 6H-22z" fill="#7d8799" {...ink} strokeWidth="4.5" />
    </g>
  );
}
