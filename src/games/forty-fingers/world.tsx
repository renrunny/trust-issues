"use client";

/** Grandma's dining room, late in the evening: the wall, the table, and everything that stands on it. */

import { memo, useState, type Ref } from "react";
import { INK } from "@/components/cast/ink";
import type { TvProps } from "@/hub/contract";
import { Paint, Place } from "@/party";
import { Hand } from "./hand";
import type { View } from "./rules";
import { momentsOf } from "./show";
import { useMoments } from "./scene";
import { EDGE, FRONT } from "./stage";

const PLUM = "#3b2a4d";
const DARK = "#2a1d3a";
const CREAM = "#fff1d6";
const FLAME = "#ffcc3d";
/** Glue is glue, in the pot, on the brush and on somebody's hands: pale blue, so that it isn't a white sleeve on a white glove. */
const GLUE = "#bfe3f2";
const BRASS = "#d9a441";
const WOOD = "#8a5a3c";
/** The signs, and whatever has to disappear on one. */
export const BOARD = "#c98d5b";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...ink, strokeWidth: 3.2, fill: "none" } as const;

/* ------------------------------------------------------------------ */
/* The wall                                                            */
/* ------------------------------------------------------------------ */

/** Where the portrait hangs: the flamingo needs to know. */
export const PORTRAIT = { x: 1136, y: 172 } as const;
const WINDOW = { x: -8, y: 62, w: 184, h: 230 } as const;

const FLAKES = Array.from({ length: 34 }, (_, i) => ({ x: (i * 71) % WINDOW.w, y: (i * 43) % WINDOW.h, r: 1.8 + ((i * 7) % 5) * 0.55 }));

const nothing = () => {};

/** Wallpaper, a window with snow in front of it, a picture nobody has ever straightened. */
export function Dining({ view, table }: TvProps<View>) {
  const moments = view.phase === "stare" && view.question?.rule === "eyes" ? momentsOf(view) : [];
  const past = useMoments(table, moments, `${view.phase}:${table.step}`, nothing);
  const bitten = past("bitten");
  // From then on it stays bitten. Nobody ever says a word about it.
  const eaten = bitten || (view.question?.rule === "eyes" && !["ask", "stare"].includes(view.phase)) || (view.q > 6 && (view.question?.rule === "tens" || !!view.question?.secret));
  const [kept, setKept] = useState(false);
  if (eaten && !kept) setKept(true);
  return (
    <div className="forty-room">
      <Place sky={DARK} ground={CREAM}>
        <Paint>
          <rect x="-700" y="-160" width="2600" height="900" fill={PLUM} />
          <g fill="#41305a">
            {Array.from({ length: 34 }, (_, i) => (
              <rect key={i} x={-690 + i * 78} y="-20" width="30" height="400" />
            ))}
          </g>
          {/* A dark band for the hub's bar, with a molding under it */}
          <rect x="-700" y="-160" width="2600" height="140" fill={DARK} />
          <rect x="-700" y="-24" width="2600" height="9" fill="#4c3a61" />
          {/* The panel behind everybody */}
          <rect x="-700" y="372" width="2600" height="300" fill={DARK} />
          <rect x="-700" y="364" width="2600" height="12" fill="#4c3a61" />
          <g fill="none" stroke="#37284a" strokeWidth="5">
            {Array.from({ length: 14 }, (_, i) => (
              <rect key={i} x={-690 + i * 186} y="396" width="160" height="200" rx="4" />
            ))}
          </g>
        </Paint>
        <Paint>
          <Night />
        </Paint>
        {!table.calm && <Snow still={table.paused} />}
        <Paint>
          <Window />
          <Portrait eaten={eaten || kept} />
        </Paint>
      </Place>
    </div>
  );
}

/** What is behind the window. */
function Night() {
  const { x, y, w, h } = WINDOW;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#1b2243" />
      <circle cx={x + 132} cy={y + 52} r="20" fill="#cdb78c" />
    </g>
  );
}

