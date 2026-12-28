"use client";

/**
 * Whoever rides on him. They sit on his back the way one sits on a wall, with
 * their feet towards us, and hold on. They have faces of their own here,
 * because what they look at says what is going on.
 *
 * Two drawings each: the body behind the dog and the hands and feet in front
 * of him, with the dog between them. Figures keep the units of the cast, 200
 * wide, and (0, 0) is the middle of what they sit on.
 */

import { memo } from "react";
import { Glove, Hose, memberOf } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { RIDER } from "./stage";

type Member = ReturnType<typeof memberOf>;
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** What they sit on, in figure units. */
const seatOf = (m: Member): number => (m.legs ? m.legs.y - 1 : 178);
/** So far they go down when he lies flat, in points: until their chin is on his back. */
export const ducks = (index: number): number => {
  const m = memberOf(index);
  return (seatOf(m) - Math.min(seatOf(m) - 26, m.face.y + 42 * m.face.s)) * RIDER;
};

/** The highest point of their head, or of what they wear on it. */
const crownOf = (m: Member): number => Math.min(m.crown.y, m.face.y - 50 * m.face.s) - 8;
/** So high that is over what they sit on, in points. */
export const tall = (index: number): number => {
  const m = memberOf(index);
  return (seatOf(m) - crownOf(m)) * RIDER;
};

/* ------------------------------------------------------------------ */
/* Faces                                                               */
/* ------------------------------------------------------------------ */

/** Left is where he walks to, right is where he comes from. */
export type Look =
  | "easy"
  /** Something is coming, on the ground or overhead. */
  | "low"
  | "high"
  /** At whoever is before them, and behind them. */
  | "ahead"
  | "behind"
  /** The same, at somebody who has tripped, and has a face like that. */
  | "really-ahead"
  | "really-behind"
  /** Flat on his back. */
  | "duck"
  /** Not a sound. */
  | "hush"
  | "ouch"
  /** It was only the one time. */
  | "sorry"
  | "snore"
  | "shock"
  | "glad"
  | "cheer"
  /** There is a sausage under their feet. */
  | "whee"
  /** It is dark, and they are the last to know. */
  | "dark";

interface Face {
  eyes: "open" | "wide" | "half" | "smile" | "shut" | "tight";
  /** Where the pupils are, up to 8 either way. */
  at: readonly [number, number];
  /** Degrees. Positive is stern, negative is worried. Null for no brows. */
  brow: number | null;
  up?: number;
  mouth: "smirk" | "grin" | "laugh" | "oh" | "flat" | "wobble" | "none" | "snore" | "side";
}

const FACES: Readonly<Record<Look, Face>> = {
  easy: { eyes: "open", at: [-4, 1], brow: -5, up: 2, mouth: "smirk" },
  low: { eyes: "open", at: [-7, 6], brow: 8, up: 0, mouth: "side" },
  high: { eyes: "wide", at: [-7, -8], brow: -10, up: 7, mouth: "oh" },
  ahead: { eyes: "open", at: [-9, 0], brow: -6, up: 4, mouth: "flat" },
  behind: { eyes: "open", at: [9, 0], brow: -6, up: 4, mouth: "flat" },
  "really-ahead": { eyes: "half", at: [-9, 2], brow: 3, up: 4, mouth: "side" },
  "really-behind": { eyes: "half", at: [9, 2], brow: 3, up: 4, mouth: "side" },
  duck: { eyes: "wide", at: [0, -10], brow: -12, up: 5, mouth: "wobble" },
  hush: { eyes: "wide", at: [0, 9], brow: -14, up: 8, mouth: "none" },
  ouch: { eyes: "tight", at: [0, 0], brow: -14, up: 5, mouth: "laugh" },
  sorry: { eyes: "open", at: [-2, 7], brow: -16, up: 5, mouth: "wobble" },
  snore: { eyes: "shut", at: [0, 0], brow: null, mouth: "snore" },
  shock: { eyes: "wide", at: [0, 0], brow: -12, up: 9, mouth: "oh" },
  glad: { eyes: "smile", at: [0, 0], brow: -8, up: 6, mouth: "grin" },
  cheer: { eyes: "smile", at: [0, 0], brow: -8, up: 7, mouth: "laugh" },
  whee: { eyes: "wide", at: [2, 9], brow: -8, up: 8, mouth: "grin" },
  dark: { eyes: "wide", at: [-8, 0], brow: -12, up: 6, mouth: "wobble" },
};

