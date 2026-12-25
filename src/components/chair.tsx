/**
 * The chair from The Lie Detector: an armchair whose back is one enormous
 * dial. It is Polly's big sister, so it wears her colours, and like the dial
 * on her forehead it has LIE on the left and TRUE on the right. Everything
 * else in the game keeps to those sides, on the TV and on the phones.
 *
 * Whoever sits in it covers the middle of the dial. The needle has to come
 * out from behind them to say anything.
 */

import type { CSSProperties, ReactNode } from "react";
import { DETECTOR } from "@/game/constants";
import type { RoundView } from "@/game/types";
import { Character, memberOf, type Mood } from "./cast/Character";
import { INK } from "./cast/members";
import { cx } from "./ui";
import "./chair.css";

const line = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/**
 * What the chair makes when this many call it wrong. In a crowd each of them
 * is worth a little less to it: the same sum as `judge` in scoring.ts, which
 * rounds before the points are multiplied.
 */
export function chairTakes(round: Extract<RoundView, { kind: "detector" }>, wrong: number): number {
  const share = Math.min(1, DETECTOR.fullPayFor / Math.max(1, round.participants.length - 1));
  return Math.round(((round.worth / round.mult) * wrong * share) / 10) * 10 * round.mult;
}

/** What the needle is doing. */
export type Needle =
  /** Can't make up its mind. */
  | "doubt"
  /** All over the place, while the drums roll. */
  | "sweep"
  | "lie"
  | "truth"
  | "still";

/** Where the needle turns, in the drawing's own units. */
const HUB = { x: 200, y: 262 };

