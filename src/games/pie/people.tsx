/**
 * The cast at the table, cut off where the table begins. They have a face of
 * their own here, because in this game everything depends on where people
 * look, and on what can still look out through a pie.
 *
 * Figures keep the units of the cast: 200 wide, feet at y = 222.
 */

import type { ReactNode } from "react";
import { Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import type { Kind } from "./engine";
import { CREAM, CREAM_SHADE, Peanut, scallop, TinEmpty } from "./props";

type Member = ReturnType<typeof memberOf>;

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** The line across somebody that is level with the edge of the table: below their chin, wherever that is. */
const cutOf = (index: number): number => {
  const { y, s } = memberOf(index).face;
  return Math.max(160, y + 42 * s + 8);
};
/** From there to the top of their head. */
export const tallOf = (index: number): number => cutOf(index) - memberOf(index).crown.y;

/* ------------------------------------------------------------------ */
/* Faces                                                                */
/* ------------------------------------------------------------------ */

export type Look =
  /** Enjoying the evening. */
  | "easy"
  /** Something is up there. */
  | "up"
  /** It is over somebody else, and there is no need to stare. */
  | "innocent"
  | "left"
  | "right"
  /** At the wall behind them. */
  | "back"
  | "sly"
  | "laugh"
  | "happy"
  | "wide"
  /** Eyes tight. */
  | "brace"
  | "sore"
  | "blank"
  /** There is cream at the corner of my mouth. It isn't bad. */
  | "lick"
  | "dazed";

interface Parts {
  eyes: "open" | "wide" | "half" | "smile" | "shut" | "tight" | "cross";
  /** Where the pupils are, up to 7 either way. */
  at: readonly [number, number];
  /** Degrees. Positive is up to no good, negative is worried. */
  brow: number | null;
  up?: number;
  mouth: "smirk" | "grin" | "laugh" | "oh" | "flat" | "whistle" | "tongue" | "wobble";
}

const LOOKS: Readonly<Record<Look, Parts>> = {
  easy: { eyes: "open", at: [1, 2], brow: -5, up: 2, mouth: "smirk" },
  up: { eyes: "wide", at: [0, -9], brow: -10, up: 7, mouth: "oh" },
  innocent: { eyes: "shut", at: [0, 0], brow: -4, up: 7, mouth: "whistle" },
  left: { eyes: "open", at: [-8, 0], brow: -10, up: 3, mouth: "flat" },
  right: { eyes: "open", at: [8, 0], brow: -10, up: 3, mouth: "flat" },
  back: { eyes: "wide", at: [6, -8], brow: -12, up: 8, mouth: "oh" },
  sly: { eyes: "half", at: [6, 0], brow: 16, mouth: "smirk" },
  laugh: { eyes: "smile", at: [0, 0], brow: -8, up: 7, mouth: "laugh" },
  happy: { eyes: "open", at: [0, 0], brow: -6, up: 5, mouth: "grin" },
  wide: { eyes: "wide", at: [0, 0], brow: -12, up: 9, mouth: "oh" },
  brace: { eyes: "tight", at: [0, 0], brow: 12, mouth: "wobble" },
  sore: { eyes: "half", at: [0, 6], brow: -16, up: 2, mouth: "wobble" },
  blank: { eyes: "open", at: [0, 0], brow: null, mouth: "flat" },
  lick: { eyes: "open", at: [5, 6], brow: -8, up: 6, mouth: "tongue" },
  dazed: { eyes: "cross", at: [0, 0], brow: -14, up: 5, mouth: "wobble" },
};

function Eye({ side, look, lid, lively }: { side: -1 | 1; look: Parts; lid: string; lively: boolean }) {
  const x = side * 18;
  if (look.eyes === "smile") return <path d={`M${x - 11} 2q11 -17 22 0`} fill="none" {...line} strokeWidth={5.5} />;
  if (look.eyes === "shut") return <path d={`M${x - 11} -3q11 11 22 0`} fill="none" {...line} />;
  if (look.eyes === "tight") return <path d={side < 0 ? "M-28 -9L-10 -1L-28 7" : "M28 -9L10 -1L28 7"} fill="none" {...line} strokeWidth={5.5} />;
  const wide = look.eyes === "wide";
  const [rx, ry] = wide ? [14.5, 18] : [12.5, 15.5];
  const pupil = wide ? 5.4 : 7;
  const [px, py] = look.eyes === "cross" ? [-side * 8, 1] : look.at;
  return (
    <g className={lively ? "cast-eye" : undefined} style={{ transformOrigin: `${x}px -2px` }}>
      <ellipse cx={x} cy={-2} rx={rx} ry={ry} fill="#fff" {...line} strokeWidth={4.5} />
      <circle cx={x + px * 0.75} cy={-1 + py * 0.95} r={pupil} fill={INK} />
      <circle cx={x + px * 0.75 - pupil * 0.35} cy={-1 + py * 0.95 - pupil * 0.4} r={pupil * 0.34} fill="#fff" />
      {look.eyes === "half" && <path d={`M${x - rx - 1} -4a${rx + 1} ${ry + 1} 0 0 1 ${2 * rx + 2} 0z`} fill={lid} {...line} strokeWidth={4.5} transform={`rotate(${side * (look.brow !== null && look.brow > 0 ? -8 : 10)} ${x} -4)`} />}
    </g>
  );
}

function Mouth({ kind }: { kind: Parts["mouth"] }) {
  switch (kind) {
    case "smirk":
      return <path d="M-13 24c8 6 20 5 27 -5" fill="none" {...line} />;
    case "grin":
      return (
        <g>
          <path d="M-17 19c10 3 24 3 34 0c-1 13 -8 19 -17 19s-16 -6 -17 -19z" fill="#7a1030" {...line} strokeWidth={4.5} />
          <path d="M-13.5 21c8 2 19 2 27 0l-1.5 5c-7 1.5 -17 1.5 -24 0z" fill="#fff" />
        </g>
      );
    case "laugh":
      return (
        <g>
          <path d="M-20 15c13 4 27 4 40 0c0 18 -8 28 -20 28S-20 33 -20 15z" fill="#7a1030" {...line} strokeWidth={4.5} />
          <path d="M-10 36c4 -7 16 -7 20 0c-5 6 -15 6 -20 0z" fill="#ff7b92" />
          <path d="M-16 17.5c10 3 22 3 32 0l-1.5 5.5c-9 2 -20 2 -29 0z" fill="#fff" />
        </g>
      );
    case "oh":
      return <ellipse cy="28" rx="7" ry="8" fill="#7a1030" {...line} strokeWidth={4.5} />;
    case "whistle":
      return <circle cx="3" cy="26" r="5" fill="#7a1030" {...line} strokeWidth={4.5} />;
    case "flat":
      return <path d="M-8 25h16" fill="none" {...line} />;
    case "wobble":
      return <path d="M-14 28q5 -7 9 0t9 0t9 0" fill="none" {...line} />;
    case "tongue":
      return (
        <g>
          <path d="M-13 22c8 5 19 5 26 -1" fill="none" {...line} />
          <path d="M4 25C3 36 17 37 16 22z" fill="#ff7b92" {...line} strokeWidth={4} />
        </g>
      );
  }
}

const LOUD = new Set<Parts["mouth"]>(["grin", "laugh", "oh", "whistle"]);

/** The pigeon's and the duck's. */
function Beak({ open }: { open: boolean }) {
  return open ? (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-13 26h26c-2 12 -8 18 -13 18s-11 -6 -13 -18z" fill="#7a1030" />
      <path d="M-16 24c4 -14 28 -14 32 0c-8 4 -24 4 -32 0z" />
    </g>
  ) : (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-15 20c4 -12 26 -12 30 0L0 38z" />
      <path d="M-14 21c8 4 20 4 28 0" fill="none" strokeWidth={3.5} />
    </g>
  );
}

/** What a cream pie makes of a face, around the middle of it. Nothing of the face is left. */
function Mask() {
  return (
    <g>
      <path
        d="M-44 -22C-60 -32 -48 -56 -30 -47C-26 -64 -2 -63 4 -50C14 -64 40 -56 38 -38C56 -40 64 -16 48 -6C62 2 60 24 46 27C50 44 44 66 35 62C27 58 34 44 27 42C20 41 21 50 16 58C10 70 -4 66 -4 54C-4 46 -12 44 -17 49C-20 60 -34 58 -33 43C-50 44 -58 26 -47 15C-62 6 -58 -16 -44 -22z"
        fill={CREAM}
        {...line}
      />
      <path d="M48 -6C62 2 60 24 46 27C50 44 44 66 35 62C27 58 34 44 27 42C40 34 44 10 38 -6Q43 -4 48 -6z" fill={CREAM_SHADE} />
      <path d="M-34 -30C-28 -40 -14 -42 -6 -36M-44 14C-42 26 -34 32 -26 32M12 -44C20 -46 27 -42 29 -36" fill="none" stroke={CREAM_SHADE} strokeWidth="6" strokeLinecap="round" />
      {/* Crumbs of the crust */}
      <path d="M-40 -12l9 -5l4 8l-9 4zM22 -52l8 3l-5 7l-7 -3zM34 34l7 -4l3 7l-7 3z" fill="#e6a34e" {...line} strokeWidth={3} />
    </g>
  );
}

/** A frozen one keeps its shape. Whoever it hits looks out of the middle. */
function Collar() {
  return (
    <g>
      <path d={`${scallop(60, 13, 3.4)}M0 -46C-32 -46 -46 -26 -44 0C-42 30 -24 47 0 47S42 30 44 0C46 -26 32 -46 0 -46z`} fillRule="evenodd" fill="#a9e0f5" {...line} />
      <path d="M38 -42A58 58 0 0 1 24 53L18 45C42 32 50 -6 32 -37z" fill="#5fa9cc" />
      <path d="M-50 -20A54 54 0 0 1 -20 -50" fill="none" stroke="#e4f7fd" strokeWidth="8" strokeLinecap="round" />
      <path d="M-44 -4C-42 30 -24 47 0 47S42 30 44 0C46 -26 32 -46 0 -46S-46 -30 -44 -4z" fill="none" {...line} strokeWidth={4} />
      <path d="M-34 47L-29 66L-21 51zM18 52L25 74L32 47z" fill="#e4f7fd" {...line} strokeWidth={3.5} />
    </g>
  );
}

export interface Wear {
  cream?: boolean;
  frozen?: boolean;
}
export const wearOf = (kinds: readonly Kind[] | undefined): Wear => ({ cream: !!kinds?.includes("cream"), frozen: !!kinds?.includes("frozen") });

/** The face, with whatever is on it. `shut` is how many eyes are still behind the cream: with both of them there is nothing else to see. */
function Face({ m, look, lively, wear, shut }: { m: Member; look: Look; lively: boolean; wear: Wear; shut?: 1 | 2 }) {
  const parts = LOOKS[look];
  const up = parts.up ?? 0;
  const eye = (side: -1 | 1) => <Eye side={side} look={parts} lively={lively} lid={wear.cream ? CREAM : m.limb} />;
  return (
    <g transform={`translate(${m.face.x} ${m.face.y}) scale(${m.face.s})`}>
      {wear.cream && <Mask />}
      {wear.frozen && <Collar />}
      {shut === 1 && eye(-1)}
      {!shut && (
        <>
          {eye(-1)}
          {eye(1)}
          {parts.brow !== null && !wear.cream && (
            <g fill="none" {...line} strokeWidth={5.5}>
              <path d="M-29 -22q11 -5 21 0" transform={`translate(0 ${-up}) rotate(${parts.brow} -18 -22)`} />
              <path d="M8 -22q10 -5 21 0" transform={`translate(0 ${-up}) rotate(${-parts.brow} 18 -22)`} />
            </g>
          )}
          {m.beak ? <Beak open={LOUD.has(parts.mouth)} /> : <Mouth kind={parts.mouth} />}
        </>
      )}
    </g>
  );
}

/** Where the middle of somebody's face is, from the middle of them at the table's edge. */
export const faceOf = (index: number): { x: number; y: number; s: number } => {
  const { x, y, s } = memberOf(index).face;
  return { x: x - 100, y: y - cutOf(index), s };
};
/** With only their eyes over the edge they are this far down, in figure units. */
export const peepOf = (index: number): number => -faceOf(index).y - 21 * memberOf(index).face.s;

/** Two eyes and nothing else: in the dark, and under a tablecloth. Around the middle of the face. */
export function JustEyes({ index, look, lively }: { index: number; look: Look; lively: boolean }) {
  const parts = LOOKS[look];
  return (
    <g transform={`scale(${memberOf(index).face.s})`}>
      <Eye side={-1} look={parts} lively={lively} lid="#2a3563" />
      <Eye side={1} look={parts} lively={lively} lid="#2a3563" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Arms                                                                 */
/* ------------------------------------------------------------------ */

export type Arms =
  /** Both hands beside the peanuts. */
  | "table"
  /** One hand goes to the mouth and back, all evening. */
  | "nibble"
  /** A peanut at the mouth. */
  | "bite"
  /** A peanut on its way there, and it stays on its way. */
  | "halfway"
  /** Just let go of a plate. */
  | "thrown"
  /** On the edge of the table, and the rest of them is below it. */
  | "grip"
  | "knees"
  | "scheme"
  | "up"
  | "none";

/** Where a hand holds on to the table, in figure units from the middle. */
export const handsOf = (index: number): { l: number; r: number } => {
  const { l, r } = memberOf(index).arms;
  return { l: l - 14 - 100, r: r + 14 - 100 };
};

function Arm({ m, side, to, bend, turn, peanut }: { m: Member; side: -1 | 1; to: { x: number; y: number }; bend: number; turn?: number; peanut?: boolean }) {
  const from = { x: side < 0 ? m.arms.l + 4 : m.arms.r - 4, y: m.arms.y };
  const mx = (from.x + to.x) / 2 + side * bend;
  const my = (from.y + to.y) / 2 + 6;
  const auto = (Math.atan2(to.y - my, to.x - mx) * 180) / Math.PI + 90;
  return (
    <>
      <Hose colour={m.limb} d={`M${from.x} ${from.y}Q${mx} ${my} ${to.x} ${to.y}`} />
      <Glove x={to.x} y={to.y} turn={turn ?? auto} flip={side < 0} />
      {peanut && <Peanut x={to.x - side * 9} y={to.y - 13} turn={40} k={1.15} />}
    </>
  );
}

function armsOf(m: Member, arms: Arms, cut: number): { back?: ReactNode; front?: ReactNode } {
  const { x: fx, y: fy, s } = m.face;
  const { l, r, y } = m.arms;
  const rest = (side: -1 | 1) => <Arm m={m} side={side} to={{ x: side < 0 ? l - 14 : r + 14, y: cut - 3 }} bend={12} turn={side * 12} />;
  switch (arms) {
    case "none":
    case "grip":
      return {};
    case "table":
      return { front: <>{rest(-1)}{rest(1)}</> };
    case "nibble":
      // Two drawings that take turns (pie.css): a hand that travels would have to be painted sixty times a second.
      return {
        front: (
          <>
            {rest(-1)}
            <g className="pie-nibble">{rest(1)}</g>
            <g className="pie-nibble" data-up="">
              <Arm m={m} side={1} to={{ x: fx + 24 * s, y: fy + 38 * s }} bend={34} turn={-34} peanut />
            </g>
          </>
        ),
      };
    case "bite":
      return { front: <>{rest(-1)}<Arm m={m} side={1} to={{ x: fx + 24 * s, y: fy + 38 * s }} bend={34} turn={-34} peanut /></> };
    case "halfway":
      return { front: <>{rest(-1)}<Arm m={m} side={1} to={{ x: r + 26, y: Math.min(cut - 34, fy + 40 * s) }} bend={22} turn={-6} peanut /></> };
    case "thrown":
      return { back: <Arm m={m} side={1} to={{ x: r + 22, y: y - 74 }} bend={24} turn={12} />, front: rest(-1) };
    case "knees":
      return { front: <g className="pie-rub"><Arm m={m} side={-1} to={{ x: l + 12, y: cut + 26 }} bend={26} /><Arm m={m} side={1} to={{ x: r - 12, y: cut + 26 }} bend={26} /></g> };
    case "scheme": {
      const hy = Math.max(y + 16, fy + 47 * s);
      return { front: <g className="pie-scheme"><Arm m={m} side={-1} to={{ x: fx - 10, y: hy }} bend={22} turn={26} /><Arm m={m} side={1} to={{ x: fx + 10, y: hy }} bend={22} turn={-26} /></g> };
    }
    case "up":
      return { back: <><Arm m={m} side={-1} to={{ x: l - 24, y: y - 64 }} bend={24} turn={-14} /><Arm m={m} side={1} to={{ x: r + 24, y: y - 64 }} bend={24} turn={14} /></> };
  }
}

/** Somebody at the table. (0, 0) is the middle of them at the table's edge; 1 unit is a unit of the figure. */
export function Person({ index, look, arms, wear, shut, lively, hat, badge }: { index: number; look: Look; arms: Arms; wear: Wear; shut?: 1 | 2; lively: boolean; /** On the crown. */ hat?: ReactNode; /** On the chest. */ badge?: ReactNode }) {
  const m = memberOf(index);
  const cut = cutOf(index);
  const limbs = armsOf(m, arms, cut);
  return (
    <g transform={`translate(-100 ${-cut})`}>
      {limbs.back}
      {m.body}
      <Face m={m} look={look} lively={lively} wear={wear} shut={shut} />
      {!wear.cream && m.over}
      {badge && <g transform={`translate(${m.face.x + 30} ${Math.min(cut - 40, m.face.y + 46 * m.face.s)})`}>{badge}</g>}
      {hat && <g transform={`translate(${m.crown.x} ${m.crown.y})`}>{hat}</g>}
      {limbs.front}
    </g>
  );
}

/** One tin on the other on somebody's head. The higher it gets, the more it leans. */
export function Tins({ n }: { n: number }) {
  return (
    <>
      {Array.from({ length: Math.min(5, n) }, (_, i) => (
        <g key={i} transform={`translate(${i * i * 1.7 - 2 + (i % 2) * 5} ${8 - i * 14}) rotate(${i * 2.2 + (i % 2 ? -5 : 4)})`}>
          <TinEmpty />
        </g>
      ))}
    </>
  );
}

/** A glove that holds on to the edge from behind. */
export function Grip({ side }: { side: -1 | 1 }) {
  return <Glove x={0} y={-2} turn={side * 8} flip={side < 0} />;
}

/** Duck and cover: what DUCK is for. Drawn around the floor between the feet; 150 wide, 128 high. */
export function Crouch({ index, knees }: { index: number; /** Not this time. */ knees?: boolean }) {
  const m = memberOf(index);
  const { x: fx, y: fy, s } = m.face;
  const top = m.crown.y;
  // Shorter and wider, as if somebody had sat on them.
  return (
    <g transform={`scale(1.06 ${knees ? 0.86 : 0.74}) translate(-100 -196)`}>
      {m.body}
      <Face m={m} look={knees ? "sore" : "brace"} lively={false} wear={{}} />
      {m.over}
      {knees ? (
        <>
          <Arm m={m} side={-1} to={{ x: 74, y: 184 }} bend={26} />
          <Arm m={m} side={1} to={{ x: 126, y: 184 }} bend={26} />
        </>
      ) : (
        <>
          <Arm m={m} side={-1} to={{ x: fx - 20 * s, y: Math.min(fy - 44 * s, top + 14) }} bend={46} turn={34} />
          <Arm m={m} side={1} to={{ x: fx + 20 * s, y: Math.min(fy - 44 * s, top + 14) }} bend={46} turn={-34} />
        </>
      )}
    </g>
  );
}
