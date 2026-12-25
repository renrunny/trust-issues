"use client";

/** A print shop at night: wall, counter, one lamp. And what lies about in it: wooden letters, flames, a tin pail. */

import { useRef, type CSSProperties, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place, useBeats, useFrames } from "@/party";
import { fireTimes } from "./show";
import type { View } from "./rules";
import { BUCKET, COUNTER } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const FIRE = "#ff6b4a";
export const PAPER = "#f6ead2";
export const WOOD = "#e3b77c";
const SOOT = "#1c1422";

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

const LAMP_X = 608;
/** The lamp hangs from here. */
const HOOK = -14;
const hung = { transformOrigin: `50% ${(HOOK / 528) * 100}%` } as const;
/** Light on the wall and on the counter. It gets warmer as the letters disappear. */
const GLOW = [
  { wall: "#36436b", top: "#8a5633" },
  { wall: "#3b4368", top: "#8e5734" },
  { wall: "#424264", top: "#935834" },
  { wall: "#4b4260", top: "#985934" },
  { wall: "#53425c", top: "#9d5a34" },
] as const;

/** The whole TV. The hub's title and players sit on top, so both ends stay dark. */
export function Shop({ view, table }: TvProps<View>) {
  const lamp = useRef<SVGSVGElement>(null);
  const light = useRef<SVGSVGElement>(null);
  const stage = Math.min(4, Math.round(view.burnt.length / 5));
  const glow = GLOW[stage];
  const fire = view.phase === "burn" && view.fire ? fireTimes(view.fire.ash.length, view.fire.clues.length > 0) : null;
  const last = fire ? fire.flames[fire.flames.length - 1] : 0;
  // It goes dark for the last letter, and the blaze brings the light back.
  const beat = useBeats(table, fire ? [fire.dark, last] : [], undefined, table.step);

  /** Where the lamp is. It follows what it should do a little late, so that it never jumps from one step to the next. */
  const hang = useRef({ drop: stage * 7, turn: 0 });

  useFrames(table, (t) => {
    const now = performance.now() / 1000;
    const since = fire ? t - last : -1;
    const kick = since > 0 ? Math.sin(since * 5.2) * 15 * Math.exp(-since * 0.75) : 0;
    const turn = table.calm ? 0 : Math.sin(now * 0.75) * 0.9 + kick;
    // Down to the letters for the fire, up from the head of the last one, and out of the way of the line that says who did it.
    const drop = !fire ? stage * 7 : t < fire.dark ? stage * 7 + 20 : t < fire.verdict - 0.3 ? -20 : -104;
    const soon = table.calm ? 1 : 0.16;
    const lampAt = hang.current;
    lampAt.drop += (drop - lampAt.drop) * soon;
    lampAt.turn += (turn - lampAt.turn) * soon;
    const to = `translateY(${lampAt.drop / 16}rem) rotate(${lampAt.turn}deg)`;
    if (lamp.current) lamp.current.style.transform = to;
    if (light.current) {
      light.current.style.transform = to;
      light.current.style.opacity = beat === 1 ? "0" : "1";
    }
  });

  return (
    <Place sky="#1b2036" ground="#351d10">
      <Paint>
        <rect x="-700" y="-10" width="2600" height="460" fill="#27314d" />
        <path d={Array.from({ length: 24 }, (_, i) => `M${-656 + i * 110} -8V440`).join("")} stroke="#212a44" strokeWidth="4" />
      </Paint>
      <Paint ref={light} moves style={{ ...hung, transition: "opacity 0.18s" }}>
        {/* It goes on behind the counter, so that its end never shows when the lamp goes up. */}
        <path d="M556 62L118 596H1098L660 62z" fill={glow.wall} />
      </Paint>
      <Paint>
        <rect x="-700" y={COUNTER} width="2600" height="70" fill="#7a4a2b" />
        <path d={`M250 ${COUNTER}H966L1010 508H206z`} fill={glow.top} style={{ opacity: beat === 1 ? 0 : 1, transition: "opacity 0.18s" }} />
        <rect x="-700" y="508" width="2600" height="420" fill="#5b3520" />
        <rect x="-700" y="544" width="2600" height="400" fill="#452716" />
        <path d={Array.from({ length: 18 }, (_, i) => `M${-640 + i * 152} 546V920`).join("")} stroke="#38200f" strokeWidth="5" />
        <path d={`M-700 ${COUNTER}H1900M-700 509H1900`} {...ink} />
      </Paint>
      <Paint ref={lamp} moves style={hung}>
        <path d={`M${LAMP_X} ${HOOK - 400}V22`} stroke={INK} strokeWidth="8" />
        <ellipse cx={LAMP_X} cy="62" rx="25" ry="17" fill={beat === 1 ? "#5a5470" : "#ffe2a8"} {...ink} strokeWidth="4" />
        <path d={`M${LAMP_X - 14} 20H${LAMP_X + 14}L${LAMP_X + 62} 60Q${LAMP_X} 70 ${LAMP_X - 62} 60z`} fill="var(--game, #ff8a3d)" {...ink} />
        <path d={`M${LAMP_X - 16} 32L${LAMP_X - 34} 49`} stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
        <rect x={LAMP_X - 13} y="8" width="26" height="15" rx="4" fill="#5b6388" {...ink} />
      </Paint>
      <Paint>
        {/* The beam that everything hangs from */}
        <rect x="-700" y="-700" width="2600" height="690" fill="#1b2036" />
        <path d="M-700 -10H1900" stroke="#12162a" strokeWidth="6" />
      </Paint>
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* Things                                                              */
/* ------------------------------------------------------------------ */

/** A flame standing on (0, 0), 120 wide and 150 high. */
export function FlameArt() {
  return (
    <g>
      <path d="M0 8C-40 8 -56 -16 -51 -46C-47 -66 -34 -74 -34 -98C-20 -89 -15 -77 -17 -64C-8 -84 -13 -114 6 -142C8 -113 30 -97 34 -73C39 -80 39 -88 37 -96C51 -79 55 -60 51 -36C46 -8 34 8 0 8z" fill={FIRE} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
      <path d="M0 3C-24 3 -33 -12 -29 -32C-25 -46 -14 -50 -12 -67C2 -57 7 -45 10 -34C14 -40 16 -46 14 -53C27 -40 33 -28 29 -14C25 0 13 3 0 3z" fill="#ffcc3d" />
    </g>
  );
}

/** Stands on its bottom edge. `size` is its height in scene units. */
export function Flame({ size, late = 0, className, style }: { size: number; late?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-62 -150 124 162" aria-hidden className={`not-the-e-flame ${className ?? ""}`} style={{ width: `${(size * 124) / 162 / 16}rem`, height: `${size / 16}rem`, animationDelay: `${-late}s`, ...style }}>
      <FlameArt />
    </svg>
  );
}

/** A thread of smoke from something that is about to go. */
export function Smoke({ late = 0 }: { late?: number }) {
  return (
    <span className="not-the-e-smoke" aria-hidden>
      <i style={{ animationDelay: `${-late}s` }} />
      <i style={{ animationDelay: `${-late - 0.7}s` }} />
    </span>
  );
}

/** What is left of a letter: a heap that hides nothing. */
export function AshHeap() {
  return (
    <svg viewBox="0 0 40 14" className="not-the-e-ash" aria-hidden>
      <path d="M2 14C4 7 10 9 13 5C17 0 22 3 25 6C29 5 35 8 38 14z" fill="#6d6577" />
      <path d="M8 14C10 11 14 12 17 9C20 11 24 10 27 14z" fill="#938b9c" />
    </svg>
  );
}

/** The dented tin pail. Things fall in between its `back` and its `front`. `full` goes from 0 to 1. */
export function Bucket({ part, full, hot }: { part: "back" | "front"; full: number; hot?: boolean }) {
  const top = -88;
  const heap = 2 + full * 26;
  return (
    <svg className="party-paint" viewBox="0 0 1216 528" style={{ zIndex: part === "back" ? 21 : 27 }} aria-hidden>
      <g transform={`translate(${BUCKET.x} ${BUCKET.y})`}>
        {part === "back" ? (
          <>
            <path d={`M-44 ${top}C-50 ${top - 44} 50 ${top - 44} 44 ${top}`} fill="none" {...ink} strokeWidth="6" />
            <ellipse cx="0" cy={top} rx="46" ry="12" fill={SOOT} {...ink} />
            {full > 0 && (
              <>
                <path d={`M-40 ${top + 3}C-34 ${top - heap * 0.5} -18 ${top - heap * 0.6} -8 ${top - heap}C4 ${top - heap * 1.15} 14 ${top - heap * 0.5} 26 ${top - heap * 0.55}C34 ${top - heap * 0.4} 39 ${top - 4} 40 ${top + 3}z`} fill="#6d6577" {...ink} strokeWidth="4" />
                <path d={`M-24 ${top + 2}C-18 ${top - heap * 0.3} -10 ${top - heap * 0.5} 0 ${top - heap * 0.55}C10 ${top - heap * 0.3} 16 ${top - 2} 20 ${top + 2}z`} fill="#938b9c" />
              </>
            )}
            {hot && (
              <g className="not-the-e-ember" fill={FIRE}>
                <circle cx="-16" cy={top - heap * 0.42} r="5" />
                <circle cx="9" cy={top - heap * 0.62} r="6" />
                <circle cx="25" cy={top - heap * 0.3} r="4" />
              </g>
            )}
          </>
        ) : (
          <>
            <path d={`M-46 ${top}L-35 0H35L46 ${top}C40 ${top + 15} -40 ${top + 15} -46 ${top}z`} fill="#98a1bf" {...ink} />
            <path d={`M20 ${top + 12}L15 -3H33L43 ${top + 6}z`} fill="#6f789a" />
            {/* The dent */}
            <path d="M-26 -52q10 12 4 27q-10 -10 -4 -27z" fill="#6f789a" />
            <path d="M-39 -22H37" stroke={INK} strokeOpacity="0.45" strokeWidth="4" />
            <path d={`M-46 ${top}L-35 0H35L46 ${top}C40 ${top + 15} -40 ${top + 15} -46 ${top}z`} fill="none" {...ink} />
          </>
        )}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* A letter that knows what is coming                                  */
/* ------------------------------------------------------------------ */

export interface LetterRefs {
  /** Both pupils. Move them with translate(). */
  gaze?: Ref<SVGGElement>;
  legs?: [Ref<SVGGElement>, Ref<SVGGElement>];
}

/**
 * One big wooden letter with eyes on its top edge, 200 wide, standing on
 * (0, 0). `scared` is the last one in the fire, `burnt` what the fire makes of
 * it, `cross` the one that comes back with legs, soot and an opinion.
 */
export function LetterArt({ letter, look, shut, gaze, legs }: { letter: string; look: "scared" | "burnt" | "cross"; shut?: boolean } & LetterRefs) {
  const burnt = look === "burnt";
  const cross = look === "cross";
  const lid = burnt ? SOOT : "#c99656";
  return (
    <g>
      {legs?.map((ref, i) => (
        <g key={i} ref={ref} transform={`translate(${i ? 38 : -38} -52)`}>
          <path d="M0 -8V42" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
          <path d="M0 -8V42" fill="none" stroke="#c99656" strokeWidth="8" strokeLinecap="round" />
          <path d="M-10 53c-3 -12 4 -19 15 -18c13 1 24 8 24 18z" fill={FIRE} {...ink} />
        </g>
      ))}
      <g transform={legs ? "translate(0 -46)" : undefined}>
        {cross && (
          <>
            {/* Hands on hips */}
            <path d="M-92 -112q-40 18 -10 46M92 -112q40 18 10 46" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
            <path d="M-92 -112q-40 18 -10 46M92 -112q40 18 10 46" fill="none" stroke="#c99656" strokeWidth="8" strokeLinecap="round" />
          </>
        )}
        <rect x="-97" y="-194" width="194" height="194" rx="16" fill={burnt ? SOOT : WOOD} stroke={INK} strokeWidth="9" />
        {!burnt && <path d="M-92 -26H92V-14Q92 -5 82 -5H-82Q-92 -5 -92 -14z" fill="#bd8848" />}
        {!burnt && <path d="M-78 -176H20" stroke="#fff" strokeOpacity="0.45" strokeWidth="9" strokeLinecap="round" />}
        <text x="0" y="-46" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="168" fill={burnt ? "#4a3a4c" : INK}>
          {letter}
        </text>
        {cross && (
          <g fill={SOOT} opacity="0.55">
            <path d="M-92 -60q20 -12 34 4t26 14q-6 24 -30 34h-30z" />
            <path d="M92 -190q-30 2 -34 22t-20 18q8 24 32 18t22 -10z" />
          </g>
        )}
        {burnt && <path d="M-97 -120l30 14 -16 26M97 -80l-34 -8 6 -30M-20 0l8 -26 22 6" fill="none" stroke="#4a3a4c" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
        {/* Eyes on the top edge, so that the letter stays a letter */}
        <g transform="translate(0 -204)">
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(${side * 33} 0)`}>
              <ellipse rx="29" ry="34" fill={shut ? lid : "#fff"} {...ink} strokeWidth="7" />
              {shut && <path d="M-22 6q22 16 44 0" fill="none" {...ink} strokeWidth="6" />}
            </g>
          ))}
          {!shut && (
            <g ref={gaze}>
              <circle cx="-33" cy="2" r={look === "scared" ? 9 : 11} fill={INK} />
              <circle cx="33" cy="2" r={look === "scared" ? 9 : 11} fill={INK} />
            </g>
          )}
          {cross ? (
            <g>
              <path d="M-64 -10A30 34 0 0 1 -4 -4L-12 -6 -60 -28z" fill={lid} />
              <path d="M64 -10A30 34 0 0 0 4 -4L12 -6 60 -28z" fill={lid} />
              <path d="M-66 -34L-6 -10M66 -34L6 -10" fill="none" {...ink} strokeWidth="9" />
            </g>
          ) : (
            !shut && <path d="M-62 -38q16 -20 38 -14M62 -38q-16 -20 -38 -14" fill="none" {...ink} strokeWidth="8" />
          )}
          {look === "scared" && <path d="M80 6c9 12 11 23 0 26s-11 -13 0 -26z" fill="#62d2ff" {...ink} strokeWidth="5" />}
        </g>
      </g>
    </g>
  );
}

/** A small padlock, for the one key that is locked. */
export function Padlock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 28" className={className} aria-hidden>
      <path d="M6 13V8a6 6 0 0 1 12 0v5" fill="none" stroke="currentColor" strokeWidth="3.4" />
      <rect x="2" y="12" width="20" height="14" rx="3.5" fill="currentColor" />
    </svg>
  );
}
