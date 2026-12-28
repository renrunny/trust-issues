"use client";

/**
 * A habit comes out: somebody's newspaper flies up out of their hands,
 * spinning as in an old movie, and slams flat on the phone. The habit is the
 * headline, and below it is the photograph that goes with it.
 */

import { useCallback, useRef, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { Glove, Hose, memberOf } from "@/components/cast/Character";
import type { PlayerId, TableView } from "@/hub/contract";
import { easeInOut, easeOut, lerp, ramp } from "@/party";
import { SideTable } from "./lobby";
import { at, box, u } from "./move";
import { Nut } from "./papers";
import { Body, Chair, ChairArms, LOOKS, Sitter, StiffArms, type LookName } from "./people";
import type { Times } from "./rules";
import { WIDE } from "./stage";
import { fitBox, fitLine, MASTHEAD } from "./words";

/* ------------------------------------------------------------------ */
/* How a newspaper flies                                               */
/* ------------------------------------------------------------------ */

/** It lands a little too large, and settles. */
const SETTLE = 0.16;
/** And leaves in this many seconds. */
const LEAVE = 0.34;

/**
 * Where the page is, `t` seconds after it began to spin. It starts as somebody's
 * newspaper at (x, y), turns twice, faster the nearer it comes, and lies still
 * from `land` on. `end` is when it has gone again: it slides off the table.
 */
export function flight(t: number, { x, y, land, end, tilt, h }: { x: number; y: number; land: number; end: number; tilt: number; h: number }): { transform: string; visible: boolean } {
  if (t < 0 || t >= end) return { transform: "none", visible: false };
  if (t < land) {
    const k = t / land;
    const near = k ** 2.4;
    const size = lerp(0.22, 1.12, near);
    // Up first, and then at the camera.
    const up = Math.sin(Math.min(1, k * 1.25) * Math.PI) * -46;
    return { transform: at(lerp(x - WIDE / 2, 0, easeInOut(k)), lerp(y - h / 2, 0, easeInOut(k)) + up, ` rotate(${(tilt - 720 * (1 - k)).toFixed(1)}deg) scale(${size.toFixed(3)})`), visible: true };
  }
  const since = t - land;
  // A little too small for a moment, and back.
  const size = 1.12 - 0.135 * easeOut(ramp(since, 0, SETTLE * 0.6)) + 0.015 * ramp(since, SETTLE * 0.6, SETTLE);
  const go = ramp(t, end - LEAVE, end) ** 2;
  return { transform: at(0, go * (h + 60) + jolt(since), ` rotate(${(tilt + go * 13).toFixed(2)}deg) scale(${size.toFixed(3)})`), visible: true };
}

/** How everything jumps when it lands, the page and the room behind it: down, and back in smaller and smaller steps. */
export function jolt(since: number): number {
  return since < 0 || since > 0.36 ? 0 : 9 * Math.exp(-since * 11) * Math.cos(since * 52);
}

/* ------------------------------------------------------------------ */
/* The page                                                            */
/* ------------------------------------------------------------------ */

const EDGE = 9;

interface PageRefs {
  page?: Ref<HTMLDivElement>;
  counts?: Ref<HTMLParagraphElement>;
  small?: Ref<HTMLParagraphElement>;
  flash?: Ref<HTMLDivElement>;
}

/** A front page as large as the phone. `picture` is given its width and its height. */
export function FrontPage({ h, title, counts, small, picture, refs: { page, counts: countsLine, small: smallLine, flash } }: { h: number; title: string; counts: string; small?: string; picture: (w: number, h: number) => ReactNode; refs: PageRefs }) {
  const w = WIDE - 2 * EDGE;
  const high = h - 2 * EDGE;
  const headHigh = Math.min(126, high * 0.24);
  const countsHigh = 46;
  const under = small ? 36 : 6;
  const top = 38 + headHigh + countsHigh;
  return (
    <div ref={page} className="just-do-page" style={{ width: u(WIDE), height: u(h) }}>
      <svg className="just-do-paint" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
        <path d={`M${EDGE + 3} ${EDGE + 5}L${WIDE - EDGE + 4} ${EDGE + 1}L${WIDE - EDGE + 2} ${h - EDGE + 5}L${EDGE + 1} ${h - EDGE + 7}z`} fill="#050b10" opacity=".5" />
        <path d={`M${EDGE} ${EDGE + 1}L${WIDE / 2} ${EDGE - 1}L${WIDE - EDGE} ${EDGE + 2}L${WIDE - EDGE - 1} ${h - EDGE - 16}L${WIDE - EDGE - 15} ${h - EDGE}L${WIDE / 2} ${h - EDGE + 1}L${EDGE + 1} ${h - EDGE - 1}z`} fill="#efe6cc" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d={`M${WIDE - EDGE - 1} ${h - EDGE - 16}L${WIDE - EDGE - 14} ${h - EDGE - 15}L${WIDE - EDGE - 15} ${h - EDGE}z`} fill="#c9bc99" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d={`M${EDGE + 14} ${EDGE + 34}H${WIDE - EDGE - 14}`} stroke={INK} strokeWidth="3.5" />
        <path d={`M${EDGE + 14} ${EDGE + 39}H${WIDE - EDGE - 14}`} stroke={INK} strokeWidth="1.4" />
        <path d={`M${EDGE + 14} ${EDGE + 15}h62M${EDGE + 14} ${EDGE + 23}h40M${WIDE - EDGE - 14} ${EDGE + 15}h-62M${WIDE - EDGE - 14} ${EDGE + 23}h-40`} stroke="#a3977a" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <p className="just-do-mast" style={{ ...box(0, EDGE + 7, WIDE, 24), fontSize: u(20) }}>
        {MASTHEAD}
      </p>
      <h2 style={{ ...box(EDGE + 14, EDGE + 42, w - 28, headHigh), fontSize: u(fitBox(title, w - 30, headHigh - 4, 46, 22, 1.02)) }}>{title}</h2>
      <p ref={countsLine} className="just-do-counts" style={{ ...box(EDGE + 10, EDGE + 42 + headHigh, w - 20, countsHigh), fontSize: u(fitBox(counts, w - 24, countsHigh, 25, 14, 1.1)) }}>
        {counts}
      </p>
      <div className="just-do-picture" style={box(EDGE + 12, EDGE + top + 4, w - 24, high - top - under - 14)}>
        {picture(w - 24, high - top - under - 14)}
        {flash && <div ref={flash} className="just-do-flash" />}
      </div>
      {small && (
        <p ref={smallLine} className="just-do-under" style={{ ...box(EDGE + 10, h - EDGE - under - 6, w - 36, under), fontSize: u(fitLine(small, w - 40, 19)) }}>
          {small}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The photographs                                                     */
/* ------------------------------------------------------------------ */

/** The wall and the floor of the lobby, as a newspaper prints them. */
function Backing({ w, h, floor }: { w: number; h: number; floor: number }) {
  return (
    <>
      <rect width={w} height={h} fill="#b9ab83" />
      <path d={Array.from({ length: 9 }, (_, i) => `M${i * 44 - 4} 0h20v${floor}h-20z`).join("")} fill="#ad9f78" />
      <path d={`M0 ${floor}H${w}V${h}H0z`} fill="#8d8162" />
      <path d={`M0 ${floor}H${w}`} stroke={INK} strokeWidth="3" />
    </>
  );
}

const inPhoto = (x: number, y: number, k: number) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})`;

/** Somebody on their feet, (0, 0) between them. */
function Standing({ avatar, look, gaze, arms }: { avatar: number; look: LookName; gaze: number; arms?: ReactNode }) {
  return (
    <g transform="translate(-100 -222)">
      <Body avatar={avatar} look={LOOKS[look]} gaze={gaze} />
      {arms}
    </g>
  );
}

/** One arm out at whoever it was, the other on the hip. `way`: -1 points to the left. */
function Pointing({ avatar, way }: { avatar: number; way: -1 | 1 }) {
  const m = memberOf(avatar);
  const { y, l, r } = m.arms;
  const [near, far] = way < 0 ? [l + 4, r - 4] : [r - 4, l + 4];
  return (
    <>
      <Hose colour={m.limb} d={`M${near} ${y}Q${near + way * 22} ${y + 2} ${near + way * 44} ${y - 14}`} />
      <Glove x={near + way * 50} y={y - 16} turn={way < 0 ? 14 : -14} flip={way < 0} finger />
      <Hose colour={m.limb} d={`M${far} ${y}Q${far - way * 34} ${y + 12} ${far - way * 6} ${y + 34}`} />
      <Glove x={far - way * 6} y={y + 34} turn={way * -70} flip={way > 0} />
    </>
  );
}

function Seated({ avatar, look, gaze, pupils }: { avatar: number; look: LookName; gaze?: number; pupils?: Ref<SVGGElement> }) {
  return (
    <g>
      <Chair />
      <Sitter avatar={avatar} look={LOOKS[look]} hidden={false} gaze={gaze} pupils={pupils} />
      <ChairArms />
    </g>
  );
}

/** Somebody at the back, whose eyes are above everything that is in front of them. */
function Behind({ table, id, x, h, k, look, gaze }: { table: TableView; id: PlayerId; x: number; h: number; k: number; look: LookName; gaze: number }) {
  const { avatar } = table.who(id);
  return (
    <g transform={`${inPhoto(x, h * 0.18, k)} translate(${-memberOf(avatar).face.x} ${-memberOf(avatar).face.y})`}>
      <Body avatar={avatar} look={LOOKS[look]} gaze={gaze} legs={false} />
    </g>
  );
}

/** Where there is room to look on: between the two, and over their shoulders. */
const GAPS = [0.57, 0.9, 0.075];

function Onlookers({ table, ids, w, h, to }: { table: TableView; ids: readonly PlayerId[]; w: number; h: number; to: number }) {
  return ids.slice(0, GAPS.length).map((id, i) => <Behind key={id} table={table} id={id} x={w * GAPS[i]} h={h} k={0.68} look="wide" gaze={Math.max(-1, Math.min(1, (to - w * GAPS[i]) / 60))} />);
}

/** How large the two in front are, and where they are. */
function theftAt(w: number, h: number): { base: number; k: number; x1: number; x2: number } {
  const base = h - 34;
  return { base, k: Math.min(1.08, (base - 8) / 236, (w * 0.62) / 200), x1: w * 0.3, x2: w * 0.8 };
}

/** So many peanuts cross at the most, however large the pile was. */
const CROSSING = 9;

/** Somebody knew. On the left whoever has just lost their newspaper, on the right whoever is pleased about it, and half the pile between them: `setNut` gets hold of each peanut that crosses. */
export function Theft({ table, w, h, who, by, others, piles, took, setNut }: { table: TableView; w: number; h: number; who: PlayerId; by: PlayerId; others: readonly PlayerId[]; piles: [number, number]; took: number; setNut: (el: SVGGElement | null, i: number) => void }) {
  const floor = h * 0.56;
  const { base, k, x1, x2 } = theftAt(w, h);
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden>
        <Backing w={w} h={h} floor={floor} />
        <Onlookers table={table} ids={others} w={w} h={h} to={x1} />
        <g transform={inPhoto(x1, base, k)}>
          <Seated avatar={table.who(who).avatar} look="caught" gaze={0.6} />
          <SideTable n={piles[0]} />
        </g>
        <g transform={inPhoto(x2, base - 6 * k, k * 0.96)}>
          <Standing avatar={table.who(by).avatar} look="glad" gaze={-1} arms={<Pointing avatar={table.who(by).avatar} way={-1} />} />
        </g>
        <g transform={inPhoto(x2, base, k)}>
          <SideTable n={piles[1]} />
        </g>
        {Array.from({ length: Math.min(CROSSING, took) }, (_, i) => (
          <g key={i} ref={(el) => setNut(el, i)} opacity="0">
            <Nut />
          </g>
        ))}
      </svg>
      <Plate x={x1} y={h - 33} w={w * 0.48} name={table.who(who).name} pile={piles[0]} />
      <Plate x={x2} y={h - 33} w={w * 0.37} name={table.who(by).name} pile={piles[1]} />
    </>
  );
}

/** Where the peanuts of a theft are, so many seconds after the first has left. In units of the photograph. */
export function crossing(i: number, since: number, w: number, h: number): { transform: string; opacity: string } {
  const k = ramp(since, i * 0.05, i * 0.05 + 0.6);
  const { base, k: size, x1, x2 } = theftAt(w, h);
  const x = lerp(x1, x2, k);
  const y = base - 46 * size - Math.sin(k * Math.PI) * (34 + (i % 3) * 14);
  return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${Math.round(k * 420 + i * 40)}deg) scale(${(size * 1.05).toFixed(2)})`, opacity: k > 0 && k < 1 ? "1" : "0" };
}

/** A name and a number at somebody's feet. */
function Plate({ x, y, w, name, pile }: { x: number; y: number; w: number; name: string; pile: number }) {
  return (
    <p className="just-do-plate" style={box(x - w / 2, y, w, 30)}>
      <span style={{ fontSize: u(fitLine(name, w - 40, 17)) }}>{name}</span> <b>{pile}</b>
    </p>
  );
}

/** Done it more often than this, and it is a surprise to them as well. */
const OFTEN = 3;

/** Where they stand: across, whether in front of the chair, and how large next to its owner. Whoever did it most is the first. */
const LINE_UP = [
  { x: 0.87, front: true, k: 0.72 },
  { x: 0.13, front: true, k: 0.72 },
  { x: 0.84, front: false, k: 0.62 },
  { x: 0.16, front: false, k: 0.62 },
] as const;

/** The end of the evening, or of a habit: its owner in their chair, and in the light of the flash whoever has been so helpful. */
export function Confession({ table, w, h, who, pile, times, look, doers }: { table: TableView; w: number; h: number; who: PlayerId; pile: number; times: Times; look: LookName; doers: Ref<SVGGElement> }) {
  const floor = h * 0.56;
  const base = h - 34;
  const k = Math.min(1.2, (base - 8) / 236);
  const x = w / 2;
  const line = times.filter(([, n]) => n > 0).slice(0, LINE_UP.length).map(([id, n], i) => ({ id, n, ...LINE_UP[i] }));
  const one = ({ id, n, x: fx, front, k: size }: (typeof line)[number]) => {
    const look = n > OFTEN ? "wide" : "caught";
    const gaze = fx < 0.5 ? 0.7 : -0.7;
    if (!front) return <Behind key={id} table={table} id={id} x={w * fx} h={h} k={size} look={look} gaze={gaze} />;
    const { avatar } = table.who(id);
    return (
      <g key={id} transform={inPhoto(w * fx, base + 12, k * size)}>
        <Standing avatar={avatar} look={look} gaze={gaze} arms={<StiffArms avatar={avatar} />} />
      </g>
    );
  };
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden>
        <Backing w={w} h={h} floor={floor} />
        <g transform={inPhoto(x, base, k)}>
          <Seated avatar={table.who(who).avatar} look={look} />
          <SideTable n={pile} />
        </g>
        <g ref={doers}>{[...line].reverse().map(one)}</g>
      </svg>
      <Plate x={x} y={h - 33} w={w * 0.5} name={table.who(who).name} pile={pile} />
    </>
  );
}

/** A setter for a list of refs that keeps its place between two drawings. */
export function useMany<E extends Element>(): [React.RefObject<(E | null)[]>, (el: E | null, i: number) => void] {
  const all = useRef<(E | null)[]>([]);
  return [all, useCallback((el: E | null, i: number) => void (all.current[i] = el), [])];
}
