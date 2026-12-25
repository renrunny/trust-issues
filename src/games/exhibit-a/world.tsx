"use client";

/** The smallest courtroom in the county, and everything that stands in it. */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place } from "@/party";
import type { View } from "./rules";
import { DOOR, LEVEL, momentOf, seatAt, standSpots, WINDOW } from "./stage";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const WOOD = { light: "#a06a3f", plain: "#8a5a35", dark: "#5e3a24" } as const;
const PAPER = "#fff1d6";
const CLOTH = "#cfc9c1";
const FOLD = "#a8a199";

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

const Walls = memo(function Walls() {
  return (
    <>
      <rect x="-700" y="-90" width="2600" height="430" fill="#24493f" />
      <rect x="-700" y="-14" width="2600" height="7" fill="#1c3a32" />
      {/* Panelling */}
      <rect x="-700" y={LEVEL.panel} width="2600" height={LEVEL.floor - LEVEL.panel} fill={WOOD.dark} />
      <rect x="-700" y={LEVEL.panel - 8} width="2600" height="11" fill="#74492d" />
      {Array.from({ length: 19 }, (_, i) => (
        <rect key={i} x={-690 + i * 136} y={LEVEL.panel + 18} width="116" height="70" rx="3" fill="#523120" />
      ))}
      {/* Floor */}
      <rect x="-700" y={LEVEL.floor} width="2600" height="110" fill="#452a1c" />
      <rect x="-700" y={LEVEL.floor} width="2600" height="6" fill="#361f14" />
      <path d="M-700 462H1900M-700 496H1900" stroke="#3b2317" strokeWidth="3" />
      {/* The rail of the jury box. The jury is the hub's row of players. */}
      <rect x="-700" y={LEVEL.rail} width="2600" height="500" fill="#2a1811" />
      <rect x="-700" y={LEVEL.rail - 6} width="2600" height="13" fill="#6b4329" />
      <rect x="-700" y={LEVEL.rail + 7} width="2600" height="5" fill="#1d100b" />
    </>
  );
});

/** Late afternoon, and later every round. At the end it is night. */
function Window({ late, night }: { late: number; night: boolean }) {
  const { x, y, w, h } = WINDOW;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={night ? "#18204a" : late > 0.4 ? "#f2a765" : "#ffd08a"} />
      {night ? (
        <>
          <path d={`M${x + 82} ${y + 42}a26 26 0 1 0 12 46a21 21 0 0 1 -12 -46z`} fill="#ffe9b0" />
          <g fill="#ffe9b0">
            <circle cx={x + 26} cy={y + 46} r="2.6" />
            <circle cx={x + 42} cy={y + 118} r="2.2" />
            <circle cx={x + 100} cy={y + 134} r="2.6" />
          </g>
        </>
      ) : (
        <circle cx={x + 62} cy={y + 128 + late * 74} r="33" fill={late > 0.4 ? "#ffd9a0" : "#fff0c4"} />
      )}
      <path d={`M${x} ${y + h}V${y + h - 42}q30 -26 62 -12t64 -10v64z`} fill={night ? "#0f1533" : "#5f8a5a"} />
    </g>
  );
}

function Frame() {
  const { x, y, w, h } = WINDOW;
  return (
    <g fill="none" stroke="#74492d">
      <path d={`M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.42}H${x + w}`} strokeWidth="7" />
      <rect x={x} y={y} width={w} height={h} strokeWidth="11" />
      <path d={`M${x - 14} ${y + h + 5}H${x + w + 14}`} strokeWidth="13" />
    </g>
  );
}

