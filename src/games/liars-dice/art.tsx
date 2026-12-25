/** What the table is laid with: the cups, the speech bubbles, and the little dice that say who has how many left. */

import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { Die } from "@/games/_shared/Die";
import { cx } from "@/hub/kit";

const edge = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const stitch = { fill: "none", stroke: "#f3c98b", strokeWidth: 2.6, strokeDasharray: "6 5", strokeLinecap: "round" } as const;

/** A leather cup, mouth down. 1em wide and 1.1em tall. The band has the colour of whoever holds it. */
export function Cup({ band = "#ffcc3d", className, style }: { band?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 120 132" aria-hidden className={className} style={{ display: "block", width: "1em", height: "1.1em", overflow: "visible", ...style }}>
      <path d="M23 21Q60 6 97 21L110 112Q60 138 10 112Z" fill="#a8602f" {...edge} />
      {/* The far side is in shade: the same lamp that lights the cast. */}
      <path d="M78 15Q90 16 97 21L110 112Q98 119 80 122Q90 66 78 15Z" fill={INK} opacity="0.24" />
      <path d="M19.500 46Q60 60 100.500 46L103.500 66Q60 81 16.500 66Z" fill={band} {...edge} strokeWidth={4} />
      <path d="M11.500 98Q60 122 108.500 98L110 112Q60 138 10 112Z" fill="#7a3f1d" {...edge} strokeWidth={4} />
      <path d="M22 40Q60 53 98 40" {...stitch} />
      <path d="M15 89Q60 111 105 89" {...stitch} />
      <ellipse cx="60" cy="20" rx="37" ry="11.500" fill="#c98148" {...edge} />
      <ellipse cx="60" cy="20" rx="25" ry="6" {...stitch} />
      <path d="M31 34L25 82" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/** How many dice somebody has left, as dice, with a gap for each one they have lost. */
export function DiceLeft({ left, of, change, className }: { left: number; of: number; /** The last one is going, or has just come back. */ change?: "loses" | "gains"; className?: string }) {
  return (
    <span className={cx("ld-left", className)} role="img" aria-label={`${left} of ${of} dice left`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} data-gone={i >= left ? "" : undefined} data-change={change === "loses" && i === left ? "loses" : change === "gains" && i === left - 1 ? "gains" : undefined}>
          <Die decorative value={null} />
        </span>
      ))}
    </span>
  );
}

/** How close a ghost is to coming back: one tick for each right guess. */
export function Returning({ right, needed, fresh, className }: { right: number; needed: number; /** The last one was earned just now. */ fresh?: boolean; className?: string }) {
  return (
    <span className={cx("ld-back", className)} role="img" aria-label={`${right} of ${needed} right guesses`}>
      {Array.from({ length: needed }, (_, i) => (
        <svg key={i} viewBox="0 0 40 40" data-on={i < right ? "" : undefined} data-fresh={fresh && i === right - 1 ? "" : undefined}>
          <circle cx="20" cy="20" r="16" />
          {i < right && <path d="M12 21l6 6 11-13" />}
        </svg>
      ))}
    </span>
  );
}

/** "×", drawn, so that it sits in the middle of the number and the die in every font. */
export function Times({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className} style={{ display: "inline-block", width: "0.42em", height: "0.42em" }}>
      <path d="M8 8L32 32M32 8L8 32" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

/** "5 × four", the way every bid is written on both screens. Sizes with the font. */
export function BidFace({ count, face, className, style }: { count: ReactNode; face: number | null; className?: string; style?: CSSProperties }) {
  return (
    <span className={cx("ld-bid", className)} style={style}>
      <b>{count}</b>
      <Times />
      <Die value={face} decorative={face === null} />
    </span>
  );
}

/**
 * A comic bubble whose tail reaches down to whoever is talking. Drawn on the
 * whole strip above the heads, in rem: 76 wide, `h` high.
 */
export function Bubble({ x, w, top = 0.4, h, tip, fill, edgeColour = INK }: { x: number; w: number; top?: number; h: number; /** Where the tail ends. */ tip: { x: number; y: number }; fill: string; edgeColour?: string }) {
  const bottom = top + h;
  // The tail leaves the bubble on the side of the speaker, and bends a little on its way.
  const root = Math.min(x + w / 2 - 4, Math.max(x - w / 2 + 4, tip.x));
  // From far away it only points at them, or it would run over everybody in between.
  const reach = Math.abs(tip.x - root) > 6 ? 0.84 : 1;
  tip = { x: root + (tip.x - root) * reach, y: bottom + (tip.y - bottom) * reach };
  const bend = { x: root + (tip.x - root) * 0.25, y: bottom + (tip.y - bottom) * 0.7 };
  const tail = `M${root - 1.7} ${bottom - 0.6}Q${bend.x - 0.9} ${bend.y} ${tip.x} ${tip.y}Q${bend.x + 0.9} ${bend.y} ${root + 1.7} ${bottom - 0.6}Z`;
  const body = <rect x={x - w / 2} y={top} width={w} height={h} rx={Math.min(3.4, h / 2)} />;
  return (
    <svg className="ld-bubble-art" viewBox="0 0 76 16" aria-hidden>
      <g fill={edgeColour} stroke={edgeColour} strokeWidth="0.9" strokeLinejoin="round">
        {body}
        <path d={tail} />
      </g>
      <g fill={fill}>
        {body}
        <path d={tail} />
      </g>
    </svg>
  );
}
