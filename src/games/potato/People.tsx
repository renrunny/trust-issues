"use client";

/** Everybody, as they stand about in the museum. */

import { useEffect, useRef, type ReactNode } from "react";
import { memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { cx, type Mood } from "@/hub/kit";
import { crown, Puppet, shoulder, type Arm } from "@/party";
import { rem } from "./bits";
import type { Spot } from "./stage";

type Motion = "breathe" | "jump" | "run" | "crouch" | "lean" | "clap" | "nod";

export interface Look {
  mood: Mood;
  l?: Arm;
  r?: Arm;
  flip?: boolean;
  motion?: Motion;
  /** Down on the rug, soles first. */
  sit?: boolean;
}

/** A hand above the head, a little to the side, so that what is in it doesn't cover the face. In figure units. */
export function aloft(index: number): { x: number; y: number; bend: number } {
  const top = crown(index).y;
  return { x: 126, y: Math.min(top - 6, 34), bend: 38 };
}
/** Both hands above the head, for an armful. */
export function armful(index: number, side: "l" | "r"): { x: number; y: number; bend: number } {
  const top = Math.min(crown(index).y - 4, 36);
  return side === "l" ? { x: 58, y: top, bend: -34 } : { x: 142, y: top, bend: 34 };
}
/** Hands meet in front: folded arms, or applause. */
export function folded(index: number): { l: Arm; r: Arm } {
  const y = shoulder(index, "l").y;
  return { l: { x: 116, y: y + 22, bend: -26 }, r: { x: 84, y: y + 28, bend: 26 } };
}
/** Hand on the chin. */
export function pondering(index: number): Arm {
  const { x, y, s } = memberOf(index).face;
  return { x: x + 17 * s, y: y + 40 * s, bend: 30 };
}

/** Where a point of the figure is in the scene. */
export const onStage = (at: Spot, p: { x: number; y: number }, flip = false): { x: number; y: number } => ({ x: at.x + ((flip ? 100 - p.x : p.x - 100) / 200) * at.size, y: at.y - ((228 - p.y) / 200) * at.size });

/** The soles of whoever sits on the rug and looks at the TV. */
function Soles({ index }: { index: number }) {
  const m = memberOf(index);
  if (!m.legs) return null;
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${100 + side * 30} 214) rotate(${side * 12})`}>
          <path d="M-13 6C-16 -16 -10 -28 0 -28S16 -16 13 6Q0 14 -13 6z" fill={m.shoes} />
          <path d="M-7 -14q7 -6 14 0M-7 -2h14" fill="none" strokeWidth="3.5" strokeLinecap="round" opacity="0.45" />
        </g>
      ))}
    </g>
  );
}

/** Everybody is drawn at this size and then scaled, so that growing and walking are one movement. */
const DRAWN = 210;

export function Person({ index, at, look, z, hidden, glide = 0.7, calm, children }: { index: number; at: Spot; look: Look; z: number; hidden?: boolean; /** Seconds to walk to a new place. */ glide?: number; calm: boolean; children?: ReactNode }) {
  const legs = memberOf(index).legs;
  // Sitting down is only as far as their legs are long.
  const down = look.sit && legs ? ((214 - legs.y) / 200) * DRAWN - 8 : 0;
  const stand = useRef<HTMLDivElement>(null);
  const from = useRef(at);
  const walks = !calm && !hidden && !look.sit && look.motion !== "run";
  useEffect(() => {
    const far = Math.hypot(at.x - from.current.x, at.y - from.current.y);
    from.current = at;
    if (!walks || far < 40) return;
    // On foot, not on rails.
    const steps = far > 260 ? 4 : far > 120 ? 3 : 2;
    stand.current?.animate?.([{ transform: "translateY(0)" }, { transform: "translateY(-0.075em)", easing: "ease-in" }, { transform: "translateY(0)" }], { duration: (glide * 1000) / steps, iterations: steps, easing: "ease-out" });
  });
  return (
    <div className="potato-person" style={{ zIndex: z, fontSize: rem(DRAWN), transform: `translate(${rem(at.x)},${rem(at.y)}) scale(${(at.size / DRAWN).toFixed(4)})`, opacity: hidden ? 0 : 1, transitionDuration: `${calm ? 0 : glide}s, 0.3s` }}>
      <span className="potato-shadow" />
      <div ref={stand} className="potato-stand" style={{ transform: down ? `translateY(${rem(down)})` : undefined }}>
        <div className={cx("potato-body", `potato-${look.motion ?? "breathe"}`)} style={{ "--delay": `${-((index * 0.37) % 2.4).toFixed(2)}s` } as React.CSSProperties}>
          <Puppet index={index} mood={look.mood} l={look.l ?? "hang"} r={look.r ?? "hang"} flip={look.flip} legs={!look.sit} still={calm}>
            {look.sit && <Soles index={index} />}
          </Puppet>
        </div>
      </div>
      {children}
    </div>
  );
}
