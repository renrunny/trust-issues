"use client";

/** The gorge, the bridge and everything that belongs there. */

import { useRef, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place, useFrames } from "@/party";
import type { View } from "./rules";
import { look, move, push, put } from "./scene";
import { GAUGE, LAND, LEDGE, LEFT, RIGHT, SPAN, TREES } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/* ------------------------------------------------------------------ */
/* The gorge                                                           */
/* ------------------------------------------------------------------ */

/** Late afternoon. Every layer is darker and bluer than the one behind it. */
export const PAINT = {
  far: "#a3c39b",
  ridge: "#74a78f",
  saddle: "#4f8c80",
  path: "#a9c8a0",
  floor: "#2f6f6b",
  river: "#dcebcf",
  wall: "#255c5d",
  mist: "#cdb8f2",
  cliff: "#1f5052",
  crack: "#174244",
  grass: "#6fb06b",
  turf: "#478a5d",
  trees: "#10363b",
  rock: "#0d2c33",
  moss: "#1f5a4f",
} as const;

/** A row of round treetops, always the same ones. */
function tops(from: number, to: number, y: number, r: number): string {
  let d = `M${from} 960V${y}`;
  for (let x = from, i = 0; x < to; i++) {
    const w = r * (1.5 + ((i * 37) % 11) / 10);
    const h = r * (0.55 + ((i * 53) % 9) / 14);
    d += `q${(w / 2).toFixed(1)} ${(-h * 1.5).toFixed(1)} ${w.toFixed(1)} ${(((i * 29) % 7) - 3).toFixed(1)}`;
    x += w;
  }
  return `${d}V960z`;
}
const TOPS = tops(-1260, 1960, TREES, 46);

/** The bottom of the gorge. Whoever falls, falls behind these. Painted twice: behind the hub's row of players, and in front of the people. */
export function Treetops() {
  return <path d={TOPS} fill={PAINT.trees} />;
}

/** The rock in the foreground, for things to stand on. */
export function Rock() {
  const y = LEDGE;
  return (
    <>
      <path d={`M-760 ${y + 14}Q-300 ${y - 4} 120 ${y}T760 ${y - 2}T1400 ${y + 3}T1960 ${y + 10}V980H-760z`} fill={PAINT.rock} />
      <path d={`M-760 ${y + 14}Q-300 ${y - 4} 120 ${y}T760 ${y - 2}T1400 ${y + 3}T1960 ${y + 10}v13Q1500 ${y + 12} 1230 ${y + 17}T760 ${y + 10}T300 ${y + 16}T-120 ${y + 9}T-760 ${y + 27}z`} fill={PAINT.moss} />
    </>
  );
}

