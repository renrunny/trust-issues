"use client";

/** The family, on the sofa and behind the lectern. */

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { Leg } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId, SeatView, TableView } from "@/hub/contract";
import { cx, memberOf, type Mood } from "@/hub/kit";
import { At, easeInOut, ems, lerp, limbColour, NameTag, place, Puppet, ramp, usePlayhead, type Arm } from "@/party";
import { edge, LECTERN, SOFA, speaker, TALKER, type Seated, type Spot } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* Poses                                                               */
/* ------------------------------------------------------------------ */

export interface Pose {
  mood: Mood;
  /** Where the pupils are, in face units: x from -5 to 5, y from -6 to 6. Without it the mood decides. */
  gaze?: readonly [x: number, y: number];
  l?: Arm;
  r?: Arm;
  talking?: boolean;
  /** Something in their hands or on their lap. */
  prop?: "phone" | "cushion" | "lens" | ReactNode;
  /** Shoes on the table, so to speak. */
  feetUp?: boolean;
  move?: "lean" | "hop" | "nod";
}

/** Where each mood looks by itself (see LOOKS in the cast). */
const OWN: Partial<Record<Mood, readonly [number, number]>> = { idle: [2, 1], sly: [6, 0], think: [4, -6], sad: [0, 4], point: [7, 1] };

export const AT_TALKER = [-5, -1] as const;
export const AT_COUCH = [5, 0] as const;

const armsY = (avatar: number) => memberOf(avatar).arms.y;

/** Folded arms: that's that. */
export const folded = (avatar: number): { l: Arm; r: Arm } => {
  const y = armsY(avatar) + 27;
  return { l: { x: 124, y: y - 5, bend: -16 }, r: { x: 76, y: y + 3, bend: 16 } };
};
export const onPhone = (avatar: number): { l: Arm; r: Arm } => {
  const y = armsY(avatar) + 34;
  return { l: { x: 80, y, bend: -14 }, r: { x: 120, y, bend: 14 } };
};
export const onLap = (avatar: number): { l: Arm; r: Arm } => {
  const y = armsY(avatar) + 38;
  return { l: { x: 78, y, bend: -14 }, r: { x: 122, y, bend: 14 } };
};
/** Hands on the edge of the lectern. */
export const holding = (avatar: number): { l: Arm; r: Arm } => {
  const y = edge(avatar);
  return { l: { x: 44, y, bend: -12 }, r: { x: 156, y, bend: 12 } };
};
/** What hands do while somebody talks. Never the same twice in a row. */
export function gesture(avatar: number, n: number): { l: Arm; r: Arm } {
  const { l, r } = holding(avatar);
  const y = armsY(avatar);
  return [
    { l, r: { x: 182, y: y - 22, bend: 22 } },
    { l: { x: 22, y: y - 12, bend: -18 }, r: { x: 178, y: y - 12, bend: 18 } },
    { l: { x: 16, y: y - 34, bend: -16 }, r },
    { l, r: { x: 186, y: y + 2, bend: 10 } },
  ][n % 4];
}

/* ------------------------------------------------------------------ */
/* Things people hold                                                  */
/* ------------------------------------------------------------------ */

function Prop({ avatar, what }: { avatar: number; what: Pose["prop"] }) {
  const y = armsY(avatar);
  if (what === "phone")
    return (
      <g transform={`translate(100 ${y + 30})`}>
        <rect x="-15" y="-25" width="30" height="48" rx="6" fill="#3a3560" {...ink} />
        <circle cx="-6" cy="-16" r="3.5" fill="#8f88c9" />
      </g>
    );
  if (what === "cushion")
    return (
      <g transform={`translate(100 ${y + 26})`}>
        <path d="M-40 -22q40 8 80 0q-7 22 0 46q-40 -8 -80 0q7 -24 0 -46z" fill="#5fd0c5" {...ink} />
        <path d="M-22 -4q22 5 44 0" fill="none" stroke={INK} strokeOpacity="0.4" strokeWidth="4" strokeLinecap="round" />
      </g>
    );
  if (what === "lens") {
    const { x, y: fy, s } = memberOf(avatar).face;
    return (
      <g transform={`translate(${x + 20 * s} ${fy - 2 * s})`}>
        <path d="M16 18L36 40" stroke={INK} strokeWidth="16" strokeLinecap="round" />
        <path d="M18 20L36 40" stroke="#9a6637" strokeWidth="7" strokeLinecap="round" />
        <circle r="25" fill="#dff7ff" opacity="0.35" />
        <ellipse cx="-2" cy="0" rx="17" ry="19" fill="#fff" {...ink} strokeWidth="4" />
        <circle cx="0" cy="-8" r="9" fill={INK} />
        <circle r="25" fill="none" stroke={INK} strokeWidth="13" />
        <circle r="25" fill="none" stroke="#c9923a" strokeWidth="5" />
      </g>
    );
  }
  return <>{what}</>;
}

