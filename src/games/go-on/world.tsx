"use client";

/** The town hall on a Thursday evening: the stage, its furniture and everything made of paper. */

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Avatar, memberOf } from "@/hub/kit";
import { Paint, Place } from "@/party";
import type { View } from "./rules";
import { couch, FLIES, FLOOR, LECTERN, PAPER, SIGN, TALKER, WINGS, type FlagSize, type Planted, type Row } from "./stage";
import { RULE } from "./words";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const TEAL = { mid: "#1f5a58", fold: "#1a4d4d", dark: "#153f42", trim: "#c9923a" } as const;
export const SHEET = "#fbf3df";
const WOOD = { face: "#b98049", side: "#9a6637", top: "#d09a5c" } as const;

/* ------------------------------------------------------------------ */
/* The place                                                           */
/* ------------------------------------------------------------------ */

const FOLDS = [-610, -490, -350, -220, -90, 60, 330, 420, 560, 700, 830, 990, 1120, 1290, 1400, 1530, 1660, 1790];
const BOARDS = Array.from({ length: 25 }, (_, i) => i - 12);

/** The light on the stage: whom it is on, and how narrow it is. */
function beam(view: View, seats: readonly string[]): { x: number; k: number } {
  const { phase, subject, talker, last } = view;
  if (phase === "bet" && subject?.about) {
    const row = seats.filter((id) => id !== talker);
    const spot = couch(row.length).spots[row.indexOf(subject.about)];
    if (spot) return { x: spot.x, k: 0.72 };
  }
  if (phase === "stage" || phase === "talk") return { x: LECTERN.x, k: 0.78 };
  return { x: LECTERN.x, k: last && phase !== "over" ? 0.8 : 1.08 };
}