/** One side of the gorge, with its edge at x = 0 and the land to the left of it. */
export function Bank() {
  const y = LAND;
  return (
    <g>
      <path d={`M-1480 ${y - 12}H-6L4 ${y + 20}L-14 ${y + 70}L2 ${y + 104}L-10 ${y + 150}L14 ${y + 190}V980H-1480z`} fill={PAINT.cliff} />
      <path d={`M-1480 ${y + 98}L-1010 ${y + 90}L-960 ${y + 102}H-640L-560 ${y + 92}H-250L-190 ${y + 104}L-70 ${y + 98}M-1300 ${y + 146}H-880M-520 ${y + 142}L-330 ${y + 150}H-120`} fill="none" stroke={PAINT.crack} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M-1480 ${y - 12}H-8Q12 ${y - 4} 6 ${y + 12}Q0 ${y + 30} -26 ${y + 26}Q-40 ${y + 44} -66 ${y + 29}Q-110 ${y + 38} -136 ${y + 28}Q-164 ${y + 50} -196 ${y + 30}Q-300 ${y + 38} -340 ${y + 29}Q-372 ${y + 48} -402 ${y + 30}Q-560 ${y + 40} -640 ${y + 29}Q-668 ${y + 46} -700 ${y + 30}Q-900 ${y + 40} -1480 ${y + 30}z`} fill={PAINT.turf} />
      <path d={`M-1480 ${y - 12}H-8Q8 ${y - 6} 6 ${y + 6}Q-60 ${y + 14} -180 ${y + 10}T-520 ${y + 13}T-900 ${y + 10}T-1480 ${y + 13}z`} fill={PAINT.grass} />
    </g>
  );
}

/** A big tree at the edge of the picture. */
function Tree({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${LAND - 6}) scale(${flip ? -1 : 1} 1)`}>
      <path d="M-22 10C-12 -40 -16 -120 -30 -210H24C16 -120 18 -50 34 10z" fill="#173f40" />
      <path d="M-190 -150C-210 -210 -170 -262 -112 -258C-104 -330 -10 -352 40 -308C96 -330 150 -286 138 -238C176 -210 160 -150 108 -150C80 -122 40 -130 22 -146C-10 -118 -60 -122 -78 -144C-120 -122 -172 -126 -190 -150z" fill="#1c4c49" />
      <path d="M-128 -196q26 -26 58 -14M-6 -262q34 -20 62 4M34 -190q26 -16 50 0" fill="none" stroke="#2b665c" strokeWidth="9" strokeLinecap="round" />
    </g>
  );
}

