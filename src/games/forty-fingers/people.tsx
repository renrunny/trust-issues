"use client";

/** People behind a table, with hands that count. Arms glide from one pose to the next by themselves. */

import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { FaceArt, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { shoulder } from "@/party";
import { fingersTo, Hand, Mitt, SHOWN } from "./hand";
import { useGlide } from "./scene";

/* ------------------------------------------------------------------ */
/* Arms                                                                */
/* ------------------------------------------------------------------ */

export type Pose =
  /** Behind their back. */
  | "back"
  /** Under the table. */
  | "down"
  | "up"
  /** Palms up, no idea. */
  | "shrug"
  /** A finger pointing to its own side. */
  | "point"
  /** Lifted off the table, with something hanging from it. */
  | "stuck"
  /** Held out, for a paper plate. */
  | "serve"
  /** By their side, where there is no table to hide it. */
  | "hang"
  /** Not drawn here: it is busy, and somebody else draws it. */
  | "none";

export interface ArmLook {
  pose: Pose;
  /** Fingers. */
  n: number;
  /** On an open left hand that counts ten. */
  ten?: boolean;
}

interface Bones {
  /** Away from the middle of the body, and down. */
  dx: number;
  y: number;
  turn: number;
  /** The elbow. */
  ex: number;
  ey: number;
  /** A smaller glove, so that it doesn't end up in a neighbor's face. */
  k?: number;
}
/** Where glue lets go of a glove: at its wrist. */
export const STUCK = { dx: 62, y: 144 } as const;
const POSES: Record<Pose, Bones> = {
  back: { dx: 16, y: 197, turn: 200, ex: 106, ey: 158 },
  down: { dx: 50, y: 212, turn: 180, ex: 70, ey: 172 },
  up: { dx: 47, y: -4, turn: 4, ex: 102, ey: 92 },
  shrug: { dx: 50, y: 142, turn: 44, ex: 64, ey: 186, k: 0.72 },
  point: { dx: 46, y: 144, turn: 88, ex: 72, ey: 182, k: 0.86 },
  stuck: { dx: STUCK.dx, y: STUCK.y - 28, turn: 8, ex: 84, ey: 172, k: 0.86 },
  serve: { dx: 78, y: 122, turn: 24, ex: 88, ey: 186, k: 0.9 },
  hang: { dx: 54, y: 163, turn: 186, ex: 72, ey: 128, k: 0.62 },
  none: { dx: 74, y: 84, turn: 24, ex: 92, ey: 168 },
};
/** Hands are drawn a little smaller than figures, or four people don't fit behind one table. */
const HAND = 0.94;
const POINTING = [1, 0, 0, 0, 0];
const RELAXED = [0.55, 0.55, 0.55, 0.55, 0.3];

/** Everything about one arm as a list of numbers, in figure units: palm, turn, elbow, size, five fingers. */
function numbersFor(side: "l" | "r", { pose, n }: ArmLook): number[] {
  const way = side === "l" ? -1 : 1;
  const b = POSES[pose];
  return [100 + way * b.dx, b.y, way * b.turn, 100 + way * b.ex, b.ey, b.k ?? 1, ...(pose === "point" ? POINTING : pose === "hang" ? RELAXED : (SHOWN[n] ?? SHOWN[5]))];
}

const WRIST = 27;

function Arms({ index, l, r, mitts, calm, hoses }: { index: number; l: ArmLook; r: ArmLook; mitts: boolean; calm: boolean; hoses: RefObject<SVGGElement | null> }) {
  return (
    <>
      <ArmOf index={index} side="l" look={l} mitt={mitts} calm={calm} hoses={hoses} />
      <ArmOf index={index} side="r" look={r} mitt={mitts} calm={calm} hoses={hoses} />
    </>
  );
}

function ArmOf({ index, side, look, mitt, calm, hoses }: { index: number; side: "l" | "r"; look: ArmLook; mitt: boolean; calm: boolean; hoses: RefObject<SVGGElement | null> }) {
  const hand = useRef<SVGGElement>(null);
  const from = shoulder(index, side);
  // The thumbs of raised hands point at the head between them.
  const flip = side === "l" ? 1 : -1;
  useGlide(
    numbersFor(side, look),
    ([x, y, turn, ex, ey, k, ...fingers]) => {
      const a = (turn * Math.PI) / 180;
      const size = HAND * k;
      const wrist = [x - Math.sin(a) * WRIST * size, y + Math.cos(a) * WRIST * size];
      hoses.current?.querySelectorAll(`[data-arm="${side}"]`).forEach((path) => path.setAttribute("d", `M${from.x} ${from.y}Q${ex.toFixed(1)} ${ey.toFixed(1)} ${wrist[0].toFixed(1)} ${wrist[1].toFixed(1)}`));
      hand.current?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${(flip * size).toFixed(3)} ${size.toFixed(3)})`);
      fingersTo(hand.current, fingers);
    },
    calm ? 0 : 0.3,
  );
  const hidden = look.pose === "back" || look.pose === "down" || look.pose === "none";
  return (
    <g ref={hand} className="forty-hand" data-hidden={hidden ? "" : undefined}>
      <g style={{ display: mitt ? "none" : undefined }}>
        <Hand
          ten={
            look.ten && (look.n === 5 || look.n === 0) ? (
              <text y="13" transform={`scale(${flip} 1)`} textAnchor="middle" className="forty-display" fontSize="25" fill={INK}>
                {look.n === 5 ? "10" : ""}
              </text>
            ) : undefined
          }
        />
      </g>
      {mitt && <Mitt />}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Somebody                                                            */
/* ------------------------------------------------------------------ */

export interface Look {
  mood: Mood;
  /** Which way the face is turned: -1 is left. Faces look to their own right by nature. */
  face?: -1 | 1;
  /** And the head goes that way, too. */
  lean?: boolean;
  l: ArmLook;
  r: ArmLook;
  mitts?: boolean;
  /** Fingers waving: applause without a sound. */
  jazz?: boolean;
  /** Up and down with joy. */
  jump?: boolean;
  /** Not even breathing. */
  frozen?: boolean;
  /** It was them, and they know it: one drop of sweat. */
  guilty?: boolean;
}

/** One drop, down the side of somebody's face. */
export function Sweat({ index }: { index: number }) {
  const { x, y, s } = memberOf(index).face;
  return (
    <g transform={`translate(${x + 44 * s} ${y - 34 * s})`}>
      <path className="forty-sweat" d="M0 -11C8 0 9 11 0 12S-8 0 0 -11z" fill="#9fd4f2" stroke={INK} strokeWidth="4" />
    </g>
  );
}

/** Sizes with the font: 1em is 200 figure units. `hop` makes them bounce once each time it changes. `floor` is for people without a table in front of them. */
export function Somebody({ index, look, calm, hop = 0, floor, children }: { index: number; look: Look; calm: boolean; hop?: number; floor?: boolean; children?: ReactNode }) {
  const m = memberOf(index);
  const hoses = useRef<SVGGElement>(null);
  const body = useRef<SVGGElement>(null);
  const was = useRef(hop);
  useEffect(() => {
    if (hop === was.current) return;
    was.current = hop;
    if (hop > 0 && !calm) body.current?.animate([{ transform: "none" }, { transform: "scaleY(1.09)", offset: 0.35 }, { transform: "scaleY(0.98)", offset: 0.8 }, { transform: "none" }], { duration: 300, easing: "ease-out" });
  }, [hop, calm]);
  const beat = calm || look.frozen ? undefined : look.jump ? (floor ? "forty-leap" : "forty-jump") : look.mood === "shock" ? "forty-shock" : "cast-breathe";
  const turn = look.face === -1 ? `translate(${2 * m.face.x} 0) scale(-1 1)` : undefined;
  const line = (side: "l" | "r", stroke: string, wide: number) => <path data-arm={side} stroke={stroke} strokeWidth={wide} style={{ visibility: look[side].pose === "none" ? "hidden" : undefined }} />;
  return (
    <svg viewBox="0 0 200 228" aria-hidden className="block" style={{ width: "1em", height: "1.14em", overflow: "visible", "--cast-delay": `${-((index * 0.37) % 2.4).toFixed(2)}s` } as CSSProperties}>
      <g ref={body} style={{ transformOrigin: "100px 176px" }}>
        <g className={beat} style={{ transformOrigin: beat === "forty-shock" || beat === "forty-jump" ? "100px 176px" : "100px 222px" }}>
          {m.legs && (
            <>
              <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
              <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
            </>
          )}
          <g ref={hoses} fill="none" strokeLinecap="round">
            {line("l", INK, 15)}
            {line("r", INK, 15)}
            {line("l", m.limb, 7)}
            {line("r", m.limb, 7)}
          </g>
          {m.body}
          <g className="forty-lean" style={{ transform: look.lean ? `translateX(${9 * (look.face ?? 1)}px)` : undefined }}>
            <g transform={turn}>
              <FaceArt member={m} mood={look.mood} lively={!calm && look.mood !== "asleep"} />
            </g>
          </g>
          {m.over}
          <g className={look.jazz && !calm ? "forty-jazz" : undefined}>
            <Arms index={index} l={look.l} r={look.r} mitts={!!look.mitts} calm={calm} hoses={hoses} />
            {children}
          </g>
          {look.guilty && <Sweat index={index} />}
        </g>
      </g>
    </svg>
  );
}