/** Painted once, twice as high as the window, and pushed down behind it. */
function Snow({ still }: { still: boolean }) {
  const { x, y, w, h } = WINDOW;
  return (
    <div className="forty-pane" style={{ left: `${x / 16}rem`, top: `${y / 16}rem`, width: `${w / 16}rem`, height: `${h / 16}rem` }}>
      <svg viewBox={`0 0 ${w} ${2 * h}`} className="forty-snow" data-still={still ? "" : undefined} aria-hidden>
        {[0, 1].map((k) => FLAKES.map((f, i) => <circle key={`${k}:${i}`} cx={f.x} cy={f.y + k * h} r={f.r} fill="#a9a5c4" />))}
      </svg>
    </div>
  );
}

function Window() {
  const { x, y, w, h } = WINDOW;
  return (
    <g>
      <path d={`M${x} ${y + h}V${y + h - 34}q46 -22 92 -6t92 -8V${y + h}z`} fill="#8f8fb4" />
      <g fill="none" {...ink} strokeWidth="19">
        <rect x={x} y={y} width={w} height={h} rx="3" />
        <path d={`M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.44}H${x + w}`} strokeWidth="15" />
      </g>
      <g fill="none" stroke="#5f4875" strokeLinejoin="round">
        <rect x={x} y={y} width={w} height={h} rx="3" strokeWidth="10" />
        <path d={`M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.44}H${x + w}`} strokeWidth="6" />
      </g>
      <rect x={x - 20} y={y + h + 4} width={w + 40} height="16" rx="4" fill="#5f4875" {...ink} />
    </g>
  );
}