/** Dark but for a cone of light on the stand, and a second one on whoever has a question. */
function Spotlight({ on, asker }: { on: boolean; asker: number | null }) {
  const [one] = standSpots(1);
  return (
    <Paint style={{ opacity: on ? 1 : 0, transition: "opacity 0.5s" }}>
      <path fillRule="evenodd" fill="#0b1a16" opacity="0.5" d={`M-700 -90H1900V${LEVEL.rail - 6}H-700zM${one.x - 62} -90L${one.x - 176} ${LEVEL.rail - 6}H${one.x + 172}L${one.x + 58} -90z`} />
      <path d={`M${one.x - 62} -90L${one.x - 176} ${LEVEL.rail - 6}H${one.x + 172}L${one.x + 58} -90z`} fill="#fff1c9" opacity="0.13" />
      {asker !== null && <path d={`M${asker - 26} 330L${asker - 104} ${LEVEL.rail - 6}H${asker + 104}L${asker + 26} 330z`} fill="#fff1c9" opacity="0.22" />}
    </Paint>
  );
}

export function Court({ view, table }: TvProps<View>) {
  const at = momentOf(view);
  const night = at === "over";
  const late = view.rounds > 1 ? (view.round - 1) / (view.rounds - 1) : 0;
  const asker = at === "defend" ? view.objections.find((o) => o.sustained) : undefined;
  const seat = asker ? table.seats.findIndex((s) => s.id === asker.by) : -1;
  const { x, y, w, h } = WINDOW;
  return (
    <Place sky="#24493f" ground="#2a1811">
      <Paint>
        <Walls />
        <Window late={late} night={night} />
      </Paint>
      {!night && (
        <div className="exhibit-a-sky" style={{ left: `${x / 16}rem`, top: `${y / 16}rem`, width: `${w / 16}rem`, height: `${h / 16}rem` }}>
          <svg viewBox="0 0 90 30">
            <path d="M8 26h70q10 -2 6 -11t-16 -6q-6 -11 -19 -7t-15 9q-11 -5 -17 2t-9 13z" fill="#fff3da" opacity="0.8" />
          </svg>
        </div>
      )}
      <Paint>
        <Frame />
        {!night && <path d={`M${x} ${y + 96}L${x + w} ${y + 40}L${x - 118} ${LEVEL.rail - 6}H${x - 330}z`} fill="#ffd98a" opacity={0.13 - late * 0.04} />}
      </Paint>
      <Spotlight on={at === "look" || at === "stamp" || at === "defend"} asker={seat < 0 ? null : seatAt(seat, table.seats.length).x} />
    </Place>
  );
}

