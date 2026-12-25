/**
 * Where Euchre is played: a family basement in the Midwest, late on a
 * December evening, with the good lamp on over the card table.
 *
 * Everything is drawn in code, with no hooks and no state, in the same thick
 * ink outlines as the cast. The room itself stays dark and quiet, because it
 * hangs behind cards that have to be read from the couch.
 */

import type { CSSProperties } from "react";
import { CardBack, CardFace, SUIT_COLOURS } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { Suit } from "./cards";
import "./room.css";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const PAPER = "#fffdf6";

/** The suit signs of the pack (see CardFace.tsx), about 100 units across and centred on nothing. */
const SIGNS: Record<Suit, string> = {
  H: "M0 44C-15 29-47 9-47-17-47-34-34-45-21-45-11-45-3-39 0-30 3-39 11-45 21-45 34-45 47-34 47-17 47 9 15 29 0 44Z",
  D: "M0-49C9-31 23-13 40 0 23 13 9 31 0 49-9 31-23 13-40 0-23-13-9-31 0-49Z",
  S: "M0-48C14-31 46-10 46 14 46 29 35 38 23 38 15 38 8 34 5 27 6 37 10 44 18 49H-18C-10 44-6 37-5 27-8 34-15 38-23 38-35 38-46 29-46 14-46-10-14-31 0-48Z",
  C: "M0-47A22 22 0 0 1 17-11 23 23 0 1 1 5 21C6 34 10 43 18 49H-18C-10 43-6 34-5 21A23 23 0 1 1-17-11 22 22 0 0 1 0-47Z",
};

const colourOf = (suit: Suit) => SUIT_COLOURS[suit === "H" || suit === "D" ? "red" : "black"];

/* ------------------------------------------------------------------ */
/* The room                                                            */
/* ------------------------------------------------------------------ */

/** Sheet panelling, the kind with uneven grooves so that it passes for planks. */
const BOARDS = [0, 96, 164, 282, 350, 470, 566, 634, 752, 820, 940, 1036, 1104, 1222, 1290, 1410, 1506, 1600];

function Panelling() {
  return (
    <>
      {BOARDS.slice(0, -1).map((x, i) => (
        <rect key={x} className="board" x={x} y="-10" width={BOARDS[i + 1] - x} height="672" opacity={[0.07, 0.02, 0.05, 0.03][i % 4]} />
      ))}
      <path className="groove" d={BOARDS.map((x) => `M${x} -10v672`).join("")} />
      <path
        className="grain"
        d="M60 -10c-14 130 16 250 0 380s8 200 0 292M130 230c-22 40-22 90 0 130 20-40 20-90 0-130zM130 262c-8 22-8 44 0 66 8-22 8-44 0-66zM130 -10c10 80-8 150-2 214M128 392c10 90-8 180 2 270M430 420c-10 80 12 160 2 242M600 200c14 110-10 210 2 320M1070 260c-12 120 14 260 0 400M1356 -10c-10 90 12 170 2 250M1356 330c-20 34-20 76 0 110 18-34 18-76 0-110zM1356 470c8 60-8 130 0 190M1460 -10c10 90-10 180 0 260M1556 -10c-12 200 14 440 0 672"
      />
    </>
  );
}

/** C9 bulbs, one string, never quite straight. */
const BULBS: [number, number][] = [
  [48, 34], [136, 54], [226, 62], [316, 52], [404, 28], [492, 46], [580, 58], [1022, 58], [1110, 46], [1198, 28], [1286, 52], [1376, 62], [1466, 54], [1554, 34],
];
const GLASS = ["#a53a4c", "#a87a34", "#3b7a5e", "#48619c"];

const BULB = "M-9 6C-15 20-8 34 0 42 8 34 15 20 9 6Z";
/** Light round a bulb, with the bulb cut out so that its ink stays black. */
const HALO = "M-34 22a34 34 0 1 1 68 0a34 34 0 1 1-68 0ZM-11-11H11V6C17 20 10 36 0 45-10 36-17 20-11 6Z";

