/**
 * What this game draws itself: a palace with three gates, which are the three
 * places in front of everybody, the fire that eats the pile, a crown for
 * whoever is out first, and a blindfold for whoever plays blind.
 */

import type { CSSProperties, ReactNode } from "react";
import { isRed, rankLabel, rankOf, type Card, type Rank } from "@/cards/cards";
import { CardBack, SUIT_COLOURS } from "@/components/cards/CardFace";
import { Character, Glove, Hose, memberOf, type Costume, type Mood } from "@/components/cast/Character";
import { INK, line, type Member } from "@/components/cast/ink";
import { cx } from "@/components/ui";

const STONE = "#8f78dd";
const STONE_LIGHT = "#b79bff";
const STONE_DARK = "#6a55b4";
const HOLE = "#1a1138";

/* ------------------------------------------------------------------ */
/* What people wear                                                    */
/* ------------------------------------------------------------------ */

/** Round (0, 0), the middle of its lower edge. */
const CROWN = (
  <>
    <path d="M-36 2-45-40-21-21 0-50 21-21 45-40 36 2Q0 12-36 2Z" fill="#ffcc3d" {...line} />
    <path d="M-36 2-38-9Q0 2 38-9L36 2Q0 12-36 2Z" fill="#ff9f2e" {...line} strokeWidth={4} />
    <circle cx="-45" cy="-42" r="6.5" fill="#ff5470" {...line} strokeWidth={4} />
    <circle cx="0" cy="-53" r="8" fill="#62d2ff" {...line} strokeWidth={4} />
    <circle cx="45" cy="-42" r="6.5" fill="#ff5470" {...line} strokeWidth={4} />
  </>
);

/** Over both eyes, knotted at the side. Round (0, 0), the middle of a standard face. */
const BLINDFOLD = (
  <>
    <path d="M40-8C58-20 70-14 78-24 74-6 60 0 44 2Z" fill="#ff5470" {...line} />
    <path d="M42-2C58 0 66 12 76 12 64 22 50 14 40 6Z" fill="#e0365a" {...line} />
    <path d="M-47-15Q0-25 47-15L46 16Q0 8-46 16Z" fill="#ff5470" {...line} />
    <path d="M-38-6Q-20-12-6-11M10-10Q26-11 36-6" fill="none" stroke="#b81f45" strokeWidth="3.5" strokeLinecap="round" />
  </>
);

const crownOn = (m: Member) => <g transform={`translate(${m.crown.x} ${m.crown.y + 5}) rotate(-4)`}>{CROWN}</g>;
const blindOn = (m: Member) => <g transform={`translate(${m.face.x} ${m.face.y}) scale(${m.face.s})`}>{BLINDFOLD}</g>;

/** For whoever was out first. */
export const crowned = (m: Member): Costume => ({ hat: crownOn(m) });

/** For whoever plays blind: hands feel their way along. */
export function blind(m: Member): Costume {
  const { y, l, r } = m.arms;
  return {
    hat: blindOn(m),
    arms: {
      back: null,
      front: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 22} ${y + 22} ${l - 34} ${y - 12}`} />
          <Glove x={l - 36} y={y - 18} turn={-24} flip />
          <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 22} ${y + 22} ${r + 34} ${y - 12}`} />
          <Glove x={r + 36} y={y - 18} turn={24} />
        </>
      ),
    },
  };
}

/** Both, and one arm up in the air: the box on the shelf. Somebody holds something up and is very pleased with it. */
export function proud(m: Member): Costume {
  const { y, l, r } = m.arms;
  return {
    hat: (
      <>
        {crownOn(m)}
        {blindOn(m)}
      </>
    ),
    arms: {
      back: <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 34} ${y + 4} ${r + 32} ${y - 44}`} />,
      front: (
        <>
          <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 30} ${y + 12} ${l - 4} ${y + 32}`} />
          <Glove x={l - 2} y={y + 33} turn={70} flip />
        </>
      ),
    },
    held: <Glove x={r + 32} y={y - 50} turn={10} />,
  };
}

