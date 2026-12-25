"use client";

/** The visitors: how they walk, and how they keep their mouths shut. */

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import type { TableView } from "@/hub/contract";
import { Character, cx, memberOf, type Mood } from "@/hub/kit";
import { easeInOut, place, Puppet, ramp, useFrames, type Arm } from "@/party";
import type { Place } from "./stage";

/** Seconds from one spot to the next. */
const WALK = 0.75;

interface Trip {
  from: Place;
  to: Place;
  at: number;
  fade: boolean;
}

/**
 * Somebody on the floor. Give them a new place and they trot over there; a
 * screen that is opened in the middle finds them where they belong. In calm
 * mode, and with `fade`, they fade out here and in again there.
 *
 * Children are drawn with 1em = the width of the figure, feet at the bottom.
 */
export function Walker({ table, to, from, fade, z = 30, children }: { table: TableView; to: Place; /** Comes in from here. */ from?: Place; /** Nobody sees how they got there. For whoever would have to walk through the picture. */ fade?: boolean; z?: number; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const trip = useRef<Trip | null>(null);
  const drawn = useRef("");
  // Text and outlines are drawn at the size they first have, so that must be a generous one.
  const [base] = useState(() => Math.max(to.size, from?.size ?? 0));
  const calm = table.calm;

  useFrames(table, () => {
    const now = performance.now() / 1000;
    const where = (t: Trip): Place & { k: number } => {
      const k = ramp(now - t.at, 0, WALK);
      const e = t.fade ? (k < 0.5 ? 0 : 1) : easeInOut(k);
      return { x: t.from.x + (t.to.x - t.from.x) * e, y: t.from.y + (t.to.y - t.from.y) * e, size: t.from.size + (t.to.size - t.from.size) * e, k };
    };
    const t = trip.current;
    if (!t) trip.current = { from: from ?? to, to, at: from ? now : -99, fade: calm };
    else if (t.to.x !== to.x || t.to.y !== to.y || t.to.size !== to.size) trip.current = { from: where(t), to, at: now, fade: calm || !!fade };
    const p = where(trip.current!);
    const fades = trip.current!.fade;
    const far = Math.abs(trip.current!.to.x - trip.current!.from.x);
    const steps = Math.max(1, Math.round(far / 130));
    const trot = fades || p.k >= 1 || far < 20 ? 0 : Math.sin(p.k * Math.PI * steps);
    const next = `${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.size.toFixed(1)} ${trot.toFixed(3)} ${fades ? p.k.toFixed(2) : ""}`;
    if (next === drawn.current) return;
    drawn.current = next;
    if (el.current) {
      el.current.style.transform = place(p.x, p.y - Math.abs(trot) * 12, `scale(${p.size / base})`);
      el.current.style.opacity = fades && p.k < 1 ? Math.abs(1 - 2 * p.k).toFixed(2) : "1";
    }
    if (body.current) body.current.style.transform = `rotate(${trot * 5}deg)`;
  });

  return (
    <div ref={el} className="party-at" style={{ zIndex: z, "--k": (base / to.size).toFixed(3) } as CSSProperties}>
      <div ref={body} className="c-is-for-sofa-walker" style={{ fontSize: `${base / 16}rem` }}>
        {children}
      </div>
    </div>
  );
}

/** A character with their feet where the walker's are. */
export function Guest(props: { index: number; mood?: Mood; flip?: boolean; still?: boolean }) {
  return <Character {...props} className="c-is-for-sofa-guest" />;
}

/** Both hands over the mouth. `wide` is the last second before the plate turns. */
export function Hush({ index, wide, still, className, style }: { index: number; wide?: boolean; still?: boolean; className?: string; style?: CSSProperties }) {
  const { x, y, s } = memberOf(index).face;
  const at = y + 27 * s;
  return <Puppet index={index} mood={wide ? "shock" : "deadpan"} l={{ x: x - 8 * s, y: at, bend: -30 }} r={{ x: x + 9 * s, y: at + 2, bend: 30 }} armsBehind={false} still={still} shadow className={cx("c-is-for-sofa-puppet", className)} style={style} />;
}

/**
 * Their partner's couch was a C. No expression at all, but the eyes go over to
 * that side, slowly, and the rest of them follows.
 */
export function Stare({ index, side, calm }: { index: number; side: "l" | "r"; calm: boolean }) {
  const { x, y, s } = memberOf(index).face;
  const way = side === "l" ? -1 : 1;
  return (
    <span className={cx("c-is-for-sofa-stare", !calm && "c-is-for-sofa-turns")} style={{ "--way": way } as CSSProperties}>
      <Puppet index={index} mood="deadpan" l="hip" r="hip" still shadow className="c-is-for-sofa-puppet">
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          {[-18, 18].map((eye) => (
            <g key={eye}>
              {/* The white of the eye, without its outline: whoever wears a monocle keeps it. */}
              <ellipse cx={eye} cy={-2} rx="10.2" ry="13.2" fill="#fff" />
              <g className="c-is-for-sofa-pupil">
                <circle cx={eye} cy={-1} r="6.6" fill={INK} />
                <circle cx={eye - 2.3} cy={-3.7} r="2.2" fill="#fff" />
              </g>
            </g>
          ))}
        </g>
      </Puppet>
    </span>
  );
}

/**
 * Two people with an empty frame between them, or one who holds it alone. The
 * frame hangs at 0.41 em from the middle between two people who are 1.32 em apart.
 */
export function Holder({ index, side, mood, still }: { index: number; side: "l" | "r" | "alone"; mood: Mood; still?: boolean }) {
  const grip: Arm = { x: side === "l" ? 186 : 14, y: 142, bend: 0 };
  return side === "alone" ? (
    <Puppet index={index} mood={mood} l={{ x: 46, y: 158, bend: -22 }} r={{ x: 154, y: 158, bend: 22 }} still={still} shadow className="c-is-for-sofa-puppet" />
  ) : (
    <Puppet index={index} mood={mood} l={side === "l" ? "hip" : grip} r={side === "l" ? grip : "hip"} still={still} shadow className="c-is-for-sofa-puppet" />
  );
}
