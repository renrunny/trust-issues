"use client";

/**
 * Tonight's ten instruments, each drawn twice: mouth shut and mouth open.
 *
 * They stand on (0, 0) and are about 130 high and wide. Never draw one before
 * its first note has sounded; until then it is a crate (see props.tsx).
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { VoiceId } from "./instruments";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...ink, strokeWidth: 3.5, fill: "none" } as const;
const THROAT = "#7a1030";
const TONGUE = "#ff7b92";

/** A pair of eyes. `lid` 0 is wide awake, 0.5 has seen it all, 1 is shut tight. */
function Eyes({ x = 0, y, gap = 15, r = 11, lid = 0.4, look = [2, 1], skin, angry = 0 }: { x?: number; y: number; gap?: number; r?: number; lid?: number; look?: [number, number]; skin: string; angry?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`translate(${side * gap} 0)`}>
          {lid >= 1 ? (
            <path d={`M${-r} 1q${r} ${r * 0.95} ${2 * r} 0`} fill="none" {...ink} />
          ) : (
            <>
              <ellipse rx={r} ry={r * 1.18} fill="#fff" {...ink} strokeWidth={4} />
              <circle cx={look[0]} cy={look[1] + r * 0.2} r={r * 0.46} fill={INK} />
              {lid > 0 && <path d={`M${-r - 1} ${-r * 1.18 + r * 2 * lid}a${r + 1} ${r * 1.24} 0 0 1 ${2 * r + 2} 0z`} fill={skin} {...ink} strokeWidth={4} transform={`rotate(${side * angry})`} />}
            </>
          )}
        </g>
      ))}
    </g>
  );
}

/** A mouth that means it: `w` and `h` are half of its size. */
function Yell({ x = 0, y, w, h, teeth }: { x?: number; y: number; w: number; h: number; teeth?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx={w} ry={h} fill={THROAT} {...ink} strokeWidth={4.5} />
      <path d={`M${-w * 0.62} ${h * 0.55}q${w * 0.62} ${-h * 0.62} ${w * 1.24} 0q${-w * 0.62} ${h * 0.7} ${-w * 1.24} 0z`} fill={TONGUE} />
      {teeth && <path d={`M${-w * 0.66} ${-h * 0.66}l${w * 0.2} ${h * 0.5}l${w * 0.22} ${-h * 0.66}zM${w * 0.66} ${-h * 0.66}l${-w * 0.2} ${h * 0.5}l${-w * 0.22} ${-h * 0.66}z`} fill="#fff" />}
    </g>
  );
}

const Shut = ({ x = 0, y, w = 10, up = 5 }: { x?: number; y: number; w?: number; up?: number }) => <path d={`M${x - w} ${y}q${w} ${-up} ${2 * w} 0`} fill="none" {...ink} />;
const Shine = ({ d }: { d: string }) => <path d={d} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />;

function Couch(open: boolean): ReactNode {
  return (
    <>
      <path d="M-56 -8l-3 9M56 -8l3 9" {...ink} strokeWidth="9" stroke={INK} />
      <path d={open ? "M-58 -30V-102q0 -20 20 -20H38q20 0 20 20V-30z" : "M-58 -30V-92q0 -20 20 -20H38q20 0 20 20V-30z"} fill="#7d5a9c" {...ink} />
      {open && (
        <>
          <path d="M-46 -70Q0 -84 46 -70V-24H-46z" fill={THROAT} {...ink} />
          <path d="M-30 -30q30 -30 60 0v8h-60z" fill={TONGUE} />
        </>
      )}
      {/* Two cushions: the lower lip */}
      <g transform={open ? "translate(0 26)" : undefined}>
        <path d="M-48 -50q0 -8 8 -8H-2V-28H-48zM48 -50q0 -8 -8 -8H2V-28H48z" fill="#9b78b8" {...ink} />
      </g>
      {!open && <path d="M-52 -28H52V-6H-52z" fill="#7d5a9c" {...ink} />}
      <path d="M-74 -62q0 -14 14 -14t14 14V-4H-74zM74 -62q0 -14 -14 -14t-14 14V-4H74z" fill="#8f6bad" {...ink} />
      <Shine d="M-66 -58V-30" />
      <Eyes y={open ? -97 : -88} gap={18} lid={open ? 1 : 0.55} skin="#6a4a87" look={[3, 2]} />
      {open && <path d="M-34 -114l11 4M34 -114l-11 4" {...ink} />}
    </>
  );
}