/** The backdrop. The top and the bottom stay dark and quiet: that is where the hub writes. */
export function Gorge({ view, table }: TvProps<View>) {
  const far = useRef<SVGSVGElement>(null);
  const ridge = useRef<SVGSVGElement>(null);
  const deep = useRef<SVGSVGElement>(null);
  const mist = useRef<SVGSVGElement>(null);
  const near = useRef<SVGSVGElement>(null);
  const rock = useRef<SVGSVGElement>(null);
  const veil = useRef<SVGSVGElement>(null);
  const evening = view.phase === "over";
  useFrames(table, (t) => {
    const e = look(view, table, t);
    put(far.current, "transform", move(push(e, 0.07), 0));
    put(ridge.current, "transform", move(push(e, 0.17), 0));
    put(deep.current, "transform", move(push(e, 0.34), 0));
    put(mist.current, "transform", move(push(e, 0.5) + (table.calm ? 0 : Math.sin(performance.now() / 9000) * 46), 0));
    put(near.current, "transform", move(push(e, 1), 0));
    put(rock.current, "transform", move(0, (1 - e.ledge) * 220));
    put(rock.current, "display", e.ledge > 0 ? "block" : "none");
    put(veil.current, "opacity", e.veil.toFixed(2));
    put(veil.current, "display", e.veil > 0 ? "block" : "none");
  });
  return (
    <Place sky="#174249" ground={PAINT.trees}>
      <Paint>
        <defs>
          <linearGradient id="cow-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#174249" />
            <stop offset="0.3" stopColor="#3c7f7c" />
            <stop offset="0.72" stopColor="#b9d19a" />
            <stop offset="1" stopColor="#f1e9b4" />
          </linearGradient>
          <linearGradient id="cow-dusk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1d2f55" />
            <stop offset="0.34" stopColor="#6d5a94" />
            <stop offset="0.68" stopColor="#f09a7c" />
            <stop offset="1" stopColor="#ffd98f" />
          </linearGradient>
        </defs>
        <rect x="-700" y="-80" width="2600" height="400" fill="url(#cow-sky)" />
      </Paint>
      {/* The sun goes down once everybody is back. */}
      <Paint style={{ opacity: evening ? 1 : 0, transition: "opacity 1.6s linear" }}>
        <rect x="-700" y="-80" width="2600" height="400" fill="url(#cow-dusk)" />
      </Paint>
      <Paint moves ref={far}>
        <path d="M-760 420V176L-640 150L-560 168L-470 120H-350L-290 156L-150 146L-60 178L60 168L130 196L260 190L330 214L520 226L600 246L700 240L790 214L880 206L960 170H1080L1150 188L1260 142H1390L1460 172L1600 150L1740 176L1960 160V420z" fill={PAINT.far} />
      </Paint>
      <Paint moves ref={ridge}>
        <path d="M-800 460V170L-690 164L-620 196L-470 188L-390 214L-230 206L-150 232L20 226L100 252L300 256L390 276H800L900 252L1010 246L1080 218L1230 212L1310 186L1460 190L1540 160L1700 168L1960 150V460z" fill={PAINT.ridge} />
      </Paint>
      <Paint moves ref={deep}>
        {/* The head of the gorge, with the long way round along its top, and the river coming out from under it. */}
        <path d="M-900 980V286H1960V980z" fill={PAINT.saddle} />
        <path d="M-900 292H1960" stroke={PAINT.path} strokeWidth="7" />
        <path d="M-900 980V330H60L170 352L250 346L340 372L470 384L520 420H760L820 384L930 366L1010 340L1110 346L1200 326H1960V980z" fill={PAINT.floor} />
        <path d="M604 295C606 330 612 360 612 386C612 410 660 414 662 436C664 462 590 466 586 492C582 522 650 530 660 560H730C716 524 640 516 640 490C640 470 706 462 700 432C696 410 636 408 632 386C630 360 628 330 628 295z" fill={PAINT.river} />
        <path d="M-900 980V352H-60L30 372L90 420L190 446L250 520L380 560V980zM1960 980V340H1240L1160 372L1120 416L1010 452L950 516L840 556V980z" fill={PAINT.wall} />
      </Paint>
      <Paint moves ref={mist}>
        <g fill={PAINT.mist}>
          <path d="M-380 446C-240 424 -120 436 20 430C180 420 260 440 400 434C470 432 520 440 540 450C400 462 260 452 120 458C-60 466 -240 456 -380 446z" opacity="0.38" />
          <path d="M470 416C600 398 720 410 840 404C980 398 1100 412 1240 408C1330 406 1400 414 1440 424C1280 436 1120 426 960 432C800 438 620 430 470 416z" opacity="0.32" />
          <path d="M700 462C820 448 940 456 1060 452C1200 448 1320 458 1420 468C1280 480 1120 472 980 476C860 478 760 472 700 462z" opacity="0.24" />
        </g>
      </Paint>
      <Paint moves ref={near}>
        <Tree x={-560} />
        <Tree x={1262} flip />
        <g transform={`translate(${LEFT} 0)`}>
          <Bank />
        </g>
        <g transform={`translate(${RIGHT} 0) scale(-1 1)`}>
          <Bank />
        </g>
        <Treetops />
      </Paint>
      <Paint moves ref={rock} style={{ display: "none" }}>
        <Rock />
      </Paint>
      <Paint style={{ opacity: evening ? 1 : 0, transition: "opacity 1.6s linear" }}>
        <rect x="-760" y="-90" width="2720" height="1070" fill="#26124f" opacity="0.36" />
      </Paint>
      <Paint ref={veil} style={{ display: "none" }}>
        <rect x="-760" y="-90" width="2720" height="1070" fill="#174249" />
      </Paint>
    </Place>
  );
}

/* ------------------------------------------------------------------ */
/* The bridge                                                          */
/* ------------------------------------------------------------------ */

type Kind = View["kind"];

/** Something drawn in scene units around its own (0, 0), moved by its ref. */
export function Prop({ ref, z, hidden, children }: { ref?: Ref<HTMLDivElement>; z: number; hidden?: boolean; children: ReactNode }) {
  return (
    <div ref={ref} className="party-at" style={{ zIndex: z, display: hidden ? "none" : undefined }}>
      <svg viewBox="0 0 16 16" className="cow-prop" aria-hidden>
        {children}
      </svg>
    </div>
  );
}