/** The string as it hangs, every bulb down at its dimmest. */
function StringOfLights() {
  return (
    <>
      <path className="b1" fill="none" d="M-10 8C80 74 320 90 440 12 540 72 660 84 800 24 940 84 1060 72 1160 12 1280 90 1520 74 1610 8" />
      {BULBS.map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d={BULB} fill="#0c0614" />
          <path d={BULB} fill={GLASS[i % 4]} opacity="0.5" stroke="none" />
          <path className="b1" fill="none" style={{ strokeWidth: 5 }} d={BULB} />
          <rect className="b2" x="-8" y="-8" width="16" height="14" rx="3" style={{ strokeWidth: 5 }} />
        </g>
      ))}
    </>
  );
}

/**
 * Every other bulb, lit. Each half of the string is a picture of its own laid
 * over the room, so that breathing only means fading a finished layer: a TV
 * stick could not repaint the whole basement sixty times a second.
 */
function Glow({ late }: { late?: boolean }) {
  return (
    <svg className={late ? "basement-art basement-glow basement-glow-late" : "basement-art basement-glow"} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice">
      {BULBS.map(([x, y], i) =>
        (i % 2 === 1) === !!late ? (
          <g key={x} transform={`translate(${x} ${y})`} fill={GLASS[i % 4]}>
            <path d={HALO} fillRule="evenodd" opacity="0.18" />
            <path d={BULB} transform="translate(0 5) scale(0.78)" />
          </g>
        ) : null,
      )}
    </svg>
  );
}

const FLAKES: [number, number, number][] = [
  [20, 14, 3.5], [66, 70, 5], [104, 30, 3], [140, 98, 4.5], [178, 48, 3.5], [214, 88, 3], [246, 20, 4.5], [272, 62, 3.5],
];

/** One screenful of flakes and the same again above it, so that the loop has no seam. */
function Flakes({ far }: { far?: boolean }) {
  return (
    <g className={far ? "basement-snow basement-snow-far" : "basement-snow"}>
      {[-120, 0].map((dy) =>
        FLAKES.map(([x, y, r]) => <circle key={`${dy}${x}`} className="snow" cx={far ? 290 - x : x} cy={y + dy} r={far ? r * 0.6 : r} opacity={far ? 0.6 : 1} />),
      )}
    </g>
  );
}

/** A basement window is level with the lawn, so whoever stands on the lawn is level with you. */
function HighWindow() {
  return (
    <g transform="translate(92 120)">
      <rect className="b2" x="-16" y="-14" width="322" height="152" rx="8" />
      <svg width="290" height="120" viewBox="0 0 290 120">
        <rect className="night" width="290" height="120" />
        <Flakes far />
        {/* The snowman, leaning in for a look at somebody's hand. */}
        <g transform="translate(208 72) rotate(-9) scale(0.88)">
          <circle className="snow" r="46" />
          <circle cx="-16" cy="-12" r="5.5" fill="#15122e" />
          <circle cx="16" cy="-12" r="5.5" fill="#15122e" />
          <path d="M4-6-40 8 4 7Z" fill="#94583c" />
          <path d="M-30-40h60M-20-42v-34h40v34" fill="#15122e" stroke="#15122e" strokeWidth="9" strokeLinecap="round" />
        </g>
        <path className="snow-line" d="M-5 125V96c30-14 62-8 96 2s70 8 100-2 70-14 105 0v30z" />
        <Flakes />
      </svg>
      <rect className="b1" fill="none" width="290" height="120" />
      <path className="b2" d="M138-3h14v126h-14z" />
      <path className="b3" d="M-28 138h346v16H-28z" />
    </g>
  );
}