/** A slice of the dial, from one angle to another (0 is straight up). */
function arc(from: number, to: number, r: number): string {
  const at = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(HUB.x + r * Math.cos(a)).toFixed(1)} ${(HUB.y + r * Math.sin(a)).toFixed(1)}`;
  };
  return `M${at(from)}A${r} ${r} 0 0 1 ${at(to)}`;
}

/** The dial, the arms and the seat: everything that goes up and down. */
function Seat({ needle }: { needle: Needle }) {
  const verdict = needle === "lie" || needle === "truth" ? needle : undefined;
  return (
    <svg viewBox="0 0 400 400" className="chair-art" data-verdict={verdict} aria-hidden>
      {/* The case. */}
      <path d="M4 262a196 196 0 0 1 392 0v28c0 10-6 16-16 16H20c-10 0-16-6-16-16z" fill="#ffb93b" {...line} />
      <path d="M330 116c40 38 62 90 62 146v28c0 8-4 13-12 13h-46c34-52 34-128-4-187z" fill="#c96f10" opacity=".4" />
      {/* The face. */}
      <path d="M30 262a170 170 0 0 1 340 0z" fill="#fff8ec" {...line} strokeWidth={5} />
      <g fill="none" strokeWidth="25">
        <path className="chair-zone" data-zone="lie" d={arc(-88, -31, 151)} stroke="#ff5470" />
        <path className="chair-zone" d={arc(-31, 31, 151)} stroke="#ffcc3d" />
        <path className="chair-zone" data-zone="truth" d={arc(31, 88, 151)} stroke="#34e8ad" />
      </g>
      <g stroke={INK} strokeWidth="5" strokeLinecap="round">
        {[-62, -31, 0, 31, 62].map((deg) => (
          <path key={deg} d={`M${HUB.x} ${HUB.y - 134}v-34`} transform={`rotate(${deg} ${HUB.x} ${HUB.y})`} strokeWidth={deg === 31 || deg === -31 ? 5 : 3} />
        ))}
      </g>
      <g className="chair-needle" data-needle={needle}>
        <path d="M194 262L200 100l6 162z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      </g>
      <circle cx={HUB.x} cy={HUB.y} r="20" fill="#ff5470" {...line} />
      {/* Where the needle ends up: a plate at either end. */}
      <path d="M7 263h386" fill="none" {...line} strokeWidth={5} />
      <g className="chair-plates" textAnchor="middle">
        <g className="chair-zone" data-zone="lie">
          <path d="M14 268h100v32H24c-6 0-10-4-10-10z" fill="#ff5470" {...line} strokeWidth={5} />
          <text x="65" y="295">
            LIE
          </text>
        </g>
        <g className="chair-zone" data-zone="truth">
          <path d="M386 268H286v32h90c6 0 10-4 10-10z" fill="#34e8ad" {...line} strokeWidth={5} />
          <text x="335" y="295">
            TRUE
          </text>
        </g>
      </g>
      {/* Arms and a cushion. */}
      <g {...line}>
        <path d="M88 258c-8 0-12-5-12-11s4-11 12-11h46c6 0 10 4 10 11v11zM312 258c8 0 12-5 12-11s-4-11-12-11h-46c-6 0-10 4-10 11v11z" fill="#ff5470" />
        <path d="M126 274c0-10 6-15 16-15h116c10 0 16 5 16 15v14c0 12-6 18-16 18H142c-10 0-16-6-16-18z" fill="#ff5470" />
      </g>
      <path d="M144 271h84" stroke="#fff" strokeOpacity=".5" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/** What the chair stands on. The post is longer than it looks: the seat can go up. */
function Base() {
  return (
    <svg viewBox="0 0 400 400" className="chair-art" aria-hidden>
      <ellipse cx="200" cy="371" rx="126" ry="9" fill="#000" opacity=".35" />
      <path d="M186 290h28v62h-28z" fill="#c9d3ea" {...line} />
      <path d="M204 294h7v56h-7z" fill="#7f8db3" />
      <path d="M120 370c0-20 34-28 80-28s80 8 80 28z" fill="#ffb93b" {...line} />
      <path d="M226 345c32 3 50 11 51 23h-40c2-9-2-17-11-23z" fill="#c96f10" opacity=".4" />
    </svg>
  );
}

/** Two pads on the temples, and the wires that lead back into the machine. The wires go behind whoever is wearing them. */
function Wires({ index, part }: { index: number; part: "wire" | "pad" }) {
  const { x, y, s } = memberOf(index).face;
  return (
    <svg viewBox="-24 -14 248 254" className="chair-wires" aria-hidden>
      <g className="cast-breathe" style={{ transformOrigin: "100px 222px", "--cast-delay": `${-((index * 0.37) % 2.4).toFixed(2)}s` } as CSSProperties}>
        {([-1, 1] as const).map((side) => {
          const [px, py] = [x + side * 31 * s, y - 34 * s];
          const d = `M${px} ${py}C${100 + side * 110} ${py - 40} ${100 + side * 118} ${y + 20} ${100 + side * 84} 178`;
          return part === "pad" ? (
            <circle key={side} cx={px} cy={py} r="8" fill={side < 0 ? "#ff5470" : "#62d2ff"} stroke={INK} strokeWidth="4.5" />
          ) : (
            <g key={side} fill="none" strokeLinecap="round">
              <path d={d} stroke={INK} strokeWidth="9" />
              <path d={d} stroke={side < 0 ? "#ff5470" : "#62d2ff"} strokeWidth="3.5" />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/**
 * The chair and whoever is in it. Sizes with the font: 1em is the width of
 * the chair, and it stands 0.93em tall on the bottom edge of its box.
 */
export function HotSeat({
  sitter,
  mood = "deadpan",
  needle = "still",
  lift = 0,
  squirm,
  wired,
  plate,
  className,
  style,
}: {
  /** Index of a character, or nobody. */
  sitter?: number;
  mood?: Mood;
  needle?: Needle;
  /** Up for whoever is winning at this, down for whoever isn't. */
  lift?: -1 | 0 | 1;
  /** Can't sit still. Moves with the needle, or the needle with them. */
  squirm?: boolean;
  wired?: boolean;
  /** The sign on the front. */
  plate?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span className={cx("chair", className)} style={style}>
      <Base />
      <span className="chair-lift" data-lift={lift || undefined}>
        <Seat needle={needle} />
        {sitter !== undefined && (
          <span className={cx("chair-sitter", squirm && "chair-squirm")}>
            {wired && <Wires index={sitter} part="wire" />}
            <Character index={sitter} mood={mood} />
            {wired && <Wires index={sitter} part="pad" />}
          </span>
        )}
      </span>
      {plate && <span className="chair-plate">{plate}</span>}
    </span>
  );
}