/** The hub's title and players sit on top, so what is above and below the stage stays dark. */
export function TownHall({ view, table }: TvProps<View>) {
  const light = beam(
    view,
    table.seats.map((s) => s.id),
  );
  const down = view.phase === "stage" || view.phase === "talk" ? 0.5 : view.phase === "bet" || (view.phase === "pick" && view.last) ? 0.22 : 0;
  return (
    <Place sky={TEAL.dark} ground="#241a2c">
      <Paint>
        <rect x="-900" y="-120" width="3000" height={FLOOR + 140} fill={TEAL.mid} />
        {FOLDS.map((x, i) => (
          <path key={x} d={`M${x} -20q${i % 2 ? 16 : -12} 220 0 ${FLOOR + 6}h${26 + (i % 3) * 12}q${i % 2 ? 10 : -14} -230 ${-6 - (i % 3) * 5} -${FLOOR + 6}z`} fill={TEAL.fold} />
        ))}
        {/* The boards, and the front edge of the stage */}
        <rect x="-900" y={FLOOR} width="3000" height="140" fill="#a8703f" />
        <g stroke="#8f5b30" strokeWidth="4">
          {BOARDS.map((i) => (
            <path key={i} d={`M${608 + i * 92} ${FLOOR}L${608 + i * 126} 536`} />
          ))}
        </g>
        <path d={`M-900 ${FLOOR}H2100`} {...ink} />
        <rect x="-900" y="536" width="3000" height="26" fill="#7d4f2c" />
        <path d="M-900 536H2100M-900 562H2100" {...ink} />
        {/* The pelmet: whatever hangs over the stage comes out from behind it */}
        <rect x="-900" y="-200" width="3000" height={200 + FLIES} fill={TEAL.dark} />
        <rect x="-900" y={FLIES - 7} width="3000" height="7" fill={TEAL.trim} />
      </Paint>
      <Paint moves style={{ opacity: down, transition: "opacity 0.9s ease-in-out" }}>
        <rect x="-900" y={FLIES} width="3000" height={536 - FLIES} fill="#071a1d" />
      </Paint>
      <Paint moves style={{ transform: `translateX(${light.x / 16}rem) scaleX(${light.k})`, transformOrigin: "0 0", opacity: view.phase === "break" ? 0 : 1, transition: "transform 0.7s cubic-bezier(0.5, 0, 0.2, 1), opacity 0.7s" }}>
        <path d={`M-40 ${FLIES}H40L176 436H-176z`} fill="#ffe7b0" opacity="0.17" />
        <ellipse cy="438" rx="180" ry="25" fill="#ffe7b0" opacity="0.32" />
      </Paint>
      {/* The wings, one on each side. The hook lives in the left one. */}
      <Paint>
        <path d={`M-900 ${FLIES}H${WINGS.left}q-12 230 -2 ${FLOOR + 40}H-900z`} fill={TEAL.dark} {...ink} />
        <path d={`M2100 ${FLIES}H${WINGS.right}q12 230 2 ${FLOOR + 40}H2100z`} fill={TEAL.dark} {...ink} />
        <path d={`M-14 10q-10 210 -4 400M-62 10q8 210 0 400M-150 10q-8 210 0 400M-260 10q8 210 0 400M1232 10q10 210 4 400M1280 10q-8 210 0 400M1370 10q8 210 0 400M1480 10q-8 210 0 400`} fill="none" stroke="#0f3236" strokeWidth="7" strokeLinecap="round" />
      </Paint>
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* Furniture                                                           */
/* ------------------------------------------------------------------ */

/** One long mustard sofa, `k` times as high as it is for big people. */
export function Sofa({ from, to, y, k }: Row) {
  const wide = to - from;
  const up = (n: number) => y - n * k;
  const third = (wide - 72) / 3;
  return (
    <g>
      <path d={`M${from + 22} ${y - 4}v13M${to - 22} ${y - 4}v13`} stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d={`M${from + 26} ${y - 8}V${up(136)}q0 -${22 * k} 24 -${22 * k}H${to - 50}q24 0 24 ${22 * k}V${y - 8}z`} fill="#c98d28" {...ink} />
      <path d={`M${from + 44 + third} ${up(148)}V${up(60)}M${from + 28 + 2 * third} ${up(148)}V${up(60)}`} stroke="#9c6a17" strokeWidth="4" strokeLinecap="round" />
      <path d={`M${from + 30} ${up(34)}H${to - 30}V${y - 6}H${from + 30}z`} fill="#b67c1f" {...ink} />
      <path d={`M${from + 32} ${up(62)}H${to - 32}V${up(30)}H${from + 32}z`} fill="#e2ad45" {...ink} />
      <path d={`M${from + 36 + third} ${up(60)}V${up(32)}M${from + 36 + 2 * third} ${up(60)}V${up(32)}`} {...ink} strokeWidth="4" />
      {[from, to - 40].map((x) => (
        <path key={x} d={`M${x} ${y - 6}V${up(92)}q0 -${18 * k} 20 -${18 * k}t20 ${18 * k}V${y - 6}z`} fill="#d79f35" {...ink} />
      ))}
    </g>
  );
}

/** `level`: how much water is left. Nobody ever drinks it. Nearly nobody. */
export function Glass({ level = 1 }: { level?: number }) {
  return (
    <g>
      <path d="M-13 -36h26l-3 36h-20z" fill="#e8fbff" opacity="0.92" />
      <g style={{ transform: `scaleY(${level})`, transformOrigin: "0 -2px", transition: "transform 0.9s ease-in-out" }}>
        <path d="M-11.5 -26h23l-2.2 24h-18.6z" fill="#6cc9ee" />
      </g>
      <path d="M-13 -36h26l-3 36h-20z" fill="none" {...ink} strokeWidth="4" />
    </g>
  );
}

/** Where the glass stands. It has a layer of its own, because it gets a fright now and then. */
export const GLASS = { x: LECTERN.x + LECTERN.half - 12, y: LECTERN.top - 1 } as const;

/** Plain wood, with a slot in the front for the paper. */
export function Lectern({ x2, slot }: { /** The last word: it all counts double. */ x2?: boolean; slot?: boolean }) {
  const { x, top, foot, half } = LECTERN;
  return (
    <g transform={`translate(${x} 0)`}>
      <ellipse cy={foot + 2} rx={half + 18} ry="11" fill={INK} opacity="0.22" />
      <path d={`M${-half + 12} ${top + 16}H${half - 12}L${half - 16} ${foot}H${-half + 16}z`} fill={WOOD.face} {...ink} />
      <path d={`M${half - 30} ${top + 16}H${half - 12}L${half - 16} ${foot}H${half - 32}z`} fill={WOOD.side} />
      <path d={`M${-half + 12} ${top + 16}H${half - 12}L${half - 16} ${foot}H${-half + 16}z`} fill="none" {...ink} />
      <path d={`M${-half + 2} ${foot - 9}H${half - 2}V${foot + 3}H${-half + 2}z`} fill={WOOD.side} {...ink} />
      <path d={`M${-half - 4} ${top}H${half + 4}V${top + 17}H${-half - 4}z`} fill={WOOD.top} {...ink} />
      {slot && <path d={`M-2 ${SLOT}H48`} stroke={INK} strokeWidth="9" strokeLinecap="round" />}
      {x2 && (
        <g className="goon-swing" style={{ transformOrigin: `${-half - 2}px ${top + 8}px` }}>
          <path d={`M${-half - 2} ${top + 8}v64`} {...ink} strokeWidth="3.5" />
          <circle cx={-half - 2} cy={top + 94} r="25" fill="#ffcc3d" {...ink} />
          <text x={-half - 2} y={top + 103} textAnchor="middle" fontSize="27" fontWeight="800" fill={INK} style={{ fontFamily: "var(--ff-display), ui-sans-serif, sans-serif" }}>
            x2
          </text>
        </g>
      )}
    </g>
  );
}

/** How far out the crook has to reach to get around somebody, in scene units from the middle of them. */
export function girth(avatar: number): number {
  const { l, r } = memberOf(avatar).arms;
  return Math.max(54, ((Math.max(100 - l, r - 100) + 8) * TALKER) / 200 + 4);
}

/** A shepherd's crook. Upright, it sneaks. Turned over, it has somebody, who is `reach` wide. */
export function Crook({ part, reach = 54 }: { part: "sneaking" | "behind" | "front"; reach?: number }) {
  const wood = (d: string) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth="25" />
      <path d={d} stroke="#f0cf97" strokeWidth="14" />
      <path d={d} stroke="#fbe8c2" strokeWidth="4" transform="translate(-1 -3)" />
    </g>
  );
  if (part === "sneaking") return wood("M-900 0H26a50 50 0 0 0 0 -100q-34 0 -38 26");
  if (part === "behind") return wood(`M-900 -14H${reach - 22}a22 23 0 0 1 22 23`);
  return wood(`M${reach} 6a23 23 0 0 1 -23 25H${16 - reach}q-14 0 -14 -12`);
}

/* ------------------------------------------------------------------ */
/* Paper                                                               */
/* ------------------------------------------------------------------ */

const LONG = 60 * PAPER.second;

/** The slot in the lectern. */
const SLOT = 425;

/** Where the paper leaves the lectern and lies down on the boards. */
export function Slide() {
  const { x } = LECTERN;
  const { from, y, h } = PAPER;
  return (
    <g>
      <path d={`M${x + 4} ${SLOT + 1}H${x + 42}C${x + 42} 452 ${from - 22} ${y} ${from + 1} ${y}V${y + h}H${from - 8}C${from - 52} ${y + h} ${x + 4} 474 ${x + 4} ${SLOT + 1}z`} fill={SHEET} />
      <path d={`M${x + 42} ${SLOT + 1}C${x + 42} 452 ${from - 22} ${y} ${from + 1} ${y}M${from + 1} ${y + h}H${from - 8}C${from - 52} ${y + h} ${x + 4} 474 ${x + 4} ${SLOT + 1}`} fill="none" {...ink} strokeWidth="4" />
      <path d={`M${x - 2} ${SLOT}H${x + 48}`} stroke={INK} strokeWidth="9" strokeLinecap="round" />
    </g>
  );
}

/** Only its end peeks out. Moved up by TIP it is gone again. */
export const TIP = 26;
export function Tip({ paper }: { paper: Ref<HTMLDivElement> }) {
  return (
    <div className="goon-tip" style={{ left: `${(LECTERN.x + 1) / 16}rem`, top: `${(SLOT + 4) / 16}rem`, width: `${44 / 16}rem`, height: `${TIP / 16}rem` }}>
      <div ref={paper}>
        <svg viewBox={`0 0 44 ${TIP}`} aria-hidden>
          <path d="M3 -8H41V17l-6 5 -7 -6 -7 6 -7 -6 -6 6 -5 -5z" fill={SHEET} {...ink} strokeWidth="4" />
        </svg>
      </div>
    </div>
  );
}

/** The whole minute, printed. It lies still; a window slides along it and shows how much there is. The tens are printed up to `tens`. */
export const Strip = memo(function Strip({ tens }: { tens: number }) {
  const { h, second } = PAPER;
  return (
    <svg viewBox={`0 0 ${LONG} ${h}`} style={{ display: "block", width: `${LONG / 16}rem`, height: `${h / 16}rem` }} aria-hidden>
      <rect width={LONG} height={h} fill={SHEET} />
      {Array.from({ length: 60 }, (_, i) => i + 1).map((s) => (
        <path key={s} d={`M${s * second} ${h - 2}v-${s % 10 === 0 ? h - 4 : s % 5 === 0 ? 14 : 7}`} stroke={INK} strokeOpacity={s % 10 === 0 ? 0.75 : 0.35} strokeWidth={s % 10 === 0 ? 4 : 3} />
      ))}
      {[10, 20, 30, 40, 50, 60]
        .filter((s) => s <= tens)
        .map((s) => (
          <text key={s} x={s * second - 8} y="27" textAnchor="end" fontSize="25" fontWeight="800" fill={INK} style={{ fontFamily: "var(--ff-display), ui-sans-serif, sans-serif" }}>
            {s}
          </text>
        ))}
      <path d={`M0 2H${LONG}M0 ${h - 2}H${LONG}`} stroke={INK} strokeWidth="4" />
    </svg>
  );
});

/** What is still rolled up. The middle of its foot is at (0, 0). `spin` turns. */
export function Roll({ spin }: { spin: Ref<SVGGElement> }) {
  return (
    <svg viewBox="-24 -60 48 66" style={{ position: "absolute", left: "-1.5rem", bottom: "-0.375rem", width: "3rem", height: "4.125rem", overflow: "visible" }} aria-hidden>
      <path d="M-16 -14V-46a16 9 0 0 1 32 0V-14z" fill={SHEET} {...ink} strokeWidth="4" />
      <circle cy="-14" r="16" fill={SHEET} {...ink} strokeWidth="4" />
      <g ref={spin} style={{ transformOrigin: "0 -14px" }}>
        <path d="M0 -14a4 4 0 0 1 7 2a8 8 0 0 1 -15 2a10 10 0 0 1 17 -11" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** The torn end of a speech. */
export function Torn() {
  return (
    <svg viewBox={`-6 0 22 ${PAPER.h}`} style={{ position: "absolute", left: "-0.375rem", top: 0, width: "1.375rem", height: `${PAPER.h / 16}rem`, overflow: "visible" }} aria-hidden>
      <path d={`M-6 2H3l7 6 -8 6 8 7 -8 6 7 5 -4 4H-6z`} fill={SHEET} />
      <path d={`M-6 2H3l7 6 -8 6 8 7 -8 6 7 5 -4 4H-6`} fill="none" {...ink} strokeWidth="4" />
    </svg>
  );
}

export function Scissors({ blade }: { blade: Ref<SVGGElement> }) {
  return (
    <svg viewBox="-60 -150 120 160" style={{ position: "absolute", left: "-3.75rem", bottom: "-0.6rem", width: "7.5rem", height: "10rem", overflow: "visible" }} aria-hidden>
      {([1, -1] as const).map((side) => (
        <g key={side} ref={side === 1 ? blade : undefined} data-side={side} className={side === 1 ? undefined : "goon-blade"} style={{ transformOrigin: "0 -66px", transform: `rotate(${side * 14}deg)` }}>
          <path d={`M${side * -7} -62L${side * 4} 0L${side * 8} -62z`} fill="#dfe6f2" {...ink} strokeWidth="4" />
          <path d={`M0 -66L${side * 15} -96`} stroke={INK} strokeWidth="13" strokeLinecap="round" />
          <circle cx={side * 22} cy="-114" r="19" fill="none" stroke={INK} strokeWidth="17" />
          <circle cx={side * 22} cy="-114" r="19" fill="none" stroke="#ff7b5c" strokeWidth="8" />
        </g>
      ))}
      <circle cy="-66" r="5" fill="#fff" {...ink} strokeWidth="4" />
    </svg>
  );
}

/** Somebody's bet, for everybody to see. Its foot is at (0, 0). In a crowd it is only their face. */
export function Flag({ flag, avatar, size: { w, h, pole }, small }: { flag: Planted; avatar: number; size: FlagSize; small: boolean }) {
  const high = (pole + flag.level * (h - 4)) / 16;
  return (
    <div className="goon-flag" data-way={flag.way < 0 ? "left" : undefined} style={{ height: `${high}rem` }}>
      <span className="goon-pennant" data-small={small ? "" : undefined} style={{ width: `${w / 16}rem`, height: `${h / 16}rem`, fontSize: `${h / 29}rem` }}>
        <Avatar index={avatar} mood={flag.how === "close" ? "happy" : "idle"} style={{ boxShadow: "none", fontSize: small ? "0.86em" : "0.8em" }} />
        {!small && <span>{flag.bet}</span>}
      </span>
    </div>
  );
}

/** Something written on paper and hung over the stage on two strings. */
export function Hung({ down, z, x, width, children, className, style }: { down: boolean; z: number; x: number; width: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className="goon-hung" data-down={down ? "" : undefined} style={{ zIndex: z, left: `${x / 16}rem`, width: `${width / 16}rem` }}>
      <div className={className} style={style}>
        {children}
      </div>
    </div>
  );
}

/** The rule for the couch. The talker is the only one who can't see it. */
export function Sign({ down, later }: { down: boolean; later: boolean }) {
  return (
    <Hung down={down} z={8} x={SIGN.x} width={SIGN.width} className="goon-paper goon-sign">
      <p>{RULE.ask}</p>
      <p>{RULE.praise}</p>
      {later && <p className="goon-later">{RULE.later}</p>}
      <p className="goon-only">{RULE.only}</p>
    </Hung>
  );
}

/** A small change in the family budget. */
export function Coin() {
  return (
    <svg viewBox="-16 -16 32 32" style={{ position: "absolute", left: "-1.05rem", top: "-1.05rem", width: "2.1rem", height: "2.1rem", overflow: "visible" }} aria-hidden>
      <circle r="14" fill="#ffcc3d" {...ink} strokeWidth="4" />
      <path d="M0 -6V6" {...ink} strokeWidth="4" stroke="#a87a00" />
    </svg>
  );
}
