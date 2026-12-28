"use client";

/**
 * The dining car of a night train, some time in the thirties: mahogany, brass,
 * and one long window with the snow going by. It is far too good for what goes
 * on in it. Everything is painted in the units of <PocketScene>.
 */

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/hub/kit";
import { u } from "./scene";
import { LINE, NEXT, WIDE, type Plan } from "./stage";

export const CEILING = "#351729";
const FRIEZE = "#4b2130";
const WOOD = { base: "#7b3f34", dark: "#5c2a2c", light: "#95543c", top: "#c9824a", shine: "#e6ab6c" } as const;
export const BRASS = { base: "#f2b740", dark: "#b9782a", light: "#ffe08a" } as const;
export const CREAM = "#fff1d6";
const NIGHT = { high: "#2a3b82", mid: "#3750a0", low: "#4c6cbc", far: "#6d8fd8", cap: "#c3d8fb", wood: "#304488", snow: "#a9c4f1", shade: "#7f9fde" } as const;
const WINE = { base: "#97304a", dark: "#6f1f3c", light: "#b84a5c" } as const;
export const WARM = "#ffdf8a";

export const ink = { stroke: INK, strokeWidth: 3.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** A drawing with (0, 0) at its top left, as wide as the phone and in the units of the stage. */
export function Paper({ h, y = 0, z, wide = WIDE, className, ref, style, children }: { h: number; y?: number; z?: number; wide?: number; className?: string; ref?: Ref<SVGSVGElement>; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg ref={ref} className={cx("your-problem-paper", className)} viewBox={`0 0 ${wide} ${h}`} style={{ top: u(y), width: u(wide), height: u(h), zIndex: z, ...style }} aria-hidden>
      {children}
    </svg>
  );
}

/** A drawing that is moved about: (0, 0) is where it is put, and a unit is a unit of the stage. */
export function Prop({ z, className, ref, style, children }: { z?: number; className?: string; ref?: Ref<SVGSVGElement>; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg ref={ref} viewBox="0 0 16 16" className={cx("your-problem-prop", className)} style={{ zIndex: z, ...style }} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Outside                                                             */
/* ------------------------------------------------------------------ */

/** The same country comes round again after three phones. */
export const REPEAT = WIDE * 3;
/** How high a strip of it is painted, up from the counter. */
export const LAND = 214;

/** Two of everything, so that there is always some more to the right. */
const Twice = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform={`translate(${REPEAT} 0)`}>{children}</g>
  </>
);

const pine = (x: number, y: number, s: number) => `M${x} ${y}l${-9 * s} 0l${6 * s} ${-9 * s}h${-4 * s}l${6 * s} ${-9 * s}h${-3 * s}l${4 * s} ${-10 * s}l${4 * s} ${10 * s}h${-3 * s}l${6 * s} ${9 * s}h${-4 * s}l${6 * s} ${9 * s}z`;

/** The sky doesn't move. */
export const Sky = memo(function Sky({ plan }: { plan: Plan }) {
  const { floor, h } = plan;
  return (
    <Paper h={h} z={0}>
      <rect width={WIDE} height={h} fill={NIGHT.high} />
      <path d={`M-4 ${floor - 262}C70 ${floor - 276} 130 ${floor - 250} 210 ${floor - 262}S330 ${floor - 272} 396 ${floor - 258}V${h}H-4z`} fill={NIGHT.mid} />
      <path d={`M-4 ${floor - 206}C80 ${floor - 196} 150 ${floor - 216} 230 ${floor - 206}S340 ${floor - 200} 396 ${floor - 210}V${h}H-4z`} fill={NIGHT.low} />
      <path
        d={[[62, 292], [104, 236], [156, 262], [226, 288], [262, 230], [318, 254], [344, 302], [186, 318], [120, 330], [280, 340], [70, 384], [230, 392], [330, 372], [160, 372]].map(([x, up]) => `M${x} ${floor - up}v.1`).join("")}
        stroke="#dfe9ff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </Paper>
  );
});

/** Low, and about as big as a tray. */
export const Moon = memo(function Moon({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Prop ref={ref} z={1}>
      <circle r="31" fill="#fdeec4" />
      <path d="M13 -28C-6 -16 -8 14 8 30A31 31 0 0 0 13 -28z" fill="#fff8e2" />
      <circle cx="-12" cy="-6" r="5.500" fill="#ecd59c" />
      <circle cx="-4" cy="14" r="4" fill="#ecd59c" />
      <circle cx="4" cy="-15" r="2.600" fill="#ecd59c" />
    </Prop>
  );
});

/** Mountains, and what grows at the foot of them. */
export const Far = memo(function Far({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Paper ref={ref} h={LAND} wide={REPEAT * 2} className="your-problem-moves">
      <Twice>
        <path d="M0 214V104L58 58L92 84L150 30L214 96L262 70L330 112L392 78L470 124L548 62L604 96L668 40L742 104L800 82L862 118L934 66L992 98L1050 52L1112 90L1171 104V214z" fill={NIGHT.far} />
        <path d="M58 58L92 84L80 88L70 78L58 86L44 78L32 80zM150 30L186 67L172 64L160 76L148 62L134 72L118 60zM262 70L294 88L278 92L262 84L246 90L238 82zM392 78L420 94L404 98L392 92L380 98L370 90zM548 62L580 82L566 86L550 76L536 86L522 82zM668 40L704 74L690 70L678 82L664 68L650 78L636 68zM800 82L822 93L806 98L790 92L778 92zM934 66L966 82L950 88L934 78L918 88L904 84zM1050 52L1088 75L1072 78L1056 68L1042 80L1026 72z" fill={NIGHT.cap} />
        <path d="M0 214V140C120 118 200 150 320 138S520 120 640 142S860 124 960 140S1100 130 1171 140V214z" fill={NIGHT.shade} />
        <path d={[20, 44, 62, 250, 268, 290, 430, 452, 640, 660, 684, 702, 884, 905, 1080, 1104, 1126].map((x, i) => pine(x, 146 + (i % 3) * 3, 0.62 + ((i * 37) % 5) * 0.07)).join("")} fill={NIGHT.wood} />
      </Twice>
    </Paper>
  );
});

const House = ({ x, y, w, h, lit = [0.5] }: { x: number; y: number; w: number; h: number; lit?: number[] }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0V${-h}H${w}V0z`} fill={NIGHT.wood} />
    <path d={`M-6 ${-h + 1}L${w / 2} ${-h - w * 0.42}L${w + 6} ${-h + 1}z`} fill={NIGHT.cap} />
    {lit.map((k) => (
      <path key={k} d={`M${w * k - 4} ${-h * 0.36}v-9h8v9z`} fill={WARM} />
    ))}
  </g>
);

/** Fields under snow, a village, and somebody still up in every house. */
export const Near = memo(function Near({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Paper ref={ref} h={LAND} wide={REPEAT * 2} className="your-problem-moves">
      <Twice>
        <path d="M0 214V166C90 152 170 172 280 164S430 146 540 158S740 172 850 158S1080 150 1171 166V214z" fill={NIGHT.snow} />
        <path d="M0 182C80 172 160 188 260 178S420 186 520 176C420 196 300 188 200 196S60 190 0 196zM620 176C720 166 800 184 900 174S1080 180 1171 172V184C1060 194 960 184 860 192S700 186 620 176z" fill={NIGHT.shade} opacity="0.55" />
        <House x={326} y={166} w={30} h={20} />
        <House x={366} y={162} w={24} h={26} />
        {/* The church, and its clock is right */}
        <path d="M402 160V112H424V160z" fill={NIGHT.wood} />
        <path d="M398 114L413 74L428 114z" fill={NIGHT.cap} />
        <circle cx="413" cy="126" r="5.500" fill={WARM} />
        <House x={436} y={160} w={36} h={20} lit={[0.3, 0.7]} />
        <House x={486} y={158} w={26} h={16} />
        <path d={[306, 522, 548].map((x, i) => pine(x, 166 - i * 3, 1.05)).join("")} fill={NIGHT.wood} />
        <House x={904} y={164} w={34} h={18} lit={[0.32, 0.72]} />
        <path d={[80, 104, 150, 700, 726, 880, 962, 984].map((x, i) => pine(x, 172 + (i % 3) * 4, 1.1 + ((i * 29) % 4) * 0.1)).join("")} fill={NIGHT.wood} />
      </Twice>
    </Paper>
  );
});

/** What goes by close to the train: a post now and then, and snow. */
export const Close = memo(function Close({ ref, h }: { ref?: Ref<SVGSVGElement>; h: number }) {
  return (
    <Paper ref={ref} h={h} wide={REPEAT * 2} className="your-problem-moves">
      <Twice>
        <path d={`M210 -4V${h}M196 38H224`} stroke={NIGHT.wood} strokeWidth="6" />
        <path d={Array.from({ length: 34 }, (_, i) => `M${(i * 211) % REPEAT} ${20 + ((i * 97) % (h - 30))}l${9 + (i % 3) * 4} ${-2 + (i % 2)}`).join("")} stroke="#eaf2ff" strokeWidth="2.600" strokeLinecap="round" opacity="0.85" />
      </Twice>
    </Paper>
  );
});

/* ------------------------------------------------------------------ */
/* The car                                                             */
/* ------------------------------------------------------------------ */

const GLASS = { x: 31, w: WIDE - 62, r: 40 } as const;
export const glassOf = (plan: Plan) => ({ top: plan.rail + 7, bottom: plan.floor - 52 });

/** The wall with the hole in it, from the ceiling down to where nobody looks. */
export const Wall = memo(function Wall({ plan }: { plan: Plan }) {
  const { top, bottom } = glassOf(plan);
  const { x, w, r } = GLASS;
  const hole = `M${x} ${bottom}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + w - r}Q${x + w} ${top} ${x + w} ${top + r}V${bottom}z`;
  return (
    <Paper h={plan.h} z={5}>
      <path d={`M-4 -4H${WIDE + 4}V${plan.h}H-4z${hole}`} fillRule="evenodd" fill={WOOD.base} />
      {/* The grain of a good veneer */}
      <path d={`M9 ${top + 40}C15 ${top + 110} 4 ${top + 150} 10 ${bottom - 20}M20 ${top + 70}C24 ${top + 120} 15 ${top + 170} 20 ${bottom - 50}M381 ${top + 50}C374 ${top + 110} 386 ${top + 160} 380 ${bottom - 24}M370 ${top + 90}C366 ${top + 130} 374 ${top + 170} 370 ${bottom - 60}`} fill="none" stroke={WOOD.dark} strokeWidth="2" strokeLinecap="round" />
      <path d={hole} fill="none" stroke={INK} strokeWidth="13" />
      <path d={hole} fill="none" stroke={BRASS.dark} strokeWidth="6.500" />
      <path d={`M${x} ${bottom - 40}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + w * 0.4}`} fill="none" stroke={BRASS.base} strokeWidth="3" strokeLinecap="round" />
      {/* Heavy curtains, tied back since 1931 */}
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? `translate(${WIDE} 0) scale(-1 1)` : undefined}>
          <path d={`M22 ${top - 6}H70C66 ${top + 46} 54 ${top + 84} 40 ${top + 112}C46 ${top + 130} 48 ${top + 160} 46 ${bottom + 4}H22z`} fill={WINE.base} {...ink} />
          <path d={`M36 ${top - 4}C38 ${top + 40} 34 ${top + 80} 30 ${top + 108}M54 ${top - 4}C54 ${top + 40} 46 ${top + 80} 34 ${top + 110}M34 ${top + 124}C38 ${top + 150} 36 ${top + 170} 36 ${bottom}`} fill="none" stroke={WINE.dark} strokeWidth="4" strokeLinecap="round" />
          <path d={`M21 ${top + 106}L43 ${top + 104}L45 ${top + 116}L21 ${top + 120}z`} fill={BRASS.base} {...ink} strokeWidth="2.600" />
        </g>
      ))}
      {/* The sill, and the panel under it */}
      <path d={`M-4 ${bottom + 2}H${WIDE + 4}V${bottom + 13}H-4z`} fill={WOOD.light} {...ink} />
      <path d={`M-4 ${bottom + 13}H${WIDE + 4}V${plan.h}H-4z`} fill={WOOD.dark} />
      <path d={`M14 ${bottom + 21}H116V${plan.floor + 9}H14zM132 ${bottom + 21}H258V${plan.floor + 9}H132zM274 ${bottom + 21}H376V${plan.floor + 9}H274z`} fill={WOOD.base} stroke={INK} strokeOpacity="0.55" strokeWidth="2.400" />
      {/* The rail for the hook */}
      <path d={`M-4 ${plan.rail}H${WIDE + 4}`} stroke={INK} strokeWidth="10" />
      <path d={`M-4 ${plan.rail}H${WIDE + 4}`} stroke={BRASS.base} strokeWidth="4.500" />
      <path d={`M-4 ${plan.rail - 1.4}H${WIDE + 4}`} stroke={BRASS.light} strokeWidth="1.200" />
    </Paper>
  );
});

/** The ceiling, and the panel for the words. It stays when we go up close to somebody. */
export const Ceiling = memo(function Ceiling({ plan }: { plan: Plan }) {
  const line = LINE.top - 3;
  return (
    <Paper h={plan.rail} z={58}>
      <path d={`M-4 -4H${WIDE + 4}V${line}H-4z`} fill={CEILING} />
      <path d={`M-4 ${line}H${WIDE + 4}V${plan.rail - 5}H-4z`} fill={FRIEZE} />
      <path d={`M-4 ${line}H${WIDE + 4}`} stroke={INK} strokeWidth="5" />
      <path d={`M-4 ${line}H${WIDE + 4}`} stroke={BRASS.dark} strokeWidth="1.800" />
    </Paper>
  );
});

/** The rack for luggage that has not been given to anybody yet. */
export const Rack = memo(function Rack({ from }: { from: number }) {
  const y = NEXT.top + NEXT.h - 6;
  return (
    <Paper h={66} z={59}>
      <path d={`M${from} ${y}H${WIDE + 6}`} stroke={INK} strokeWidth="8.500" strokeLinecap="round" />
      <path d={`M${from} ${y}H${WIDE + 6}`} stroke={BRASS.base} strokeWidth="3.600" strokeLinecap="round" />
      <path d={`M${from} ${y}v.1`} stroke={INK} strokeWidth="14" strokeLinecap="round" />
      <path d={`M${from} ${y}v.1`} stroke={BRASS.light} strokeWidth="8" strokeLinecap="round" />
    </Paper>
  );
});

/** Hangs from (0, 0), with the light it throws. */
export const Lamp = memo(function Lamp({ ref, long }: { ref?: Ref<SVGSVGElement>; /** How far the light goes. */ long: number }) {
  return (
    <Prop ref={ref} z={8} className="your-problem-moves">
      <path d={`M-14 47L-52 ${long}H52L14 47z`} fill="#ffc861" opacity="0.13" />
      <path d="M0 0V22" stroke={INK} strokeWidth="7" />
      <path d="M0 0V22" stroke={BRASS.base} strokeWidth="2.800" />
      <path d="M-11 46a11 8 0 0 0 22 0z" fill="#fffbe6" {...ink} />
      <path d="M-7 19H7C8 30 22 34 22 46C8 50 -8 50 -22 46C-22 34 -8 30 -7 19z" fill={BRASS.base} {...ink} />
      <path d="M7 24C9 32 21 36 22 46C16 48 10 48.500 5 48.800C9 40 6 32 3 21z" fill={BRASS.dark} />
      <path d="M-14 41C-13 36 -8 33 -5 30" fill="none" stroke={BRASS.light} strokeWidth="2.600" strokeLinecap="round" />
    </Prop>
  );
});

/** Polished every morning. The tower stands on it, and so do elbows. */
export const Counter = memo(function Counter({ plan }: { plan: Plan }) {
  const deep = plan.h - plan.floor + 12;
  return (
    <Paper h={deep} y={plan.floor - 11} z={40}>
      <path d={`M-4 2H${WIDE + 4}V21H-4z`} fill={WOOD.top} {...ink} />
      <path d="M8 6H120M140 6H164M232 6H372" stroke={WOOD.shine} strokeWidth="2.600" strokeLinecap="round" />
      <path d="M60 11.500H176M210 11.500H300" stroke="#b06d3c" strokeWidth="2" strokeLinecap="round" />
      <path d={`M-4 21H${WIDE + 4}V${deep + 4}H-4z`} fill={WOOD.dark} />
      <path d={`M-4 21H${WIDE + 4}V27H-4z`} fill={BRASS.base} {...ink} strokeWidth="2.800" />
      {/* Fluted, like everything they could afford then */}
      <path d={Array.from({ length: 20 }, (_, i) => `M${-1 + i * 20.6} 34V${deep}`).join("")} stroke="#4a2027" strokeWidth="7" />
      <path d={Array.from({ length: 20 }, (_, i) => `M${5 + i * 20.6} 34V${deep}`).join("")} stroke="#6d3635" strokeWidth="2" />
      <path d={`M-4 ${deep - 15}H${WIDE + 4}`} stroke={INK} strokeWidth="9" />
      <path d={`M-4 ${deep - 15}H${WIDE + 4}`} stroke={BRASS.dark} strokeWidth="3.600" />
    </Paper>
  );
});

/* ------------------------------------------------------------------ */
/* What moves in it                                                    */
/* ------------------------------------------------------------------ */

/** Runs along the rail, with (0, 0) on it. */
export const Trolley = memo(function Trolley({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Prop ref={ref} z={71} className="your-problem-moves">
      <path d="M-13 -1H13V9H-13z" fill={BRASS.dark} {...ink} strokeWidth="2.800" />
      <circle cx="-8" cy="-2" r="4.600" fill={BRASS.light} {...ink} strokeWidth="2.600" />
      <circle cx="8" cy="-2" r="4.600" fill={BRASS.light} {...ink} strokeWidth="2.600" />
    </Prop>
  );
});

/** A hundred units of chain. It is only ever made shorter. */
export const Chain = memo(function Chain({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Prop ref={ref} z={70} className="your-problem-moves">
      <path d="M-3.200 0H3.200V100H-3.200z" fill={INK} />
      <path d="M-1 0H1V100H-1z" fill={BRASS.base} />
    </Prop>
  );
});

/** (0, 0) is where the chain ends, and things hang from (0, 17). */
export const Hook = memo(function Hook({ ref }: { ref?: Ref<SVGSVGElement> }) {
  const d = "M0 0V5C0 9 8 9 8 15.500C8 22 -8 22.500 -8.500 14.500";
  return (
    <Prop ref={ref} z={73} className="your-problem-moves">
      <path d={d} fill="none" stroke={INK} strokeWidth="8.400" strokeLinecap="round" />
      <path d={d} fill="none" stroke={BRASS.base} strokeWidth="3.800" strokeLinecap="round" />
      <circle cy="1" r="4.600" fill={BRASS.light} {...ink} strokeWidth="2.400" />
    </Prop>
  );
});

/** The waiter, as far as anybody has ever seen him: he holds something by its ropes at (0, 0), and comes from the right. */
export const Waiter = memo(function Waiter({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Prop ref={ref} z={76} className="your-problem-moves">
      <path d="M46 -30C110 -40 220 -42 330 -40V10C220 6 110 2 50 -2z" fill="#2d2450" {...ink} strokeWidth="3.600" />
      <path d="M120 -34C180 -37 250 -38 330 -36" stroke="#54468a" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M32 -30L52 -34L58 2L36 0z" fill="#fff" {...ink} strokeWidth="3.600" />
      <circle cx="47" cy="-8" r="3.200" fill={BRASS.base} {...ink} strokeWidth="2" />
      <path d="M36 -27C22 -34 8 -30 0 -22C-8 -14 -10 -4 -5 1C-1 5 6 2 6 -4C10 2 18 4 24 0C30 2 36 0 37 -4z" fill="#fff" {...ink} strokeWidth="3.600" />
      <path d="M6 -4C7 -10 11 -13 16 -14M24 0C23 -6 25 -9 28 -11" fill="none" {...ink} strokeWidth="2.600" />
    </Prop>
  );
});

/** A bowl of peanuts, with (0, 0) under the middle of it. `n`: how many there are, more or less. */
export function Peanuts({ n }: { n: number }) {
  const full = n <= 0 ? 0 : n < 8 ? 1 : n < 20 ? 2 : 3;
  const bowl = "M-27 -22H27C27 -8 17 0 8 0H-8C-17 0 -27 -8 -27 -22z";
  return (
    <>
      {full > 0 && <path d={["", "M-19 -21C-10 -29 10 -29 19 -21z", "M-22 -21C-18 -36 -6 -34 0 -37C6 -34 18 -36 22 -21z", "M-24 -21C-24 -38 -12 -38 -6 -48C2 -52 8 -44 12 -42C22 -40 24 -30 24 -21z"][full]} fill="#d99a4c" {...ink} />}
      {full > 0 && <path d={["", "M-9 -25q4 -3 8 0M4 -25q4 -3 7 1", "M-13 -26q4 -4 9 0M2 -30q4 -4 8 0M8 -24q3 -2 6 0", "M-15 -27q4 -4 9 0M-2 -40q4 -4 8 0M8 -31q4 -3 8 1M-3 -29q4 -3 7 0"][full]} fill="none" stroke="#8a4f27" strokeWidth="2.400" strokeLinecap="round" />}
      <path d={bowl} fill={BRASS.base} />
      <path d="M27 -22C27 -8 17 0 8 0H0C10 -4 16 -12 17 -22z" fill={BRASS.dark} />
      <path d={bowl} fill="none" {...ink} />
      <path d="M-19 -15C-18 -10 -15 -7 -12 -6" fill="none" stroke={BRASS.light} strokeWidth="3" strokeLinecap="round" />
    </>
  );
}
/** Where my points go. */
export const Bowl = memo(function Bowl({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <Prop z={48} style={{ left: u(x), top: u(y) }}>
      <Peanuts n={n} />
    </Prop>
  );
});

/** What a landing kicks up, on both sides of a tray that is 2 wide. */
export const Dust = memo(function Dust({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <Prop ref={ref} z={69} className="your-problem-moves">
      <g fill="#f3e6d2" stroke={INK} strokeWidth="2.200">
        {[-1, 1].map((side) => (
          <path key={side} transform={`scale(${side} 1)`} d="M22 2C16 -10 30 -16 35 -9C38 -18 52 -16 50 -7C58 -8 60 3 52 4z" />
        ))}
      </g>
    </Prop>
  );
});

/** Iron on iron, below the window. They fly up past it, and backwards. */
export const Sparks = memo(function Sparks({ ref, y }: { ref?: Ref<SVGSVGElement>; /** The lower edge of the window. */ y: number }) {
  const d = Array.from({ length: 22 }, (_, i) => {
    const long = 26 + ((i * 53) % 74);
    return `M${(i * 97) % 440} 150q${-long * 0.2} ${-long * 0.8} ${-long} ${-long}`;
  }).join("");
  return (
    <Paper ref={ref} h={150} y={y - 150} z={4}>
      <path d={d} fill="none" stroke="#ffb52e" strokeWidth="8" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#fff6d0" strokeWidth="3.600" strokeLinecap="round" />
    </Paper>
  );
});