/** An ancestor. */
function Portrait({ eaten }: { eaten: boolean }) {
  return (
    <g transform={`translate(${PORTRAIT.x} ${PORTRAIT.y}) rotate(5)`}>
      <path d="M0 -112L-40 -84M0 -112L40 -84" stroke={INK} strokeWidth="3.5" />
      <clipPath id="forty-bite">
        <path d={eaten ? "M-70 -90H18Q14 -76 26 -70Q24 -54 40 -52Q42 -38 58 -38Q62 -30 72 -30V96H-70z" : "M-80 -96H80V96H-80z"} />
      </clipPath>
      <g clipPath="url(#forty-bite)">
        <rect x="-62" y="-82" width="124" height="160" rx="4" fill="#94703a" {...ink} />
        <rect x="-46" y="-66" width="92" height="128" fill="#44545f" {...ink} strokeWidth="4" />
        <path d="M-46 62V44Q-34 22 0 22T46 44V62z" fill="#2f2440" {...ink} strokeWidth="4" />
        <path d="M-15 24L0 46L15 24z" fill="#b7b0c8" {...ink} strokeWidth="3.5" />
        <circle cy="-12" r="33" fill="#c9c3d6" {...ink} strokeWidth="4" />
        <circle cy="-12" r="24" fill="none" stroke="#5f8bab" strokeWidth="4.5" />
        <g fill={INK}>
          <circle cx="-8" cy="-16" r="3.2" />
          <circle cx="8" cy="-16" r="3.2" />
        </g>
        <path d="M-13 -4Q-6 -10 0 -4Q6 -10 13 -4" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      </g>
      {eaten && <path d="M18 -82Q14 -76 26 -70Q24 -54 40 -52Q42 -38 62 -36" {...thin} strokeWidth="5" />}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

const FOLDS = Array.from({ length: 22 }, (_, i) => -640 + i * 118 + ((i * 37) % 23));

export const Cloth = memo(function Cloth() {
  return (
    <>
      <path d={`M-700 ${EDGE}H1900V960H-700z`} fill={CREAM} />
      <path d={`M-700 ${FRONT}H1900V960H-700z`} fill="#f4dfba" />
      <g fill="none" stroke="#e3c79c" strokeWidth="5" strokeLinecap="round">
        {FOLDS.map((x, i) => (
          <path key={x} d={`M${x} ${FRONT + 16}q${i % 2 ? 7 : -6} 60 ${i % 2 ? -3 : 4} 400`} />
        ))}
      </g>
      <path d={`M-700 ${EDGE}H1900`} {...ink} />
      <path d={`M-700 ${FRONT}H1900`} stroke="#d9b98a" strokeWidth="5" />
    </>
  );
});

/** Without the table: grandma's parquet, from `y` on. */
export const Floor = ({ y }: { y: number }) => (
  <>
    <path d={`M-700 ${y}H1900V960H-700z`} fill="#5b4053" />
    <path d={`M-700 ${y + 34}H1900M-700 ${y + 78}H1900M-700 ${y + 132}H1900M120 ${y}v34M520 ${y}v34M930 ${y}v34M300 ${y + 34}v44M760 ${y + 34}v44M1130 ${y + 34}v44M60 ${y + 78}v54M560 ${y + 78}v54M1000 ${y + 78}v54`} stroke="#4a3345" strokeWidth="4" />
    <path d={`M-700 ${y}H1900`} {...ink} />
  </>
);

/** What the second row stands on. */
export function Step({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <g>
      <rect x={x - w / 2} y={y} width={w} height={EDGE - y + 10} fill="#54406b" {...ink} />
      <rect x={x - w / 2 - 8} y={y - 6} width={w + 16} height="16" rx="5" fill="#75598a" {...ink} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* On the table                                                        */
/* ------------------------------------------------------------------ */

const CANDLE = { high: 170, holder: 14 } as const;
/** How far a candle that has burnt down to `left` (1 is a new one) has sunk into its holder. */
export const sunk = (left: number): string => `translateY(${(((1 - left) * CANDLE.high) / 16).toFixed(3)}rem)`;

/** The clock: a candle that sinks into its holder. Whoever knows how late it is moves the wax, and nothing is painted again. */
export function Candle({ wax, lit }: { wax: Ref<HTMLDivElement>; lit: boolean }) {
  const { high, holder } = CANDLE;
  return (
    <>
      <svg viewBox="0 0 16 16" className="forty-prop" aria-hidden>
        <ellipse cy="2" rx="40" ry="8" fill={INK} opacity="0.16" />
      </svg>
      <div className="forty-wick">
        <div ref={wax}>
          <svg viewBox="0 0 16 16" className="forty-prop" aria-hidden>
            <path d={`M-14 ${high + 20}V0Q0 -9 14 0V${high + 20}z`} fill="#fff8ea" {...ink} />
            <path d="M0 -4V-13" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            {lit && (
              <g className="forty-flame">
                <path d="M0 -54Q19 -28 13 -16Q7 -7 0 -7T-13 -16Q-19 -28 0 -54z" fill={FLAME} {...ink} strokeWidth="4.5" />
                <path d="M0 -33Q8 -20 0 -13Q-8 -20 0 -33z" fill="#fff8ea" />
              </g>
            )}
          </svg>
        </div>
      </div>
      <svg viewBox="0 0 16 16" className="forty-prop" aria-hidden>
        <path d="M20 -14c26 -6 26 20 2 14" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" />
        <path d="M20 -14c26 -6 26 20 2 14" fill="none" stroke={BRASS} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M-30 -14H30Q28 3 14 5H-14Q-28 3 -30 -14z" fill={BRASS} {...ink} />
        <path d={`M-19 -28H19V${-holder}H-19z`} fill={BRASS} {...ink} />
      </svg>
    </>
  );
}

/** Somebody has knitted it for a teapot. Nobody can see what is left of the candle under it. */
export function Cozy({ glow, size = 1 }: { glow: boolean; size?: number }) {
  return (
    <g transform={`scale(${size})`}>
      {glow && <path className="forty-glow" d="M-54 2V-70Q-54 -140 0 -140T54 -70V2z" fill={FLAME} />}
      <path d="M-48 4V-66Q-48 -130 0 -130T48 -66V4z" fill={glow ? "#e07b4f" : "#c4553f"} {...ink} />
      <path d="M-48 -26Q0 -14 48 -26M-46 -52Q0 -40 46 -52M-41 -80Q0 -68 41 -80" fill="none" stroke={glow ? "#ffd98a" : "#e08a68"} strokeWidth="7" strokeDasharray="11 8" />
      <path d="M-48 4V-66Q-48 -130 0 -130T48 -66V4z" fill="none" {...ink} />
      <circle cy="-136" r="14" fill={CREAM} {...ink} />
    </g>
  );
}

/** A pot of glue, and a brush that is up to something. */
export function GluePot({ brush }: { brush: boolean }) {
  return (
    <g>
      <ellipse cy="3" rx="36" ry="8" fill={INK} opacity="0.16" />
      {brush && (
        <g transform="translate(4 -46) rotate(14)">
          <Brush />
        </g>
      )}
      <path d="M-28 -44H28L25 -2Q24 5 14 5H-14Q-24 5 -25 -2z" fill="#7fa6b8" {...ink} />
      <path d="M-27 -30H26L25 -8H-25z" fill={CREAM} {...ink} strokeWidth="4" />
      <text y="-12.5" textAnchor="middle" fontSize="16" fontWeight="800" fill={INK} className="forty-display">
        GLUE
      </text>
      <path d="M-31 -50H31V-40H-31z" fill="#a3c4d2" {...ink} />
      <path d="M-24 -43q3 20 9 19t6 -19" fill={GLUE} {...ink} strokeWidth="4" />
    </g>
  );
}

/** Its bristles are at (0, 0). `eyes` for the moments when it is somebody. */
export function Brush({ eyes }: { eyes?: boolean }) {
  return (
    <g>
      <rect x="-6" y="-78" width="12" height="46" rx="6" fill={WOOD} {...ink} />
      <rect x="-13" y="-38" width="26" height="14" rx="3" fill={BRASS} {...ink} strokeWidth="4" />
      <path d="M-13 -24H13Q18 -8 6 4Q0 8 -6 4Q-18 -8 -13 -24z" fill={GLUE} {...ink} />
      {eyes && (
        <g>
          <circle cx="-9" cy="-60" r="9" fill="#fff" {...ink} strokeWidth="4" />
          <circle cx="9" cy="-60" r="9" fill="#fff" {...ink} strokeWidth="4" />
          <g className="forty-peek" fill={INK}>
            <circle cx="-9" cy="-60" r="4" />
            <circle cx="9" cy="-60" r="4" />
          </g>
        </g>
      )}
    </g>
  );
}

/** Glue that doesn't want to let go, like cheese on a pizza: from a hand down to the table. Coordinates in the scene. */
export function Goo({ x, y, to, k }: { x: number; y: number; to: number; k: number }) {
  const h = to - y;
  const at = (dx: number, dy: number) => `${(x + dx * k).toFixed(1)} ${(y + dy * h).toFixed(1)}`;
  /** A long hole between two strings. */
  const hole = (dx: number, from: number, end: number, wide: number) => `M${at(dx, from)}C${at(dx + wide, from + 0.16)} ${at(dx + wide * 1.5, end - 0.1)} ${at(dx + wide * 0.6, end)}C${at(dx - wide, end - 0.06)} ${at(dx - wide * 1.2, from + 0.2)} ${at(dx, from)}z`;
  return (
    <path
      d={`M${at(-21, 0)}C${at(-19, 0.3)} ${at(-13, 0.45)} ${at(-15, 0.7)}S${at(-24, 0.95)} ${at(-33, 1)}Q${at(-16, 1.08)} ${at(-6, 1)}T${at(12, 1)}T${at(33, 0.98)}C${at(22, 0.93)} ${at(12, 0.75)} ${at(14, 0.5)}S${at(20, 0.2)} ${at(21, 0)}z${hole(-7, 0.16, 0.9, 4.5)}${hole(6, 0.28, 0.84, 3.6)}`}
      fill={GLUE}
      fillRule="evenodd"
      {...ink}
      strokeWidth="4"
    />
  );
}

/** For evenings like this one. Held in the hand on the left, in the figure's own units. */
export const PaperPlate = () => (
  <g transform="translate(17 104)">
    <ellipse rx="46" ry="15" fill="#f1ead9" {...ink} />
    <path d="M-38 -2q5 -5 10 -1t10 -3 10 1 9 -1 10 1 9 -1 10 2 7 1 8 3" {...thin} stroke="#b9ab90" />
    <ellipse cy="1" rx="25" ry="6" fill="#fffaf0" stroke="#b9ab90" strokeWidth="3" />
  </g>
);

/** Where the good plates live. The top is at 0, and it stands on the floor `floor` below that. */
export function Sideboard({ floor }: { floor: number }) {
  return (
    <g>
      <path d={`M-88 ${floor - 30}V${floor}M88 ${floor - 30}V${floor}`} {...ink} strokeWidth="17" />
      <path d={`M-88 ${floor - 30}V${floor - 2}M88 ${floor - 30}V${floor - 2}`} stroke="#6b4430" strokeWidth="8" strokeLinecap="round" />
      <rect x="-108" y="8" width="216" height={floor - 32} rx="5" fill={WOOD} {...ink} />
      <path d={`M0 12V${floor - 28}`} {...ink} strokeWidth="4" />
      <rect x="-94" y="26" width="80" height={floor - 68} rx="4" fill="#9c6947" {...ink} strokeWidth="4" />
      <rect x="14" y="26" width="80" height={floor - 68} rx="4" fill="#9c6947" {...ink} strokeWidth="4" />
      <circle cx="-26" cy={floor / 2} r="6" fill={BRASS} {...ink} strokeWidth="4" />
      <circle cx="26" cy={floor / 2} r="6" fill={BRASS} {...ink} strokeWidth="4" />
      <rect x="-122" y="-4" width="244" height="17" rx="6" fill="#a87350" {...ink} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Signs                                                               */
/* ------------------------------------------------------------------ */

export type SignKind = "glue" | "zero" | "room" | "eyes" | "tens" | "last";

/** What a house rule looks like. In a box of 200 x 150 around (0, 0). */
export function SignPicture({ kind }: { kind: SignKind }) {
  switch (kind) {
    case "tens":
      return (
        <g>
          <g transform="translate(-52 6) scale(-1.12 1.12)">
            <Hand n={5} ten={<text y="13" transform="scale(-1 1)" textAnchor="middle" className="forty-display" fontSize="27" fill={INK}>10</text>} />
          </g>
          <g transform="translate(56 6) scale(-1.12 1.12)">
            <Hand n={0} />
          </g>
          <text x="56" y="-32" textAnchor="middle" className="forty-display" fontSize="34" fill={INK}>
            0
          </text>
        </g>
      );
    case "zero":
      return (
        <g>
          <path d="M0 -66V-50q0 12 12 12q12 0 12 -12" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" />
          <path d="M0 -66V-50q0 12 12 12q12 0 12 -12" fill="none" stroke={BRASS} strokeWidth="5" strokeLinecap="round" />
          <g transform="translate(13 -4) rotate(172)">
            <path d="M-17 28V2Q-24 -18 -22 -36Q-20 -44 -13 -42Q-9 -42 -8 -34V-46Q-7 -56 0 -55Q6 -54 6 -46V-34Q9 -46 15 -44Q21 -42 19 -32L15 -4L17 28z" fill="#fff" {...ink} strokeWidth="5" />
            <path d="M-8 -34L-7 -20M6 -34L5 -20" {...thin} />
          </g>
        </g>
      );
    case "eyes":
      return (
        <g>
          {[-42, 42].map((x) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <ellipse rx="33" ry="24" fill="#fff" {...ink} />
              <circle r="11" fill={INK} />
              <g className="forty-lid">
                <path d="M-38 -2A38 30 0 0 1 38 -2V2A38 30 0 0 1 -38 2z" fill={BOARD} />
                <path d="M-33 0A33 24 0 0 0 33 0" {...thin} strokeWidth="8" />
              </g>
              <path d="M-24 18l-9 13M0 25v15M24 18l9 13" {...thin} strokeWidth="7" />
            </g>
          ))}
        </g>
      );
    case "room":
      return (
        <g>
          {[
            [-46, 16, -6],
            [40, -4, -16],
          ].map(([x, y, turn]) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
              <path d="M-40 14V-20Q-26 -10 -14 -22Q4 4 34 6Q46 8 45 20z" fill="#ff9d7a" {...ink} />
              <path d="M-40 14H45Q46 26 36 26H-34Q-42 26 -40 14z" fill="#fff" {...ink} />
              <path d="M-12 -6l12 -6M-2 2l12 -6" {...thin} strokeWidth="5" />
            </g>
          ))}
        </g>
      );
    case "glue":
      return (
        <g transform="translate(0 20) scale(1.25)">
          <GluePotDrawing />
        </g>
      );
    case "last":
      return (
        <g transform="translate(0 62) scale(0.92)">
          <Cozy glow={false} />
        </g>
      );
  }
}

const GluePotDrawing = () => (
  <g>
    <path d="M-28 -44H28L25 22Q24 30 14 30H-14Q-24 30 -25 22z" fill="#7fa6b8" {...ink} />
    <path d="M-31 -52H31V-40H-31z" fill="#a3c4d2" {...ink} />
    <path d="M-24 -43q3 34 10 33t7 -33M2 -43q2 22 8 21t7 -21" fill={GLUE} {...ink} strokeWidth="4.5" />
  </g>
);

/* ------------------------------------------------------------------ */
/* Nobody has seen this                                                */
/* ------------------------------------------------------------------ */

/** Walks on the table, because that is where it is. Feet at (0, 0), looking left. */
export function Flamingo({ mood }: { mood: "walk" | "stare" | "bite" }) {
  const pink = "#ff8fae";
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <g className={mood === "walk" ? "forty-tiptoe" : undefined}>
        <path d="M6 -118L14 -60L4 -4M4 -4l-16 2" fill="none" stroke={INK} strokeWidth="12" />
        <path d="M6 -118L14 -60L4 -4M4 -4l-16 2" fill="none" stroke="#f0668c" strokeWidth="4.5" />
      </g>
      <g className={mood === "walk" ? "forty-tiptoe forty-other" : undefined}>
        <path d="M22 -118L40 -62L28 -4M28 -4l-16 2" fill="none" stroke={INK} strokeWidth="12" />
        <path d="M22 -118L40 -62L28 -4M28 -4l-16 2" fill="none" stroke="#f0668c" strokeWidth="4.5" />
      </g>
      <g>
        <path d={mood === "bite" ? "M-18 -150C-70 -190 -46 -250 -18 -286C-4 -306 6 -330 10 -348" : "M-18 -150C-78 -176 -84 -226 -46 -252C-16 -274 -14 -306 -30 -326"} fill="none" stroke={INK} strokeWidth="27" />
        <path d={mood === "bite" ? "M-18 -150C-70 -190 -46 -250 -18 -286C-4 -306 6 -330 10 -348" : "M-18 -150C-78 -176 -84 -226 -46 -252C-16 -274 -14 -306 -30 -326"} fill="none" stroke={pink} strokeWidth="17" />
        <g transform={mood === "bite" ? "translate(12 -352) scale(-1 1) rotate(20)" : "translate(-34 -330)"}>
          <path d="M-24 -4Q-52 0 -54 26Q-46 30 -40 18Q-30 12 -18 14z" fill={CREAM} {...ink} strokeWidth="5" />
          <path d="M-46 12Q-54 18 -54 26Q-46 30 -40 18z" fill={INK} />
          <circle r="24" fill={pink} {...ink} />
          {mood === "stare" ? (
            <g>
              <circle cx="-9" cy="-5" r="9" fill="#fff" {...ink} strokeWidth="4" />
              <circle cx="11" cy="-5" r="9" fill="#fff" {...ink} strokeWidth="4" />
              <circle cx="-9" cy="-4" r="3.6" fill={INK} />
              <circle cx="11" cy="-4" r="3.6" fill={INK} />
            </g>
          ) : (
            <g>
              <circle cx="-6" cy="-5" r="8.5" fill="#fff" {...ink} strokeWidth="4" />
              <circle cx="-9" cy="-4" r="3.6" fill={INK} />
            </g>
          )}
        </g>
      </g>
      <path d="M-30 -146Q-26 -186 24 -184Q74 -180 92 -138Q60 -112 20 -110Q-26 -110 -30 -146z" fill={pink} {...ink} />
      <path d="M2 -150Q30 -170 74 -142Q44 -126 14 -130Q-2 -136 2 -150z" fill="#ff6f96" {...ink} strokeWidth="4.5" />
    </g>
  );
}

/** Evidence. */
export const Feather = () => (
  <g transform="rotate(-24)">
    <path d="M-26 2Q-10 -14 14 -9Q26 -6 30 0Q18 11 -4 9Q-18 8 -26 2z" fill="#ff8fae" {...ink} strokeWidth="4" />
    <path d="M-38 4Q-10 2 18 -1" {...thin} />
  </g>
);

/** Smoke of a candle that has just gone out. */
export const Smoke = () => <path className="forty-smoke" d="M0 0q-12 -22 0 -42t0 -44t-6 -40" fill="none" stroke="#d8cfe6" strokeWidth="6" strokeLinecap="round" opacity="0.7" />;
