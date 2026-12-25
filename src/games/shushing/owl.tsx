"use client";

/**
 * Mrs. Pellet. An owl who sleeps at night, for reasons nobody asks about. Her
 * two eyelids are the only meter this game has, so they are drawn very large.
 *
 * She lives in her own units: (0, 0) is the middle of the desk's top edge, and
 * one unit is a scene unit. What changes from frame to frame (her head, her
 * lids, the turn) is moved through the handle; everything else is a state.
 */

import { useImperativeHandle, useRef, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import { STAGES } from "./engine";

const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const BROWN = "#a96f42";
const DARK = "#7d4c2c";
const CREAM = "#f4dfb6";
const LID = "#cf9259";
const WOOL = "#7fa88f";
const WOOL_DARK = "#5d8a73";
export const YELLOW = "#ffd23f";

/** Distance from one eye to the middle of her face, and how big they are. */
const EYE = { x: 57, y: -206, r: 47 } as const;
/** How far a lid travels from shut to wide open. */
const LIFT = 92;

export type OwlMode =
  /** Leaning on one wing, more or less asleep. */
  | "sleep"
  /** Bolt upright. */
  | "awake"
  /** Glasses on, writing it down without looking. */
  | "write"
  /** Leaning over to one side for the verdict. */
  | "morning";

export interface OwlPose {
  /** 0 to 100. */
  level: number;
  /** How far each eye is open, 0 to 1. Left out: her level says so. */
  open?: readonly [left: number, right: number];
  /** Her head, seen from above, in degrees. */
  turn?: number;
  /** Where she looks, -1 to 1 each way. */
  look?: readonly [x: number, y: number];
  /** 1 is normal, less is a stare. */
  pupil?: number;
  /** How big the sleep bubble is, 0 to 1. */
  bubble?: number;
}

export interface OwlHandle {
  set(pose: OwlPose): void;
}

const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** From her level to her eyelids: shut, then a crack of yellow, then one of them says it won't be long. */
export function lidsAt(level: number): readonly [number, number] {
  const [, frown, twitch] = STAGES;
  const crack = ramp(level, frown.from, twitch.from) * 0.15;
  return [crack + ramp(level, twitch.from, 100) * 0.42, crack + ramp(level, twitch.from, 100) * 0.12];
}

function Eye({ side, id }: { side: "l" | "r"; id: string }) {
  const x = side === "l" ? -EYE.x : EYE.x;
  const { r } = EYE;
  return (
    <g transform={`translate(${x} ${EYE.y})`}>
      <g data-eye={side} className="shushing-eye">
        <clipPath id={`${id}-${side}`}>
          <circle r={r} />
        </clipPath>
        <g clipPath={`url(#${id}-${side})`}>
          <circle r={r} fill={YELLOW} />
          <g data-pupil={side}>
            <circle r="19" fill={INK} />
            <circle cx="-7" cy="-8" r="5.5" fill="#fff" />
          </g>
          <path d={`M-60 60H60V30Q0 52 -60 30Z`} fill={LID} {...line} strokeWidth={5} />
          <g className="shushing-twitch" data-side={side}>
            <g data-lid={side}>
              <path d={`M-60 -150H60V22Q0 48 -60 22Z`} fill={LID} {...line} strokeWidth={6} />
              <path d="M-30 -12Q0 0 30 -12" fill="none" stroke={DARK} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
            </g>
          </g>
        </g>
        <circle r={r} fill="none" {...line} strokeWidth={6.5} />
      </g>
    </g>
  );
}

/** One layer of her, all in the same units so that they fit. */
function Layer({ children, className, ref }: { children: ReactNode; className?: string; ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} viewBox="-210 -370 420 420" className={cx("shushing-owl-layer", className)} aria-hidden>
      {children}
    </svg>
  );
}

function Tuft({ side }: { side: -1 | 1 }) {
  return (
    <g transform={side > 0 ? "scale(-1 1)" : undefined}>
      <g className="shushing-tuft">
        <path d="M-126 -236C-150 -284 -152 -322 -138 -346C-112 -326 -78 -308 -58 -286Z" fill={BROWN} {...line} />
        <path d="M-122 -262C-132 -290 -134 -308 -130 -320C-116 -308 -100 -298 -88 -288Z" fill={DARK} />
      </g>
    </g>
  );
}

/** Two rings and a bridge: on her chest on a chain, on her nose when she means business, and on the winner's. */
export function Glasses({ gap = EYE.x, r = 55 }: { gap?: number; r?: number }) {
  return (
    <g fill="none" stroke={INK} strokeWidth={r * 0.2} strokeLinecap="round">
      <circle cx={-gap} r={r} fill="#ffffff14" />
      <circle cx={gap} r={r} fill="#ffffff14" />
      <path d={`M${-(gap - r)} -${r * 0.14}Q0 -${r * 0.34} ${gap - r} -${r * 0.14}`} />
      <circle cx={-gap} r={r} stroke="#ffcc3d" strokeWidth={r * 0.09} />
      <circle cx={gap} r={r} stroke="#ffcc3d" strokeWidth={r * 0.09} />
    </g>
  );
}

