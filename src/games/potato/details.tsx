"use client";

/** Small things that turn up on the stage for a moment. */

import type { CSSProperties } from "react";
import { Glove } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { PlayerId } from "@/hub/contract";
import { limbColour, shoulder } from "@/party";
import { rem } from "./bits";
import { onStage } from "./People";
import { FEET, PLINTH, type Group, type Spot } from "./stage";

export function Dust({ x, y, delay = 0 }: { x: number; y: number; delay?: number }) {
  return (
    <svg viewBox="0 0 112 70" className="potato-dust" style={{ left: rem(x), top: rem(y), animationDelay: `${delay}s` }} aria-hidden>
      <path d="M12 60C-4 50 8 32 22 36C24 18 48 14 56 28C68 14 92 24 88 40C106 38 108 58 94 62C70 70 34 68 12 60z" fill="#e9d9bb" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

/** Light from above on whoever it is about. */
export function Beam({ x, y, wide }: { x: number; y: number; wide: number }) {
  return (
    <g className="animate-fade">
      <defs>
        {/* Up where the words are there is nothing of it to see */}
        <linearGradient id="potato-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.3" stopColor="#ffeeb0" stopOpacity="0" />
          <stop offset="1" stopColor="#ffeeb0" stopOpacity="0.24" />
        </linearGradient>
      </defs>
      <path d={`M${x - wide * 0.24} 0H${x + wide * 0.24}L${x + wide / 2} ${y}H${x - wide / 2}z`} fill="url(#potato-beam)" />
      <ellipse cx={x} cy={y} rx={wide / 2} ry={wide * 0.085} fill="#ffeeb0" opacity="0.3" />
    </g>
  );
}

/** Brass arrows: who picks for whom. One of them goes behind the plinth, because there is something to read on its front. The last one goes all the way back along the floor. */
export function Arrows({ groups, order }: { groups: Readonly<Record<PlayerId, Group>>; order: readonly PlayerId[] }) {
  const ways: { d: string; x: number; y: number; turn: number; behind?: boolean }[] = order.map((id, i) => {
    const from = groups[id];
    const to = groups[order[(i + 1) % order.length]];
    if (i < order.length - 1 && Object.keys(from.who).length > 1) {
      // Pairs stand too close together for that, so it goes from pile to pile over their heads.
      const y = from.y - from.size * 1.2 - 42;
      const mid = { x: (from.x + to.x) / 2, y: y - Math.max(44, Math.min(150, (to.x - from.x) * 0.26)) };
      const turn = Math.atan2(y - mid.y, to.x - 8 - mid.x);
      return { d: `M${from.x + 8} ${y}Q${mid.x} ${mid.y} ${to.x - 8 - 14 * Math.cos(turn)} ${y - 14 * Math.sin(turn)}`, x: to.x - 8, y, turn: (turn * 180) / Math.PI };
    }
    if (i < order.length - 1) {
      const y = FEET - 40;
      const gap = Math.min(from.size, 160) * 0.34;
      return { d: `M${from.x + gap} ${y}Q${(from.x + to.x) / 2} ${y + 16} ${to.x - gap - 16} ${y + 2}`, x: to.x - gap - 2, y: y, turn: -8, behind: from.x < PLINTH.x && to.x > PLINTH.x };
    }
    return { d: `M${from.x + 24} ${FEET + 4}Q${from.x + 10} ${FEET + 17} ${from.x - 30} ${FEET + 17}H${to.x + 34}Q${to.x + 8} ${FEET + 17} ${to.x + 2} ${FEET + 13}`, x: to.x - 5, y: FEET + 1, turn: -118 };
  });
  return ways.map((w, i) => (
    <svg key={i} className="party-paint absolute inset-0" style={{ zIndex: w.behind ? 3 : 24 }} viewBox="0 0 1216 528" aria-hidden>
      <g fill="none" strokeLinecap="round" style={{ "--i": i } as CSSProperties}>
        <path className="potato-arrow" pathLength="1" d={w.d} stroke={INK} strokeWidth="16" />
        <path className="potato-arrow" pathLength="1" d={w.d} stroke="#ffcc3d" strokeWidth="7" />
        <path className="potato-tip" d={`M0 0L-24 -15L-19 0L-24 15z`} transform={`translate(${w.x} ${w.y}) rotate(${w.turn})`} fill="#ffcc3d" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
    </svg>
  ));
}

/** They are level on everything. A long arm each, all the way across, and neither enjoys it. */
export function Handshake({ from }: { from: { spot: Spot; index: number }[] }) {
  const mid = { x: (from[0].spot.x + from[1].spot.x) / 2, y: FEET - 46 };
  return (
    <svg className="party-paint animate-fade absolute inset-0" style={{ zIndex: 35 }} viewBox="0 0 1216 528" aria-hidden>
      {from.map(({ spot, index }) => {
        const way = spot.x < mid.x ? 1 : -1;
        const s = onStage(spot, shoulder(index, "r"), way < 0);
        const d = `M${s.x} ${s.y}Q${(s.x + mid.x) / 2} ${s.y + 40} ${mid.x - way * 12} ${mid.y}`;
        return (
          <g key={index} fill="none" strokeLinecap="round">
            <path d={d} stroke={INK} strokeWidth="14" />
            <path d={d} stroke={limbColour(index)} strokeWidth="6.5" />
          </g>
        );
      })}
      <g className="potato-shake" style={{ transformOrigin: `${mid.x}px ${mid.y}px` }}>
        <Glove x={mid.x - 8} y={mid.y} turn={80} />
        <Glove x={mid.x + 8} y={mid.y - 2} turn={-80} flip />
      </g>
    </svg>
  );
}