interface Rope {
  /** How many planks. */
  planks: number;
  rope: number;
  rail: number;
  colour: string;
  /** Height and share of the gap that the wood fills. */
  plank: number;
  wood: number;
  high: number;
}
const ROPES: Record<Kind, Rope> = (() => {
  const plain: Rope = { planks: 16, rope: 7, rail: 5, colour: "#d9b878", plank: 13, wood: 0.78, high: 48 };
  return {
    plain,
    passenger: plain,
    luggage: plain,
    // Somebody ran out of rope.
    string: { ...plain, rope: 3.6, rail: 3.4, colour: "#fff6e4", plank: 10, wood: 0.66 },
    big: { planks: 8, rope: 17, rail: 14, colour: "#c99a5b", plank: 22, wood: 0.86, high: 54 },
  };
})();

export const planksOf = (kind: Kind): number => ROPES[kind].planks;
/** After a snap this many of them stay tied to either bank. */
export const stumpOf = (boards: number): number => (boards > 8 ? 3 : 2);

function Cord({ d, w, colour, twist }: { d: string; w: number; colour: string; twist?: boolean }) {
  return (
    <g fill="none">
      <path d={d} stroke={INK} strokeWidth={w + (w < 4 ? 4 : 6)} />
      <path d={d} stroke={colour} strokeWidth={w} />
      {twist && <path d={d} stroke="#8f6636" strokeWidth={w} strokeDasharray="4 15" />}
    </g>
  );
}

/**
 * One plank and the pieces of rope on either side of it. (0, 0) is where the
 * planks' top begins on the left; Tv.tsx shears every piece so that its ends
 * meet its neighbours', and the whole thing hangs in a curve.
 */
export function Segment({ kind, side, i, torn }: { kind: Kind; side: "back" | "front"; i: number; /** The ropes end here, to the right (1) or to the left (-1) of it. */ torn?: 1 | -1 }) {
  const r = ROPES[kind];
  const w = SPAN / r.planks;
  const big = kind === "big";
  const edge = (w * (1 - r.wood)) / 2;
  const post = <path d={`M0 ${-r.high}V6`} fill="none" stroke={r.colour} strokeWidth={Math.max(2.4, r.rail * 0.6)} />;
  const postInk = <path d={`M0 ${-r.high}V6`} fill="none" stroke={INK} strokeWidth={Math.max(2.4, r.rail * 0.6) + (kind === "string" ? 3.6 : 5)} />;
  if (side === "back")
    return (
      <g>
        <g transform="translate(0 -9)">
          {i > 0 && postInk}
          {i > 0 && post}
          <Cord d={`M-0.5 ${-r.high}H${w + 0.5}`} w={r.rail * 0.8} colour={big ? "#a87c45" : kind === "string" ? "#e9dcc4" : "#b8955a"} />
        </g>
        <path d={`M${edge} -9H${w - edge}L${w - edge + 3} 1H${edge - 3}z`} fill="#b9793f" {...ink} strokeWidth={4.5} />
      </g>
    );
  return (
    <g>
      <Cord d={`M-0.5 ${r.plank * 0.62}H${w + 0.5}`} w={r.rope} colour={r.colour} twist={big} />
      <rect x={edge - 3} y="0" width={w - edge * 2 + 6} height={r.plank} rx="3" fill={i % 3 === 1 ? "#d99a55" : "#e0a963"} {...ink} strokeWidth={4.5} />
      <path d={`M${edge + 7} ${r.plank * 0.52}h${w * 0.26}`} stroke="#b9793f" strokeWidth="3" strokeLinecap="round" />
      {i > 0 && postInk}
      {i > 0 && post}
      <Cord d={`M-0.5 ${-r.high}H${w + 0.5}`} w={r.rail} colour={r.colour} twist={big} />
      {i > 0 && <circle cy={-r.high} r={big ? 11 : kind === "string" ? 3.4 : 6} fill={r.colour} {...ink} strokeWidth={3.5} />}
      {torn && (
        <g transform={torn > 0 ? `translate(${w} 0)` : "scale(-1 1)"}>
          <Cord d={`M-2 ${-r.high}q9 1 13 9t12 6M-2 ${r.plank * 0.62}q8 -1 11 7t11 9`} w={r.rail} colour={r.colour} />
        </g>
      )}
      {kind === "string" && i === 4 && (
        <g transform={`translate(${w / 2} ${-r.high})`}>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {[INK, "#fff6e4"].map((c, k) => (
              <path key={c} d="M0 0C-14 -22 -38 -22 -36 -4C-34 10 -14 8 0 0C14 -22 38 -22 36 -4C34 10 14 8 0 0L-15 25M0 0L17 23" stroke={c} strokeWidth={k ? 4 : 10} />
            ))}
          </g>
          <circle r="5.5" fill="#fff6e4" {...ink} strokeWidth={4} />
        </g>
      )}
    </g>
  );
}

