"use client";

/** The reading room at one in the morning, and the things in it. */

import { useImperativeHandle, useRef, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { cx } from "@/hub/kit";
import { Paint, Place } from "@/party";
import type { Cup as Drink } from "./engine";
import type { View } from "./rules";
import { CLOCK, DESK } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const ROSE = "#d98cb3";

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

const NIGHT = {
  top: "#152a30",
  wall: "#1f3a40",
  glow: "#e9a77d",
  case: "#4a2c22",
  edge: "#5b382b",
  dark: "#2c1a16",
  books: ["#5a3734", "#36504e", "#62523a", "#443a57"],
  floor: "#6b3f2c",
  joint: "#5b3425",
  low: "#3a2119",
  rug: "#7c4356",
  hem: "#9c5a71",
  glass: "#33557a",
  moon: "#f6e6b4",
  frame: "#4a2c22",
};
const MORNING: typeof NIGHT = {
  top: "#2f5a60",
  wall: "#477a7c",
  glow: "#ffe9a8",
  case: "#7d4d38",
  edge: "#93603f",
  dark: "#4d2e25",
  books: ["#9b5a50", "#5f8a83", "#a98d55", "#776696"],
  floor: "#a5694a",
  joint: "#935a3e",
  low: "#4a2b20",
  rug: "#b0647c",
  hem: "#cf8aa1",
  glass: "#ffe9a8",
  moon: "#ffe9a8",
  frame: "#7d4d38",
};

/** The boards of the shelves. The lowest is the ledge people can stand on. */
const BOARDS = [40, 128, 216, 374] as const;

/** Plain blocks, never the same twice, always the same. */
const books = (() => {
  const all: { x: number; y: number; w: number; h: number; c: number; lean: boolean }[] = [];
  let n = 7;
  const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const [i, y] of BOARDS.slice(1).entries()) {
    const room = y - BOARDS[i] - 26;
    for (let x = 6; x < 520; ) {
      const w = 13 + Math.floor(next() * 17);
      const h = Math.min(room, 52 + Math.floor(next() * (i === 2 ? 56 : 24)));
      const r = next();
      if (r < 0.09) x += 22 + Math.floor(next() * 34);
      else {
        all.push({ x, y, w, h, c: Math.floor(next() * 4), lean: r > 0.95 });
        x += w + (r > 0.95 ? 18 : 2);
      }
    }
  }
  return all;
})();

function Bay({ x, k }: { x: number; k: typeof NIGHT }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect y="28" width="532" height="430" fill={k.case} />
      <rect x="10" y="40" width="512" height="334" fill={k.dark} />
      {books.map((b) => (
        <rect key={`${b.x}:${b.y}`} x={b.x + 6} y={b.y - b.h} width={b.w} height={b.h} fill={k.books[b.c]} transform={b.lean ? `rotate(9 ${b.x + 6 + b.w} ${b.y})` : undefined} />
      ))}
      {BOARDS.slice(1).map((y) => (
        <rect key={y} x="6" y={y - 1} width="520" height="13" fill={k.edge} />
      ))}
      <rect x="-6" y="18" width="544" height="18" rx="3" fill={k.edge} />
      <rect x="-6" y="374" width="544" height="16" rx="3" fill={k.edge} />
      <path d="M20 402H252V446H20zM280 402H512V446H280z" fill="none" stroke={k.dark} strokeWidth="5" strokeLinejoin="round" />
    </g>
  );
}

