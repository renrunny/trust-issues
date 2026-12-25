/**
 * Things the quick games are played with: poses for a trust fall, what a wolf
 * and a pickpocket wear, the pot, the house, the cards. Same ink outline and
 * lamp as the cast (see cast/members.tsx), and shared by the TV and the phones,
 * so what you tap is what you see turned over.
 */

import type { CSSProperties, ReactNode } from "react";
import { Glove, Hose, type Costume } from "./cast/Character";
import { INK, type Member } from "./cast/members";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...line, strokeWidth: 3.5, fill: "none" } as const;
const GOLD = "#ffcc3d";
const PAPER = "#fff8ec";
const CORAL = "#ff5470";
const MINT = "#34e8ad";
const DARK = "#150f33";

function Art({ box, ratio, className, style, children }: { box: string; ratio: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <svg viewBox={box} aria-hidden className={className} style={{ width: "1em", height: `${ratio}em`, overflow: "visible", flex: "none", ...style }}>
      {children}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Poses and costumes                                                  */
/* ------------------------------------------------------------------ */

/** Arms out to both sides, palms up: go on, then. */
export function catching(m: Member): Costume {
  const { y, l, r } = m.arms;
  return {
    arms: {
      back: null,
      front: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 18} ${y + 26} ${l - 44} ${y + 12}`} />
          <Glove x={l - 50} y={y + 8} turn={-62} flip />
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 18} ${y + 26} ${r + 44} ${y + 12}`} />
          <Glove x={r + 50} y={y + 8} turn={62} />
        </>
      ),
    },
  };
}

/** Arms crossed on the chest, the way it is done on every company outing. */
export function falling(m: Member): Costume {
  const { y, l, r } = m.arms;
  const mid = (l + r) / 2;
  const low = Math.max(y + 26, m.face.y + 58 * m.face.s);
  return {
    arms: {
      back: null,
      front: (
        <>
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 12} ${low + 8} ${mid - 8} ${low}`} />
          <Glove x={mid - 21} y={low - 6} turn={-58} flip />
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 12} ${low + 8} ${mid + 8} ${low}`} />
          <Glove x={mid + 21} y={low - 6} turn={58} />
        </>
      ),
    },
  };
}

/** Lone Wolf. Everybody gets the ears. */
export function wolfish(m: Member): Costume {
  const { x, y } = m.crown;
  return {
    hat: (
      <g transform={`translate(${x} ${y + 10}) scale(1.3)`}>
        {[-1, 1].map((side) => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path d="M8 4L18 -36L46 -4Q30 10 8 4Z" fill="#8f9bc4" {...line} />
            <path d="M17 0L22 -21L36 -4Q28 2 17 0Z" fill="#4a5287" />
          </g>
        ))}
      </g>
    ),
  };
}

