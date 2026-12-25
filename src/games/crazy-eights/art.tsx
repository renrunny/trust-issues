/**
 * The posters of Crazy Eights: for every house rule a playing card that does what the rule says. Cards
 * have faces, gloves and shoes like the rest of the cast. No hooks, so they draw anywhere.
 */

import type { ReactNode } from "react";
import { FaceArt, Glove, Hose, type Mood } from "@/components/cast/Character";
import { INK, line } from "@/components/cast/ink";
import type { View } from "./rules";

type Rule = View["rules"][number];

const PAPER = "#fffdf6";
const RED = "#d9203f";
const GOLD = "#ffcc3d";
const BACK = "#5b45d6";
/** Gloves need sleeves: arms and legs of a card are the colour of its paper, a little in the shade. */
const LIMB = "#ffe7bf";
/** Below the rank, which has to be readable from the couch. */
const FACE = { face: { x: 4, y: 20, s: 1 }, limb: LIMB };

/** The ground each poster is printed on. */
export const POSTER: Record<Rule["id"], string> = {
  twos: "#ff9466",
  threes: "#62d2ff",
  fours: "#a5e06a",
  fives: "#ff9fc0",
  sixes: "#c9a2ff",
  sevens: "#4fd8c4",
  nines: "#a9b8e8",
  tens: "#ffb84d",
  jacks: "#ff9a9a",
  queens: "#f3a6f0",
  kings: "#a596ff",
  aces: "#7cc0ff",
};

function Shoe({ x, y, turn = 0, flip }: { x: number; y: number; turn?: number; flip?: boolean }) {
  return <path d="M-9 6c-3-10 3-17 13-16 11 1 20 7 20 16z" transform={`translate(${x} ${y}) rotate(${turn}) scale(${flip ? -1 : 1} 1)`} fill="#ff5470" {...line} strokeWidth={4.5} />;
}

/** Standing still. A running card brings its own legs. */
const LEGS = (
  <>
    <Hose colour={LIMB} d="M-20 70Q-22 86 -22 98" />
    <Shoe x={-22} y={102} flip />
    <Hose colour={LIMB} d="M20 70Q22 86 22 98" />
    <Shoe x={22} y={102} />
  </>
);

/** An arm from the side of a card to a glove at (x, y). `bend` pulls the elbow down. */
function Arm({ side, x, y, bend = 14, turn = 0, finger, s = 1 }: { side: -1 | 1; x: number; y: number; bend?: number; turn?: number; finger?: boolean; s?: number }) {
  const from = side * 50;
  return (
    <>
      <Hose colour={LIMB} d={`M${from} 24Q${(from + x) / 2 + side * 6} ${(24 + y) / 2 + bend} ${x} ${y}`} />
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <Glove x={0} y={0} turn={turn} flip={side < 0} finger={finger} />
      </g>
    </>
  );
}

/** A card with a face. It shows its rank and no suit, because a rule is about all four of them. */
function Fellow({ rank, mood, x, y, turn = 0, s = 1, colour = "#1b1330", mark, behind, legs = LEGS, over, children }: {
  rank: string;
  mood: Mood;
  x: number;
  y: number;
  turn?: number;
  s?: number;
  colour?: string;
  /** A suit beside the rank, for the one rule that is about colours. */
  mark?: ReactNode;
  /** Arms that reach behind the card. */
  behind?: ReactNode;
  legs?: ReactNode;
  /** On top of the face. */
  over?: ReactNode;
  children?: ReactNode;
}) {
  const wide = rank.length > 1;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
      {behind}
      {legs}
      <rect x="-54" y="-74" width="108" height="148" rx="13" fill={PAPER} {...line} />
      <text
        x={wide ? -46 : -25}
        y="-23"
        textAnchor={wide ? "start" : "middle"}
        textLength={wide ? 54 : undefined}
        lengthAdjust="spacingAndGlyphs"
        fontSize="56"
        fontWeight="800"
        fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif"
        fill={colour}
      >
        {rank}
      </text>
      {mark}
      <FaceArt member={FACE} mood={mood} lively={false} />
      {over}
      {children}
    </g>
  );
}

/** Any other card, from behind. Some of them have an opinion about what is going on. */
function Back({ x, y, turn = 0, s = 1, mood }: { x: number; y: number; turn?: number; s?: number; mood?: Mood }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
      <rect x="-34" y="-47" width="68" height="94" rx="10" fill={PAPER} {...line} />
      <rect x="-26" y="-39" width="52" height="78" rx="5" fill={BACK} />
      {mood ? (
        <FaceArt member={{ face: { x: 0, y: -4, s: 0.72 }, limb: "#8d7bff" }} mood={mood} lively={false} />
      ) : (
        <path d="M-26 -13L0 -39L26 -13M-26 13L0 -13L26 13M-26 39L0 13L26 39" fill="none" stroke="#8d7bff" strokeWidth="6" />
      )}
    </g>
  );
}

