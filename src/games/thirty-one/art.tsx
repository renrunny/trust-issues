/** What this game draws for itself: lives as candles, and the glove that knocks. No hooks, so the box art can use it too. */

import type { CSSProperties } from "react";
import { INK } from "@/components/cast/ink";
import "./thirty-one.css";

const line = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Wax, wick and drips. */
function Wax({ lit }: { lit: boolean }) {
  return (
    <>
      <path d="M15 27V21" fill="none" {...line} strokeWidth={3} />
      <path d="M3 34q0-8 12-8t12 8v20q0 5-12 5T3 54z" fill={lit ? "#c4b0ff" : "#4a4275"} {...line} strokeWidth={3} />
      <path d="M3 34q0-8 12-8t12 8c0 4 0 10-3 10s-2-5-4.5-5-1.5 10-4.5 10-2-8-4.5-8S3 45 3 40z" fill={lit ? "#fff" : "#6f669e"} {...line} strokeWidth={2.5} />
    </>
  );
}

/** One life. `puff`: it goes out while you watch, as the first (0), the second (1) and so on, after --puff. */
function Candle({ lit, puff }: { lit: boolean; puff?: number }) {
  const goes = puff !== undefined;
  return (
    <svg viewBox="0 0 30 60" aria-hidden className={goes ? "t31-last" : undefined} style={{ width: "0.5em", height: "1em", overflow: "visible", "--nth": puff } as CSSProperties}>
      <Wax lit={false} />
      {(lit || goes) && (
        <g className={goes ? "t31-snuffed" : undefined}>
          <Wax lit />
          <path d="M15-1c8 8 11 12.5 11 17.5a11 9 0 0 1-22 0C4 12 9 8.5 15-1z" fill="#ffb02e" {...line} strokeWidth={2.5} />
          <path d="M15 9.5c4 4 5.5 5.5 5.5 8a5.5 4.5 0 0 1-11 0c0-2.5 2.5-4 5.5-8z" fill="#fff3a3" />
        </g>
      )}
      {goes && (
        <g className="t31-smoke" fill="#efeaff" stroke={INK} strokeWidth={2}>
          <circle cx="21" cy="-6" r="8" />
          <circle cx="10" cy="5" r="6.5" />
          <circle cx="16" cy="15" r="4.5" />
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
        <Candle key={i} lit={i < left} puff={i >= left && i < left + lost ? left + lost - 1 - i : undefined} />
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
