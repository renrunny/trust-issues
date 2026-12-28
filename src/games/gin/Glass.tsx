"use client";

/** Points as they are kept in a bar: a tall glass that fills up. Whoever has a full one wins. */

import { useId, type CSSProperties } from "react";
import { INK } from "@/components/cast/ink";

const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** For clips and gradients. What React makes up has characters in it that don't work everywhere. */
const useSafeId = (): string => `gin${useId().replace(/\W/g, "")}`;

/** From the lowest the drink stands to the rim. */
const LOW = 77;
const FULL = 13;

const Ice = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-8" y="-8" width="16" height="16" rx="3.5" fill="#e9fff8" stroke={INK} strokeWidth="2" opacity="0.92" />
    <path d="M-4 3V-4H3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
  </g>
);

/** A slice of lime, for the rim of a glass that is full. */
export const Lime = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(18) scale(${size})`}>
    <circle r="11" fill="#5fae2e" {...line} strokeWidth={2.6} />
    <circle r="8.2" fill="#f2ffd0" />
    <circle r="7" fill="#a6db4f" />
    <path d="M0-7V7M-6.1-3.5 6.1 3.5M-6.1 3.5 6.1-3.5" stroke="#f2ffd0" strokeWidth="1.6" />
  </g>
);

/** The glass alone, 60 by 86, for the box as well. `level`: from 0 for empty to 1 for full. */
export function GlassArt({ level, id }: { level: number; id: string }) {
  const drop = level <= 0 ? LOW - FULL + 8 : (1 - Math.min(1, level)) * (LOW - FULL - 8);
  return (
    <>
      <clipPath id={`${id}c`}>
        <path d="M5 5H55L50 77Q49.500 81 45 81H15Q10.500 81 10 77Z" />
      </clipPath>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d4fff0" />
        <stop offset="0.5" stopColor="#74dcbd" />
        <stop offset="1" stopColor="#37a386" />
      </linearGradient>
      <path d="M5 5H55L50 77Q49.500 81 45 81H15Q10.500 81 10 77Z" fill="#ffffff22" />
      <g clipPath={`url(#${id}c)`}>
        <g className="gin-drink" style={{ transform: `translateY(${drop.toFixed(1)}px)` } as CSSProperties}>
          <rect x="0" y={FULL} width="60" height="80" fill={`url(#${id}g)`} />
          <ellipse cx="30" cy={FULL} rx="27" ry="3.4" fill="#efffF9" />
          <Ice x={20} y={FULL + 5} turn={-14} />
          <Ice x={39} y={FULL + 7} turn={20} />
          <g fill="#fff" opacity="0.8">
            <circle cx="17" cy="42" r="1.7" />
            <circle cx="43" cy="37" r="1.3" />
            <circle cx="37" cy="56" r="1.8" />
            <circle cx="22" cy="62" r="1.3" />
          </g>
        </g>
      </g>
      <path d="M5 5H55L50 77Q49.500 81 45 81H15Q10.500 81 10 77Z" fill="none" {...line} />
      <path d="M12 12 15.500 70" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity="0.6" />
      {level >= 1 && <Lime x={52} y={7} />}
    </>
  );
}

export function Glass({ score, target, name, small, className }: { score: number; target: number; /** Whose it is, for those who can't see it. */ name: string; /** The number is larger than the glass then, or nobody could read it. */ small?: boolean; className?: string }) {
  const id = useSafeId();
  const text = String(score);
  const size = text.length > 2 ? (small ? 34 : 25) : small ? 42 : 32;
  return (
    <svg viewBox="0 -6 64 92" className={className} role="img" aria-label={`${name}: ${score} of ${target}`} style={{ overflow: "visible" }}>
      <GlassArt level={score / target} id={id} />
      <text key={text} className="gin-number" x="30" y={48 + size * 0.34} textAnchor="middle" fontSize={size} fontWeight="800" fontFamily="var(--ff-display), system-ui, sans-serif" fill="#fff" stroke={INK} strokeWidth="6" strokeLinejoin="round" paintOrder="stroke">
        {text}
      </text>
    </svg>
  );
}