/** Knees over the edge of the sofa. */
function Sitting({ avatar, feetUp }: { avatar: number; feetUp?: boolean }) {
  const m = memberOf(avatar);
  if (!m.legs) return null;
  if (feetUp)
    return (
      <g>
        {[m.legs.l - 10, m.legs.r + 10].map((x, i) => (
          <g key={x} transform={`translate(${x} 198) rotate(${i ? 9 : -9})`}>
            <path d="M-15 16q-5 -44 15 -44t15 44q-15 8 -30 0z" fill={m.shoes} {...ink} />
            <path d="M-7 -8h14M-8 2h16" stroke={INK} strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
      </g>
    );
  return (
    <g>
      {([-1, 1] as const).map((side) => {
        const x = (side < 0 ? m.legs!.l : m.legs!.r) + side * 2;
        return (
          <g key={side} transform={`translate(${x} 0) scale(${side} 1)`}>
            <path d="M-2 186q16 -6 17 8t-1 18" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
            <path d="M-2 186q16 -6 17 8t-1 18" fill="none" stroke={limbColour(avatar)} strokeWidth="7.5" strokeLinecap="round" />
            <path d="M3 222c-3 -10 3 -17 13 -16 11 1 20 7 20 16z" fill={m.shoes} {...ink} strokeWidth="4.5" />
          </g>
        );
      })}
    </g>
  );
}

/** For walking across the stage. */
function Standing({ avatar }: { avatar: number }) {
  const m = memberOf(avatar);
  if (!m.legs) return null;
  return (
    <>
      <g className="goon-step">
        <Leg x={m.legs.l} y={m.legs.y + 10} side={-1} m={m} />
      </g>
      <g className="goon-step goon-step-2">
        <Leg x={m.legs.r} y={m.legs.y + 10} side={1} m={m} />
      </g>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Somebody                                                            */
/* ------------------------------------------------------------------ */

/** Getting up, walking over and sitting down again, in seconds. */
const WALK = 1.3;
const SHUFFLE = 0.45;
/** Too far to shuffle. */
const isFar = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.y - b.y) > 40 || Math.abs(a.x - b.x) > 260;

/**
 * Somebody in their place. Given another place they walk there, between the
 * sofa and the lectern in front of everybody else, and along the sofa they
 * just shuffle. A screen that opens in the middle finds them sitting.
 */
export function Person({
  seat,
  table,
  spot,
  z,
  up,
  pose,
  enter,
  gag,
  children,
}: {
  seat: SeatView;
  table: TableView;
  spot: Spot;
  z: number;
  /** Behind the lectern. */
  up: boolean;
  pose: Pose;
  /** Hasn't been here yet, and comes in from the left when the game begins: after this many seconds. */
  enter?: number;
  /** For whatever else may happen to them. Moved by the scene, frame by frame. */
  gag?: Ref<HTMLDivElement>;
  /** In front of them, in the units of the scene, from the middle of their feet. */
  children?: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const last = useRef<Spot | null>(null);
  const now = usePlayhead(table);
  const { calm } = table;
  const { x, y, size } = spot;

  useLayoutEffect(() => {
    const me = el.current;
    if (!me) return;
    const goal = { x, y, size };
    const put = (p: Spot, tilt = 0) => {
      last.current = p;
      me.style.transform = place(p.x, p.y, `rotate(${tilt}deg) scale(${p.size / size})`);
    };
    const wait = !last.current && enter !== undefined ? enter - now() : 0;
    const from = last.current ?? (wait > 0 ? { x: -170, y: LECTERN.foot, size } : goal);
    const there = Math.abs(from.x - x) < 2 && Math.abs(from.y - y) < 2;
    me.removeAttribute("data-walks");
    if (there || calm) {
      put(goal);
      if (!there) me.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450 });
      return;
    }
    const far = isFar(from, goal);
    const seconds = far ? WALK : SHUFFLE;
    const begins = performance.now() + Math.max(0, wait) * 1000;
    if (far) me.setAttribute("data-walks", "");
    // Off the sofa, along the front of it, and up behind the lectern.
    const ground = far ? SOFA.feet + 10 : y;
    let frame = 0;
    const step = () => {
      const k = Math.max(0, Math.min(1, (performance.now() - begins) / 1000 / seconds));
      const s = Math.sin(k * Math.PI * (far ? 5 : 1));
      const floor = k < 0.5 ? lerp(from.y, ground, ramp(k, 0, 0.22)) : lerp(ground, y, ramp(k, 0.78, 1));
      put({ x: lerp(from.x, x, far ? k : easeInOut(k)), y: floor - Math.abs(s) * (far ? 13 : 5), size: lerp(from.size, size, k) }, far ? s * 6 : 0);
      // Whoever is still waiting behind the curtain hasn't been anywhere yet.
      if (k === 0 && wait > 0) last.current = null;
      if (k < 1) frame = requestAnimationFrame(step);
      else {
        put(goal);
        me.removeAttribute("data-walks");
      }
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [x, y, size, calm, enter, now]);

  const avatar = seat.avatar;
  const own = OWN[pose.mood] ?? [0, 0];
  const look = pose.gaze ? { "--gx": `${pose.gaze[0] - own[0] * 0.75}px`, "--gy": `${pose.gaze[1] - own[1] * 0.8}px` } : undefined;
  return (
    <div ref={el} className={cx("party-at goon-person", seat.gone && "goon-gone")} data-up={up ? "" : undefined} data-gaze={pose.gaze ? "" : undefined} style={{ zIndex: z, ...look } as CSSProperties}>
      <div ref={gag} className="goon-gag">
        <div className="goon-body" data-move={pose.move} style={{ fontSize: `${size / 16}rem` }}>
          <Puppet index={avatar} mood={pose.mood} l={pose.l ?? "hang"} r={pose.r ?? "hang"} legs={false} talking={pose.talking}>
            <g className="goon-stand">
              <Standing avatar={avatar} />
            </g>
            <g className="goon-sit">
              <Sitting avatar={avatar} feetUp={pose.feetUp} />
            </g>
            {pose.prop && <Prop avatar={avatar} what={pose.prop} />}
          </Puppet>
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * Somebody's name: under them on the sofa, and on the front of the lectern
 * while they talk. It is nowhere to be seen while they are on their way, or it
 * would be under somebody else.
 */
export function Tag({ table, id, spot, up, hide, enter = 0 }: { table: TableView; id: PlayerId; spot: Seated; up: boolean; hide: boolean; /** They first have to come in from the left, after this many seconds. */ enter?: number }) {
  // Side by side if they all fit, at two heights if not.
  const two = spot.drop !== null && table.seats.some((s) => (ems(s.name) * 1.08 + 0.95) * 24 > spot.room);
  const x = up ? LECTERN.x - 4 : spot.x;
  const y = up ? 370 : spot.y + 9 + (two ? spot.drop! : 0);
  const [was, move] = useState({ x, y, wait: enter && !table.calm ? enter + WALK : 0, n: 0 });
  if (was.x !== x || was.y !== y) move({ x, y, wait: table.calm ? 0.2 : (isFar(was, { x, y }) ? WALK : SHUFFLE) - 0.1, n: was.n + 1 });
  if (hide) return null;
  return (
    <At x={x} y={y} from="top" z={up ? 31 : 46}>
      <span key={was.n} className="goon-arrives" style={{ animationDelay: `${was.wait}s` }}>
        <NameTag table={table} id={id} width={two ? spot.room * 1.75 : spot.room} size={up ? 1.7 : 1.5} className={up ? "goon-plate" : undefined} />
      </span>
    </At>
  );
}

/** What whoever is at the lectern says, coming out of their mouth. */
export function Beside({ avatar, className, children }: { avatar: number; className?: string; children: ReactNode }) {
  const { face, arms } = memberOf(avatar);
  const k = TALKER / 200;
  const x = LECTERN.x + (Math.max(face.x + 36 * face.s, arms.r) - 96) * k;
  const y = speaker(avatar).y - (222 - face.y - 20 * face.s) * k;
  return (
    <div className="party-at" style={{ transform: place(x, y), zIndex: 50 }}>
      <div className="absolute -translate-y-1/2 pl-[0.9rem]">
        <span className={cx("goon-aside", className)}>{children}</span>
      </div>
    </div>
  );
}