function Beak({ open }: { open: boolean }) {
  return (
    <g className="shushing-beak">
      {open && <path d="M-13 -160Q0 -140 13 -160Z" fill="#7a1030" {...line} strokeWidth={4.5} />}
      <path d="M-17 -176Q0 -190 17 -176Q14 -156 0 -146Q-14 -156 -17 -176Z" fill="#e8973a" {...line} strokeWidth={5} />
    </g>
  );
}

/** Behind the desk: everything but the wings that lie on it. */
export function Owl({ mode, stage, wide = false, ref, id = "shushing" }: { mode: OwlMode; stage: number; /** Both eyes as big as they go. */ wide?: boolean; ref?: Ref<OwlHandle>; id?: string }) {
  const head = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const bubble = useRef<SVGSVGElement>(null);
  const last = useRef("");

  useImperativeHandle(ref, () => ({
    set({ level, open = lidsAt(level), turn = 0, look = [0, 0], pupil = 1, bubble: puff = 0 }) {
      // Half a point is less than anybody can see, and a drawing that hasn't changed needn't be painted again.
      const now = [level.toFixed(0), open[0].toFixed(2), open[1].toFixed(2), turn.toFixed(0), look[0].toFixed(2), look[1].toFixed(2), pupil.toFixed(2), puff.toFixed(2)].join();
      if (now === last.current) return;
      last.current = now;
      if (head.current) {
        const up = ramp(level, 0, 100);
        head.current.style.transform = `translateY(${(1 - up) * 1.5}rem) rotate(${-9 + up * 8}deg)`;
      }
      const f = face.current;
      if (f) {
        const a = (turn * Math.PI) / 180;
        const front = Math.cos(a);
        f.style.visibility = front > 0.04 ? "" : "hidden";
        f.style.transform = turn ? `translateX(${(Math.sin(a) * 104) / 16}rem) scaleX(${Math.max(0.04, front)})` : "";
        for (const [i, side] of (["l", "r"] as const).entries()) {
          const lid = f.querySelector<SVGGElement>(`[data-lid="${side}"]`);
          if (lid) lid.style.transform = `translate(0px, ${-open[i] * LIFT}px)`;
          const p = f.querySelector<SVGGElement>(`[data-pupil="${side}"]`);
          if (p) p.style.transform = `translate(${look[0] * 18}px, ${look[1] * 16}px) scale(${pupil})`;
        }
      }
      if (bubble.current) {
        bubble.current.style.transform = `scale(${Math.max(0.001, puff)})`;
        bubble.current.style.visibility = puff > 0.02 ? "" : "hidden";
      }
    },
  }));

  const up = mode !== "sleep";
  return (
    <div className="shushing-owl" data-stage={up ? 3 : stage} data-mode={mode}>
      <Layer>
        {/* Body and cardigan */}
        <path d="M-124 40C-140 -60 -112 -152 0 -152S140 -60 124 40Z" fill={CREAM} {...line} />
        <path d="M-30 -112q10 10 20 0M10 -112q10 10 20 0M-50 -84q10 10 20 0M-10 -84q10 10 20 0M30 -84q10 10 20 0" fill="none" stroke={BROWN} strokeWidth="5" strokeLinecap="round" />
        <path d="M-124 40C-142 -64 -112 -150 -46 -152C-60 -90 -40 -30 -6 6V40Z" fill={WOOL} {...line} />
        <path d="M124 40C142 -64 112 -150 46 -152C60 -90 40 -30 6 6V40Z" fill={WOOL} {...line} />
        <path d="M-58 -146C-70 -86 -50 -24 -14 14M58 -146C70 -86 50 -24 14 14" fill="none" stroke={WOOL_DARK} strokeWidth="6" strokeLinecap="round" />
        {/* The chain, and the glasses on it unless they are on her nose */}
        <path d={mode === "write" ? "M-74 -128Q-60 -60 0 -52Q60 -60 74 -128" : "M-70 -132Q-56 -70 0 -58Q56 -70 70 -132"} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        <path d={mode === "write" ? "M-74 -128Q-60 -60 0 -52Q60 -60 74 -128" : "M-70 -132Q-56 -70 0 -58Q56 -70 70 -132"} fill="none" stroke="#ffcc3d" strokeWidth="3" strokeLinecap="round" />
        {mode !== "write" && (
          <g transform="translate(0 -42)">
            <Glasses gap={18} r={16} />
          </g>
        )}
      </Layer>
      <div ref={head} className="shushing-owl-head">
        <Layer>
          <Tuft side={-1} />
          <Tuft side={1} />
          <path d="M-142 -206C-144 -274 -92 -308 0 -308S144 -274 142 -206C140 -142 82 -104 0 -104S-140 -142 -142 -206Z" fill={BROWN} {...line} />
          {/* The back of her head. Only seen for half a second at a time. */}
          <path d="M-66 -262l14 14 14 -14M-14 -262l14 14 14 -14M38 -262l14 14 14 -14M-40 -226l14 14 14 -14M12 -226l14 14 14 -14M-66 -190l14 14 14 -14M-14 -190l14 14 14 -14M38 -190l14 14 14 -14" fill="none" stroke={DARK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M-120 -178q4 26 24 42M120 -178q-4 26 -24 42" fill="none" stroke={DARK} strokeWidth="6" strokeLinecap="round" />
        </Layer>
        <div ref={face} className="shushing-owl-face">
          <Layer>
            <path d="M0 -276C28 -300 124 -290 128 -210C130 -142 62 -112 0 -122C-62 -112 -130 -142 -128 -210C-124 -290 -28 -300 0 -276Z" fill={CREAM} {...line} strokeWidth={5} />
            <g data-wide={wide ? "" : undefined} className="shushing-eyes">
              <Eye side="l" id={id} />
              <Eye side="r" id={id} />
            </g>
            {mode === "write" && (
              <g transform={`translate(0 ${EYE.y})`}>
                <Glasses gap={EYE.x} r={56} />
              </g>
            )}
            <g className="shushing-brow" data-side="l">
              <path d="M-128 -262Q-84 -290 -16 -250Q-70 -268 -122 -246Z" fill={DARK} {...line} strokeWidth={5} />
            </g>
            <g className="shushing-brow" data-side="r">
              <path d="M128 -262Q84 -290 16 -250Q70 -268 122 -246Z" fill={DARK} {...line} strokeWidth={5} />
            </g>
            <Beak open={mode === "morning"} />
          </Layer>
        </div>
        <svg ref={bubble} viewBox="-6 -66 72 72" className="shushing-puff" style={{ visibility: "hidden" }} aria-hidden>
          <circle cx="30" cy="-30" r="29" fill="#dff3f4" fillOpacity="0.42" stroke="#eefafa" strokeWidth="4" />
          <path d="M16 -40q5 -10 15 -11" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

function Sleeve({ d, children }: { d: string; children?: ReactNode }) {
  return (
    <g>
      {children}
      <path d={d} fill={WOOL} {...line} />
    </g>
  );
}

/** On the desk, in front of her: one wing under her chin and one lying there, or both of them busy. */
export function OwlWings({ mode, stage, hold }: { mode: OwlMode; stage: number; /** In her right wing. */ hold?: ReactNode }) {
  return (
    <Layer className="shushing-owl-wings">
      {mode === "sleep" ? (
        <>
          {/* Holding up her cheek */}
          <g className="shushing-prop">
            <path d="M-128 -62C-150 -96 -150 -132 -128 -150C-122 -160 -108 -158 -106 -146C-98 -156 -86 -150 -88 -138C-78 -142 -70 -130 -78 -118C-86 -98 -88 -80 -86 -58Z" fill={BROWN} {...line} />
            <path d="M-116 -132q-2 14 2 24M-98 -130q-2 12 0 22" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
            <path d="M-142 14C-152 -28 -146 -62 -130 -76C-116 -86 -92 -84 -84 -72C-74 -48 -74 -18 -66 14Z" fill={WOOL} {...line} />
            <path d="M-134 -58Q-108 -74 -84 -60" fill="none" stroke={WOOL_DARK} strokeWidth="6" strokeLinecap="round" />
          </g>
          {/* Lying on the desk, until it isn't */}
          <g className="shushing-claw" data-stage={stage}>
            <Sleeve d="M128 12C140 -22 128 -52 104 -56C76 -52 50 -30 30 -22C22 -8 24 6 34 12Z">
              <path d="M42 12C20 14 -4 14 -14 6C-22 0 -18 -10 -8 -9C-20 -16 -12 -28 0 -24C-2 -34 12 -38 22 -30L46 -20Z" fill={BROWN} {...line} />
              <path d="M-4 -8l16 2M2 -22l14 6" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
            </Sleeve>
          </g>
        </>
      ) : (
        <>
          <Sleeve d="M-130 14C-146 -18 -136 -56 -110 -62C-84 -56 -62 -34 -44 -24C-34 -10 -36 6 -46 14Z">
            <path d="M-54 14C-34 16 -14 16 -4 8C4 2 0 -8 -10 -7C2 -14 -4 -26 -16 -22C-14 -32 -28 -36 -38 -28L-60 -18Z" fill={BROWN} {...line} />
            <path d="M-14 -6l-16 2M-20 -20l-14 6" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
          </Sleeve>
          <g className={mode === "write" ? "shushing-writes" : undefined}>
            {hold}
            <Sleeve d="M130 14C146 -18 136 -56 110 -62C86 -56 70 -40 58 -28C48 -12 50 4 58 14Z">
              <path d="M66 10C48 14 32 8 28 -4C24 -14 32 -20 40 -16C36 -28 48 -34 56 -26C60 -36 72 -34 74 -24L80 -8Z" fill={BROWN} {...line} />
            </Sleeve>
          </g>
        </>
      )}
    </Layer>
  );
}