/** The only way in. It stands open for whoever is still running around. */
export function Door({ open }: { open: boolean }) {
  const { x, y, w, h } = DOOR;
  const l = x - w / 2;
  const t = y - h;
  return (
    <g>
      <rect x={l - 9} y={t - 10} width={w + 18} height={h + 10} fill="#74492d" />
      {open ? (
        <>
          <rect x={l} y={t} width={w} height={h} fill="#f4c878" />
          <rect x={l} y={y - 58} width={w} height="58" fill="#dba14f" />
          <path d={`M${l} ${t}L${l - 34} ${t - 24}V${y + 22}L${l} ${y}z`} fill="#6b4329" {...ink} strokeWidth={4} />
          <path d={`M${l} ${y}H${l + w}L${l + w + 66} ${LEVEL.rail - 6}H${l + 22}z`} fill="#ffd98a" opacity="0.2" />
        </>
      ) : (
        <>
          <rect x={l} y={t} width={w} height={h} fill="#6b4329" />
          <rect x={l + 16} y={t + 18} width={w - 32} height={h * 0.4} rx="3" fill="#5a3722" />
          <rect x={l + 16} y={t + h * 0.4 + 40} width={w - 32} height={h * 0.38} rx="3" fill="#5a3722" />
          <circle cx={l + w - 13} cy={y - h * 0.46} r="6" fill="#d9a441" />
        </>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The bench                                                           */
/* ------------------------------------------------------------------ */

/** What the judge hides behind. The middle of its top edge is (0, 0). */
export function BenchFront() {
  return (
    <g>
      <path d="M-112 8H112V206H-112z" fill={WOOD.plain} {...ink} />
      <rect x="-90" y="40" width="180" height="146" rx="4" fill="#74492d" stroke={WOOD.dark} strokeWidth="4" />
      <path d="M-122 0H122V22H-122z" fill={WOOD.light} {...ink} />
      <path d="M-120 206H120V222H-120z" fill={WOOD.dark} {...ink} />
      {/* The lamp */}
      <g transform="translate(-92 0)">
        <path d="M-18 0q0 -9 18 -9t18 9z" fill="#c9973f" {...ink} strokeWidth={4} />
        <path d="M0 -8V-46" {...ink} strokeWidth={10} />
        <path d="M0 -8V-46" stroke="#e2b659" strokeWidth="4" />
        <path d="M-36 -44q0 -28 36 -28t36 28z" fill="#a0d468" {...ink} />
        <path d="M-22 -50q3 -14 16 -15" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** The gavel in a hand at (0, 0), lying on its block. Turn it around the hand to swing it. */
export function Gavel() {
  return (
    <g>
      <path d="M4 0H64" {...ink} strokeWidth={17} />
      <path d="M4 0H64" stroke={WOOD.light} strokeWidth="8" strokeLinecap="round" />
      <rect x="58" y="-31" width="38" height="62" rx="7" fill={WOOD.light} {...ink} />
      <path d="M58 -15h38M58 15h38" {...ink} strokeWidth={4} />
      <path d="M67 -7v14" stroke="#fff" strokeOpacity="0.4" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

/** A size too small. `(0, 0)` is the top of the head. */
export function Wig({ askew = 0, ice = false }: { askew?: number; ice?: boolean }) {
  return (
    <g>
      <g transform={`rotate(${askew} 0 6)`}>
        <path d="M-30 14q-13 1 -13 12t13 11t11 -11zM30 14q13 1 13 12t-13 11t-11 -11z" fill="#e6e0d4" {...ink} strokeWidth={4} />
        <path d="M-32 20q-8 -34 32 -36t32 36q-14 -8 -32 -8t-32 8z" fill="#f6f2ea" {...ink} strokeWidth={4.5} />
        <path d="M-17 -3q8 -6 16 -1M4 -5q9 -3 15 4" fill="none" stroke="#b9b1a3" strokeWidth="4" strokeLinecap="round" />
      </g>
      {ice && (
        <g transform="rotate(9) translate(5 -13)">
          <path d="M-31 9q-6 -27 21 -29h20q28 2 21 29q-31 12 -62 0z" fill="#8fd6ff" {...ink} strokeWidth={4.5} />
          <rect x="-9" y="-32" width="18" height="13" rx="4" fill="#fff" {...ink} strokeWidth={4} />
          <path d="M-20 -3q3 -8 11 -8" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

/** Two white bands under the chin. Everybody looks tired in these. */
export function Bands() {
  return <path d="M-13 0h26l6 30h-14l-5 -20l-5 20h-14z" fill="#fff" {...ink} strokeWidth={4} />;
}

/** The judge's coat, over an arm. It has been a long day. */
export function Coat() {
  return (
    <g>
      <path d="M-30 -6q30 -14 60 0l6 74q-14 8 -24 2l-9 6l-10 -7q-14 6 -28 -3z" fill="#7a6a8e" {...ink} strokeWidth={4.5} />
      <path d="M-6 -8l-4 74M13 -8l3 74" stroke={INK} strokeOpacity="0.35" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Evidence                                                            */
/* ------------------------------------------------------------------ */

/** What people carry: a gray cloth with something under it. Nobody will ever know. */
const LUMPS = [
  // A tall one.
  { d: "M-32 0C-39 -24 -31 -64 -21 -89Q-13 -104 2 -103T23 -86C31 -60 38 -26 33 0q-9 6 -17 0t-17 0t-16 0t-15 0z", fold: "M-10 -88Q-18 -52 -17 -10M13 -86Q21 -50 16 -10" },
  // A flat one.
  { d: "M-62 0Q-64 -24 -48 -32Q-18 -41 26 -36T62 -20Q65 -10 62 0q-10 6 -20 0t-21 0t-21 0t-21 0t-20 0q-11 4 -21 0z", fold: "M-34 -31Q-39 -18 -38 -8M22 -33Q29 -20 26 -8" },
  // One with a handle.
  { d: "M-42 0Q-46 -36 -35 -50Q-22 -61 -7 -61Q-9 -88 12 -90T34 -64Q45 -50 42 0q-10 6 -21 0t-21 0t-21 0t-21 0zM4 -61q0 -15 8 -15t9 13q-8 -1 -17 2z", fold: "M-21 -48Q-29 -26 -25 -9M22 -48Q30 -28 26 -9" },
  // One that is far too big.
  { d: "M-76 0Q-83 -46 -66 -68Q-57 -92 -27 -88Q-8 -108 22 -97Q48 -99 58 -74Q80 -54 75 0q-12 6 -25 0t-25 0t-25 0t-25 0t-25 0t-26 0z", fold: "M-44 -78Q-57 -40 -50 -10M-3 -89Q-10 -42 -3 -10M42 -82Q56 -44 48 -10" },
  // Something pointed.
  { d: "M-46 0Q-44 -27 -24 -39Q-13 -56 0 -91Q14 -56 25 -39Q45 -27 46 0q-11 6 -23 0t-23 0t-23 0t-23 0z", fold: "M-9 -60Q-22 -30 -21 -9M10 -58Q25 -30 21 -9" },
  // Two of something.
  { d: "M-55 0Q-59 -51 -38 -59Q-18 -66 -9 -39Q0 -31 9 -47Q17 -78 38 -73T57 0q-12 6 -23 0t-23 0t-22 0t-22 0t-22 0z", fold: "M-35 -48Q-44 -26 -37 -9M33 -60Q42 -30 37 -9" },
] as const;

/** Somebody's exhibit, standing on (0, 0). Always the same shape for the same seat. */
export function Lump({ of }: { of: number }) {
  const { d, fold } = LUMPS[of % LUMPS.length];
  return (
    <g>
      <path d={d} fill={CLOTH} {...ink} />
      <path d={fold} fill="none" stroke={FOLD} strokeWidth="4.5" strokeLinecap="round" />
    </g>
  );
}

/** A folded card on a table or a lump. (0, 0) is the middle of its lower edge. */
export function LetterCard({ letter, late, big }: { letter: string; late?: boolean; big?: boolean }) {
  const w = big ? 62 : 27;
  const h = big ? 74 : 42;
  return (
    <g>
      <path d={`M${w} 0l${big ? 12 : 8} -5l-${big ? 5 : 3} -${h - 8}l-${big ? 12 : 8} 4z`} fill="#d8c49c" {...ink} strokeWidth={4} />
      <path d={`M-${w} 0L-${w - 4} -${h}H${w - 4}L${w} 0z`} fill={PAPER} {...ink} strokeWidth={4} />
      {big && (
        <text x="0" y={-h + 24} className="exhibit-a-print" fontSize="22.4" textLength="98" lengthAdjust="spacingAndGlyphs">
          EXHIBIT
        </text>
      )}
      <text x={late ? (big ? -26 : -9) : 0} y={big ? -9 : -8} className="exhibit-a-print" fontSize={big ? 46 : 38}>
        {letter}
      </text>
      {late && (
        <g transform={`translate(${big ? 24 : 16} ${big ? -18 : 6}) rotate(-12)`}>
          <text className="exhibit-a-print" fontSize="24" style={{ fill: "#7d766f" }} stroke={PAPER} strokeWidth="6" paintOrder="stroke">
            LATE
          </text>
        </g>
      )}
    </g>
  );
}

/** The half-gate of the stand. (0, 0) is on the floor. */
export function Gate({ w }: { w: number }) {
  const n = Math.round(w / 34);
  return (
    <g>
      <rect x={-w / 2} y="-78" width={w} height="70" fill={WOOD.plain} {...ink} />
      {Array.from({ length: n - 1 }, (_, i) => (
        <path key={i} d={`M${-w / 2 + ((i + 1) * w) / n} -70V-14`} stroke={WOOD.dark} strokeWidth="5" strokeLinecap="round" />
      ))}
      <rect x={-w / 2 - 9} y="-92" width={w + 18} height="17" rx="4" fill={WOOD.light} {...ink} />
      <path d={`M${-w / 2 + 6} -8v12M${w / 2 - 6} -8v12`} {...ink} strokeWidth={9} />
    </g>
  );
}

/** The evidence table. It is empty. It will stay empty. A narrow one has a name where the cloth would have its folds. (0, 0) is on the floor. */
export function EvidenceTable({ w }: { w: number }) {
  const n = Math.round(w / 26);
  const step = (w + 12) / n;
  return (
    <g>
      <path d={`M${-w / 2 - 6} -58H${w / 2 + 6}V-12${Array.from({ length: n }, () => `q${-step / 2} 13 ${-step} 0`).join("")}z`} fill="#7fb24f" {...ink} />
      {w > 120 && <path d={`M${-w / 2 + 14} -46V-16M${w / 2 - 16} -46V-16`} stroke="#4f7d34" strokeWidth="5" strokeLinecap="round" />}
      <path d={`M${-w / 2 - 12} -58H${w / 2 + 12}`} {...ink} strokeWidth={11} />
      <path d={`M${-w / 2 - 12} -58H${w / 2 + 12}`} stroke="#a0d468" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

/** What the six orders are pinned to. */
export function BoardFrame() {
  return (
    <g>
      <rect x="601" y="0" width="622" height="440" rx="9" fill={WOOD.dark} {...ink} />
      <rect x="609" y="8" width="606" height="424" rx="4" fill="#3c2416" />
    </g>
  );
}

/** The size of a fridge. (0, 0) is the middle of the rubber. */
export function GiantStamp() {
  return (
    <g>
      <rect x="-150" y="-6" width="300" height="34" rx="5" fill="#d8344f" {...ink} strokeWidth={6} />
      <path d="M-160 -74q0 -18 18 -18H142q18 0 18 18V-4H-160z" fill={WOOD.plain} {...ink} strokeWidth={6} />
      <path d="M-138 -72H92" stroke="#fff" strokeOpacity="0.3" strokeWidth="9" strokeLinecap="round" />
      <path d="M-34 -92q16 -60 -10 -118H44q-26 58 -10 118z" fill={WOOD.light} {...ink} strokeWidth={6} />
      <path d="M-78 -256q0 -66 78 -66t78 66t-78 62t-78 -62z" fill={WOOD.light} {...ink} strokeWidth={6} />
      <path d="M-50 -270q10 -30 42 -32" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="11" strokeLinecap="round" />
    </g>
  );
}

/** A glass case for something that has earned it. (0, 0) is the middle of its lower edge. */
export function GlassCase() {
  return (
    <g>
      <rect x="-64" y="-122" width="128" height="118" rx="7" fill="#cfeef2" fillOpacity="0.28" {...ink} />
      <path d="M-48 -102l22 -10M-48 -80l42 -24" stroke="#fff" strokeOpacity="0.75" strokeWidth="5" strokeLinecap="round" />
      <rect x="-74" y="-10" width="148" height="20" rx="4" fill={WOOD.light} {...ink} />
    </g>
  );
}

/** The clock's face, 122 units from the middle to the edge. `left` seconds are painted green, a minute goes all the way round. */
export function ClockFace({ left }: { left: number }) {
  const r = 46;
  const around = 2 * Math.PI * r;
  return (
    <g>
      <circle r="118" fill={WOOD.light} {...ink} strokeWidth={8} />
      <circle r="99" fill={PAPER} {...ink} strokeWidth={5} />
      {left > 0 && <circle r={r} fill="none" stroke="#a0d468" strokeWidth={r * 2 - 4} strokeDasharray={`${(around * Math.min(60, left)) / 60} ${around}`} transform="rotate(-90)" />}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={i % 3 ? "M0 -89V-80" : "M0 -89V-70"} transform={`rotate(${i * 30})`} {...ink} strokeWidth={i % 3 ? 5 : 8} />
      ))}
    </g>
  );
}

export function ClockHand() {
  return (
    <g>
      <path d="M0 20V-70" {...ink} strokeWidth={10} />
      <circle r="10" fill={INK} />
    </g>
  );
}