/** Ten past ten, as in every picture of a clock. */
function CuckooClock() {
  return (
    <g transform="translate(494 138)">
      <path className="b1" fill="none" d="M-16 116v90M16 116v52M0 116v70" style={{ strokeWidth: 4 }} />
      <path className="b2" d="M-24 206h16l-3 34h-10zM8 168h16l-3 34H11z" style={{ strokeWidth: 5 }} />
      <circle className="b3" cy="192" r="12" style={{ strokeWidth: 5 }} />
      <path className="b1" d="M-44 24h88v94h-88z" />
      <path className="b3" d="M0-34 66 26 54 40 0-8-54 40-66 26Z" />
      <path className="b0" d="M-12 30a12 12 0 0 1 24 0v12h-24z" style={{ strokeWidth: 5 }} />
      {/* The bird has been late since the move. */}
      <circle className="b3" cy="36" r="7" style={{ strokeWidth: 4 }} />
      <circle className="b3" cy="80" r="26" />
      <path className="b1" fill="none" d="M0 80-11 70M0 80 13 68" style={{ strokeWidth: 5 }} />
    </g>
  );
}

/** Caught in 1987 and longer every year. The hat comes out in December. */
function Fish() {
  return (
    <g transform="translate(1200 190)">
      <path className="b1" d="M-132 0c0-46 40-66 132-66S132-46 132 0 92 66 0 66-132 46-132 0z" />
      <path className="b3" d="M66-4c18-22 36-34 50-34-8 20-8 48 2 72-18 0-36-12-52-28z" />
      <path className="b2" d="M-34-34C-20-62 24-60 40-30ZM-4 34c4 20 20 26 32 22L30 26z" />
      <path className="b3" d="M-104-14C-70-44-20-46 24-34 46-28 62-14 78-2 60 14 40 28 16 34-26 42-70 38-96 22L-78 6Z" />
      <path className="b1" fill="none" d="M-46-34c12 20 12 44-2 68M-20 0h70M-12 14h48" style={{ strokeWidth: 5 }} />
      <circle className="b0" cx="-68" cy="-6" r="5.5" style={{ strokeWidth: 4 }} />
      <path d="M-74-38C-70-72-46-94-10-94-20-82-18-66-18-50Z" fill="#6b2f42" stroke="#0c0614" strokeWidth="6" strokeLinejoin="round" />
      <path className="b3" d="M-82-32-16-54-12-40-78-18Z" />
      <circle className="b3" cx="-6" cy="-92" r="10" />
    </g>
  );
}

function Bowler({ x, tall }: { x: number; tall: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path className="b2" d="M-28 0v-20h56V0z" />
      <path className="b3" d={`M-11-20v-${tall}h22v${tall}z`} />
      <path className="b2" d={`M-20-${tall + 20}h40v-12h-40z`} />
      {/* Mid-delivery: one arm back, one knee down. */}
      <g transform={`translate(0 -${tall + 32})`}>
        <path className="b1" fill="none" d="M-14-2-2-18 4-40M4-40-20-32M4-38 22-24M-2-18 16-14 18-2" style={{ strokeWidth: 17 }} />
        <path className="b3" fill="none" d="M-14-2-2-18 4-40M4-40-20-32M4-38 22-24M-2-18 16-14 18-2" style={{ strokeWidth: 7 }} />
        <circle className="b3" cx="8" cy="-54" r="10" style={{ strokeWidth: 5 }} />
        <circle className="b2" cx="26" cy="-20" r="10" style={{ strokeWidth: 5 }} />
      </g>
    </g>
  );
}

function TrophyShelf() {
  return (
    <g transform="translate(0 440)">
      <path className="b1" d="M70 10l0 34 30-34zM290 10v34l-30-34z" />
      <Bowler x={84} tall={44} />
      <Bowler x={164} tall={16} />
      {/* The pin from the perfect game, or so it is said. */}
      <path className="b3" d="M226 0c-14-24-10-44-2-62 4-10-4-20-2-30 2-14 24-14 26 0 2 10-6 20-2 30 8 18 12 38-2 62z" />
      <path className="b1" fill="none" d="M224-68h22" />
      <circle className="b2" cx="290" cy="-24" r="25" />
      <path className="b1" fill="none" d="M282-34h.1M294-36h.1M288-24h.1" style={{ strokeWidth: 8 }} />
      <path className="b2" d="M36 0h296v14H36z" />
    </g>
  );
}