/** What it is tied to. */
export function Post({ kind, side, x3 }: { kind: Kind; side: "back" | "front"; x3?: boolean }) {
  const r = ROPES[kind];
  const w = kind === "big" ? 17 : 11;
  const top = -r.high - (side === "back" ? 24 : 18);
  return (
    <g transform={side === "back" ? "translate(0 -9)" : undefined}>
      <path d={`M${-w} 22L${-w + 2} ${top}Q0 ${top - 8} ${w - 2} ${top}L${w} 22z`} fill={side === "back" ? "#8d5b36" : "#a86d40"} {...ink} />
      <path d={`M${-w - 3} ${-r.high - r.rail}H${w + 3}M${-w - 3} ${-r.high + r.rail}H${w + 3}`} stroke={INK} strokeWidth={r.rail + 6} strokeLinecap="round" />
      <path d={`M${-w - 3} ${-r.high - r.rail}H${w + 3}M${-w - 3} ${-r.high + r.rail}H${w + 3}`} stroke={r.colour} strokeWidth={r.rail + 0.6} strokeLinecap="round" />
      {x3 && (
        <g transform={`translate(27 ${top - 62}) rotate(4)`}>
          <path d="M-20 66L-8 0" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
          <path d="M-20 66L-8 0" fill="none" stroke="#8d5b36" strokeWidth="6" strokeLinecap="round" />
          <rect x="-33" y="-24" width="66" height="44" rx="6" fill="#ffcc3d" {...ink} />
          <text y="10" textAnchor="middle" fontSize="35" fontWeight="900" fill={INK} style={{ fontFamily: "var(--ff-display), sans-serif" }}>
            x3
          </text>
        </g>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Things that stand about                                             */
/* ------------------------------------------------------------------ */

/** Where the number is on the measuring board, seen from its foot. */
export const mark = (load: number): number => load * GAUGE.full;

/** The measuring board, empty. (0, 0) is the middle of its foot. */
export function Staff() {
  const w = GAUGE.wide / 2;
  const top = -mark(GAUGE.most) - 16;
  return (
    <g>
      <path d={`M${-w + 12} 0V90H${w - 12}V0z`} fill="#8d5b36" {...ink} />
      <path d={`M${-w} 8V${top}Q0 ${top - 12} ${w} ${top}V8z`} fill="#a86d40" {...ink} />
      <rect x={-w + 9} y={-mark(GAUGE.most) - 4} width={w * 2 - 18} height={mark(GAUGE.most) + 4} fill="#f6e3b4" stroke={INK} strokeWidth="3.5" />
      {[0.2, 0.4, 0.6, 0.8].map((k) => (
        <path key={k} d={`M${-w + 11} ${-mark(k)}h14`} stroke="#c9a874" strokeWidth="4" />
      ))}
    </g>
  );
}

/** The line that matters. It goes in front of the blocks. */
export function Limit() {
  const w = GAUGE.wide / 2;
  return (
    <g>
      <path d={`M${-w - 7} ${-mark(1)}H${w + 7}`} stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d={`M${-w - 7} ${-mark(1)}H${w + 7}`} stroke="#ff5470" strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/** Lavender, and a size too small for all of them. (0, 0) is the hand that holds it, in figure units. Squeeze `canopy` to shut it: the stick stays a stick. */
export function UmbrellaArt({ canopy }: { canopy: Ref<SVGGElement> }) {
  return (
    <g>
      <path d="M0 18V-104" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M0 18V-104" fill="none" stroke="#f3dfae" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 14Q0 32 -14 30" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
      <path d="M0 14Q0 32 -14 30" fill="none" stroke="#f3dfae" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 -186V-172" {...ink} strokeWidth={9} />
      <g ref={canopy}>
        <path d="M-118 -96C-116 -148 -64 -176 0 -176C64 -176 116 -148 118 -96C100 -112 78 -112 62 -97C46 -113 16 -113 0 -98C-16 -113 -46 -113 -62 -97C-78 -112 -100 -112 -118 -96z" fill="#b98cff" />
        <path d="M-62 -97C-60 -138 -36 -166 0 -176C36 -166 60 -138 62 -97C46 -113 16 -113 0 -98C-16 -113 -46 -113 -62 -97z" fill="#d6bbff" />
        <path d="M-62 -97C-60 -138 -36 -166 0 -176C36 -166 60 -138 62 -97" fill="none" {...ink} />
        <path d="M-118 -96C-116 -148 -64 -176 0 -176C64 -176 116 -148 118 -96C100 -112 78 -112 62 -97C46 -113 16 -113 0 -98C-16 -113 -46 -113 -62 -97C-78 -112 -100 -112 -118 -96z" fill="none" {...ink} />
      </g>
    </g>
  );
}

/** What comes up when somebody goes down: one fat plume and three drops. */
export function SplashArt() {
  return (
    <g fill="#dcebcf" {...ink}>
      <path d="M-72 60C-60 26 -66 2 -86 -14C-106 -32 -100 -66 -76 -72C-54 -76 -42 -60 -38 -38C-36 -62 -42 -84 -28 -102C-14 -120 18 -120 30 -102C42 -84 36 -62 38 -38C42 -60 56 -74 78 -68C102 -60 104 -30 84 -14C66 2 60 26 72 60z" />
      <path d="M-14 -84C-10 -94 4 -98 14 -90M-82 -44C-82 -54 -72 -58 -64 -52M62 -46C64 -54 72 -56 80 -52" fill="none" stroke="#fffaf0" strokeWidth="8" />
      <circle cx="-52" cy="-108" r="9" />
      <circle cx="2" cy="-140" r="11" />
      <circle cx="58" cy="-106" r="9" />
    </g>
  );
}

/** Somebody has been in the river. For the top of a head. */
export function Weed() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round" transform="translate(0 -3) scale(0.92)">
      <path d="M-38 4C-44 -14 -18 -24 2 -20C24 -26 44 -12 38 6C40 16 46 22 40 32C32 28 28 20 24 10C20 16 20 24 12 28C6 22 8 14 2 8C-6 12 -6 22 -16 28C-22 22 -18 14 -24 10C-28 18 -30 28 -40 32C-46 24 -40 14 -38 4z" fill="#4f9e5c" stroke={INK} strokeWidth="5" />
      <path d="M-24 -4q12 -8 24 -4M12 -6q10 -2 14 4" fill="none" stroke="#2f7a4b" strokeWidth="5" />
      <g transform="translate(20 -20)">
        <path d="M-15 0C-14 -12 -6 -16 0 -18C6 -16 14 -12 15 0C8 6 -8 6 -15 0z" fill="#ffd9e2" stroke={INK} strokeWidth="4.5" />
        <path d="M0 -17V2" stroke={INK} strokeWidth="3.5" />
      </g>
    </g>
  );
}