/** The same things for a round portrait: lies exactly on top of an <Avatar> as wide as its parent. */
export function Worn({ index, what }: { index: number; what: "crown" | "blindfold" }) {
  const m = memberOf(index);
  const { x, y, w } = m.crop;
  return (
    <svg viewBox={`${x - w / 2} ${y - w / 2} ${w} ${w}`} aria-hidden className="pal-worn">
      {what === "crown" ? <g transform={`translate(${x} ${y - w * 0.4}) scale(${(w / 130).toFixed(2)}) rotate(-6)`}>{CROWN}</g> : blindOn(m)}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Small cards                                                         */
/* ------------------------------------------------------------------ */

/** Nothing but the rank, readable at twelve pixels wide. 1em wide, 1.4em tall. */
export function Mini({ card, rank = card ? (rankOf(card) as Rank) : undefined, className, style }: { card?: Card; rank?: Rank; className?: string; style?: CSSProperties }) {
  const ten = rank === "T";
  return (
    <svg viewBox="0 0 20 28" aria-hidden className={className} style={{ display: "block", width: "1em", height: "1.4em", ...style }}>
      <rect x="0.75" y="0.75" width="18.5" height="26.5" rx="3.2" fill="#fffdf6" stroke={INK} strokeWidth="1.5" />
      <text
        x="10"
        y="21"
        textAnchor="middle"
        fontSize="20"
        fontWeight="800"
        fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif"
        fill={SUIT_COLOURS[card && isRed(card) ? "red" : "black"]}
        textLength={ten ? 16.5 : undefined}
        lengthAdjust="spacingAndGlyphs"
      >
        {rankLabel(rank!)}
      </text>
    </svg>
  );
}

/** Face down, as small as that. */
export function MiniBack({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 28" aria-hidden className={className} style={{ display: "block", width: "1em", height: "1.4em" }}>
      <rect x="0.75" y="0.75" width="18.5" height="26.5" rx="3.2" fill="#fffdf6" stroke={INK} strokeWidth="1.5" />
      <rect x="3.2" y="3.2" width="13.6" height="21.6" rx="1.6" fill="#5b45d6" />
      <circle cx="10" cy="14" r="4" fill="#ffcc3d" />
    </svg>
  );
}

/** A gate that somebody is through with. */
export function MiniGate({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 28" aria-hidden className={className} style={{ display: "block", width: "1em", height: "1.4em" }}>
      <path d="M2 27V11C2 5 5.500 2 10 2S18 5 18 11V27Z" fill="#ffffff0d" stroke="#ffffff3d" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Fire                                                                */
/* ------------------------------------------------------------------ */

function Tongue() {
  return (
    <svg viewBox="0 0 100 136" aria-hidden style={{ display: "block", width: "1em", height: "1.36em", overflow: "visible" }}>
      <path d="M52 3C60 30 88 44 90 82 91 112 72 132 49 132 25 132 8 113 11 82 13 62 25 55 27 34 36 43 41 49 42 59 53 44 57 25 52 3Z" fill="#ff4b2b" {...line} />
      <path d="M53 47C58 62 76 74 75 96 74 114 64 124 49 124 34 124 24 114 26 97 28 84 36 80 38 68 44 73 46 77 47 83 53 74 55 60 53 47Z" fill="#ffa62b" />
      <path d="M50 84C54 93 63 99 61 110 60 119 56 122 49 122 42 122 37 117 38 109 40 102 46 98 50 84Z" fill="#fff0a3" />
    </svg>
  );
}

/** One little flame, for a button and for "one more burns it". */
export const Flame = ({ className }: { className?: string }) => (
  <span aria-hidden className={cx("inline-block", className)}>
    <Tongue />
  </span>
);

const FIRE = [
  { x: 4, size: 0.44, late: -0.1 },
  { x: 72, size: 0.5, late: -0.35 },
  { x: 20, size: 0.62, late: -0.5 },
  { x: 54, size: 0.6, late: -0.22 },
  { x: 36, size: 0.72, late: -0.65 },
] as const;

/** A whole fire, 1em wide and about as tall, standing on its lower edge. */
export function Fire({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("pal-fire", className)}>
      {FIRE.map((f) => (
        <span key={f.x} style={{ left: `${f.x - 10}%`, fontSize: `${f.size}em`, "--late": `${f.late}s` } as CSSProperties}>
          <i>
            <Tongue />
          </i>
        </span>
      ))}
    </span>
  );
}

/** What is left of a pile that burned. 1em wide. */
export function Ashes({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("pal-ashes", className)}>
      <svg viewBox="0 0 120 60" style={{ display: "block", width: "1em", height: "0.5em", overflow: "visible" }}>
        <ellipse cx="60" cy="47" rx="58" ry="11" fill="#000" opacity="0.35" />
        <path d="M10 48C16 36 28 38 34 30 42 18 54 26 60 18 68 10 78 22 84 28 92 34 104 36 110 48 92 56 28 56 10 48Z" fill="#5a516e" {...line} strokeWidth={4} />
        <path d="M30 44q8-7 16-4M66 34q10-3 14 5M52 48h14" fill="none" stroke="#8a80a3" strokeWidth="4" strokeLinecap="round" />
        <path d="M44 34l7 3M86 44l7-2" stroke="#ff8a3d" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
      <i />
      <i />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* The palace                                                          */
/* ------------------------------------------------------------------ */

/** Battlements from x to x + w, with their feet at y. */
function teeth(x: number, w: number, y: number, n: number, h = 16): string {
  const step = w / (n * 2 - 1);
  let d = `M${x} ${y + 4}V${y - h}`;
  for (let i = 0; i < n; i++) d += `h${step}${i < n - 1 ? `v${h}h${step}v${-h}` : ""}`;
  return `${d}V${y + 4}Z`;
}

function Tower({ x, flag }: { x: number; flag: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M0 44V6" {...line} strokeWidth={4} />
      <path d="M1 8 30 17 1 27Z" fill={flag} {...line} strokeWidth={4} />
      <path d="M-40 96 0 38 40 96Z" fill="#ff5470" {...line} />
      <path d="M-34 94H34V236H-34Z" fill={STONE_LIGHT} {...line} />
      <path d="M12 96H32V234H12Z" fill={STONE_DARK} opacity="0.4" />
      <path d="M-10 146V130C-10 122-5 118 0 118S10 122 10 130V146Z" fill={HOLE} {...line} strokeWidth={4} />
    </g>
  );
}

/**
 * Where people go who are rid of all their cards: three gates open, and they
 * stand on top of the wall. 1em wide, 0.62em tall.
 */
export function Palace({ index, mood = "win", first, still, className, children }: { index: number; mood?: Mood; first?: boolean; still?: boolean; className?: string; children?: ReactNode }) {
  return (
    <span className={cx("pal-palace", className)}>
      <svg viewBox="0 0 400 248" aria-hidden>
        <Tower x={62} flag="#ffcc3d" />
        <Tower x={338} flag="#62d2ff" />
      </svg>
      {/* Everybody looks over the wall, the short ones too. */}
      <span className="pal-lord" style={{ marginBottom: `${Math.max(0, (memberOf(index).crown.y - 34) / 200).toFixed(2)}em` }}>
        <Character index={index} mood={mood} still={still} costume={first ? crowned : undefined} />
      </span>
      <svg viewBox="0 0 400 248" aria-hidden>
        <path d={teeth(98, 204, 168, 5)} fill={STONE} {...line} />
        <path d="M94 168H306V236H94Z" fill={STONE} {...line} />
        <path d="M112 184h18M150 180h14M232 182h18M276 188h16" stroke={STONE_LIGHT} strokeWidth="5" strokeLinecap="round" opacity="0.8" />
        {[138, 200, 262].map((x) => (
          <path key={x} d={`M${x - 20} 236V212C${x - 20} 199 ${x - 11} 193 ${x} 193S${x + 20} 199 ${x + 20} 212V236Z`} fill={HOLE} {...line} />
        ))}
        <path d="M14 237H386" {...line} strokeWidth={6} />
      </svg>
      {children}
    </span>
  );
}

/** How the cards of a heap lie: x and y from its middle in heads, and the turn. The first ones lie at the back. */
const HEAPED = [
  [-0.4, -0.02, -52],
  [0.42, -0.04, 48],
  [-0.2, -0.06, -22],
  [0.22, -0.05, 26],
  [0, 0.02, 4],
  [-0.3, 0.1, -66],
  [0.32, 0.1, 70],
  [-0.12, 0.12, -14],
  [0.14, 0.12, 18],
] as const;

/** Whoever is left with the cards, up to the neck in them. 1em wide, 1em tall. */
export function Heap({ index, cards, className }: { index: number; cards: number; className?: string }) {
  return (
    <span aria-hidden className={cx("pal-heap", className)}>
      <Character index={index} mood="sad" className="pal-buried" />
      {HEAPED.slice(0, cards).map(([x, y, turn]) => (
        <span key={`${x}${y}`} style={{ transform: `translate(${x}em, ${y}em) rotate(${turn}deg)` }}>
          <CardBack />
        </span>
      ))}
    </span>
  );
}