function Goose(open: boolean): ReactNode {
  return (
    <>
      <path d="M-14 -10v12h-12M8 -10v12h-12" fill="none" {...ink} stroke={INK} strokeWidth="9" />
      <path d="M-14 -10v12h-12M8 -10v12h-12" fill="none" stroke="#ff9d3c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {/* One piece from the tail to the head: it is mostly neck. */}
      <path d="M-72 -56q14 6 26 0q10 -12 30 -12q12 0 14 -12L4 -112q2 -22 24 -22t20 24q0 12 -10 18L32 -44Q30 -8 -12 -8Q-58 -8 -72 -56z" fill="#fff6dd" {...ink} transform={open ? "rotate(5 0 -8)" : undefined} />
      <path d="M-46 -40q22 20 48 2q-8 24 -30 20q-14 -4 -18 -22z" fill="#e6d3ac" {...ink} strokeWidth="4" />
      <g transform={open ? "translate(5 1)" : undefined}>
        {open ? (
          <>
            <path d="M46 -122l34 -16q4 14 -10 20L48 -108z" fill="#ff9d3c" {...ink} />
            <path d="M46 -106L74 -92q2 -12 -8 -17z" fill={TONGUE} {...ink} strokeWidth="4" />
            <path d="M44 -104l30 13q-6 10 -18 7L40 -94z" fill="#ff9d3c" {...ink} />
          </>
        ) : (
          <path d="M46 -120q22 -2 32 10q-12 10 -34 8z" fill="#ff9d3c" {...ink} />
        )}
        {!open && <path d="M50 -110q12 2 26 0" {...thin} />}
        <circle cx="30" cy="-116" r="8" fill="#fff" {...ink} strokeWidth="4" />
        <circle cx="33" cy="-115" r="3.6" fill={INK} />
        <path d={open ? "M17 -130l20 6" : "M19 -127l19 3"} {...ink} strokeWidth="6" />
      </g>
    </>
  );
}

function Kazoo(open: boolean): ReactNode {
  return (
    <g transform={open ? "rotate(-10 0 -40)" : undefined}>
      <path d="M-26 -30v28h-11M16 -30v28h11" fill="none" {...ink} strokeWidth="9" />
      <path d="M-26 -30v28h-11M16 -30v28h11" fill="none" stroke="#f4cf6a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* The little chimney that makes the noise */}
      <path d="M-30 -74V-96H12V-74z" fill="#f4cf6a" {...ink} />
      <ellipse cx="-9" cy="-98" rx="27" ry="10" fill="#fff6dd" {...ink} />
      <ellipse cx="-9" cy="-98" rx="14" ry="4.5" fill="none" {...ink} strokeWidth="3" />
      <path d="M-80 -58q0 -7 8 -8L-40 -78H20Q44 -78 58 -86V-22Q44 -30 20 -30H-40L-72 -40q-8 -2 -8 -8z" fill="#3fa596" {...ink} />
      <path d="M-68 -57L-40 -67H12" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="60" cy="-54" rx={open ? 15 : 9} ry={open ? 37 : 32} fill={open ? THROAT : "#2c7f76"} {...ink} />
      {open && <path d="M55 -36q8 -10 14 -1q-1 14 -8 17q-6 -4 -6 -16z" fill={TONGUE} />}
      <Eyes x={8} y={-54} gap={13} r={10} lid={open ? 1 : 0.15} skin="#2c7f76" look={[3, 0]} />
      {!open && <path d="M-12 -72l14 4M28 -72l-13 4" {...ink} />}
    </g>
  );
}

function Balloon(open: boolean): ReactNode {
  const blue = "#63b7e6";
  const arm = open ? "M-46 -54Q-84 -84 -48 -128M46 -54Q84 -84 48 -128" : "M-48 -54Q-76 -84 -20 -122M48 -54Q76 -84 20 -122";
  return (
    <>
      <path d="M-16 -4v5h-10M16 -4v5h10" fill="none" {...ink} strokeWidth="8" />
      <path d={arm} fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d={arm} fill="none" stroke={blue} strokeWidth="6" strokeLinecap="round" />
      <path d="M-55 -50Q-55 -92 -14 -100L-8 -118H8L14 -100Q55 -92 55 -50Q55 -4 0 -4T-55 -50z" fill={blue} {...ink} />
      {/* This is where it hurts. */}
      <path d={open ? "M-46 -134Q0 -122 46 -134L9 -112H-9z" : "M-17 -130Q0 -125 17 -130L9 -112H-9z"} fill={open ? THROAT : "#3f8fbd"} {...ink} />
      <path d="M-9 -108h18M-12 -101h24" {...thin} />
      <Shine d="M-40 -52q2 -22 18 -30" />
      <Eyes y={-58} gap={16} r={11} lid={open ? 1 : 0.1} skin={blue} look={[0, -4]} />
      {open ? <Yell y={-28} w={10} h={8} /> : <path d="M-7 -30h14" fill="none" {...ink} />}
      <g fill="#fff" {...ink} strokeWidth="4">
        <circle cx={open ? -47 : -18} cy={open ? -132 : -126} r="9" />
        <circle cx={open ? 47 : 18} cy={open ? -132 : -126} r="9" />
      </g>
    </>
  );
}