/** The old set still works if you hit it, and it is just the right height for a tree. */
function ConsoleSet() {
  return (
    <g>
      <path className="b1" d="M58 700l-8 34M270 700l8 34" fill="none" style={{ strokeWidth: 14 }} />
      <path className="b2" d="M24 566h280v136H24z" />
      <path className="b0" d="M46 594c0-8 4-12 12-12h122c8 0 12 4 12 12v78c0 8-4 12-12 12H58c-8 0-12-4-12-12z" />
      <path className="b3" fill="none" d="M64 602c6-6 16-6 26-6" />
      <circle className="b3" cx="248" cy="604" r="17" />
      <path className="b1" fill="none" d="M222 644h52M222 660h52M222 676h52" />
      <g transform="translate(112 566)">
        <path className="b1" d="M-12-20h24V0h-24z" />
        <path className="b2" d="M0-96 24-62H14L36-36H24L46-12H-46L-24-36H-36L-14-62H-24Z" />
        <g style={{ stroke: "none" }}>
          <circle cx="-16" cy="-24" r="5" fill="#a53a4c" />
          <circle cx="16" cy="-22" r="5" fill="#a87a34" />
          <circle cx="2" cy="-44" r="5" fill="#48619c" />
          <circle cx="0" cy="-98" r="8" fill="#a87a34" />
        </g>
      </g>
    </g>
  );
}

/** The second fridge, for the drinks, with the slow cooker on top. */
function BasementFridge() {
  return (
    <g>
      <path className="b1" fill="none" d="M1398 720v18M1550 720v18" style={{ strokeWidth: 16 }} />
      <path className="b2" d="M1370 724V356c0-28 18-44 44-44h120c26 0 44 16 44 44v368z" />
      <path className="b1" fill="none" d="M1370 454h208" />
      <path className="b3" d="M1388 390h14v44h-14zM1388 476h14v72h-14z" style={{ strokeWidth: 5 }} />
      {/* Somebody's drawing of a house, held up by a magnet since they were four. */}
      <g transform="rotate(4 1490 540)">
        <path className="b3" d="M1448 500h84v74h-84z" style={{ strokeWidth: 5 }} />
        <path className="b1" fill="none" d="M1468 558v-22l20-16 20 16v22zM1518 514h.1" style={{ strokeWidth: 5 }} />
        <circle cx="1490" cy="502" r="8" fill="#a53a4c" stroke="#0c0614" strokeWidth="5" />
      </g>
      <circle cx="1540" cy="482" r="7" fill="#a87a34" stroke="#0c0614" strokeWidth="5" />
      <path className="b1" d="M1424 256h100l-8 56h-84z" />
      <path className="b3" d="M1416 256c4-26 28-34 58-34s54 8 58 34z" />
      <path className="b2" d="M1464 222v-12h20v12z" />
      <circle className="b3" cx="1474" cy="288" r="9" style={{ strokeWidth: 5 }} />
    </g>
  );
}

function Floor() {
  return (
    <>
      <path className="b0" d="M-10 734h1620v180H-10z" />
      {/* A braided rug, going round and round like the stories. */}
      <ellipse className="b1" cx="800" cy="850" rx="690" ry="104" />
      <ellipse className="b2" cx="800" cy="850" rx="620" ry="86" />
      <ellipse className="b1" cx="800" cy="850" rx="548" ry="68" />
      <path className="b2" d="M-10 662h1620v26H-10z" />
      <path className="b1" d="M-10 688h1620v46H-10z" />
    </>
  );
}

/** Made once: nothing in it changes, however often the table does. On an odd-shaped screen the floor is cut off before the lights are. */
const SCENE = (
  <>
    <svg className="basement-art" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice">
      <Panelling />
      <Floor />
      <HighWindow />
      <CuckooClock />
      <Fish />
      <TrophyShelf />
      <ConsoleSet />
      <BasementFridge />
      <StringOfLights />
    </svg>
    <Glow />
    <Glow late />
  </>
);