/** Pickpocket. Nobody will ever recognise you. */
export function masked(m: Member): Costume {
  const { x, y, s } = m.face;
  return {
    mask: (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M-46 -14C-34 -28 -12 -24 0 -15C12 -24 34 -28 46 -14C48 6 36 20 20 19C10 18 6 10 0 9C-6 10 -10 18 -20 19C-36 20 -48 6 -46 -14Z" fill="#2b2140" {...line} strokeWidth={4} />
      </g>
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Coins, the pot and the loot                                         */
/* ------------------------------------------------------------------ */

function Coin({ x, y, r = 13, turn = 0 }: { x: number; y: number; r?: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <ellipse rx={r} ry={r * 0.82} fill={GOLD} {...line} strokeWidth={3.5} />
      <ellipse rx={r * 0.52} ry={r * 0.4} fill="none" stroke="#c98a00" strokeWidth={2.5} />
    </g>
  );
}

const HEAP = [
  [52, 52, -20], [78, 44, 12], [104, 38, -8], [130, 45, 20], [154, 54, -14],
  [66, 34, 18], [92, 25, -16], [118, 26, 10], [142, 36, -22], [104, 13, 6],
] as const;

export type PotState = "full" | "smashed" | "low";

/** The Pot. 200 x 180, standing on y = 172. */
export function PotArt({ state = "full", className, style }: { state?: PotState; className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 200 180" ratio={0.9} className={className} style={style}>
      {state === "smashed" ? (
        <>
          <ellipse cx="100" cy="168" rx="92" ry="11" fill="#000" opacity=".3" />
          {[[62, 78, 14], [96, 58, -18], [132, 72, 24], [82, 34, -30], [122, 30, 12], [158, 44, -14], [40, 46, 20]].map(([x, y, t]) => (
            <Coin key={x} x={x} y={y} r={15} turn={t} />
          ))}
          <path d="M18 112L38 90L58 116L80 86L102 118L126 88L146 114L164 92L182 112C188 142 170 162 142 170H58C30 162 12 142 18 112Z" fill="#c9672f" {...line} />
          <path d="M142 170C170 162 188 142 182 112L164 92L154 104C156 136 146 158 120 170Z" fill="#7d3714" opacity=".45" />
          <path d="M84 130L98 142L90 154L104 168" fill="none" {...line} strokeWidth={4} />
          <path d="M-14 170C-18 154 -10 140 4 136L18 148L10 156L22 170Z" fill="#e58a4c" {...line} />
          <path d="M184 170L194 146L208 152L222 140C226 156 220 168 212 170Z" fill="#a84f20" {...line} />
          {[[36, 164, 8], [168, 166, -10]].map(([x, y, t]) => (
            <Coin key={x} x={x} y={y} r={14} turn={t} />
          ))}
        </>
      ) : (
        <>
          <ellipse cx="100" cy="168" rx="70" ry="10" fill="#000" opacity=".32" />
          {state === "full" && HEAP.map(([x, y, t]) => <Coin key={`${x}-${y}`} x={x} y={y} r={15} turn={t} />)}
          {state === "low" && <path d="M44 66h112v14H44z" fill={DARK} />}
          <path d="M34 72C10 96 14 150 58 170H142C186 150 190 96 166 72Z" fill="#c9672f" {...line} />
          <path d="M142 170C186 150 190 96 166 72H140C160 104 156 150 120 170Z" fill="#7d3714" opacity=".45" />
          <path d="M28 56H172C180 56 180 78 172 78H28C20 78 20 56 28 56Z" fill="#e58a4c" {...line} />
          <path d="M40 104C36 116 38 130 46 142" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="8" strokeLinecap="round" />
          <path d="M100 100c-20 0-24 24 0 26s20 26 0 26-20-6-22-12M100 90v72" fill="none" stroke={GOLD} strokeWidth="8" strokeLinecap="round" />
        </>
      )}
    </Art>
  );
}

/** One coin on its own: what's left when somebody has had the rest. */
export function CoinArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 60 60" ratio={1} className={className} style={style}>
      <circle cx="30" cy="30" r="25" fill={GOLD} {...line} />
      <circle cx="30" cy="30" r="15" fill="none" stroke="#c98a00" strokeWidth="4" />
      <path d="M14 24c2-5 6-8 11-9" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="4" strokeLinecap="round" />
    </Art>
  );
}

/** What a pickpocket walks away with. */
export function LootArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 120 120" ratio={1} className={className} style={style}>
      <path d="M46 34C16 48 4 84 18 106C28 116 92 116 102 106C116 84 104 48 74 34Z" fill="#b98a5a" {...line} />
      <path d="M92 110C112 92 108 58 78 38C92 60 92 92 70 113Z" fill="#6e4a26" opacity=".45" />
      <path d="M44 34L32 12C44 18 52 6 60 12C68 6 76 18 88 12L76 34Z" fill="#d3a673" {...line} />
      <path d="M42 34H78" {...line} strokeWidth={9} stroke={CORAL} />
      <path d="M60 58c-16 0-18 18 0 20s16 20 0 20-15-5-17-9M60 50v56" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </Art>
  );
}

/* ------------------------------------------------------------------ */
/* Home, and what goes off in it                                       */
/* ------------------------------------------------------------------ */