function Ghost(open: boolean): ReactNode {
  const white = "#ece8ff";
  return (
    <>
      <path d="M-42 -76Q-42 -132 2 -132T46 -76V-14q-2 14 -13 14q-9 0 -13 -10q-5 10 -15 10T-10 -10q-5 10 -15 10q-17 0 -17 -16z" fill={white} {...ink} />
      <path d="M36 -98q8 34 -2 82q10 -2 12 -14V-76q0 -14 -10 -22z" fill="#b3a9e0" opacity="0.6" />
      <Shine d="M-30 -84q1 -22 16 -31" />
      {open ? <Yell x={0} y={-68} w={14} h={19} /> : <Shut x={0} y={-74} w={8} />}
      <Eyes y={-101} gap={15} r={9} lid={open ? 1 : 0.5} skin="#cfc7f2" look={[1, -2]} />
      {open && <path d="M-24 -121l12 -5M26 -121l-12 -5" {...ink} />}
      {/* Pearls, for the matinee */}
      <g fill="#ffd9e3" {...ink} strokeWidth="3">
        {[-27, -14, 0, 14, 28].map((x) => (
          <circle key={x} cx={x + 1} cy={-42 + (14 - Math.abs(x) * 0.42)} r="6" />
        ))}
      </g>
      {/* One hand on the heart, the other for the balcony */}
      <path d={open ? "M44 -66q24 -10 26 -40" : "M44 -58q18 6 14 24"} fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
      <path d={open ? "M44 -66q24 -10 26 -40" : "M44 -58q18 6 14 24"} fill="none" stroke={white} strokeWidth="8" strokeLinecap="round" />
      <path d="M-42 -58q-20 14 -2 24q18 6 26 -4" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
      <path d="M-42 -58q-20 14 -2 24q18 6 26 -4" fill="none" stroke={white} strokeWidth="8" strokeLinecap="round" />
    </>
  );
}

function Tuba(open: boolean): ReactNode {
  const brass = "#dba23a";
  const light = "#f0c469";
  return (
    <>
      <path d="M-20 -3v4h-12M20 -3v4h12" fill="none" {...ink} strokeWidth="9" />
      {/* The mouthpiece, which nobody is blowing into */}
      <path d="M-40 -64Q-50 -92 -70 -88" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d="M-40 -64Q-50 -92 -70 -88" fill="none" stroke={light} strokeWidth="6" strokeLinecap="round" />
      <path d="M-73 -98v20" {...ink} strokeWidth="10" />
      {/* Valves */}
      <path d="M30 -78l7 -16M43 -68l12 -13M52 -54l15 -9" {...ink} strokeWidth="13" />
      <path d="M30 -78l7 -16M43 -68l12 -13M52 -54l15 -9" stroke="#fff6dd" strokeWidth="5" strokeLinecap="round" />
      {/* The bell */}
      <g transform={open ? "translate(0 -76) scale(1.14 1.16) translate(0 76)" : undefined}>
        <path d="M-17 -72Q-16 -112 -56 -130Q0 -152 56 -130Q16 -112 17 -72z" fill={brass} {...ink} />
        <ellipse cy="-130" rx="56" ry="13" fill={light} {...ink} />
        <ellipse cy="-130" rx="37" ry="7" fill={open ? THROAT : "#7c5318"} {...ink} strokeWidth="4" />
      </g>
      {/* One very long pipe */}
      <ellipse cy="-42" rx="50" ry="36" fill={brass} stroke={INK} strokeWidth="24" />
      <ellipse cy="-42" rx="50" ry="36" fill={brass} stroke={light} strokeWidth="14" />
      <ellipse cy="-42" rx="42" ry="28" fill={brass} {...ink} strokeWidth="4" />
      <Eyes y={-50} gap={15} r={10.5} lid={open ? 1 : 0.62} skin="#b9842a" look={[0, 4]} />
      {/* The long day */}
      <path d="M-25 -33q9 8 19 1M6 -32q10 7 19 -1" {...thin} />
      {open ? <Yell y={-23} w={13} h={9} /> : <path d="M-7 -19q7 -5 14 0" fill="none" {...ink} />}
    </>
  );
}