function Eye({ side, face, lid }: { side: -1 | 1; face: Face; lid: string }) {
  const x = side * 18;
  if (face.eyes === "smile") return <path d={`M${x - 11} 2q11 -17 22 0`} fill="none" {...line} strokeWidth={5.5} />;
  if (face.eyes === "shut") return <path d={`M${x - 11} -3q11 11 22 0`} fill="none" {...line} />;
  if (face.eyes === "tight") return <path d={side < 0 ? "M-28 -10L-10 -1L-28 8" : "M28 -10L10 -1L28 8"} fill="none" {...line} strokeWidth={5.5} />;
  const wide = face.eyes === "wide";
  const [rx, ry] = wide ? [14.5, 18] : [12.5, 15.5];
  const pupil = wide ? 5.6 : 7;
  const [px, py] = [x + face.at[0] * 0.72, -1 + face.at[1] * 0.9];
  return (
    <g>
      <ellipse cx={x} cy={-2} rx={rx} ry={ry} fill="#fff" {...line} strokeWidth={4.5} />
      <circle cx={px} cy={py} r={pupil} fill={INK} />
      <circle cx={px - pupil * 0.35} cy={py - pupil * 0.4} r={pupil * 0.34} fill="#fff" />
      {face.eyes === "half" && <path d={`M${x - rx - 1} -3a${rx + 1} ${ry + 1} 0 0 1 ${2 * rx + 2} 0z`} fill={lid} {...line} strokeWidth={4.5} />}
    </g>
  );
}

const MOUTH = "#7a1030";
function Mouth({ kind }: { kind: Face["mouth"] }) {
  switch (kind) {
    case "none":
      return null;
    case "smirk":
      return <path d="M-13 23c8 7 20 6 27 -4" fill="none" {...line} />;
    case "side":
      return <path d="M-12 27q12 -5 22 -1" fill="none" {...line} />;
    case "flat":
      return <path d="M-9 25h18" fill="none" {...line} />;
    case "wobble":
      return <path d="M-14 28q5 -7 9 0t9 0t9 0" fill="none" {...line} />;
    case "oh":
      return <ellipse cy="28" rx="7.5" ry="9" fill={MOUTH} {...line} strokeWidth={4.5} />;
    case "snore":
      return <ellipse cy="24" rx="7" ry="6" fill={MOUTH} {...line} strokeWidth={4.5} />;
    case "grin":
      return (
        <g>
          <path d="M-17 19c10 3 24 3 34 0c-1 13 -8 19 -17 19s-16 -6 -17 -19z" fill={MOUTH} {...line} strokeWidth={4.5} />
          <path d="M-13.5 21c8 2 19 2 27 0l-1.5 5c-7 1.5 -17 1.5 -24 0z" fill="#fff" />
        </g>
      );
    case "laugh":
      return (
        <g>
          <path d="M-20 15c13 4 27 4 40 0c0 18 -8 28 -20 28S-20 33 -20 15z" fill={MOUTH} {...line} strokeWidth={4.5} />
          <path d="M-10 36c4 -7 16 -7 20 0c-5 6 -15 6 -20 0z" fill="#ff7b92" />
          <path d="M-16 17.5c10 3 22 3 32 0l-1.5 5.5c-9 2 -20 2 -29 0z" fill="#fff" />
        </g>
      );
  }
}

/** The pigeon and the duck have a beak instead, open when it is loud. */
function Beak({ open }: { open: boolean }) {
  return open ? (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-13 26h26c-2 12 -8 18 -13 18s-11 -6 -13 -18z" fill={MOUTH} />
      <path d="M-16 24c4 -14 28 -14 32 0c-8 4 -24 4 -32 0z" />
    </g>
  ) : (
    <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
      <path d="M-15 20c4 -12 26 -12 30 0L0 38z" />
      <path d="M-14 21c8 4 20 4 28 0" fill="none" strokeWidth={3.5} />
    </g>
  );
}