export function HouseArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 160 150" ratio={0.94} className={className} style={style}>
      <path d="M104 34V12h18v36" fill="#a84f6a" {...line} />
      <path d="M26 66h108v78H26z" fill="#6f7fd6" {...line} />
      <path d="M112 66h22v78h-34C116 120 118 92 112 66z" fill={INK} opacity=".25" />
      <path d="M12 70L80 14L148 70Z" fill={CORAL} {...line} />
      <path d="M44 84h32v28H44z" fill="#ffe39a" {...line} />
      <path d="M60 84v28M44 98h32" {...thin} />
      <path d="M92 90h28v54H92z" fill="#c98148" {...line} />
      <circle cx="112" cy="119" r="3.5" fill={GOLD} {...line} strokeWidth={2.5} />
    </Art>
  );
}

export function BellArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 120 120" ratio={1} className={className} style={style}>
      <path d="M14 46C10 34 14 22 24 14M106 46C110 34 106 22 96 14" fill="none" {...line} stroke={CORAL} strokeWidth={7} />
      <circle cx="60" cy="98" r="11" fill="#c98a00" {...line} />
      <path d="M60 18C36 18 32 40 32 58C32 74 26 80 18 90H102C94 80 88 74 88 58C88 40 84 18 60 18Z" fill={GOLD} {...line} />
      <path d="M46 34c-4 6-5 14-5 22" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="6" strokeLinecap="round" />
      <path d="M52 16c0-10 16-10 16 0" fill={GOLD} {...line} />
    </Art>
  );
}

/* ------------------------------------------------------------------ */
/* Hands                                                               */
/* ------------------------------------------------------------------ */

/** An open hand with a coin in it. */
export function ShareArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 120 110" ratio={0.92} className={className} style={style}>
      <circle cx="58" cy="30" r="22" fill={GOLD} {...line} />
      <path d="M58 18v24M46 30h24" {...line} stroke="#c98a00" />
      <path d="M14 66C24 58 34 62 44 66H70C82 66 82 80 70 80H52C70 82 80 76 92 64C102 56 112 66 104 76C92 92 78 102 56 102C36 102 24 96 14 94Z" fill="#fff" {...line} />
      <path d="M2 60h14v40H2z" fill={MINT} {...line} />
    </Art>
  );
}

/** A hand that has already closed. */
export function SnatchArt({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 120 110" ratio={0.92} className={className} style={style}>
      <path d="M36 2h48v18H36z" fill={CORAL} {...line} />
      <path d="M30 92l-10 12M60 96v12M90 92l10 12" {...line} stroke={GOLD} />
      <circle cx="44" cy="78" r="13" fill={GOLD} {...line} strokeWidth={4} />
      <circle cx="76" cy="78" r="13" fill={GOLD} {...line} strokeWidth={4} />
      <circle cx="60" cy="84" r="13" fill={GOLD} {...line} strokeWidth={4} />
      <path d="M38 20H82C98 26 104 44 100 62C98 74 86 74 85 62C84 76 70 78 69 64C67 78 53 78 51 64C50 76 36 76 35 62C32 72 18 70 20 56C20 40 26 26 38 20Z" fill="#fff" {...line} />
      <path d="M35 62V46M51 64V46M69 64V46M85 62V46" {...thin} />
    </Art>
  );
}

/** Somebody pointing straight down at somebody else. The sleeve is in the pointer's colour. */
export function PointArt({ color, className, style }: { color: string; className?: string; style?: CSSProperties }) {
  return (
    <Art box="0 0 60 78" ratio={1.3} className={className} style={style}>
      <path d="M12 -8h36v22H12z" fill={color} {...line} />
      <path d="M10 12h40c6 0 6 10 0 10H10c-6 0-6-10 0-10z" fill={PAPER} {...line} strokeWidth={4} />
      <path d="M12 22h36c5 8 4 18-1 22c-3 3-8 2-10-1V69c0 9-14 9-14 0V44c-2 3-8 3-11-1c-5-5-5-14 0-21z" fill="#fff" {...line} strokeWidth={4.5} />
      <path d="M23 45V33M37 44V33" {...thin} strokeWidth={3} />
    </Art>
  );
}