function Bee(open: boolean): ReactNode {
  return (
    <g transform={open ? "translate(0 -8) rotate(-6 0 -50)" : "translate(0 -4)"}>
      <path d="M-34 -84Q-78 -104 -70 -124q8 -16 32 -2q20 14 26 34zM14 -92Q18 -132 40 -136t20 22q-6 18 -34 28z" fill="#dff4fb" {...ink} transform={open ? "rotate(9 -6 -88)" : undefined} />
      <path d="M-62 -48l-16 -7l16 -9z" fill={INK} {...ink} />
      <path d="M-64 -54Q-60 -96 -4 -96T60 -52Q56 -10 -2 -10T-64 -54z" fill="#ffc93c" {...ink} />
      <path d="M-44 -83Q-52 -52 -42 -24L-24 -14Q-34 -54 -26 -91zM-10 -96Q-18 -54 -8 -10H8Q-2 -54 6 -96z" fill={INK} />
      <path d="M22 -92q0 -16 12 -20M42 -84q4 -14 16 -15" fill="none" {...ink} />
      <circle cx="35" cy="-113" r="5" fill={INK} />
      <circle cx="59" cy="-100" r="5" fill={INK} />
      <Eyes x={34} y={-60} gap={12} r={10} lid={open ? 0.3 : 0.45} skin="#e0a81e" look={[2, 1]} angry={12} />
      {open ? <Yell x={35} y={-33} w={13} h={10} /> : <Shut x={35} y={-36} w={9} />}
      <path d="M-24 -10l-4 10M0 -9l-1 10M22 -12l3 10" {...ink} />
    </g>
  );
}

function Door(open: boolean): ReactNode {
  return (
    <>
      <path d="M-52 0V-134H52V0z" fill="#8a4b32" {...ink} />
      <path d="M-40 0V-122H40V0z" fill="#1b1230" {...ink} strokeWidth="4" />
      {/* It has never been oiled and it would like you to know. */}
      <g>
        <path d={open ? "M-40 -122L14 -112V12L-40 0z" : "M-40 -122L30 -117V6L-40 0z"} fill="#6f9e63" {...ink} />
        <path d={open ? "M-32 -110L4 -103V-72L-32 -75z" : "M-31 -111L19 -107V-72L-31 -74z"} fill="#82b174" {...ink} strokeWidth="4" />
        <path d={open ? "M-32 -26L4 -22V0L-32 -8z" : "M-31 -28L19 -25V-4L-31 -8z"} fill="#82b174" {...ink} strokeWidth="4" />
        <Eyes x={open ? -14 : -6} y={-89} gap={open ? 9.5 : 12.5} r={open ? 8 : 9.5} lid={open ? 0 : 0.5} skin="#5b8751" look={[1, 0]} />
        {/* The letter slot */}
        {open ? <Yell x={-14} y={-48} w={14} h={15} /> : <path d="M-24 -50L12 -48" {...ink} strokeWidth="12" />}
        {!open && <path d="M-23 -50L11 -48" stroke="#f0c469" strokeWidth="4" strokeLinecap="round" />}
        <circle cx={open ? 7 : 22} cy="-60" r="6" fill="#f0c469" {...ink} strokeWidth="4" />
      </g>
    </>
  );
}