const fan = [-20, 0, 20];

/** Three cards in a glove. */
function Fan({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {fan.map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <Back x={0} y={-42} s={0.72} />
        </g>
      ))}
    </g>
  );
}

/** A thick arrow along a path, for posters that go round in circles. The head is at the end, pointing along `turn`. */
function Arrow({ d, x, y, turn, colour = GOLD, w = 15 }: { d: string; x: number; y: number; turn: number; colour?: string; w?: number }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={d} fill="none" stroke={INK} strokeWidth={w + 10} />
      <path d="M-4 -21L24 0L-4 21Z" transform={`translate(${x} ${y}) rotate(${turn})`} fill={INK} stroke={INK} strokeWidth="15" />
      <path d={d} fill="none" stroke={colour} strokeWidth={w} />
      <path d="M-4 -21L24 0L-4 21Z" transform={`translate(${x} ${y}) rotate(${turn})`} fill={colour} stroke={colour} strokeWidth="5" />
    </g>
  );
}

const HEART = "M0 44C-15 29-47 9-47-17-47-34-34-45-21-45-11-45-3-39 0-30 3-39 11-45 21-45 34-45 47-34 47-17 47 9 15 29 0 44Z";
const DIAMOND = "M0-49C9-31 23-13 40 0 23 13 9 31 0 49-9 31-23 13-40 0-23-13-9-31 0-49Z";
/** Beside the rank. */
const pip = (d: string) => <path d={d} transform="translate(22 -44) scale(0.38)" fill={RED} />;

/** Speed lines. */
const Whoosh = ({ d }: { d: string }) => <path d={d} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity="0.85" />;

