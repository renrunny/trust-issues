/**
 * Somebody holding a parcel over their head who would rather not be. Built
 * from the cast's own parts, because no mood has both arms up and a face like
 * that. The parcel itself is drawn by the scene: on the TV it flies.
 */

import type { CSSProperties } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf } from "./cast/Character";
import { INK } from "./cast/members";
import "./carrier.css";

/** How far above the soles the gloves are, in ems of the figure. */
export function reachOf(index: number): number {
  return (224 - (memberOf(index).crown.y - 10)) / 200;
}

/** Sweat flies off on both sides, more of it the hotter it gets. */
const DROPS: readonly [side: -1 | 1, y: number, size: number, delay: number][] = [
  [1, -34, 1, 0],
  [-1, -26, 0.9, 0.35],
  [1, -6, 0.8, 0.6],
  [-1, 4, 1, 0.15],
  [1, -52, 0.85, 0.45],
  [-1, -48, 0.75, 0.75],
  [1, 18, 0.7, 0.25],
  [-1, 24, 0.8, 0.55],
];

/** Sizes with the font exactly like a `Character`. `heat` runs from 0 to 1. */
export function Carrier({ index, heat, className, style }: { index: number; heat: number; className?: string; style?: CSSProperties }) {
  const m = memberOf(index);
  const { y, l, r } = m.arms;
  const { x: fx, y: fy, s } = m.face;
  const top = m.crown.y - 10;
  const drops = Math.round(1 + Math.min(1, Math.max(0, heat)) * (DROPS.length - 1));
  return (
    <svg viewBox="-24 -14 248 254" aria-hidden className={className} style={{ width: "1.24em", height: "1.27em", overflow: "visible", ...style }}>
      <ellipse cx="100" cy="228" rx="54" ry="8" fill="#000" opacity="0.32" />
      <g className="carrier-shake" style={{ transformOrigin: "100px 222px", "--shake": `${(0.8 + heat * 2.4).toFixed(1)}px` } as CSSProperties}>
        {m.legs && (
          <>
            <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
            <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
          </>
        )}
        <Hose colour={m.limb} d={`M${l + 4} ${y}C${l - 38} ${y - 6} ${Math.min(l, m.crown.x - 40) - 20} ${top + 30} ${m.crown.x - 38} ${top + 6}`} />
        <Glove x={m.crown.x - 38} y={top} turn={18} flip />
        <Hose colour={m.limb} d={`M${r - 4} ${y}C${r + 38} ${y - 6} ${Math.max(r, m.crown.x + 40) + 20} ${top + 30} ${m.crown.x + 38} ${top + 6}`} />
        <Glove x={m.crown.x + 38} y={top} turn={-18} />
        {m.body}
        <FaceArt member={m} mood="shock" lively={false} />
        {m.over}
        <g fill="#62d2ff" stroke={INK} strokeWidth={4} strokeLinejoin="round">
          {DROPS.slice(0, drops).map(([side, dy, size, delay], i) => (
            <g key={i} transform={`translate(${fx + side * 58 * s} ${fy + dy}) rotate(${side * 58}) scale(${size})`}>
              <path className="carrier-drop" style={{ animationDelay: `${delay}s` }} d="M0 -13c8 11 9 20 0 21s-8-10 0-21z" />
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}
