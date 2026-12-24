/** What this game draws for itself: lives as candles, and the glove that knocks. No hooks, so the box art can use it too. */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import "./thirty-one.css";

const line = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Wax, wick and drips. */
function Wax({ lit }: { lit: boolean }) {
  return (
    <>
      <path d="M17 26V19" fill="none" {...line} strokeWidth={3} />
      <path d="M6 31q0-7 11-7t11 7v22q0 5-11 5T6 53z" fill={lit ? "#cdbcff" : "#544c80"} {...line} strokeWidth={3} />
      <path d="M6 31q0-7 11-7t11 7c0 4 0 9-2.6 9s-1.9-5-4.4-5-1.6 9-4.3 9-1.9-7-4.4-7S6 40 6 36z" fill={lit ? "#fff" : "#7a72a6"} {...line} strokeWidth={2.5} />
    </>
  );
}

/** One life. `puff`: it goes out while you watch, after --puff. */
function Candle({ lit, puff }: { lit: boolean; puff: boolean }) {
  return (
    <svg viewBox="0 0 34 60" aria-hidden style={{ width: "0.567em", height: "1em", overflow: "visible" }}>
      <Wax lit={false} />
      {(lit || puff) && (
        <g className={puff ? "t31-snuffed" : undefined}>
          <circle cx="17" cy="13" r="15" fill="#ffcc3d" opacity="0.22" />
          <Wax lit />
          <path className="t31-flame" d="M17 0c6 7 8.5 10 8.5 14.5a8.5 7.5 0 0 1-17 0C8.5 10.5 12.5 8 17 0z" fill="#ffb02e" {...line} strokeWidth={2.5} />
          <path d="M17 9c2.5 3 4 4 4 6a4 3.5 0 0 1-8 0c0-2 2-3 4-6z" fill="#fff3a3" />
        </g>
      )}
      {puff && (
        <g className="t31-smoke" fill="#e6e0ff">
          <circle cx="17" cy="14" r="5" />
          <circle cx="12" cy="5" r="6.5" />
          <circle cx="21" cy="-4" r="8" />
        </g>
      )}
    </svg>
  );
}

/** Three candles, or fewer that still burn. The ones `lost` just now go out with a puff. 1em tall. */
export function Lives({ left, of, lost = 0, className }: { left: number; of: number; lost?: number; className?: string }) {
  return (
    <span role="img" aria-label={`${left} of ${of} lives left`} className={`t31-lives ${className ?? ""}`}>
      {Array.from({ length: of }, (_, i) => (
        <Candle key={i} lit={i < left} puff={i >= left && i < left + lost} />
      ))}
    </span>
  );
}

/** Left edge, top and height of each finger. The two in the middle do the knocking. */
const FINGERS = [
  [-49, -52, 45],
  [-24.5, -56, 53.5],
  [0, -56, 53.5],
  [24.5, -52, 46],
] as const;

/**
 * A fist in a white glove, knuckles down, on an arm that comes from above. The
 * knuckles are at the bottom edge, in the middle. 1em wide, and 1em tall with
 * the shortest `arm`; a longer one sticks out at the top.
 */
export function Fist({ arm = 0, sleeve = "#ff5470", className, style }: { arm?: number; sleeve?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-60 -120 120 120" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", overflow: "visible", ...style }}>
      <path d={`M-31-104V${-122 - arm}H31V-104z`} fill={sleeve} {...line} strokeWidth={5} />
      <path d={`M8-104V${-122 - arm}H31V-104z`} fill={INK} opacity="0.2" />
      {/* The back of the hand, with the cuff over the sleeve. */}
      <path d="M-46-70C-48-90-36-98-22-98H24C40-98 50-88 50-68V-34H-46z" fill="#fff" {...line} strokeWidth={5} />
      <rect x="-37" y="-112" width="74" height="19" rx="9.5" fill="#fff" {...line} strokeWidth={5} />
      <path d="M43-78C46-70 45-60 45-50" fill="none" stroke="#cfc8ea" strokeWidth={6} strokeLinecap="round" />
      {/* Four fingers, rolled up. */}
      {FINGERS.map(([x, y, h]) => (
        <g key={x}>
          <rect x={x} y={y} width="25" height={h} rx="11.5" fill="#fff" {...line} strokeWidth={5} />
          <path d={`M${x + 18.5} ${y + 16}V${y + h - 11}`} stroke="#cfc8ea" strokeWidth={5} strokeLinecap="round" />
        </g>
      ))}
      {/* The thumb lies across them. */}
      <path d="M-50-62C-58-50-52-36-38-35L4-34C18-34 20-55 6-56L-18-58C-26-70-42-74-50-62z" fill="#fff" {...line} strokeWidth={5} />
    </svg>
  );
}