/** Behind everything on the TV. `calm` stops what moves and dims the rest, for screens with a lot to read. */
export function Room({ calm }: { calm?: boolean }) {
  return (
    <div className={calm ? "basement basement-calm" : "basement"} aria-hidden>
      {SCENE}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lamp and the table                                              */
/* ------------------------------------------------------------------ */

const LEAD = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const COLUMNS = 9;
/** Rows of glass, from the cap (0) down to the rim (1). */
const ROWS = [0, 0.36, 0.68, 1];
/** Lit from the inside, so the glass is palest in the middle. */
const AMBER = ["#ffe79c", "#ffd45f", "#ffbf47", "#f3a035", "#d77f2a"];
const RUBY = ["#ff5f74", "#ff5470", "#e04560", "#c23851", "#a02d46"];
const JADE = ["#4fd3a6", "#35bd92", "#27a37e", "#1c876a", "#156b57"];

/**
 * A point on the dome: `u` runs round the front from -1 to 1, `v` from the cap
 * to the rim. The lamp hangs above eye level, so every ring bows upwards.
 */
function onDome(u: number, v: number): [number, number] {
  const turn = u * 1.15;
  return [210 + ((40 + 148 * Math.sin((v * Math.PI) / 2) ** 0.92) * Math.sin(turn)) / Math.sin(1.15), 28 + 84 * v - (2 + 9 * v) * Math.cos(turn)];
}

/** From one point on the dome to another, bent to follow it. */
function bend(from: [number, number], to: [number, number]): string {
  const a = onDome(...from);
  const b = onDome(...to);
  const middle = onDome((from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
  const [cx, cy] = [0, 1].map((i) => (2 * middle[i] - (a[i] + b[i]) / 2).toFixed(1));
  return `Q${cx} ${cy} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
}

const at = (u: number, v: number) => onDome(u, v).map((n) => n.toFixed(1)).join(" ");
const column = (i: number) => (i / COLUMNS) * 2 - 1;

/** The rounded foot of a pane, right to left. A straight rim with a beam under it looks like a visit from space. */
function scallop(l: number, r: number): string {
  const [lx, ly] = onDome(l, 1);
  const [rx, ry] = onDome(r, 1);
  return `Q${rx.toFixed(1)} ${(ry + 17).toFixed(1)} ${((lx + rx) / 2).toFixed(1)} ${((ly + ry) / 2 + 17).toFixed(1)}T${at(l, 1)}`;
}

function pane(i: number, row: number): string {
  const [l, r, top, bottom] = [column(i), column(i + 1), ROWS[row], ROWS[row + 1]];
  const foot = bottom === 1 ? scallop(l, r) : bend([r, bottom], [l, bottom]);
  return `M${at(l, top)}${bend([l, top], [r, top])}${bend([r, top], [r, bottom])}${foot}${bend([l, bottom], [l, top])}Z`;
}

/** The lamp itself, in a box of 420 by 150. Its chains run on up through the ceiling. */
function Shade() {
  return (
    <g>
      <path d="M164-60 190 14M256-60 230 14" fill="none" {...line} strokeWidth={9} />
      <path d="M164-60 190 14M256-60 230 14" fill="none" stroke="#c98b2e" strokeWidth="3" strokeDasharray="7 5" />
      <ellipse cx="210" cy="117" rx="181" ry="16" fill="#ffe9a3" {...line} strokeWidth={6} />
      <ellipse cx="210" cy="124" rx="96" ry="6.5" fill="#fffbe6" />
      <path d="M264 118v24" fill="none" {...line} strokeWidth={6} />
      <path d="M264 118v22" fill="none" stroke="#ffd45f" strokeWidth="2.5" strokeDasharray="3 3" />
      <circle cx="264" cy="144" r="5.5" fill="#ff5470" {...LEAD} />
      {ROWS.slice(0, -1).map((_, row) =>
        Array.from({ length: COLUMNS }, (__, i) => {
          const away = Math.abs(i - (COLUMNS - 1) / 2);
          const glass = row === 2 ? (i % 2 ? JADE : RUBY)[away] : AMBER[Math.min(4, row === 0 ? away + 1 : away)];
          return <path key={`${row}${i}`} d={pane(i, row)} fill={glass} {...LEAD} />;
        }),
      )}
      <path d="M166 27c0-12 10-19 24-19h40c14 0 24 7 24 19-26-4-62-4-88 0z" fill="#c98b2e" {...line} strokeWidth={6} />
    </g>
  );
}

/**
 * The good lamp: leaded glass, a present from somebody's bar. Fills the width
 * of its box. The light lies at z-index 0 and the shade at 2, so cards at 1
 * are lit and still pass under the shade. That only works while the box around
 * the lamp has no transform or z-index of its own, so centre it with margins.
 */
export function Lamp({ className }: { className?: string }) {
  return (
    <div className={className ? `lamp ${className}` : "lamp"} aria-hidden>
      <div className="lamp-light" />
      <svg className="lamp-shade" viewBox="0 0 420 150">
        <Shade />
      </svg>
    </div>
  );
}

/** The card table from above. Fills its box, and doesn't mind being pulled a little wider or taller. */
export function TableTop({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 620" preserveAspectRatio="none" width="100%" height="100%" aria-hidden className={className} overflow="visible">
      <defs>
        <radialGradient id="euchre-felt" cx="0.5" cy="0.36" r="0.72">
          <stop offset="0" stopColor="#1f7a6b" />
          <stop offset="0.5" stopColor="#155a55" />
          <stop offset="1" stopColor="#0c393f" />
        </radialGradient>
        <radialGradient id="euchre-worn">
          <stop offset="0" stopColor="#c9ffe9" stopOpacity="0.09" />
          <stop offset="1" stopColor="#c9ffe9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="6" y="24" width="988" height="594" rx="92" fill="#0c0614" opacity="0.5" />
      <rect x="6" y="6" width="988" height="594" rx="88" fill="#7a4524" stroke={INK} strokeWidth="9" />
      <rect x="16" y="15" width="968" height="574" rx="78" fill="none" stroke="#b9713a" strokeWidth="7" />
      {/* Mitred corners, and the grain running along each side. */}
      <path d="M34 34 74 70M966 34 926 70M34 572 74 536M966 572 926 536" {...line} strokeWidth={5} />
      <path d="M180 32h220M470 36h260M150 578h300M560 574h230M32 170v150M968 260v170" fill="none" stroke="#5a2f1a" strokeWidth="4" strokeLinecap="round" />
      <rect x="50" y="48" width="900" height="510" rx="56" fill="url(#euchre-felt)" stroke={INK} strokeWidth="8" />
      {/* Where four pairs of elbows have been leaning since the seventies. */}
      <g fill="url(#euchre-worn)">
        <ellipse cx="500" cy="500" rx="210" ry="58" />
        <ellipse cx="500" cy="106" rx="200" ry="54" />
        <ellipse cx="118" cy="304" rx="62" ry="150" />
        <ellipse cx="882" cy="304" rx="62" ry="150" />
      </g>
      <rect x="72" y="69" width="856" height="468" rx="38" fill="none" stroke="#7fe0c2" strokeOpacity="0.42" strokeWidth="3.5" strokeDasharray="15 10" strokeLinecap="round" />
      {/* Mended. Nobody talks about the fondue. */}
      <g transform="rotate(-8 150 466)">
        <rect x="124" y="444" width="52" height="46" rx="7" fill="#185f59" />
        <rect x="124" y="444" width="52" height="46" rx="7" fill="none" stroke="#7fe0c2" strokeOpacity="0.4" strokeWidth="3.5" strokeDasharray="7 7" strokeLinecap="round" />
      </g>
      {/* A mug stood here once, and nobody has ever owned up. */}
      <path d="M806 470a34 34 0 1 1 26 12" fill="none" stroke="#062a2e" strokeOpacity="0.45" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Keeping score with two fives                                        */
/* ------------------------------------------------------------------ */

const PIPS_AT = [
  [62, 86],
  [146, 86],
  [104, 157],
  [62, 228],
  [146, 228],
];

/** A five as it really is, unlike the big-index cards of the pack: here the pips have to be counted. */
function Five({ suit }: { suit: Suit }) {
  const colour = colourOf(suit);
  return (
    <svg viewBox="0 0 200 280" style={{ display: "block", width: "1em", height: "1.4em", overflow: "visible" }}>
      <rect x="2.5" y="2.5" width="195" height="275" rx="20" fill={PAPER} stroke={INK} strokeWidth="6" />
      <text x="28" y="50" textAnchor="middle" fontSize="48" fontWeight="800" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill={colour}>
        5
      </text>
      {PIPS_AT.map(([x, y]) => (
        <path key={`${x} ${y}`} d={SIGNS[suit]} fill={colour} transform={`translate(${x} ${y}) scale(0.58)`} />
      ))}
    </svg>
  );
}

/** Where a card lies: its middle, measured from the middle of the counter, in 200ths of a card's width. */
type Spot = readonly [x: number, y: number, turn: number];

/**
 * Bottom card, then the card on top of it, for nought to five pips showing.
 * The edge of the top card always runs through the gap between two pips, so
 * that none is ever half covered: one and four need it slanted.
 */
const LAID: readonly (readonly [under: Spot, over: Spot])[] = [
  [[-9, 5, -7], [8, -4, 4]],
  [[-43, 33, 0], [0, -2, -32]],
  [[-30, 5, 0], [-10, -43, -88]],
  [[-30, 39, 0], [-10, -79, -92]],
  [[89, 39, 0], [-30, -7, 32]],
  [[106, 0, 3], [-106, 0, -4]],
];

function lie([x, y, turn]: Spot, z: number): CSSProperties {
  return { zIndex: z, transform: `translate(${(x * 0.009).toFixed(3)}em, ${(y * 0.009).toFixed(3)}em) rotate(${turn}deg)` };
}

/**
 * The score, kept the way it is kept at a real table: with the two fives
 * nobody plays with. 4em wide and 3.4em tall. Past five points the first card
 * is complete and lies on top, and the second one starts to come out.
 */
export function Fives({ points, target, tone }: { points: number; target: number; tone: "a" | "b" }) {
  const shown = Math.max(0, Math.min(10, Math.floor(points)));
  const second = shown > 5;
  const [under, over] = LAID[second ? shown - 5 : shown];
  const [one, two]: [Suit, Suit] = tone === "a" ? ["H", "D"] : ["S", "C"];
  return (
    <span className="fives" role="img" aria-label={`${points} of ${target} points`}>
      <span className="fives-card" style={second ? lie(over, 1) : lie(under, 0)}>
        {shown === 0 ? <CardBack /> : <Five suit={one} />}
      </span>
      <span className="fives-card" style={second ? lie(under, 0) : lie(over, 1)}>
        {second ? <Five suit={two} /> : <CardBack />}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Small things that lie on the table                                  */
/* ------------------------------------------------------------------ */

const inline = { display: "inline-block", width: "1em", height: "1em", flex: "none", overflow: "visible" } as const;

/** The puck in front of whoever deals. Just the letter, because the whole word can't be read from a couch. */
export function DealerButton() {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label="Dealer" style={inline}>
      <ellipse cx="50" cy="55" rx="45" ry="43" fill="#a87a00" stroke={INK} strokeWidth="6" />
      <circle cx="50" cy="47" r="44" fill="#ffcc3d" stroke={INK} strokeWidth="6" />
      <circle cx="50" cy="47" r="33" fill={PAPER} stroke={INK} strokeWidth="4.5" />
      <text x="51" y="66" textAnchor="middle" fontSize="54" fontWeight="800" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill={INK}>
        D
      </text>
    </svg>
  );
}

/** The corners are bitten out, as on every plaque that was ever handed over at a banquet. */
const PLAQUE = "M18 3H82A15 15 0 0 0 97 18V77A15 15 0 0 0 82 92H18A15 15 0 0 0 3 77V18A15 15 0 0 0 18 3Z";

/** What's trump, on a bit of wood. 1em square. */
export function TrumpPlaque({ suit }: { suit: Suit }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={`Trump is ${{ C: "clubs", D: "diamonds", S: "spades", H: "hearts" }[suit]}`} style={inline}>
      <path d={PLAQUE} transform="translate(0 6)" fill="#5a2f1a" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d={PLAQUE} fill="#b06a34" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M22 9h34M66 9h8M8 28v30M92 40v30M30 86h40" fill="none" stroke="#dc9a58" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="50" cy="47.5" r="37.5" fill={PAPER} stroke={INK} strokeWidth="4.5" />
      <path d={SIGNS[suit]} fill={colourOf(suit)} transform={`translate(50 ${suit === "H" ? 49.5 : 47.5}) scale(0.58)`} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The box on the shelf                                                */
/* ------------------------------------------------------------------ */

/** A member of the cast without arms, so that the hands can be put on the cards. */
function Sitter({ index, mood, x, y, size, tilt }: { index: number; mood: Mood; x: number; y: number; size: number; tilt: number }) {
  const m = memberOf(index);
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${size}) translate(-100 -120)`}>
      {m.body}
      <FaceArt member={m} mood={mood} lively={false} />
      {m.over}
    </g>
  );
}

/** The rest of the hand. The jack that matters goes in front of it. */
const FAN = ["AS", "9H", "TC", "KD"];

/** The picture on the tile: two partners who are certainly not signalling. */
export function BoxArt({ className }: { className?: string }) {
  const toast = memberOf(2);
  const mug = memberOf(18);
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden className={className}>
      <rect width="400" height="300" fill="#3a2036" />
      <path d="M0 0h58v300H0zM104 0h66v300h-66zM230 0h66v300h-66zM342 0h58v300h-58z" fill="#45273c" />
      <path d="M58 0v300M104 0v300M170 0v300M230 0v300M296 0v300M342 0v300" fill="none" stroke="#241226" strokeWidth="4" />
      <path d="M104 58H296L440 300H-40Z" fill="#ffcf7a" opacity="0.2" />
      <path d="M140 58H260L336 300H64Z" fill="#ffcf7a" opacity="0.16" />
      <Sitter index={2} mood="sly" x={98} y={172} size={1.02} tilt={-5} />
      <Sitter index={18} mood="happy" x={300} y={166} size={0.98} tilt={5} />
      <path d="M-20 256C100 234 300 234 420 256V320H-20Z" fill="#8a4f28" {...line} />
      <path d="M-20 272C100 250 300 250 420 272V320H-20Z" fill="#155a55" {...line} />
      {FAN.map((card, i) => (
        <BoxCard key={card} card={card} x={200 + (i - 1.5) * 32} y={[220, 208, 204, 217][i]} turn={(i - 1.5) * 20} width={74} />
      ))}
      <BoxCard card="JH" x={201} y={246} turn={3} width={82} />
      <Hose colour={toast.limb} d="M52 186Q26 240 104 250" />
      <Glove x={116} y={246} turn={48} />
      <Hose colour={mug.limb} d="M344 182Q376 236 296 248" />
      <Glove x={286} y={245} turn={-48} flip />
      <g transform="translate(92 -4) scale(0.514)">
        <Shade />
      </g>
    </svg>
  );
}

/** A card lying in a picture, placed by its middle. The size is said twice because not every browser lets CSS size an SVG within an SVG. */
function BoxCard({ card, x, y, turn, width }: { card: string; x: number; y: number; turn: number; width: number }) {
  const height = width * 1.4;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) translate(${-width / 2} ${-height / 2})`}>
      <svg width={width} height={height} overflow="visible">
        <CardFace card={card} decorative style={{ width: `${width}px`, height: `${height}px` }} />
      </svg>
    </g>
  );
}
