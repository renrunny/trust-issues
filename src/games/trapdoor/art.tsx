/**
 * What Trapdoor is drawn with: the trapdoor, somebody falling through one, and
 * the old theatre it is in. Plain SVG that sizes with the font or its box; how
 * it all moves is in trapdoor.css.
 */

import type { CSSProperties } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import "./trapdoor.css";

const line = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* The trapdoor                                                        */
/* ------------------------------------------------------------------ */

const BOARDS = 6;
/** The order they go in: from the outside in, so that there is something to stand on until the end. */
const GOING = [0, 5, 1, 4, 2, 3];
const WOOD = ["#f0b063", "#e39f52", "#f4bb74", "#dd9648", "#eeab5c", "#e6a558"];
const EDGE = "#b06a2c";

/** Where to stand when only the last board is left, in widths of the trapdoor. Otherwise the middle will do. */
export const lastBoard = (left: number): number => (left === 1 ? 1 / 12 : 0);

function Board({ i, worn, going }: { i: number; worn: boolean; going: boolean }) {
  const [front, back] = [i * 40, 24 + i * 32];
  return (
    <g className={going ? "trap-going" : undefined} style={going ? { transformOrigin: `${front + 20}px 40px` } : undefined}>
      {/* Seen from above. A door that hangs down shows only its edge. */}
      <g className="trap-top">
        <path d={`M${back} 2h32L${front + 40} 36H${front}Z`} fill={WOOD[i]} {...line} />
        <path d={`M${back + 11} 7L${front + 13} 31M${back + 22} 9L${front + 28} 27`} stroke={EDGE} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        <circle cx={back + 16} cy="8" r="1.9" fill={INK} />
        <circle cx={front + 20} cy="30" r="2.3" fill={INK} />
        {worn && <path d={`M${front + 9 + (i % 2) * 14} 36l5-8-6-6 7-7`} fill="none" {...line} strokeWidth={3} />}
      </g>
      <path d={`M${front} 36h40v17h-40Z`} fill={EDGE} {...line} />
      {worn && <path d={`M${front + 20} 53l-4-6 7-4`} fill="none" {...line} strokeWidth={3} />}
    </g>
  );
}

/**
 * A trapdoor of six boards in two doors, seen from the stalls. As wide as its
 * font size. `left` boards are still there, the others are holes.
 */
export function Trapdoor({ left, going, open, className, style }: { left: number; /** The last one of `left` is just breaking off. */ going?: boolean; /** The doors hang open. */ open?: boolean; className?: string; style?: CSSProperties }) {
  const gone = GOING.slice(0, BOARDS - left);
  const breaking = going ? GOING[BOARDS - left] : null;
  return (
    <svg viewBox="0 0 240 62" role="img" aria-label={left === 1 ? "One board left" : `${left} boards left`} className={className} data-open={open ? "" : undefined} style={{ display: "block", width: "1em", height: "0.2583em", overflow: "visible", ...style }}>
      <path d="M24 2H216L240 36V58H0V36Z" fill="#0b0718" {...line} />
      <path d="M25 3H215L219 11H21Z" fill="#3a2a68" />
      {[0, 1].map((side) => (
        <g key={side} className="trap-leaf" data-side={side} style={{ transformOrigin: `${side * 240}px 56px` }}>
          <path d={`M${side * 120 + 2} 53h116v7h-116Z`} fill="#7b4a22" {...line} strokeWidth={3.5} />
          {[0, 1, 2]
            .map((k) => side * 3 + k)
            .filter((i) => !gone.includes(i))
            .map((i) => (
              <Board key={i} i={i} worn={left < 4} going={i === breaking} />
            ))}
          <path d={side ? "M240 47h-15v14h15z" : "M0 47h15v14H0z"} fill="#cfc8ee" {...line} strokeWidth={3} />
        </g>
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Somebody falling                                                    */
/* ------------------------------------------------------------------ */

/** Arms up, legs everywhere. The same box as a Character: 1.24em wide and 1.27em tall. */
export function Faller({ index, className, style }: { index: number; className?: string; style?: CSSProperties }) {
  const m = memberOf(index);
  const { y, l, r } = m.arms;
  return (
    <svg viewBox="-24 -14 248 254" aria-hidden className={className} style={{ width: "1.24em", height: "1.27em", overflow: "visible", ...style }}>
      {m.legs && (
        <>
          <g transform={`rotate(34 ${m.legs.l} ${m.legs.y})`}>
            <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
          </g>
          <g transform={`rotate(-26 ${m.legs.r} ${m.legs.y})`}>
            <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
          </g>
        </>
      )}
      <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 40} ${y - 24} ${l - 22} ${y - 84}`} />
      <Glove x={l - 22} y={y - 91} turn={-16} flip />
      <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 40} ${y - 24} ${r + 22} ${y - 84}`} />
      <Glove x={r + 22} y={y - 91} turn={16} />
      {m.body}
      <FaceArt member={m} mood="shock" lively={false} />
      {m.over}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The theatre                                                         */
/* ------------------------------------------------------------------ */

/** One curtain, tied back. Mirrored for the right side. */
export function Curtain({ side }: { side: "left" | "right" }) {
  return (
    <svg viewBox="0 0 100 360" preserveAspectRatio="none" aria-hidden className="trap-curtain" data-side={side}>
      <path d="M0 0H100C98 110 74 186 44 232L40 252C50 286 54 322 56 360H0Z" fill="#7a35b5" stroke={INK} strokeWidth="4" />
      <path d="M18 0C20 110 16 190 12 236L10 256C14 290 14 330 14 360H0V0ZM52 0C54 100 44 180 28 234L24 254C32 290 34 330 34 360H25C25 326 22 290 16 254L20 232C32 170 38 90 36 0ZM84 0C84 100 66 178 40 232L34 236C54 178 72 96 70 0Z" fill="#54208a" />
      <path d="M0 226C16 236 32 236 48 226L46 256C32 264 14 264 0 256Z" fill="#ffcc3d" stroke={INK} strokeWidth="4" />
    </svg>
  );
}