function Room({ k, morning }: { k: typeof NIGHT; morning?: boolean }) {
  return (
    <>
      <rect x="-700" y="-160" width="2600" height="620" fill={k.wall} />
      <rect x="-700" y="-160" width="2600" height="142" fill={k.top} />
      <rect x="-700" y="-22" width="2600" height="8" fill={k.edge} opacity="0.55" />
      {/* The only light there is, on the wall behind her */}
      {!morning && (
        <g fill={k.glow}>
          <circle cx="450" cy="336" r="330" opacity="0.09" />
          <circle cx="440" cy="342" r="205" opacity="0.13" />
        </g>
      )}
      {/* One tall window */}
      <g transform="translate(424 0)">
        <path d="M-44 262V52A44 44 0 0 1 44 52V262z" fill={k.glass} stroke={k.frame} strokeWidth="11" strokeLinejoin="round" />
        {!morning && <circle cx="-9" cy="86" r="27" fill={k.moon} />}
        <path d="M0 10V262M-42 128H42M-42 196H42" stroke={k.frame} strokeWidth="6" />
        <rect x="-56" y="258" width="112" height="13" rx="3" fill={k.edge} />
      </g>
      <Bay x={-698} k={k} />
      <Bay x={-166} k={k} />
      <Bay x={850} k={k} />
      <Bay x={1382} k={k} />
      <rect x="-700" y="444" width="2600" height="14" fill={k.dark} />
      <rect x="-700" y="456" width="2600" height="460" fill={k.floor} />
      <g stroke={k.joint} strokeWidth="4" fill="none">
        <path d="M-700 480H1900M-700 514H1900M-700 560H1900" />
        {Array.from({ length: 30 }, (_, i) => (
          <path key={i} d={`M${-690 + i * 88} 458V480M${-650 + i * 88} 480V514M${-690 + i * 88} 514V560`} />
        ))}
      </g>
      {/* Morning, coming in at an angle */}
      {morning && <path d="M384 262H464L720 640H540z" fill={k.glow} opacity="0.3" />}
      <rect x="-700" y="556" width="2600" height="360" fill={k.low} />
      <ellipse cx={DESK.x} cy="500" rx="312" ry="34" fill={k.rug} />
      <ellipse cx={DESK.x} cy="500" rx="284" ry="27" fill="none" stroke={k.hem} strokeWidth="5" />
    </>
  );
}

