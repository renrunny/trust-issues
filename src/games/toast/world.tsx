"use client";

/**
 * The breakfast buffet of a mid-price hotel, ten past six in the morning. It
 * is quiet and very tidy, because everything loud here is on two legs: the
 * scenery has brown lines, and only what matters has black ones.
 *
 * One counter runs through all phones on the bar. Tiles, shelves and the rail
 * for the trays begin and end at the edge, so the next phone goes on where
 * this one stops.
 */

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import { cx, ems } from "@/hub/kit";
import { BOTTOM, TOP } from "./engine";
import { MIDDLE, SLOTS, WIDE, type Plan } from "./stage";

export const u = (units: number): string => `${(units / 16).toFixed(3)}rem`;
export const at = (x: number, y: number, more = ""): string => `translate(${u(x)}, ${u(y)})${more}`;

const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const WALL = "#dcc791";
const TILE = "#d5cbaa";
const GROUT = "#bcb089";
const TIRED = "#85754f";
export const PANEL = "#5d4c3f";
export const PAPER = "#fff6e4";
const CORAL = "#ff5470";
export const GOLD = "#ffcc3d";

/** A drawing in units of the stage, with its (0, 0) at (x, y). */
export function Art({ z, x, y, ref, className, style, children }: { z?: number; x?: number; y?: number; ref?: Ref<SVGSVGElement>; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg ref={ref} className={cx("toast-art", className)} viewBox="0 0 16 16" style={{ zIndex: z, transform: x === undefined && y === undefined ? undefined : at(x ?? 0, y ?? 0), ...style }} aria-hidden>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

const TILES = 6;
const tileWide = WIDE / TILES;

/** A stretch of tiled wall from `y` down to `to`. One of them has been replaced, and one has had a hard life. */
function Tiles({ y, to, odd, worn, tone = TILE }: { y: number; to: number; odd?: number; worn?: number; tone?: string }) {
  const rows = Math.max(1, Math.round((to - y) / 50));
  const high = (to - y) / rows;
  const lines = [
    ...Array.from({ length: rows }, (_, i) => `M0 ${y + i * high}H${WIDE}`),
    ...Array.from({ length: rows }, (_, i) => Array.from({ length: TILES + 1 }, (_, j) => `M${(j + (i % 2) / 2) * tileWide} ${y + i * high}v${high}`).join("")),
  ].join("");
  const cell = (n: number) => ({ x: ((n % TILES) + (Math.floor(n / TILES) % 2) / 2) * tileWide, y: y + Math.floor(n / TILES) * high });
  return (
    <>
      <path d={`M0 ${y}H${WIDE}V${to}H0z`} fill={tone} />
      {odd !== undefined && <path d={`M${cell(odd).x} ${cell(odd).y}h${tileWide}v${high}h${-tileWide}z`} fill="#c4bf9d" />}
      <path d={lines} stroke={GROUT} strokeWidth="2.4" fill="none" />
      {worn !== undefined && <path d={`M${cell(worn).x + 12} ${cell(worn).y}l7 14l-5 9l11 13M${cell(worn).x + 14} ${cell(worn).y + 23}l-9 6`} stroke="#a89b74" strokeWidth="2" fill="none" strokeLinejoin="round" />}
    </>
  );
}

/** The shelf that a toaster stands on: a strip of old wood with a worn edge. */
export const Shelf = ({ y }: { y: number }) => (
  <>
    <path d={`M0 ${y - 7}H${WIDE}V${y + 5}H0z`} fill="#b79a6b" />
    <path d={`M0 ${y + 1}H${WIDE}V${y + 6}H0z`} fill="#8f7650" />
    <path d={`M0 ${y - 7}H${WIDE}M0 ${y + 6}H${WIDE}`} stroke={TIRED} strokeWidth="2.2" />
  </>
);

function Sign() {
  return (
    <g transform="translate(98 14) rotate(-1.5)">
      <path d="M-10 -8L0 -16L10 -8" fill="none" stroke={TIRED} strokeWidth="2.2" />
      <path d="M-55 -8L56 -9L57 77L-54 78z" fill="#a78a5e" stroke={TIRED} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M-47 0H49V69H-47z" fill="#efe3bf" stroke={TIRED} strokeWidth="1.8" />
      <g fill="#7d6c49" fontSize="13.5" fontWeight="800" textAnchor="middle" letterSpacing="0.3">
        {["PLEASE DO", "NOT LEAVE", "TOAST", "UNATTENDED"].map((words, i) => (
          <text key={words} x="1" y={16 + i * 15.6}>
            {words}
          </text>
        ))}
      </g>
    </g>
  );
}

/** It is getting light, or at least less dark. */
function Window({ h }: { h: number }) {
  return (
    <g transform="translate(236 8)">
      <path d={`M-4 -20H96V${h}H-4z`} fill="#a78a5e" stroke={TIRED} strokeWidth="2.4" strokeLinejoin="round" />
      <path d={`M4 -20H88V${h - 8}H4z`} fill="#8b9bb0" />
      <path d={`M4 ${h - 34}Q30 ${h - 46} 52 ${h - 36}T88 ${h - 38}V${h - 8}H4z`} fill="#cfa893" />
      <path d={`M4 ${h - 20}h14v-9h12v5h16v-12h13v14h12v-7h17V${h - 8}H4z`} fill="#6d7280" />
      <path d={`M46 -20V${h - 8}`} stroke="#a78a5e" strokeWidth="5" />
      <path d={Array.from({ length: 6 }, (_, i) => `M1 ${-14 + i * 9}h90`).join("")} stroke="#e6d6a9" strokeWidth="6" />
      <path d={Array.from({ length: 6 }, (_, i) => `M1 ${-10.4 + i * 9}h90`).join("")} stroke={TIRED} strokeOpacity="0.55" strokeWidth="1.4" />
      <path d="M20 40v14M72 40v20" stroke={TIRED} strokeWidth="1.6" />
      <path d={`M-9 ${h - 2}H101V${h + 5}H-9z`} fill="#c3a878" stroke={TIRED} strokeWidth="2" />
    </g>
  );
}

/** Everything that never moves, on one sheet. */
export const Room = memo(function Room({ plan }: { plan: Plan }) {
  const { h, rows, front, home, small } = plan;
  const shelf = rows.map((y) => y + front);
  const dado = rows[0] - 26;
  return (
    <svg className="toast-room" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
      <path d={`M0 -60H${WIDE}V${shelf[0]}H0z`} fill={WALL} />
      <path d={Array.from({ length: 13 }, (_, i) => `M${i * 30 + 15} -60V${dado}`).join("")} stroke="#d2bb81" strokeWidth="9" />
      <Window h={small ? 78 : 92} />
      <Sign />
      <Tiles y={dado} to={shelf[0] - 6} tone="#dad0b0" />
      <path d={`M0 ${dado}H${WIDE}`} stroke="#a78a5e" strokeWidth="5" />
      <Tiles y={shelf[0] + 5} to={shelf[1] - 6} odd={8} />
      <Tiles y={shelf[1] + 5} to={shelf[2] - 6} worn={2} tone="#cfc4a1" />
      {/* It is a little darker under every shelf. */}
      {shelf.slice(0, 2).map((y) => (
        <path key={y} d={`M0 ${y + 6}H${WIDE}V${y + 17}H0z`} fill={TIRED} opacity="0.3" />
      ))}
      <Shelf y={shelf[0]} />
      <Shelf y={shelf[1]} />
      {/* The rail for the trays */}
      <path d={`M0 ${home - 6}H${WIDE}V${h + 80}H0z`} fill={PANEL} />
      <path d={`M0 ${home - 6}H${WIDE}V${home + 4}H0z`} fill="#b79a6b" />
      <path d={`M0 ${home + 4}H${WIDE}`} stroke="#3d312b" strokeWidth="3" />
      {[13, small ? 27 : 32].map((y) => (
        <g key={y}>
          <path d={`M0 ${home + y}H${WIDE}`} stroke="#33291f" strokeWidth="8.5" />
          <path d={`M0 ${home + y}H${WIDE}`} stroke="#a9a69a" strokeWidth="5" />
          <path d={`M0 ${home + y - 1.2}H${WIDE}`} stroke="#d5d2c4" strokeWidth="1.4" />
        </g>
      ))}
    </svg>
  );
});

/** What else there is for breakfast. It stands where the words for the next round go, and leaves before them. (0, 0) is in the middle of the wood. */
export const StillLife = () => (
  <g stroke="#3a2d24" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    {/* Butter, under a lid that nobody ever puts back straight */}
    <path d="M-168 34C-160 42 -62 42 -54 34L-58 28H-164z" fill="#a99c82" />
    <path d="M-148 28L-146 8L-84 4L-78 28z" fill="#cfae5d" />
    <path d="M-146 8L-134 0L-76 -3L-84 4M-84 4L-76 -3L-70 22L-78 28" fill="#b8964a" />
    <path d="M-103 5l3 22" fill="none" strokeWidth="2" />
    {/* Jam in three kinds, of which one is always empty */}
    {[
      { x: -8, jam: "#7f3344", h: 22 },
      { x: 38, jam: "#a4682c", h: 9 },
      { x: 84, jam: "#6d5a78", h: 26 },
    ].map(({ x, jam, h }, i) => (
      <g key={x} transform={`translate(${x} ${i === 1 ? 40 : 34}) rotate(${i === 2 ? 3 : 0})`}>
        <path d="M-17 0C-20 -10 -20 -26 -15 -33H15C20 -26 20 -10 17 0z" fill="#8a7c6b" />
        <path d={`M-16 -1C-18 -8 -18.5 ${-h + 4} -17.5 ${-h}C-8 ${-h - 3} 6 ${-h + 3} 17.5 ${-h}C18.5 ${-h + 4} 18 -8 16 -1z`} fill={jam} stroke="none" />
        <path d="M-17 0C-20 -10 -20 -26 -15 -33H15C20 -26 20 -10 17 0z" fill="none" />
        <path d="M-17 -33L-18 -43H18L17 -33z" fill={["#94805a", "#7c6a52", "#94805a"][i]} />
        <path d="M-10 -24q-2 8 0 16" stroke="#c9bda8" strokeWidth="2.6" fill="none" />
      </g>
    ))}
    {/* A knife on a napkin */}
    <path d="M112 40L122 6L176 10L170 44z" fill="#8e8069" />
    <path d="M128 38L152 -8Q160 -16 160 -4L140 40z" fill="#a9a69a" />
  </g>
);

/** The shelves next to the toasters, where the racks stand. From `to` on it is the wood of the counter. */
export const Wall = memo(function Wall({ h, to }: { h: number; to: number }) {
  return (
    <svg className="toast-room" viewBox={`0 0 ${WIDE} ${h}`} aria-hidden>
      <path d={`M0 -60H${WIDE}V${h}H0z`} fill={TILE} />
      <Tiles y={-52} to={to} odd={27} worn={9} />
      <path d={`M0 ${to}H${WIDE}V${h + 80}H0z`} fill={PANEL} />
      {to < h && (
        <>
          <path d={`M0 ${to}H${WIDE}V${to + 8}H0z`} fill="#b79a6b" />
          <path d={`M0 ${to}H${WIDE}M0 ${to + 8}H${WIDE}`} stroke="#3d312b" strokeWidth="2.6" />
        </>
      )}
    </svg>
  );
});

/** Ten past six. The hands go round once in a round, so that people feel the end coming. */
export function Clock({ y, on, twice }: { y: number; on: (name: string) => (el: SVGElement | null) => void; /** Every number is doubled. */ twice: boolean }) {
  return (
    <Art x={MIDDLE} y={y} z={2}>
      {twice && (
        <g transform="translate(0 25) rotate(3)">
          <path d="M0 -2V8" stroke={INK} strokeWidth="3" />
          <path d="M-21 9L20 7L23 33L-19 35z" fill={GOLD} {...ink} strokeWidth="3.6" />
          <text className="toast-type" y="29" fontSize="22" textAnchor="middle" fill={INK}>
            x2
          </text>
        </g>
      )}
      <circle r="27" fill="#a78a5e" stroke={TIRED} strokeWidth="2.4" />
      <circle r="21.5" fill="#f4e9c8" stroke={TIRED} strokeWidth="1.8" />
      <path d={Array.from({ length: 12 }, (_, i) => `M${(Math.sin((i * Math.PI) / 6) * 18).toFixed(1)} ${(-Math.cos((i * Math.PI) / 6) * 18).toFixed(1)}L${(Math.sin((i * Math.PI) / 6) * (i % 3 ? 15.5 : 13)).toFixed(1)} ${(-Math.cos((i * Math.PI) / 6) * (i % 3 ? 15.5 : 13)).toFixed(1)}`).join("")} stroke="#8c7a55" strokeWidth="2" strokeLinecap="round" />
      <path ref={on("hour")} d="M0 2V-10" stroke="#5a4a37" strokeWidth="4.2" strokeLinecap="round" />
      <path ref={on("minute")} d="M0 3V-15.5" stroke="#5a4a37" strokeWidth="3" strokeLinecap="round" />
      <circle r="2.6" fill="#5a4a37" />
    </Art>
  );
}

/* ------------------------------------------------------------------ */
/* Toasters                                                            */
/* ------------------------------------------------------------------ */

const MAKES = [
  { base: "#a7d0ba", low: "#7faf97", top: "#c3e0cf", trim: "#f3ead0" },
  { base: "#efdcab", low: "#cdb47e", top: "#f8ecca", trim: "#b98556" },
  { base: "#b9c2c6", low: "#8f9ca3", top: "#d5dbdd", trim: "#6e7a83" },
] as const;

/** An opening in the top of a toaster, around the middle of it. */
const OPENING = "M-79 -3C-79 -10 -72 -12 -62 -12H62C72 -12 79 -10 79 -3V5H-79z";

/** What is behind whoever sits in it: the lid with two slots. */
export function ToasterBack({ make }: { make: 0 | 1 | 2 }) {
  const { top } = MAKES[make];
  return (
    <>
      <path d={make === 1 ? "M18 6L26 -13Q28 -17 34 -17H356Q362 -17 364 -13L372 6z" : make === 0 ? "M16 6C16 -10 26 -18 46 -18H344C364 -18 374 -10 374 6z" : "M17 6C17 -8 24 -16 40 -16L150 -17L176 -15.5L350 -17C366 -16 373 -8 373 6z"} fill={top} {...ink} />
      {SLOTS.map((x) => (
        <path key={x} d={OPENING} transform={`translate(${x} 0)`} fill="#2f2533" stroke={INK} strokeWidth="3.4" />
      ))}
    </>
  );
}

/** The wires inside, and what they do to the air above them. */
export const Glow = () => (
  <>
    <path d="M-72 -8C-66 -46 -50 -62 0 -62S66 -46 72 -8z" fill={CORAL} opacity="0.34" />
    <path d={OPENING} fill={CORAL} stroke={INK} strokeWidth="3.4" />
    <path d="M-66 -6.5h22m8 0h26m8 0h30m8 0h22" stroke="#ffd08a" strokeWidth="3" strokeLinecap="round" />
  </>
);

/** What is in front of them. `front` is how high it is. */
export function ToasterFront({ make, front, on }: { make: 0 | 1 | 2; front: number; on: (name: string) => (el: SVGElement | null) => void }) {
  const { base, low, trim } = MAKES[make];
  const foot = front - 5;
  const body =
    make === 1
      ? `M13 0H377L375 ${foot - 3}Q374 ${foot} 370 ${foot}H20Q16 ${foot} 15 ${foot - 3}z`
      : make === 0
        ? `M12 0H378C380 ${foot * 0.7} 374 ${foot} 356 ${foot}H34C16 ${foot} 10 ${foot * 0.7} 12 0z`
        : `M13 0H377L376 9L371 ${foot * 0.5}L375 ${foot * 0.76}C375 ${foot - 2} 370 ${foot} 362 ${foot}H28C18 ${foot} 14 ${foot - 4} 14 ${foot - 10}z`;
  return (
    <>
      <path d={`M42 ${foot - 1}h22l-3 ${6}h-16zM326 ${foot - 1}h22l-3 ${6}h-16z`} fill="#4a3d46" {...ink} strokeWidth={3.5} />
      <path d={body} fill={base} />
      <path d={`M15 ${foot * 0.7}H375L370 ${foot}H20z`} fill={low} />
      {make === 0 && <path d={`M26 8H364`} stroke={trim} strokeWidth="4" strokeLinecap="round" />}
      {make === 1 && <path d={`M24 ${foot * 0.7}H366M24 ${foot * 0.7 - 6}H366`} stroke={trim} strokeWidth="2.4" opacity="0.7" />}
      {make === 2 && <path d={`M52 9q14 9 30 2M300 ${foot * 0.66}q10 -7 22 -1M322 6l9 5`} stroke={trim} strokeWidth="3" fill="none" strokeLinecap="round" />}
      <path d={body} fill="none" {...ink} />
      {/* A dial that nobody dares to touch, and a lamp */}
      <circle cx={MIDDLE} cy={foot * 0.52} r={foot * 0.27} fill={PAPER} {...ink} strokeWidth={3.4} />
      <path d={`M${MIDDLE} ${foot * 0.52}l${[4, -4.5, 1][make]} ${[-5.5, -4, -6.5][make]}`} stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <circle cx={MIDDLE + 21} cy={foot * 0.52} r="4.6" fill="#5b3b3b" stroke={INK} strokeWidth="2.6" />
      <circle ref={on("lamp")} cx={MIDDLE + 21} cy={foot * 0.52} r="4.6" fill="#ffb02e" stroke={INK} strokeWidth="2.6" />
    </>
  );
}

/** On its side, where it can be seen from three stools away. */
export const Lever = ({ make }: { make: 0 | 1 | 2 }) => (
  <>
    <path d="M-10 0h10" stroke={INK} strokeWidth="7" />
    <path d="M-3 -7Q-3 -9 0 -9H8Q11 -9 11 -6V6Q11 9 8 9H0Q-3 9 -3 7z" fill={["#c25a45", "#5a4a44", "#c9853b"][make]} {...ink} strokeWidth={3.6} />
  </>
);

/** Night falls on one toaster: the same shape in dark blue, over it. */
export const Shade = ({ front }: { front: number }) => <path d={`M12 0H378C379 ${front * 0.7} 374 ${front - 4} 360 ${front - 4}H30C15 ${front - 4} 11 ${front * 0.7} 12 0z`} fill="#1d1a3a" opacity="0.42" />;

/* ------------------------------------------------------------------ */
/* Paper                                                               */
/* ------------------------------------------------------------------ */

/** A notice on hotel paper, somewhat in a hurry. Its words are the children. */
export function Notice({ y, h, z, className, children }: { y: number; h: number; z?: number; className?: string; children: ReactNode }) {
  const w = WIDE - 28;
  return (
    <div className={cx("toast-notice", className)} style={{ zIndex: z, left: u(14), top: u(y), width: u(w), height: u(h) }}>
      <svg className="toast-art" viewBox="0 0 16 16" aria-hidden>
        <path d={`M7 8L${w + 4} 6L${w + 3} ${h + 6}L4 ${h + 5}z`} fill="#3d312b" opacity="0.32" />
        <path d={`M2 3L${w * 0.4} 0L${w - 1} 2L${w} ${h * 0.6}L${w - 3} ${h - 1}L${w * 0.55} ${h}L1 ${h - 3}L0 ${h * 0.35}z`} fill={PAPER} {...ink} />
      </svg>
      {children}
    </div>
  );
}

/** Something to press: a thick bar of butter yellow. */
export function Key({ w, h }: { w: number; h: number }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <path d={`M5 13L${w - 4} 11L${w - 6} ${h - 4}Q${w - 7} ${h - 1} ${w - 11} ${h - 1}L10 ${h - 2}Q6 ${h - 2} 6 ${h - 6}z`} fill="#a86f12" {...ink} />
      <g className="toast-key">
        <path d={`M4 7Q4 3 8 3L${w - 9} 2Q${w - 4} 2 ${w - 4} 6L${w - 5} ${h - 14}Q${w - 5} ${h - 10} ${w - 10} ${h - 10}L9 ${h - 9}Q4 ${h - 9} 4 ${h - 13}z`} fill={GOLD} {...ink} />
        <path d={`M14 10L${w * 0.34} 9`} stroke="#fff1bd" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** My plate on the rail, and a card with my name in front of it. (0, 0) is the middle of the edge. */
export function Plate({ name, colour, small }: { name: string; colour: string; small: boolean }) {
  const size = Math.min(17, 96 / ems(name));
  const w = Math.max(64, ems(name) * size * 1.06 + 24);
  const top = small ? 14 : 17;
  return (
    <>
      <path d="M-70 4C-60 15 -34 17 0 17S60 15 70 4z" fill="#e9e3d2" {...ink} strokeWidth={3.8} />
      <path d="M-74 2C-40 8 40 8 74 2C60 -4 -60 -4 -74 2z" fill="#fbf7ea" {...ink} strokeWidth={3.8} />
      <path d={`M${-w / 2} ${top}L${w / 2} ${top - 1}L${w / 2 + 3} ${top + 21}L${-w / 2 - 3} ${top + 22}z`} fill={colour} {...ink} strokeWidth={3.6} />
      <text className="toast-type" y={top + 16.5} fontSize={size} textAnchor="middle" fill={INK}>
        {name}
      </text>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Flags                                                               */
/* ------------------------------------------------------------------ */

/** A paper flag on a toothpick: the number, and whose it is. (0, 0) is where the toothpick goes in; the number is a layer of its own. */
export function Flag({ name, colour, h }: { name: string; colour: string; h: number }) {
  const { w, size, strip } = flagOf(name, h);
  return (
    <>
      <path d="M0 4V-14" stroke={INK} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M0 4V-14" stroke="#e2b877" strokeWidth="2.4" strokeLinecap="round" />
      <path d={`M${-w / 2} ${-h + 2}L${w / 2 - 1} ${-h}L${w / 2 + 1} ${-7}L${-w / 2 + 1} ${-6}z`} fill={PAPER} />
      <path d={`M${-w / 2 + 1} ${-6 - strip}H${w / 2}L${w / 2 + 1} ${-7}L${-w / 2 + 1} ${-6}z`} fill={colour} />
      <path d={`M${-w / 2} ${-h + 2}L${w / 2 - 1} ${-h}L${w / 2 + 1} ${-7}L${-w / 2 + 1} ${-6}z`} fill="none" {...ink} strokeWidth={4.2} />
      <text className="toast-name" y={-6 - strip / 2 + size * 0.34} fontSize={size} textAnchor="middle" fill={INK}>
        {name}
      </text>
    </>
  );
}

/** How wide a flag has to be, and how large its number can get. */
export function flagOf(name: string, h: number): { w: number; size: number; strip: number; number: number; y: number } {
  const strip = 17;
  const size = Math.min(14, 78 / ems(name));
  const number = (h - strip - 7) * 1.26;
  return { w: Math.max(66, ems(name) * size * 1.04 + 14), size, strip, number, y: -7 - strip - (h - strip - 8) / 2 };
}

/* ------------------------------------------------------------------ */
/* Slices, racks and crowns                                            */
/* ------------------------------------------------------------------ */

const DONE = [
  { crust: "#c98f4d", crumb: "#fbe6b6" },
  { crust: "#b9742f", crumb: "#f2c67c" },
  { crust: "#94521f", crumb: "#d9944a" },
  { crust: "#5f2f17", crumb: "#a35a28" },
] as const;

/** How high a slice for this number is, as a share of the highest. */
export const highOf = (step: number): number => [0.55, 0.7, 0.85, 1][Math.min(TOP - BOTTOM, Math.max(0, step))];

/** A slice of toast on its lower edge, (0, 0) in the middle of that. `step` is how long it was in: 0 to 3. */
export function Slice({ w, h, step, lost, words }: { w: number; h: number; step: number; /** Nobody will ever know. */ lost?: boolean; /** Its number. */ words?: string }) {
  const { crust, crumb } = lost ? { crust: "#77737c", crumb: "#a7a2ab" } : DONE[Math.min(3, Math.max(0, step))];
  const r = w / 2;
  const dome = Math.min(h * 0.4, w * 0.5);
  const shape = (d: number) => `M${-r + d} ${-d * 0.4}V${-h + dome}C${-r - w * 0.1 + d} ${-h + dome * 0.5 + d * 0.4} ${-r * 0.8 + d * 0.3} ${-h + d} ${-r * 0.4} ${-h + d}H${r * 0.4}C${r * 0.8 - d * 0.3} ${-h + d} ${r + w * 0.1 - d} ${-h + dome * 0.5 + d * 0.4} ${r - d} ${-h + dome}V${-d * 0.4}z`;
  return (
    <>
      <path d={shape(0)} fill={crust} stroke={INK} strokeWidth={w > 20 ? 3.4 : 2.6} strokeLinejoin="round" />
      <path d={shape(Math.max(2.4, w * 0.15))} fill={crumb} />
      {words && (
        <text className="toast-type" y={-h * 0.36} fontSize={Math.min(w * 0.86, h * 0.62) / (words.length > 1 ? 1.5 : 1)} textAnchor="middle" fill={step >= 2 && !lost ? PAPER : INK}>
          {words}
        </text>
      )}
    </>
  );
}

/** What is left of one that got away. */
export const Crumbs = ({ w }: { w: number }) => (
  <g fill="#c98f4d" stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
    <path d={`M${-w * 0.3} 0l1.5 -5l5 -1l1 6z`} />
    <path d={`M${w * 0.12} 0l2 -3.5l4 1l-1 2.5z`} />
  </g>
);

/** The steel between and in front of the slices. (0, 0) is the left end of the plate they stand on. */
export function RackBack({ w, tall }: { w: number; tall: number }) {
  return <path d={`M8 0V${-tall * 0.62}Q8 ${-tall * 0.8} 18 ${-tall * 0.8}H${w - 18}Q${w - 8} ${-tall * 0.8} ${w - 8} ${-tall * 0.62}V0`} fill="none" stroke="#6e6a72" strokeWidth="3.6" />;
}
export function RackFront({ w, tall, base, name, label, me, colour }: { w: number; tall: number; base: number; name: string; /** So much room for the name to the left of it, or 0: it goes on the plate. */ label: number; /** This is my phone. */ me: boolean; colour: string }) {
  const size = Math.min(15.5, ((label || w) - (label ? 9 : 30)) / ems(name));
  const own = me ? colour : "#d9dcde";
  return (
    <>
      <path d={`M3 ${-tall * 0.2}H${w - 3}`} stroke={INK} strokeWidth={label ? 5 : 6} strokeLinecap="round" />
      <path d={`M3 ${-tall * 0.2}H${w - 3}`} stroke="#cfd3d6" strokeWidth={label ? 1.8 : 2.4} strokeLinecap="round" />
      {[3, w - 3].map((x) => (
        <g key={x}>
          <path d={`M${x} 2V${-tall * 0.42}`} stroke={INK} strokeWidth={label ? 6.5 : 7.5} strokeLinecap="round" />
          <path d={`M${x} 2V${-tall * 0.42}`} stroke="#cfd3d6" strokeWidth="3" strokeLinecap="round" />
          {!label && <circle cx={x} cy={-tall * 0.42 - 2} r="4.5" fill="#e3e6e8" {...ink} strokeWidth={3} />}
        </g>
      ))}
      <path d={label ? `M-3 -1H${w + 3}L${w} ${base - 1}H0z` : `M-5 0H${w + 5}L${w + 1} ${base - 3}H-1z`} fill={own} {...ink} strokeWidth={3.6} />
      {label > 0 && me && <path d={`M${-label - 3} ${-tall * 0.5 - 11}L-8 ${-tall * 0.5 - 12}L-7 ${-tall * 0.5 + 10}L${-label - 4} ${-tall * 0.5 + 11}z`} fill={own} {...ink} strokeWidth={3} />}
      <text className="toast-name" x={label ? -label / 2 - 5 : w / 2} y={label ? -tall * 0.5 + size * 0.34 : (base - 3) / 2 + size * 0.35} fontSize={size} textAnchor="middle" fill={INK}>
        {name}
      </text>
    </>
  );
}

/** It has been through a dishwasher or two. The middle of its lower edge is (0, 0). */
export const Crown = () => (
  <g transform="rotate(-6)">
    <path d="M-34 0L-41 -38L-20 -21L0 -47L20 -21L41 -38L34 0Q0 10 -34 0z" fill={GOLD} {...ink} strokeWidth={5} />
    <path d="M12 4L23 -19L20 -21L41 -38L34 0Q24 3 12 4z" fill="#c96f10" opacity="0.42" />
    <path d="M-34 0L-41 -38L-20 -21L0 -47L20 -21L41 -38L34 0Q0 10 -34 0z" fill="none" {...ink} strokeWidth={5} />
    {/* Jam */}
    <circle cx="-41" cy="-40" r="6.5" fill="#d6304f" {...ink} strokeWidth={4} />
    <circle cy="-49" r="7.5" fill="#d6304f" {...ink} strokeWidth={4} />
    <circle cx="41" cy="-40" r="6.5" fill="#d6304f" {...ink} strokeWidth={4} />
  </g>
);

/** The fold in the paper towards a neighbor: calm mode's way to say which way somebody went. Points to the right. */
export const Arrow = ({ colour }: { colour: string }) => <path d="M-46 -20H0V-38L38 0L0 38V20H-46z" fill={colour} {...ink} strokeWidth={5} />;
