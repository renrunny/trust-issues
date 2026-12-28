"use client";

/**
 * A small corner bar at eight in the evening, seen from the stools: the wall
 * with its bottles, the street door in the corner, the frame of the board, the
 * bar itself, and the things that lie about. None of it moves by itself. What
 * moves in a show has its own layer (hit.tsx).
 */

import { Fragment, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { memberOf, Portrait, sentences, type Mood } from "@/hub/kit";
import { luck } from "./letters";
import { u } from "./clock";
import { BOARD, WIDE, type Plan } from "./stage";

const ink = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const WALL = "#123a33";
export const WOOD = { bar: "#5d3221", deep: "#3a1c17", light: "#7d4a2e", frame: "#9d6a3f", lit: "#bd8a55", dark: "#74492b" } as const;
const SLATE = "#22302f";
export const PAPER = "#fbf1da";

/** A layer of paint as wide as the phone, with (0, 0) at its top left. */
export function Paper({ h, z, children }: { h: number; z: number; children: ReactNode }) {
  return (
    <svg className="next-hat-paper" viewBox={`0 0 ${WIDE} ${h}`} style={{ width: u(WIDE), height: u(h), zIndex: z }} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The wall                                                            */
/* ------------------------------------------------------------------ */

/** Bottles, from the shoulders of a wine to a fat brandy. */
const SHAPES: readonly ((w: number, h: number) => string)[] = [
  (w, h) => `M${-w / 2} 0V${-h * 0.56}q0 ${-h * 0.12} ${w * 0.32} ${-h * 0.18}V${-h}h${w * 0.36}V${-h * 0.74}q${w * 0.32} ${h * 0.06} ${w * 0.32} ${h * 0.18}V0z`,
  (w, h) => `M${-w / 2} 0V${-h * 0.62}l${w * 0.3} ${-h * 0.14}V${-h}h${w * 0.4}V${-h * 0.76}l${w * 0.3} ${h * 0.14}V0z`,
  (w, h) => `M${-w * 0.42} 0Q${-w * 0.72} ${-h * 0.34} ${-w * 0.2} ${-h * 0.62}V${-h}h${w * 0.4}V${-h * 0.62}Q${w * 0.72} ${-h * 0.34} ${w * 0.42} 0z`,
];
/** x from the left, how wide, how high, and what is in it. */
const BOTTLES = [
  [108, 20, 62, "#e08a2e"],
  [133, 16, 72, "#3f7a4d"],
  [156, 24, 50, "#c65a2a"],
  [183, 17, 66, "#f0b04a"],
  [206, 19, 58, "#2f6d63"],
  [231, 26, 48, "#d9772b"],
  [257, 16, 74, "#a8452f"],
  [279, 18, 60, "#f0b04a"],
  [305, 24, 52, "#3f7a4d"],
  [331, 17, 68, "#e08a2e"],
  [354, 20, 56, "#c65a2a"],
  [380, 18, 70, "#2f6d63"],
] as const;

/** Behind everything, and out of focus: large, soft and without an outline. */
export function Wall({ plan }: { plan: Plan }) {
  const { h, top, bar } = plan;
  const shelf = top - 14;
  return (
    <Paper h={h} z={0}>
      <defs>
        <radialGradient id="next-hat-lamp" cx="0.62" cy="0.5" r="0.62">
          <stop offset="0" stopColor="#ffc15e" stopOpacity="0.62" />
          <stop offset="0.55" stopColor="#e88a2c" stopOpacity="0.26" />
          <stop offset="1" stopColor="#e88a2c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="next-hat-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a2519" />
          <stop offset="0.35" stopColor={WOOD.bar} />
          <stop offset="1" stopColor="#4a261b" />
        </linearGradient>
        <radialGradient id="next-hat-pool" cx="0.5" cy="0.4" r="0.55">
          <stop offset="0" stopColor="#ffb75a" stopOpacity="0.34" />
          <stop offset="1" stopColor="#ffb75a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={WIDE} height={h} fill={WALL} />
      <path d={`M0 0H${WIDE}V14H0z`} fill="#0c2a26" />
      <rect x="84" y="-20" width="330" height={top + 34} fill="url(#next-hat-lamp)" />
      <g className="next-hat-shelf">
        {BOTTLES.map(([x, w, high, colour], i) => {
          const d = SHAPES[i % 3](w, high);
          return (
            <g key={x} transform={`translate(${x} ${shelf})`} fill={colour}>
              <path d={d} opacity="0.2" transform="scale(1.24 1.08)" />
              <path d={d} opacity="0.5" />
              <path d={`M${-w * 0.2} ${-high * 0.5}V${-high * 0.12}`} stroke="#ffe3a6" strokeWidth={w * 0.16} strokeLinecap="round" opacity="0.4" />
            </g>
          );
        })}
        <path d={`M88 ${shelf}H${WIDE}v7H88z`} fill="#4b2c1c" opacity="0.85" />
        <path d={`M88 ${shelf}H${WIDE}`} stroke="#e0a45c" strokeWidth="2" opacity="0.55" />
      </g>
      {/* The bar: its far edge under the board, the grain, the light of the lamp in the varnish, and the edge we lean on. */}
      <rect y={bar - 6} width={WIDE} height={h - bar + 6} fill="url(#next-hat-wood)" />
      <path d={`M0 ${bar - 5}H${WIDE}`} stroke={INK} strokeWidth="4" opacity="0.75" />
      <Grain bar={bar} h={h} />
      <ellipse cx={WIDE / 2} cy={bar + (h - bar) * 0.42} rx="215" ry={(h - bar) * 0.5} fill="url(#next-hat-pool)" />
      <path d={`M0 ${h - 9}H${WIDE}V${h}H0z`} fill={WOOD.light} />
      <path d={`M0 ${h - 9}H${WIDE}`} stroke="#c98a55" strokeWidth="2" opacity="0.7" />
    </Paper>
  );
}

function Grain({ bar, h }: { bar: number; h: number }) {
  const rng = luck("grain");
  const n = Math.round((h - bar) / 9);
  return (
    <g fill="none" strokeLinecap="round">
      {Array.from({ length: n }, (_, i) => {
        const y = bar + 6 + i * 9 + rng() * 4;
        const x = rng() * 260 - 40;
        const long = 120 + rng() * 240;
        return <path key={i} d={`M${x} ${y}q${long * 0.3} ${rng() * 5 - 2.5} ${long * 0.55} ${rng() * 2}t${long * 0.45} ${rng() * 3 - 1.5}`} stroke={i % 3 ? WOOD.deep : "#8a5433"} strokeWidth={1 + rng() * 1.3} opacity={0.2 + rng() * 0.25} />;
      })}
      <path d={`M322 ${bar + 30}q14 -7 26 0t-2 11q-16 7 -25 0t1 -11z`} stroke={WOOD.deep} strokeWidth="1.6" opacity="0.4" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The board                                                           */
/* ------------------------------------------------------------------ */

/** The slate and its frame: four planks that somebody has nailed together and thirty years have knocked about. */
export function Frame({ plan }: { plan: Plan }) {
  const { top, bar } = plan;
  const { left: l, right: r, frame: f, ledge } = BOARD;
  const foot = bar - ledge;
  return (
    <>
      <defs>
        <linearGradient id="next-hat-slate" x1="0.2" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#293a38" />
          <stop offset="0.5" stopColor={SLATE} />
          <stop offset="1" stopColor="#1c2828" />
        </linearGradient>
      </defs>
      <g stroke="#0a201d" strokeWidth="3.4" strokeLinecap="round" fill="none">
        <path d={`M112 0V${top + 2}M346 0V${top + 2}`} strokeDasharray="6 5" />
      </g>
      <path d={`M${l + 3} ${top + 3}H${r - 3}V${bar - 3}H${l + 3}z`} fill="url(#next-hat-slate)" />
      <g {...ink}>
        <path d={`M${l} ${top + 1}l${f} ${f}V${foot + 1}H${l + 1}z`} fill={WOOD.dark} />
        <path d={`M${r} ${top + 1}l${-f} ${f}V${foot + 1}H${r - 1}z`} fill={WOOD.dark} />
        <path d={`M${l} ${top}Q${WIDE / 2} ${top - 2.5} ${r} ${top}l${-f} ${f}H${l + f}z`} fill={WOOD.frame} />
      </g>
      <path d={`M${l + 14} ${top + 3.4}H${r - 60}`} stroke={WOOD.lit} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      <path d={`M${l + 3.4} ${top + 60}l2.6 20M${r - 5} ${top + 130}l1 34M${l + 4} ${foot - 90}l1.4 26`} stroke={INK} strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
      <g transform={`translate(0 ${foot})`}>
        <path d={`M${l - 1} 0H${r + 1}V${ledge - 1}q${-WIDE / 2} 3 ${-(r - l) - 2} 0z`} fill={WOOD.frame} {...ink} />
        <path d={`M${l + 4} 3H${r - 5}`} stroke={WOOD.lit} strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        <path d={`M70 8.6q26 1.6 58 0M250 9q22 -1.6 40 0`} stroke={INK} strokeWidth="1.3" strokeLinecap="round" opacity="0.4" fill="none" />
        {/* The chalk, both of them, and what is left of a third. */}
        <path d="M22 1.6l25 -1.4q3 0 3 3t-3 3.2l-25 1z" fill="#f6f1e4" {...ink} strokeWidth={2.2} />
        <path d="M57 4.6l13 1.2q3 .4 2.6 3t-3 2.4l-13 -1.4z" fill="#ffd97a" {...ink} strokeWidth={2.2} />
      </g>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The street door                                                     */
/* ------------------------------------------------------------------ */

/** The leaf in its own units: its hinge is the left edge, and the scene sees it from x = -22, y = -12. It goes on behind the board and ends at the bar. */
export const LEAF = { x: -22, y: -12, wide: 106, pane: { x: 33, y: 17, wide: 60, high: 49 } } as const;
export const leafHigh = (plan: Plan): number => plan.bar - LEAF.y;

/** What is outside, once the door is open: the street, the lamp at the corner and the snow. */
export function Street({ plan }: { plan: Plan }) {
  return (
    <Paper h={plan.h} z={1}>
      <rect x="-22" y="-12" width="106" height={plan.bar} fill="#7fa9c4" />
      <path d={`M-22 ${plan.top + 10}H84V${plan.bar}H-22z`} fill="#dfeaf0" />
      <path d="M-22 -12H18V60H-22z" fill="#41607d" />
      <path d="M58 -12V70" stroke="#2c4259" strokeWidth="5" />
      <circle cx="58" cy="10" r="26" fill="#fff0bd" opacity="0.55" />
      <circle cx="58" cy="10" r="11" fill="#fff6d8" />
      <g fill="#fff">
        {[[4, 14], [22, 40], [40, 22], [74, 50], [12, 68], [48, 60], [30, 4], [78, 26]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="2.6" />
        ))}
      </g>
    </Paper>
  );
}

/** The door from the inside. PULL, says the sign, whatever anybody does, unless it has to give the time. */
export function Leaf({ plan, handle, time }: { plan: Plan; handle?: Ref<SVGGElement>; /** "12 min". */ time?: string }) {
  const { wide, pane } = LEAF;
  const high = leafHigh(plan);
  return (
    <svg className="next-hat-paper" viewBox={`0 0 ${wide} ${high}`} style={{ width: u(wide), height: u(high) }} aria-hidden>
      <path fillRule="evenodd" d={`M0 0H${wide - 2}V${high}H0zM${pane.x} ${pane.y}v${pane.high}h${pane.wide}v${-pane.high}z`} fill="#7c2f2a" {...ink} strokeWidth={4} />
      <path d={`M${wide - 7} 2V${high}`} stroke="#5c1f1f" strokeWidth="6" />
      <path fillRule="evenodd" d={`M${pane.x - 7} ${pane.y - 7}h${pane.wide + 14}v${pane.high + 14}h${-pane.wide - 14}zM${pane.x} ${pane.y}v${pane.high}h${pane.wide}v${-pane.high}z`} fill="#93403a" {...ink} strokeWidth={2.6} />
      <path d={`M${pane.x + 8} ${pane.y + 30}l16 -22M${pane.x + 16} ${pane.y + 34}l8 -11`} stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      <rect x={pane.x - 6} y="152" width={pane.wide + 12} height="190" rx="3" fill="#6b2724" {...ink} strokeWidth={2.6} />
      <g transform="translate(51 82)">
        <path d={time ? "M-27 -8.4H27V8H-27z" : "M-20 -7.4H20V7H-20z"} fill="#e6b354" {...ink} strokeWidth={2.2} />
        <text textAnchor="middle" y="4.8" fontSize="12.5" fontWeight="800" fill={INK} letterSpacing={time ? 0 : 0.8} style={{ fontFamily: "var(--ff-display), var(--ff-body), sans-serif" }}>
          {time ?? "PULL"}
        </text>
      </g>
      <g ref={handle} style={{ transformOrigin: "93px 84px" }}>
        <circle cx="93" cy="84" r="6.4" fill="#e6b354" {...ink} strokeWidth={2.4} />
        <path d="M94 84H80" stroke={INK} strokeWidth="7.5" strokeLinecap="round" />
        <path d="M93 84H80.5" stroke="#f4cd7c" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Somebody on the pavement, through frosted glass. 40 wide, 56 high; they are all on their way somewhere else. */
export function Passer({ kind }: { kind: number }) {
  const hats: ReactNode[] = [
    <path key="hat" d="M6 19q14 -4 28 0q1 3 -2 3.4H8q-3 -.4 -2 -3.4zM11 19V9q9 -4 18 0V19z" />,
    null,
    <path key="cap" d="M10 19q0 -10 10 -10t10 9l7 2q0 3 -5 2.6H10z" />,
    <path key="wool" d="M10 20q-1 -12 10 -12.6T30 20zM20 7.6m-3.4 0a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0" />,
    <path key="wide" d="M1 18q19 -5 38 0q-2 5 -19 5T1 18zM12 17q1 -9 8 -9t8 9z" />,
    null,
  ];
  return (
    <svg viewBox="0 0 40 60" className="next-hat-passer-art" aria-hidden>
      <g fill="#33505f">
        <path d="M20 13c6 0 9.4 4.4 9.4 10S25.6 34 20 34s-9.4 -5.4 -9.4 -11S14 13 20 13zM2 60q-1 -21 12 -24h12q13 3 12 24z" />
        {hats[kind % hats.length]}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* What lies about                                                     */
/* ------------------------------------------------------------------ */

/** A coaster: cardboard in its owner's color, with their face on it. `d` in stage units. */
export function Mat({ avatar, d, mood = "idle", mine, faded }: { avatar: number; d: number; mood?: Mood; mine?: boolean; faded?: boolean }) {
  return (
    <span aria-hidden className="next-hat-mat" data-mine={mine ? "" : undefined} data-faded={faded ? "" : undefined} style={{ width: u(d), height: u(d), fontSize: u(d) }}>
      <span className="next-hat-mat-face" style={{ background: memberOf(avatar).color }}>
        <Portrait index={avatar} mood={mood} />
      </span>
    </span>
  );
}

/** The upper edge of a sheet that has come out of the till. */
export function Torn({ colour = "#fdf8ea" }: { colour?: string }) {
  return (
    <svg className="next-hat-torn" viewBox="0 0 390 14" preserveAspectRatio="none" aria-hidden>
      <path d={`M-4 30V8${"l10 -6l10 6".repeat(20)}V30z`} fill={colour} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

/** A slip of paper, torn off by hand, for whatever the bar has to say. As large as its words. `whole`: a new line begins between two sentences rather than inside one. */
export function Slip({ className, tone = PAPER, whole, children }: { className?: string; tone?: string; whole?: boolean; children: string }) {
  return (
    <span className={`next-hat-slip ${className ?? ""}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <path d="M1 4L18 1L37 3.5L60 0.8L83 3L99 1L99.4 40L98.6 72L99.3 96L82 99L64 96.5L45 99.2L22 97L2 99L0.8 66L1.6 30z" fill={tone} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span>{whole ? sentences(children).map((s, i) => <Fragment key={i}>{i > 0 && " "}<span>{s}</span></Fragment>) : children}</span>
    </span>
  );
}

/** Where a glass or a coaster has been. */
export function Wet({ d }: { d: number }) {
  return (
    <svg viewBox="0 0 100 100" style={{ width: u(d), height: u(d), display: "block" }} aria-hidden>
      <g fill="none" strokeLinecap="round">
        <path d="M52 7C78 8 94 27 93 51S75 93 50 93 7 74 7 50 24 9 46 7" stroke="#24100d" strokeWidth="5" opacity="0.42" />
        <path d="M50 12C74 12 88 30 88 50S72 88 50 88 12 70 12 51" stroke="#ffcf8f" strokeWidth="2.4" opacity="0.2" />
        <path d="M22 78q-6 4 -4 9" stroke="#24100d" strokeWidth="4" opacity="0.32" />
      </g>
    </svg>
  );
}

/** A soda, cut off by the edge of the phone, and a few peanuts. Where there is room for them. */
export function Drink({ plan }: { plan: Plan }) {
  const { h, bar } = plan;
  const room = h - bar;
  if (room < 164) return null;
  return (
    <Paper h={h} z={3}>
      <g transform={`translate(372 ${h - 12}) scale(${Math.min(1.12, room / 172).toFixed(3)})`}>
        <ellipse cx="2" cy="2" rx="37" ry="7" fill={INK} opacity="0.35" />
        <path d="M12 -118L24 -158l22 -7" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 -118L24 -158l22 -7" fill="none" stroke="#ff7b6b" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-35 -122H39L31 -4q-1 6 -7 6H-20q-6 0 -7 -6z" fill="#e7f3ee" opacity="0.32" />
        <path d="M-32.5 -98q34 8 70 0L31 -6q-1 5 -6 5H-20q-5 0 -6 -5z" fill="#a9512a" />
        <path d="M-32.5 -98q34 8 70 0l-1 14q-34 8 -68 0z" fill="#d98645" />
        <g fill="#fff" opacity="0.5" stroke="#fff" strokeWidth="2">
          <path d="M-19 -82l17 -5l5 17l-17 5zM8 -60l14 6l-6 15l-15 -6z" />
        </g>
        <path d="M-35 -122H39L31 -4q-1 6 -7 6H-20q-6 0 -7 -6z" fill="none" {...ink} strokeWidth={3.4} />
        <path d="M-25 -108l4 74" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.6" />
      </g>
      <g transform={`translate(28 ${h - 30}) scale(0.86)`} fill="#d9a562" {...ink} strokeWidth={2.4}>
        <path d="M-9 2q-6 -8 2 -13t12 2q4 3 9 3t7 7t-7 9t-12 -3q-8 0 -11 -5z" />
        <path d="M30 17q-2 -7 5 -8t9 5t-1 10t-10 -1z" />
        <path d="M-3 -3l3 3M4 1l3 3M11 4l3 3" fill="none" strokeWidth={1.6} opacity="0.6" />
      </g>
    </Paper>
  );
}

/** A flat hand in a white glove, seen from above, as large as somebody's own: fingertips up, wrist at the bottom. 200 wide, (0, 0) in the middle of its palm. */
export function Palm({ sleeve, flat }: { sleeve: string; /** One color all over: its shadow. */ flat?: string }) {
  const fingers = "M-33 -14L-55 -74M-2 -20L-4 -98M30 -14L49 -80M-40 26L-86 -6";
  const palm = "M-52 -10Q-50 -34 -24 -36H24Q50 -34 50 -8Q52 34 34 56Q0 68 -32 56Q-54 30 -52 -10z";
  if (flat)
    return (
      <g fill={flat} stroke={flat} strokeLinecap="round" strokeLinejoin="round">
        <path d={fingers} fill="none" strokeWidth="42" />
        <path d={palm} strokeWidth="6" />
        <path d="M-32 60L-44 280H44L30 60z" strokeWidth="6" />
      </g>
    );
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M-30 66L-42 280H42L30 66z" fill={sleeve} stroke={INK} strokeWidth="6" />
      <path d="M14 74L24 280H42L30 66z" fill={INK} opacity="0.16" />
      <path d={fingers} fill="none" stroke={INK} strokeWidth="44" />
      <path d={palm} fill={INK} stroke={INK} strokeWidth="11" />
      <path d={fingers} fill="none" stroke="#fff" strokeWidth="33" />
      <path d={palm} fill="#fff" />
      <path d="M44 -20Q47 30 30 52Q14 60 -4 59Q36 44 34 -24z" fill="#b9aee0" opacity="0.45" />
      <path d="M-22 -14V14M0 -18V13M22 -14V14" fill="none" stroke={INK} strokeWidth="4.6" />
      <path d="M-38 58Q0 74 40 58L44 78Q0 94 -42 78z" fill="#fff" stroke={INK} strokeWidth="6" />
    </g>
  );
}

/** The eraser: a block with felt under it. 74 wide, (0, 0) in its middle. */
export function Eraser() {
  return (
    <g strokeLinejoin="round">
      <path d="M-35 -20q34 -7 70 0q4 20 0 41q-34 7 -70 0q-5 -20 0 -41z" fill="#8d93a8" stroke={INK} strokeWidth="4" />
      <path d="M-36 5q34 8 72 0q0 8 -1 14q-34 7 -70 0z" fill="#5b4d70" />
      <path d="M-27 -13q26 -5 50 -1" fill="none" stroke="#c3c8d6" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/** The bell for last call, hung from its bracket. (0, 0) is where it hangs. */
export function Bell({ clapper }: { clapper: Ref<SVGGElement> }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <g ref={clapper}>
        <path d="M0 44V92" stroke={INK} strokeWidth="5" />
        <circle cx="0" cy="92" r="8.5" fill="#b9702a" stroke={INK} strokeWidth="4" />
        <path d="M0 100V132" stroke="#f6f1e4" strokeWidth="4" />
        <circle cx="0" cy="136" r="5" fill="#f6f1e4" stroke={INK} strokeWidth="3" />
      </g>
      <path d="M-14 14Q-14 -2 0 -2T14 14Q17 50 38 74Q42 82 32 84H-32Q-42 82 -38 74Q-17 50 -14 14z" fill="#f0b43f" stroke={INK} strokeWidth="4.6" />
      <path d="M8 6Q12 48 28 72Q32 80 26 81H12Q14 40 4 2z" fill="#b9702a" opacity="0.55" />
      <path d="M-7 16Q-10 46 -24 68" fill="none" stroke="#fff1c4" strokeWidth="5" />
      <path d="M-36 74Q0 84 36 74" fill="none" stroke={INK} strokeWidth="3" />
      <circle cx="0" cy="-3" r="7" fill="#f0b43f" stroke={INK} strokeWidth="4" />
    </g>
  );
}

/** The hat, for the evening on which it comes. (0, 0) in the middle of its brim. */
export function Hat() {
  return (
    <g stroke={INK} strokeWidth="4.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-46 2Q-30 -12 0 -12T46 2Q34 16 0 16T-46 2z" fill="#8c5a3a" />
      <path d="M-27 -2Q-31 -40 -16 -44Q-2 -36 14 -46Q32 -42 27 -2Q0 8 -27 -2z" fill="#a86f49" />
      <path d="M-28 -12Q0 -2 28 -12L27 -1Q0 9 -27 -1z" fill="#ff7b6b" />
    </g>
  );
}

/** What a gust brings in with it: napkins, leaves off the pavement, somebody's receipt. */
export function Litter({ kind }: { kind: number }) {
  const things = [
    <path key="n" d="M-19 -13L15 -18L21 11L-13 17zM-19 -13L4 0L21 11" fill="#fff" />,
    <path key="l" d="M-17 6Q-14 -14 16 -13Q15 12 -8 10L-20 15M-10 8Q0 0 10 -8" fill="#e08a2e" />,
    <path key="r" d="M-8 -22L9 -19L7 21l-4 -3l-4 4l-4 -4l-4 3zM-4 -12l9 1M-4 -4l8 1M-5 4l9 1" fill={PAPER} />,
    <path key="m" d="M-15 3Q-10 -15 14 -11Q11 13 -7 8L-17 11M-8 5Q0 0 8 -6" fill="#c65a2a" />,
  ];
  return (
    <g stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      {things[kind % things.length]}
    </g>
  );
}