function FaceOf({ m, look }: { m: Member; look: Look }) {
  const face = FACES[look];
  const up = face.up ?? 0;
  return (
    <g transform={`translate(${m.face.x} ${m.face.y}) scale(${m.face.s})`}>
      <Eye side={-1} face={face} lid={m.limb} />
      <Eye side={1} face={face} lid={m.limb} />
      {face.brow !== null && (
        <g fill="none" {...line} strokeWidth={5.5}>
          <path d="M-29 -22q11 -5 21 0" transform={`translate(0 ${-up}) rotate(${face.brow} -18 -22)`} />
          <path d="M8 -22q10 -5 21 0" transform={`translate(0 ${-up}) rotate(${-face.brow} 18 -22)`} />
        </g>
      )}
      {m.beak ? <Beak open={face.mouth === "oh" || face.mouth === "laugh" || face.mouth === "grin" || face.mouth === "snore"} /> : <Mouth kind={face.mouth} />}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Hands and feet                                                      */
/* ------------------------------------------------------------------ */

export type Hands =
  /** On his back, left and right of them. */
  | "hold"
  | "up"
  /** On their mouth. */
  | "hush"
  /** Round his back, with their chin between them. */
  | "hug"
  /** Pointing back along the dog, and forward. */
  | "point-behind"
  | "point-ahead"
  /** In their lap, asleep. */
  | "lap"
  /** One of them on his side. */
  | "pat";
export type Feet = "hang" | "lift" | "fly" | "none";

function Arm({ from, to, bend, colour, turn, flip, finger }: { from: readonly [number, number]; to: readonly [number, number]; bend: readonly [number, number]; colour: string; turn: number; flip?: boolean; finger?: boolean }) {
  return (
    <>
      <Hose colour={colour} d={`M${from[0]} ${from[1]}Q${bend[0]} ${bend[1]} ${to[0]} ${to[1]}`} />
      <Glove x={to[0]} y={to[1]} turn={turn} flip={flip} finger={finger} />
    </>
  );
}

function Arms({ m, hands, seat }: { m: Member; hands: Hands; seat: number }) {
  const { y } = m.arms;
  const [l, r] = [m.arms.l + 5, m.arms.r - 5];
  const chin = Math.min(seat - 26, m.face.y + 42 * m.face.s);
  const c = m.limb;
  // Some of them are so low that their shoulders are nearly on his back.
  const top = Math.min(y, seat - 30);
  const left = <Arm colour={c} from={[l, top]} bend={[l - 30, top + 12]} to={[l - 17, seat - 3]} turn={186} />;
  const right = <Arm colour={c} from={[r, top]} bend={[r + 30, top + 12]} to={[r + 17, seat - 3]} turn={-186} flip />;
  switch (hands) {
    case "hold":
      return (
        <>
          {left}
          {right}
        </>
      );
    case "lap":
      return (
        <>
          <Arm colour={c} from={[l, top]} bend={[l - 22, top + 26]} to={[86, seat - 8]} turn={100} />
          <Arm colour={c} from={[r, top]} bend={[r + 22, top + 26]} to={[114, seat - 8]} turn={-100} flip />
        </>
      );
    case "up":
      return (
        <>
          <Arm colour={c} from={[l, top]} bend={[l - 36, top - 10]} to={[l - 30, top - 62]} turn={-16} flip />
          <Arm colour={c} from={[r, top]} bend={[r + 36, top - 10]} to={[r + 30, top - 62]} turn={16} />
        </>
      );
    case "hush": {
      const [fx, fy, s] = [m.face.x, m.face.y, m.face.s];
      return (
        <>
          <Arm colour={c} from={[l, top]} bend={[l - 26, top + 14]} to={[fx - 10 * s, fy + 31 * s]} turn={62} flip />
          <Arm colour={c} from={[r, top]} bend={[r + 26, top + 14]} to={[fx + 11 * s, fy + 33 * s]} turn={-62} />
        </>
      );
    }
    case "hug":
      return (
        <>
          <Arm colour={c} from={[l + 2, chin - 6]} bend={[l - 24, chin - 16]} to={[l - 26, chin + 8]} turn={190} />
          <Arm colour={c} from={[r - 2, chin - 6]} bend={[r + 24, chin - 16]} to={[r + 26, chin + 8]} turn={-190} flip />
        </>
      );
    case "point-behind":
      return (
        <>
          {left}
          <Arm colour={c} from={[r, top]} bend={[r + 18, top + 4]} to={[r + 38, top - 8]} turn={-6} finger />
        </>
      );
    case "point-ahead":
      return (
        <>
          <Arm colour={c} from={[l, top]} bend={[l - 18, top + 4]} to={[l - 38, top - 8]} turn={6} flip finger />
          {right}
        </>
      );
    case "pat":
      return (
        <>
          <g className="long-dog-pat" style={{ transformOrigin: `${l}px ${top}px` }}>
            <Arm colour={c} from={[l, top]} bend={[l - 40, top - 2]} to={[l - 52, top + 30]} turn={-150} flip />
          </g>
          {right}
        </>
      );
  }
}

/** Over his side, up in the air because of a sausage, or wherever they fly. */
function Legs({ m, feet, seat }: { m: Member; feet: Feet; seat: number }) {
  if (!m.legs || feet === "none") return null;
  if (feet === "lift")
    // Straight at us: all there is to see is soles.
    return (
      <>
        {([-1, 1] as const).map((side) => (
          <g key={side} transform={`translate(${100 + side * 21} ${seat - 17}) rotate(${side * 14})`}>
            <path d="M-13 14C-17 2 -16 -22 0 -23C16 -22 17 2 13 14C8 23 -8 23 -13 14Z" fill={m.shoes} {...line} strokeWidth={4.5} />
            <path d="M-7 12q7 6 14 0M-8 -9q8 -5 16 0" fill="none" {...line} strokeWidth={3.5} strokeOpacity={0.45} />
          </g>
        ))}
      </>
    );
  const shape = {
    hang: { d: "M0 0Q3 26 2 40", x: 2, y: 47, turn: 0 },
    fly: { d: "M0 0Q18 6 38 -4", x: 43, y: -5, turn: -96 },
  }[feet];
  return (
    <>
      {([-1, 1] as const).map((side) => (
        <g key={side} transform={`translate(${side < 0 ? m.legs!.l : m.legs!.r} ${seat - 2}) scale(${side} 1)`}>
          <Hose colour={m.limb} d={shape.d} />
          <path d="M-9 8c-3 -11 4 -18 14 -17c11 1 19 8 19 17z" transform={`translate(${shape.x} ${shape.y}) rotate(${shape.turn})`} fill={m.shoes} {...line} strokeWidth={4.5} />
        </g>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Both halves                                                         */
/* ------------------------------------------------------------------ */

const BOX = { viewBox: "-100 -190 200 200", width: 200 * RIDER, height: 200 * RIDER } as const;

export const RiderBody = memo(function RiderBody({ index, look }: { index: number; look: Look }) {
  const m = memberOf(index);
  return (
    <svg {...BOX} className="long-dog-figure" aria-hidden>
      <g transform={`translate(-100 ${-seatOf(m)})`}>
        {m.body}
        <FaceOf m={m} look={look} />
        {m.over}
      </g>
    </svg>
  );
});

export const RiderLimbs = memo(function RiderLimbs({ index, hands, feet, snores }: { index: number; hands: Hands; feet: Feet; snores?: boolean }) {
  const m = memberOf(index);
  const seat = seatOf(m);
  return (
    <svg {...BOX} className="long-dog-figure" aria-hidden>
      <g transform={`translate(-100 ${-seat})`}>
        {feet !== "lift" && <Legs m={m} feet={feet} seat={seat} />}
        <Arms m={m} hands={hands} seat={seat} />
        {feet === "lift" && <Legs m={m} feet={feet} seat={seat} />}
      </g>
      {snores && (
        <g className="cast-zzz" fill="#fff6e4" stroke={INK} strokeWidth={5} paintOrder="stroke" fontFamily="var(--font-display)" fontWeight={800}>
          <text x="52" y="-128" fontSize="34">
            z
          </text>
          <text x="74" y="-156" fontSize="46">
            z
          </text>
        </g>
      )}
    </svg>
  );
});

/** Head and shoulders without a frame, for the small dog at the top. */
export const Bust = memo(function Bust({ index, look }: { index: number; look: Look }) {
  const m = memberOf(index);
  const seat = Math.min(seatOf(m), m.face.y + 56 * m.face.s);
  const top = crownOf(m);
  const w = Math.max(seat - top, 120 * m.face.s);
  return (
    <svg viewBox={`${m.face.x - w / 2} ${seat - w} ${w} ${w}`} className="long-dog-bust" aria-hidden>
      {m.body}
      <FaceOf m={m} look={look} />
      {m.over}
    </svg>
  );
});