function Cat(open: boolean): ReactNode {
  const fur = "#565275";
  return (
    <>
      <path d="M36 -8q38 -4 34 -40t10 -38" fill="none" stroke={INK} strokeWidth="19" strokeLinecap="round" />
      <path d="M36 -8q38 -4 34 -40t10 -38" fill="none" stroke={fur} strokeWidth="10" strokeLinecap="round" />
      <path d="M-34 -4Q-44 -56 -20 -74H20Q44 -56 34 -4q-34 8 -68 0z" fill={fur} {...ink} />
      <path d="M-16 -30q16 -16 32 0V-3H-16z" fill="#e9e4f4" />
      <path d="M-16 -2v-16M0 -1v-14M16 -2v-16" {...thin} />
      <g transform={open ? "translate(0 -4) rotate(-5 0 -80)" : undefined}>
        <path d={open ? "M-46 -88Q-48 -110 -50 -128L-26 -118Q0 -126 26 -118L50 -128Q48 -110 46 -88Q44 -48 0 -48T-46 -88z" : "M-46 -84Q-48 -110 -46 -132L-24 -114Q0 -120 24 -114L46 -132Q48 -110 46 -84Q42 -54 0 -54T-46 -84z"} fill={fur} {...ink} />
        <Eyes y={-94} gap={19} r={11} lid={open ? 1 : 0.42} skin="#443f63" look={[0, 0]} angry={open ? 0 : 10} />
        {open ? (
          <Yell y={-70} w={18} h={17} teeth />
        ) : (
          <>
            <path d="M-6 -80h12l-6 7z" fill={TONGUE} {...ink} strokeWidth="3.5" />
            <path d="M-9 -65q9 -8 9 -8t9 8" fill="none" {...ink} strokeWidth="4" />
          </>
        )}
        <path d="M-34 -78l-24 -4M-34 -71l-22 5M34 -78l24 -4M34 -71l22 5" {...thin} />
      </g>
      {/* You can see the bottom of it. */}
      <path d="M-78 -16h42l-6 16h-30z" fill="#f6e7c8" {...ink} strokeWidth="4" />
    </>
  );
}

function Teapot(open: boolean): ReactNode {
  return (
    <g transform={open ? "rotate(5 0 0)" : undefined}>
      <path d="M-38 -80Q-78 -84 -74 -50T-36 -26" fill="none" stroke={INK} strokeWidth="19" />
      <path d="M-38 -80Q-78 -84 -74 -50T-36 -26" fill="none" stroke="#f6e7c8" strokeWidth="9" />
      <path d="M38 -44Q58 -48 60 -78L78 -90Q78 -34 40 -16z" fill="#f6e7c8" {...ink} />
      <path d="M-48 -48Q-48 -92 0 -92T48 -48Q48 -2 0 -2T-48 -48z" fill="#f6e7c8" {...ink} />
      <path d="M-46 -34Q0 -20 46 -34Q38 -2 0 -2T-46 -34z" fill="#7fb069" />
      <path d="M-48 -48Q-48 -92 0 -92T48 -48Q48 -2 0 -2T-48 -48z" fill="none" {...ink} />
      <g transform={open ? "translate(-4 -17) rotate(-13 0 -90)" : undefined}>
        <path d="M-34 -84Q-28 -106 0 -106T34 -84Q0 -76 -34 -84z" fill="#7fb069" {...ink} />
        <circle cy="-112" r="7.5" fill="#f0c469" {...ink} strokeWidth="4" />
      </g>
      <Shine d="M-34 -56q2 -14 12 -20" />
      <Eyes y={-58} gap={15} r={10.5} lid={open ? 1 : 0.05} skin="#e5d3ab" look={[2, -1]} />
      {open ? <Yell y={-31} w={12} h={12} /> : <path d="M-10 -34q5 4 10 0t10 0" fill="none" {...ink} />}
      {open && <path d="M72 -102q-9 -12 1 -21t0 -22M86 -100q-4 -9 4 -16t1 -17" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />}
    </g>
  );
}

const DRAW: Record<VoiceId, (open: boolean) => ReactNode> = { couch: Couch, goose: Goose, kazoo: Kazoo, balloon: Balloon, ghost: Ghost, tuba: Tuba, bee: Bee, door: Door, cat: Cat, teapot: Teapot };

/** An instrument as part of a bigger drawing. */
function NoiseArt({ voice, open = false }: { voice: VoiceId; open?: boolean }) {
  return <>{DRAW[voice](open)}</>;
}

/**
 * An instrument on its own, 1em wide and standing on the bottom edge. Both
 * mouths are there: set `data-open` on the element (or pass `open`) to choose.
 */
export function Noise({ voice, open, className }: { voice: VoiceId; open?: boolean; className?: string }) {
  return (
    <svg viewBox="-80 -152 160 160" className={`woodpecker-noise ${className ?? ""}`} data-open={open ? "" : undefined} aria-hidden>
      <g className="woodpecker-shut">
        <NoiseArt voice={voice} />
      </g>
      <g className="woodpecker-open">
        <NoiseArt voice={voice} open />
      </g>
    </svg>
  );
}