/** The whole wall behind the hub's frame. It is one in the morning, until it isn't. */
export function Library({ view }: TvProps<View>) {
  return (
    <Place sky={NIGHT.top} ground={NIGHT.low}>
      <Paint>
        <Room k={NIGHT} />
      </Paint>
      {view.phase === "over" && (
        <div className="shushing-dawn">
          <Paint>
            <Room k={MORNING} morning />
          </Paint>
        </div>
      )}
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* Her desk                                                            */
/* ------------------------------------------------------------------ */

/** `plain`: without the drawers, when there are names on it. */
export function Desk({ plain }: { plain?: boolean }) {
  const { x, y, w } = DESK;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-w / 2 + 14} 14H${w / 2 - 14}V96H${-w / 2 + 14}z`} fill="#6f4432" {...ink} strokeWidth={6} />
      {!plain && (
        <>
          <path d={`M${-w / 2 + 34} 34H-116V80H${-w / 2 + 34}zM116 34H${w / 2 - 34}V80H116z`} fill="#5d3829" {...ink} strokeWidth={5} />
          <path d="M-160 57h12M154 57h12" {...ink} stroke="#ffcc3d" strokeWidth={7} />
          <path d="M-94 34H94V96H-94z" fill="#4c2d22" {...ink} strokeWidth={5} />
        </>
      )}
      <rect x={-w / 2} y="0" width={w} height="20" rx="6" fill="#8a573e" {...ink} strokeWidth={6} />
    </g>
  );
}

/** Dusty rose, with a cone of light that ends on her desk. Its foot stands at (0, 0). */
export function Lamp({ off }: { off?: boolean }) {
  return (
    <g>
      {!off && <path d="M-34 -46L-38 0H60L34 -46z" fill="#ffd9a3" opacity="0.4" />}
      <path d="M0 -4V-46" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M0 -4V-46" stroke="#ffcc3d" strokeWidth="5" strokeLinecap="round" />
      <path d="M-24 0q2 -12 24 -12t24 12z" fill="#ffcc3d" {...ink} />
      <path d="M-46 -44L-27 -94Q0 -101 27 -94L46 -44Q0 -34 -46 -44z" fill={off ? "#a8708c" : ROSE} {...ink} strokeWidth={6} />
      {!off && <path d="M-26 -56L-16 -84" stroke="#fff" strokeOpacity="0.5" strokeWidth="7" strokeLinecap="round" />}
    </g>
  );
}

/** What is in it says how deep she sleeps tonight. The middle of its foot is (0, 0). */
export function Cup({ drink }: { drink: Drink }) {
  if (drink === "milk")
    return (
      <g>
        <path d="M-19 -54H19L15 0H-15z" fill="#e6f3f2" fillOpacity="0.55" {...ink} />
        <path d="M-16.6 -40H16.6L14 -2.6H-14z" fill="#fffdf5" />
        <path d="M-19 -54H19L15 0H-15z" fill="none" {...ink} />
      </g>
    );
  const dark = drink === "coffee";
  return (
    <g>
      <path d="M20 -38q20 -2 18 12t-22 12" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M20 -38q20 -2 18 12t-22 12" fill="none" stroke={dark ? "#e8573f" : "#f4dfb6"} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M-26 -46H24V-12Q22 0 10 0H-12Q-24 0 -26 -12z" fill={dark ? "#e8573f" : "#f4dfb6"} {...ink} />
      <ellipse cx="-1" cy="-46" rx="25" ry="7" fill={dark ? "#3a1f16" : "#b8743a"} {...ink} strokeWidth={4.5} />
      {!dark && (
        <>
          <path d="M-14 -46Q-20 -30 -14 -20" fill="none" stroke={INK} strokeWidth="3" />
          <path d="M-21 -21h13v14h-13z" fill="#e8573f" {...ink} strokeWidth={3.5} />
        </>
      )}
      {dark && <path d="M-10 -62q-7 -9 0 -17t0 -17M10 -62q-7 -9 0 -17t0 -17" fill="none" stroke="#f3e7e0" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />}
    </g>
  );
}

/** The little table in the middle of the room, where the phone goes that listens. Without one there is no table either. */
export function CoffeeTable({ phone, glow, dozed }: { phone?: boolean; glow?: boolean; dozed?: boolean }) {
  return (
    <svg viewBox="-90 -100 180 116" className="shushing-table" data-away={phone || glow ? undefined : ""} aria-hidden>
      <path d="M-44 -28L-54 6M44 -28L54 6" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d="M-44 -28L-54 6M44 -28L54 6" stroke="#b5764f" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="0" cy="-34" rx="80" ry="20" fill="#b5764f" {...ink} strokeWidth={6} />
      {/* A saucer, waiting */}
      <ellipse cx="0" cy="-39" rx="46" ry="11" fill="#fff1d6" {...ink} strokeWidth={5} />
      {glow && <ellipse className="shushing-glow" cx="0" cy="-39" rx="62" ry="17" fill="none" stroke="#ffcc3d" strokeWidth="6" />}
      {phone && (
        <g transform="translate(-2 -1) scale(1.3)">
          <path d="M-24 -38L-15 -47H27L18 -38z" fill={dozed ? "#39405f" : "#8fd4e8"} {...ink} strokeWidth={5} />
          <path d="M-24 -38H18V-33H-24z" fill="#2b3050" {...ink} strokeWidth={4} />
        </g>
      )}
    </svg>
  );
}

/** What a line pays right now, on a brass stand. Turns over when that changes. */
export function PayCard({ pays, calm }: { pays: number; calm: boolean }) {
  return (
    <div className="shushing-pays" role="img" aria-label={`A line pays ${pays}`}>
      <svg viewBox="-60 -112 120 118" aria-hidden>
        <path d="M0 -20V-4" stroke={INK} strokeWidth="17" strokeLinecap="round" />
        <path d="M0 -20V-4" stroke="#ffcc3d" strokeWidth="8" strokeLinecap="round" />
        <path d="M-32 0q3 -13 32 -13t32 13z" fill="#ffcc3d" {...ink} strokeWidth={5.5} />
        <path d="M-52 -96H52L58 -14H-58z" fill="#e0a92e" {...ink} strokeWidth={6} />
      </svg>
      <span key={pays} className={cx("shushing-pays-card", !calm && "shushing-turns")}>
        {pays ? `+${pays}` : "0"}
      </span>
      <svg viewBox="-60 -112 120 118" aria-hidden>
        <path d="M-24 -104V-88M24 -104V-88" stroke={INK} strokeWidth="13" strokeLinecap="round" />
        <path d="M-24 -104V-88M24 -104V-88" stroke="#fff1d6" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The clock on the wall                                               */
/* ------------------------------------------------------------------ */

export interface ClockHandle {
  /** Seconds left until closing time, and where the pendulum is, -1 to 1. */
  set(left: number, swing: number): void;
}

/** Once round is this many seconds, so the hand always means the same. Until all lines are out: then it goes round once for whatever is left. */
export const ROUND = 24;
const R = 41;

/** A cuckoo clock. The rose piece of its face is the time that is left. */
export function WallClock({ peek, ref }: { /** The cuckoo has a look and thinks better of it. */ peek?: boolean; ref?: Ref<ClockHandle> }) {
  const hand = useRef<HTMLDivElement>(null);
  const bob = useRef<HTMLDivElement>(null);
  const piece = useRef<SVGPathElement>(null);
  const last = useRef(-1);
  useImperativeHandle(ref, () => ({
    set(left, swing) {
      const turn = Math.min(0.999, Math.max(0, left / ROUND));
      if (hand.current) hand.current.style.transform = `rotate(${-turn * 360}deg)`;
      if (bob.current) bob.current.style.transform = `rotate(${swing * 13}deg)`;
      const rough = Math.round(turn * 180) / 180;
      if (rough !== last.current && piece.current) {
        last.current = rough;
        const a = -rough * Math.PI * 2;
        piece.current.setAttribute("d", rough <= 0 ? "" : `M0 0L${R * Math.sin(a)} ${-R * Math.cos(a)}A${R} ${R} 0 ${rough > 0.5 ? 1 : 0} 1 0 ${-R}Z`);
      }
    },
  }));
  return (
    <div className="shushing-clock" style={{ left: `${CLOCK.x / 16}rem`, top: `${CLOCK.y / 16}rem` }}>
      <div ref={bob} className="shushing-bob">
        <svg viewBox="-24 -6 48 104" aria-hidden>
          <path d="M0 0V72" stroke={INK} strokeWidth="10" strokeLinecap="round" />
          <path d="M0 0V72" stroke="#e0a92e" strokeWidth="4" strokeLinecap="round" />
          <circle cy="78" r="15" fill="#ffcc3d" {...ink} />
        </svg>
      </div>
      <svg className="shushing-clock-case" viewBox="-70 -124 140 190" aria-hidden>
        <path d="M-52 -58V54H52V-58z" fill="#8a573e" {...ink} strokeWidth={6} />
        <path d="M-52 -58L0 -100L52 -58z" fill="#8a573e" {...ink} strokeWidth={6} />
        <path d="M-64 -52L0 -108L64 -52" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-64 -52L0 -108L64 -52" fill="none" stroke="#5f8a75" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-15 -52V-70a15 15 0 0 1 30 0V-52z" fill="#2c1a16" {...ink} strokeWidth={4.5} />
        {peek && (
          <g className="shushing-cuckoo">
            <circle cy="-62" r="11" fill="#62b8cf" {...ink} strokeWidth={4} />
            <circle cx="-4" cy="-65" r="4.2" fill="#fff" stroke={INK} strokeWidth="2" />
            <circle cx="5" cy="-65" r="4.2" fill="#fff" stroke={INK} strokeWidth="2" />
            <circle cx="-4" cy="-65" r="1.7" fill={INK} />
            <circle cx="5" cy="-65" r="1.7" fill={INK} />
            <path d="M-4 -59h9l-4.5 6z" fill="#e8973a" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        )}
        <path className={peek ? "shushing-door" : undefined} d="M-15 -52V-70a15 15 0 0 1 30 0V-52z" fill="#5f8a75" {...ink} strokeWidth={4.5} />
        <circle r={R + 4} fill="#fff1d6" {...ink} strokeWidth={6} />
        <path ref={piece} fill={ROSE} />
        <path d="M0 -36V-30M36 0H30M0 36V30M-36 0H-30" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      </svg>
      <div ref={hand} className="shushing-hand">
        <svg viewBox="-10 -40 20 48" aria-hidden>
          <path d="M0 4V-30" stroke={INK} strokeWidth="8" strokeLinecap="round" />
          <circle r="7" fill={INK} />
        </svg>
      </div>
    </div>
  );
}