/** The scenes, in a box of 320 by 220. */
const SCENES: Record<Rule["id"], ReactNode> = {
  twos: (
    <>
      <Back x={258} y={148} turn={16} mood="shock" />
      <Back x={214} y={84} turn={-10} mood="shock" />
      <Fellow
        rank="2"
        mood="point"
        x={104}
        y={100}
        turn={-5}
        behind={<Arm side={-1} x={-84} y={-14} bend={26} turn={-30} />}
        over={
          <g transform="translate(4 43) scale(0.94)">
            <path d="M-46 -16Q0 -4 46 -16Q52 32 0 32Q-52 32 -46 -16Z" fill="#7a1030" {...line} />
            <path d="M-42 -13L-33 3L-23 -10L-12 6L0 -8L12 6L23 -10L33 3L42 -13Q0 -3 -42 -13Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M-34 21L-24 8L-12 24L0 11L12 24L24 8L34 21Q20 30 0 30Q-20 30 -34 21Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          </g>
        }
      >
        <Arm side={1} x={74} y={-8} bend={20} turn={30} />
      </Fellow>
    </>
  ),
  threes: (
    <>
      <Back x={52} y={74} turn={-24} s={0.86} />
      <Back x={268} y={74} turn={24} s={0.86} />
      <Back x={226} y={36} turn={52} s={0.62} />
      <Whoosh d="M44 132V152M276 132V152" />
      <Fellow
        rank="3"
        mood="win"
        x={160}
        y={112}
        s={0.94}
        behind={
          <>
            <Arm side={-1} x={-82} y={-40} bend={24} turn={-14} />
            <Arm side={1} x={82} y={-40} bend={24} turn={14} />
          </>
        }
      />
    </>
  ),
  fours: (
    <>
      <Arrow d="M226 38A100 96 0 1 0 258 92" x={258} y={86} turn={-86} w={17} />
      <Fellow
        rank="4"
        mood="happy"
        x={156}
        y={108}
        s={0.82}
        turn={10}
        legs={
          <>
            <Hose colour={LIMB} d="M-20 70Q-44 84 -62 72" />
            <Shoe x={-68} y={70} turn={84} />
            <Hose colour={LIMB} d="M20 70Q50 74 50 98" />
            <Shoe x={50} y={104} turn={-16} />
          </>
        }
        behind={<Arm side={-1} x={-82} y={36} bend={24} turn={-120} />}
      >
        <Arm side={1} x={82} y={-2} bend={26} turn={20} />
      </Fellow>
    </>
  ),
  fives: (
    <>
      <Back x={262} y={66} turn={14} s={0.62} />
      <Whoosh d="M248 14V24M266 10V22M284 14V24" />
      <Back x={262} y={152} turn={6} s={0.98} mood="shock" />
      <Fellow rank="5" mood="point" x={86} y={106} turn={-6} s={0.94} behind={<Arm side={-1} x={-68} y={56} bend={18} turn={-120} />}>
        <Arm side={1} x={104} y={36} bend={-2} turn={10} finger s={1.7} />
      </Fellow>
    </>
  ),
  sixes: (
    <>
      <Fellow rank="6" mood="happy" x={104} y={106} turn={-4} s={0.94} behind={<Arm side={-1} x={-70} y={52} bend={16} turn={-120} />} />
      <g transform="translate(228 128) rotate(5)">
        <rect x="-40" y="-26" width="80" height="66" rx="6" fill="#ff5470" {...line} />
        <rect x="-47" y="-42" width="94" height="24" rx="6" fill="#ff7b92" {...line} />
        <path d="M-9 -42H9V40H-9Z" fill={GOLD} {...line} strokeWidth={4} />
        <path d="M0 -44C-16 -78 -46 -72 -36 -54C-30 -44 -12 -43 0 -44C12 -43 30 -44 36 -54C46 -72 16 -78 0 -44Z" fill={GOLD} {...line} strokeWidth={4.5} />
        <circle cx="0" cy="-46" r="7" fill={GOLD} {...line} strokeWidth={4} />
      </g>
      <g transform="translate(104 106) rotate(-4) scale(0.94)">
        <Arm side={1} x={90} y={52} bend={22} turn={64} />
      </g>
    </>
  ),
  sevens: (
    <>
      <Arrow d="M72 46Q160 -8 238 38" x={238} y={38} turn={34} w={12} />
      <Arrow d="M250 184Q160 226 82 190" x={82} y={190} turn={206} w={12} colour="#ff5470" />
      <Fellow
        rank="7"
        mood="sly"
        x={160}
        y={114}
        s={0.78}
        legs={null}
        behind={
          <>
            <Hose colour={LIMB} d="M-50 24Q-78 44 -112 30" />
            <Hose colour={LIMB} d="M50 24Q78 44 112 30" />
          </>
        }
      />
      <Fan x={56} y={146} turn={-12} />
      <Fan x={264} y={146} turn={12} />
      <Glove x={64} y={140} turn={20} flip />
      <Glove x={256} y={140} turn={-20} />
    </>
  ),
  nines: (
    <>
      <Fellow
        rank="9"
        mood="deadpan"
        x={150}
        y={104}
        behind={<Arm side={-1} x={-82} y={-26} bend={30} turn={-10} s={1.25} />}
        over={
          <g transform="translate(4 18)" fill="none" stroke={INK} strokeWidth="5">
            <circle cx="-19" cy="0" r="21" />
            <circle cx="19" cy="0" r="21" />
            <path d="M-38 -5L-52 -10M38 -5L48 -9" />
            <path d="M-38 -34L-8 -24M38 -34L8 -24" strokeWidth="8" strokeLinecap="round" />
          </g>
        }
      >
        <g transform="translate(92 -10) rotate(14)">
          <rect x="-11" y="-74" width="22" height="128" rx="3" fill={GOLD} {...line} />
          <path d="M-11 -58H-1M-11 -42H3M-11 -26H-1M-11 -10H3" {...line} strokeWidth={3.5} />
        </g>
        <Arm side={1} x={90} y={22} bend={22} turn={10} />
      </Fellow>
    </>
  ),
  tens: (
    <>
      <Back x={44} y={118} turn={-8} />
      <Back x={278} y={118} turn={8} />
      <Whoosh d="M22 40H78M6 58H52M238 40H294M268 58H314" />
      <Fellow rank="10" mood="wave" x={160} y={92} s={0.86} behind={<Arm side={1} x={80} y={-34} bend={26} turn={10} />}>
        <Arm side={-1} x={-66} y={54} bend={16} turn={-110} />
      </Fellow>
      <rect x="-20" y="174" width="360" height="30" rx="15" fill="#3f3675" {...line} strokeWidth={6} />
      {[20, 76, 132, 188, 244, 300].map((x) => (
        <circle key={x} cx={x} cy="189" r="8" fill={GOLD} {...line} strokeWidth={4} />
      ))}
    </>
  ),
  jacks: (
    <>
      <path d={HEART} transform="translate(160 30) scale(0.46)" fill="#ff5470" {...line} strokeWidth={10} />
      <Fellow rank="J" colour={RED} mark={pip(HEART)} mood="happy" x={98} y={116} turn={-7} s={0.88} behind={<Arm side={-1} x={-70} y={52} bend={16} turn={-120} />} />
      <Hose colour={LIMB} d="M140 118Q170 98 210 104" />
      <Fellow rank="5" colour={RED} mark={pip(DIAMOND)} mood="win" x={218} y={116} turn={6} s={0.88} behind={<Arm side={1} x={80} y={-30} bend={26} turn={14} />} />
      <Glove x={172} y={104} turn={100} />
    </>
  ),
  queens: (
    <>
      <path d="M36 172Q72 26 160 26Q252 26 286 158" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeDasharray="2 19" />
      <path d="M270 140L288 166L302 138" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <Back x={158} y={176} turn={-5} s={0.8} mood="shock" />
      <Fellow
        rank="Q"
        mood="win"
        x={160}
        y={68}
        s={0.68}
        turn={9}
        legs={
          <>
            <Hose colour={LIMB} d="M-22 70Q-34 92 -58 84" />
            <Shoe x={-64} y={82} turn={76} />
            <Hose colour={LIMB} d="M22 70Q44 90 64 74" />
            <Shoe x={70} y={74} turn={-50} />
          </>
        }
        behind={
          <>
            <Arm side={-1} x={-84} y={-34} bend={26} turn={-14} />
            <Arm side={1} x={84} y={-34} bend={26} turn={14} />
          </>
        }
      />
    </>
  ),
  kings: (
    <>
      <Back x={272} y={186} turn={78} s={0.78} mood="sad" />
      <Fellow
        rank="K"
        mood="happy"
        x={114}
        y={114}
        s={0.92}
        turn={-4}
        behind={<Arm side={-1} x={-70} y={52} bend={16} turn={-120} />}
        over={
          <g transform="translate(4 -72)">
            <path d="M-36 4L-44 -36L-20 -18L0 -44L20 -18L44 -36L36 4Q0 13 -36 4Z" fill={GOLD} {...line} />
            <circle cx="0" cy="-46" r="7" fill="#ff5470" {...line} strokeWidth={4} />
          </g>
        }
      />
      <g transform="translate(206 122) rotate(-20)">
        <path d="M0 -92V46" stroke={INK} strokeWidth="16" strokeLinecap="round" />
        <path d="M0 -92V46" stroke="#c98a4b" strokeWidth="7" strokeLinecap="round" />
        <path d="M-15 42H15L30 88H-30Z" fill={GOLD} {...line} />
        <path d="M-15 88L-9 58M0 88V58M15 88L9 58" fill="none" {...line} strokeWidth={3.5} />
      </g>
      <g transform="translate(114 114) rotate(-4) scale(0.92)">
        <Arm side={1} x={90} y={-6} bend={24} turn={20} />
      </g>
      <g fill="#fff" {...line} strokeWidth={4}>
        <path d="M262 142c-9 0-10-13 0-14 2-10 17-10 19-1 10-1 11 14 1 15z" />
      </g>
    </>
  ),
  aces: (
    <>
      <Arrow d="M56 150A112 88 0 0 1 92 38" x={96} y={34} turn={-42} w={16} />
      <Arrow d="M264 70A112 88 0 0 1 228 182" x={224} y={186} turn={138} w={16} />
      <Fellow
        rank="A"
        mood="happy"
        x={160}
        y={102}
        s={0.8}
        turn={172}
        behind={
          <>
            <Arm side={-1} x={-66} y={-78} bend={-2} turn={-14} />
            <Arm side={1} x={66} y={-78} bend={-2} turn={14} />
          </>
        }
      />
    </>
  ),
};

/** What a rule looks like. Fills the box it is put in; the ground is the poster's own colour. */
export function RuleArt({ id, className }: { id: Rule["id"]; className?: string }) {
  return (
    <svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" aria-hidden className={className} style={{ display: "block", background: POSTER[id] }}>
      <g fill="#fff" opacity="0.2">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d="M0 0L-26 -300H26Z" transform={`translate(160 118) rotate(${i * 36 + 12})`} />
        ))}
      </g>
      {SCENES[id]}
    </svg>
  );
}

/** Whoever is in the lead. Sizes with the text beside it. */
export function CrownSign() {
  return (
    <svg viewBox="-50 -52 100 66" role="img" aria-label="in the lead" style={{ display: "inline-block", width: "1.35em", height: "0.9em", verticalAlign: "-0.05em" }}>
      <path d="M-36 6L-44 -36L-20 -18L0 -46L20 -18L44 -36L36 6Q0 14 -36 6Z" fill={GOLD} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}
