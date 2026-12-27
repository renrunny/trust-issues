"use client";

/** Somebody in the water or on a board, and the arms between people: what the phone's two shots have in common. */

import { useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import type { PlayerId, TableView } from "@/hub/contract";
import { cx, ems, memberOf, type Mood } from "@/hub/kit";
import { limbColour, Puppet, type Arm } from "@/party";
import { clamp, shortName } from "@/party/rules";
import { move, put } from "./scene";
import { shapeOf, type Shape } from "./pocket-stage";
import type { Pose } from "./stage";
import { Foam, Plank } from "./pocket-world";
import { Ring } from "./world";

export type Refs<T> = RefObject<Record<string, T | null>>;
export const useRefs = <T,>(): Refs<T> => useRef<Record<string, T | null>>({});

const shapes = new Map<number, Shape>();
export function shapeFor(avatar: number): Shape {
  let s = shapes.get(avatar);
  if (!s) shapes.set(avatar, (s = shapeOf(memberOf(avatar))));
  return s;
}

/* ------------------------------------------------------------------ */
/* Figures                                                             */
/* ------------------------------------------------------------------ */

/** The page's half of a pose: the box that is moved, the tank that cuts them off at the water, and the body in it. */
export function strike(el: HTMLElement | null | undefined, p: Pose, z?: number): void {
  put(el, "display", p.out ? "none" : "block");
  if (!el || p.out) return;
  put(el, "transform", move(p.x, p.y, ` scale(${p.k.toFixed(3)})`));
  if (z !== undefined) put(el, "z-index", String(z));
  put(el, "data-air", p.lift > 14 ? "yes" : "no");
  const tank = el.querySelector<HTMLElement>(".hang-tank");
  put(tank, "data-wet", p.wet ? "yes" : "no");
  const down = p.sink / 200 - p.lift / (p.size * p.k);
  const flip = p.flip ? ` translateY(-0.555em) rotate(${p.flip.toFixed(1)}deg) translateY(0.555em)` : "";
  const squash = p.wide !== 1 || p.tall !== 1 ? ` scale(${p.wide.toFixed(3)},${p.tall.toFixed(3)})` : "";
  put(el.querySelector<HTMLElement>(".hang-body"), "transform", `translateY(${down.toFixed(4)}em) rotate(${p.turn.toFixed(2)}deg)${flip}${squash}`);
}

export function Figure({ ref, avatar, size, mood, l = "hang", r = "hang", ring, board, foam, calm, dim, z, wet }: { ref: (el: HTMLDivElement | null) => void; avatar: number; /** Width, in units. */ size: number; mood: Mood; l?: Arm; r?: Arm; /** They grabbed nothing, and brought their own. */ ring?: boolean; board?: boolean; foam?: boolean; calm: boolean; dim?: boolean; z?: number; wet?: boolean }) {
  return (
    <div ref={ref} className={cx("party-at", dim && "hang-dim")} style={{ zIndex: z, fontSize: `${size / 16}rem`, display: "none" }}>
      <svg viewBox="0 0 124 26" className="hang-ripple" aria-hidden>
        <ellipse cx="62" cy="13" rx="60" ry="11" fill="#d9f7fb" opacity="0.5" />
        <ellipse cx="62" cy="13" rx="42" ry="7" fill="#0f4a69" opacity="0.55" />
      </svg>
      {foam && (
        <svg viewBox="-70 -20 140 60" className="hang-foam" aria-hidden>
          <Foam wide={50} />
        </svg>
      )}
      <div className="hang-tank" data-wet={wet ? "yes" : "no"}>
        <div className="hang-body" style={{ willChange: calm ? undefined : "transform" }}>
          <Puppet index={avatar} mood={mood} l={l} r={r} still={calm}>
            {board && <Plank />}
            {ring && <Ring y={shapeFor(avatar).ring} />}
          </Puppet>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Names                                                               */
/* ------------------------------------------------------------------ */

export interface Label {
  text: string;
  /** Of the letters, in units. */
  size: number;
  /** Half of the whole tag. */
  half: number;
}

/** A name in a box no wider than `room`: whole if it can be read like that, or else one word of it. `more` is what comes after it, in ems. */
export function labelFor(name: string, all: readonly string[], room: number, more = 0, most = 15): Label {
  const fit = (text: string) => room / (ems(text) + more + 0.95);
  const text = fit(name) >= 13 ? name : shortName(name, all);
  const size = clamp(fit(text), 12, most);
  return { text, size, half: Math.min(room, (ems(text) + more + 0.95) * size) / 2 };
}

export function Tag({ ref, label, me, z = 40, children, style }: { ref: (el: HTMLSpanElement | null) => void; label: Label; me?: boolean; z?: number; children?: ReactNode; style?: CSSProperties }) {
  return (
    <span ref={ref} className="hang-name" data-me={me ? "" : undefined} style={{ zIndex: z, fontSize: `${label.size / 16}rem`, maxWidth: `${(2 * label.half + 2) / 16}rem`, display: "none", ...style }}>
      {label.text}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Arms                                                                */
/* ------------------------------------------------------------------ */

export const HAND = "M-14 5c-8 -2 -10 -12 -4 -16 4 -2 8 0 9 3 0 -12 4 -19 10 -18 4 1 4 5 4 8 5 -5 11 -1 11 5 6 4 5 16 0 21 -8 8 -23 8 -30 -3z";
const thick = (size: number) => clamp(size * 0.075, 7, 12);

/** An arm over the water: a curve that is redrawn while it reaches out, and lies still afterwards. */
export function Hoses({ of, hose, glove, table, size }: { of: readonly PlayerId[]; hose: Refs<SVGGElement>; glove: Refs<SVGGElement>; table: TableView; size: (id: PlayerId) => number }) {
  return (
    <>
      <svg className="hang-layer" style={{ zIndex: 35 }} aria-hidden>
        {of.map((id) => (
          <g key={id} ref={(el) => void (hose.current[id] = el)} style={{ display: "none" }} fill="none" strokeLinecap="round">
            <path stroke={INK} strokeWidth={thick(size(id))} />
            <path stroke={limbColour(table.who(id).avatar)} strokeWidth={thick(size(id)) * 0.48} />
          </g>
        ))}
      </svg>
      <svg className="hang-layer" style={{ zIndex: 36 }} aria-hidden>
        {of.map((id) => (
          <g key={id} ref={(el) => void (glove.current[id] = el)} style={{ display: "none" }}>
            <path d={HAND} fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          </g>
        ))}
      </svg>
    </>
  );
}

/** An arm that is pulled straight. It is only turned and stretched, never drawn again. */
export function Limb({ ref, avatar, size }: { ref: (el: HTMLDivElement | null) => void; avatar: number; size: number }) {
  const w = thick(size);
  return <div ref={ref} className="hang-limb" style={{ height: `${w / 16}rem`, marginTop: `${-w / 32}rem`, borderWidth: `${(w * 0.26) / 16}rem 0`, background: limbColour(avatar), display: "none" }} />;
}

/** From one point to another. A Limb is ten units long before it is stretched. */
export function stretch(el: HTMLElement | null | undefined, a: { x: number; y: number }, b: { x: number; y: number }, z?: number): void {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  put(el, "display", "block");
  put(el, "transform", move(a.x, a.y, ` rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${(Math.hypot(dx, dy) / 10).toFixed(3)})`));
  if (z !== undefined) put(el, "z-index", String(z));
}
