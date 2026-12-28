/**
 * Puppet hands, drawn from strokes: a palm with a face on it, five fingers
 * that can do a handful of poses, and a cuff. The palm's centre is 0,0 and y
 * grows downwards.
 */

import type { CSSProperties, ReactNode } from "react";
import { cx } from "../ui";
import { HOST, memberOf, type Kind, type Member } from "./cast";

export const INK = "#1d1530";

export type Pose = "open" | "cross" | "pinky" | "point" | "thumb" | "two" | "jazz" | "fist";
export type Mood = "grin" | "laugh" | "sly" | "shock" | "sad" | "flat" | "angry" | "glam" | "asleep";

type Finger = "thumb" | "index" | "middle" | "ring" | "pinky";
type Point = readonly [number, number];

const FINGERS: readonly Finger[] = ["thumb", "pinky", "ring", "index", "middle"];
const BASE: Record<Finger, Point> = { index: [-39, -42], middle: [-13, -50], ring: [14, -50], pinky: [40, -40], thumb: [-50, 14] };
const UP: Record<Finger, Point> = { index: [-52, -128], middle: [-17, -148], ring: [20, -140], pinky: [56, -112], thumb: [-108, -26] };
const JAZZ: Record<Finger, Point> = { index: [-72, -118], middle: [-26, -150], ring: [30, -146], pinky: [80, -108], thumb: [-118, -10] };
const FOLDED: Record<Finger, Point> = { index: [-37, -58], middle: [-13, -66], ring: [13, -65], pinky: [37, -55], thumb: [-64, 2] };

const RAISED: Record<Pose, readonly Finger[]> = {
  open: ["thumb", "index", "middle", "ring", "pinky"],
  jazz: ["thumb", "index", "middle", "ring", "pinky"],
  cross: ["index", "middle"],
  pinky: ["pinky"],
  point: ["index"],
  thumb: ["thumb"],
  two: ["thumb", "index", "middle"],
  fist: [],
};

interface Drawn {
  d: string;
  tip: Point;
  /** Where the straight ones start, for knuckles and rings. */
  base: Point | null;
  up: boolean;
}

function draw(finger: Finger, pose: Pose, reach: number): Drawn {
  const base = BASE[finger];
  if (pose === "cross" && finger === "index") return { d: "M-34 -42 C-34 -86 -6 -96 4 -146", tip: [4, -146], base: null, up: true };
  if (pose === "cross" && finger === "middle") return { d: "M-4 -46 C-4 -88 -36 -100 -44 -146", tip: [-44, -146], base: null, up: true };
  if (pose === "cross" && finger === "thumb") return { d: "M-48 20 L-82 6", tip: [-82, 6], base: null, up: false };
  if (pose === "pinky" && finger === "pinky") return { d: "M38 -38 C48 -70 72 -80 84 -122", tip: [84, -122], base: null, up: true };
  const up = RAISED[pose].includes(finger);
  const far = up ? (pose === "jazz" ? JAZZ : UP)[finger] : FOLDED[finger];
  // Some hands have shorter fingers than others.
  const tip: Point = up ? [base[0] + (far[0] - base[0]) * reach, base[1] + (far[1] - base[1]) * reach] : far;
  return { d: `M${base[0]} ${base[1]} L${tip[0]} ${tip[1]}`, tip, base, up };
}

const PALM = "M-54 -30 C-54 -62 54 -62 54 -30 L58 26 C58 66 34 78 0 78 C-34 78 -58 66 -58 26 Z";

function Line({ d, w = 6 }: { d: string; w?: number }) {
  return <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

function Eye({ x, look = [0, 0], shape = "open" }: { x: number; look?: Point; shape?: "open" | "smile" | "shut" | "half" }) {
  if (shape === "smile") return <Line d={`M${x - 12} -4q12 -18 24 0`} w={7} />;
  if (shape === "shut") return <Line d={`M${x - 12} -4q12 9 24 0`} w={7} />;
  const half = shape === "half";
  const cy = half ? -1 : -6;
  return (
    <g>
      <g className="fc-hand-eye">
        <ellipse cx={x} cy={cy} rx={12.5} ry={half ? 14 : 19} fill={INK} />
        <path d={`M${x + look[0]} ${cy + look[1]} l12 -9 a13 13 0 0 1 2 11z`} fill="#fff" />
        <circle cx={x - 4 + look[0] * 0.5} cy={cy - 7 + look[1] * 0.5} r={3.4} fill="#fff" />
      </g>
      {half && <Line d={`M${x - 16} -12 h32`} w={7} />}
    </g>
  );
}

function Eyes({ look, shape }: { look?: Point; shape?: "open" | "smile" | "shut" | "half" }) {
  return (
    <>
      <Eye x={-19} look={look} shape={shape} />
      <Eye x={19} look={look} shape={shape} />
    </>
  );
}

function Mouth({ d, children }: { d: string; children?: ReactNode }) {
  return (
    <>
      <path d={d} fill="#7c1431" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      {children}
    </>
  );
}

function Face({ mood }: { mood: Mood }) {
  switch (mood) {
    case "grin":
      return (
        <>
          <Eyes />
          <Mouth d="M-24 24c14 5 34 5 48 0 0 17-11 25-24 25s-24-8-24-25z">
            <path d="M-19 27c12 4 26 4 38 0l-2 6c-10 3-24 3-34 0z" fill="#fff" />
          </Mouth>
        </>
      );
    case "laugh":
      return (
        <>
          <Eyes shape="smile" />
          <Mouth d="M-27 18c16 5 38 5 54 0 0 22-12 34-27 34s-27-12-27-34z">
            <path d="M-13 43c6-8 20-8 26 0-7 7-19 7-26 0z" fill="#ff7d8e" />
          </Mouth>
        </>
      );
    case "sly":
      return (
        <>
          <Eyes look={[4, 0]} shape="half" />
          <Line d="M-20 28c12 11 30 8 40-6" />
          <Line d="M-34 -30l22 8" w={7} />
          <Line d="M34 -34l-22 10" w={7} />
        </>
      );
    case "shock":
      return (
        <>
          {[-20, 20].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={-8} rx={15} ry={20} fill="#fff" stroke={INK} strokeWidth={5} />
              <circle cx={x} cy={-6} r={5} fill={INK} />
            </g>
          ))}
          <Mouth d="M-11 36a11 14 0 1 1 22 0a11 14 0 1 1 -22 0z" />
          <Line d="M-36 -38q10 -8 20 -4" w={5} />
          <Line d="M36 -38q-10 -8 -20 -4" w={5} />
        </>
      );
    case "sad":
      return (
        <>
          <Eyes look={[0, 3]} />
          <Line d="M-17 40c8-12 26-12 34 0" />
          <Line d="M-34 -28l18 -10" />
          <Line d="M34 -28l-18 -10" />
          <path d="M30 14c7 9 7 17 0 17s-7-8 0-17z" fill="#62c6f2" stroke={INK} strokeWidth={3} />
        </>
      );
    case "flat":
      return (
        <>
          <Eyes />
          <Line d="M-16 32h32" />
        </>
      );
    case "angry":
      return (
        <>
          <Eyes />
          <Line d="M-18 38c8-9 28-9 36 0" />
          <Line d="M-36 -32l24 12" w={8} />
          <Line d="M36 -32l-24 12" w={8} />
        </>
      );
    case "asleep":
      return (
        <>
          <Eyes shape="shut" />
          <Line d="M-8 32q8 6 16 0" />
        </>
      );
    case "glam":
      return (
        <>
          <Eyes look={[3, 0]} shape="half" />
          {["M-33 -14l-10 -8", "M-30 -20l-7 -10", "M33 -14l10 -8", "M30 -20l7 -10"].map((d) => (
            <Line key={d} d={d} w={5} />
          ))}
          <path d="M-19 27c6-7 12-7 19-2 7-5 13-5 19 2-7 15-31 15-38 0z" fill="#e0263c" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />
          <Line d="M-13 28c9 4 17 4 26 0" w={3} />
        </>
      );
  }
}

const at = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** A short band across a straight finger. */
function band(base: Point, tip: Point, k: number, half: number): string {
  const [x, y] = at(base, tip, k);
  const dx = tip[1] - base[1];
  const dy = base[0] - tip[0];
  const l = Math.hypot(dx, dy) || 1;
  return `M${x - (dx / l) * half} ${y - (dy / l) * half}L${x + (dx / l) * half} ${y + (dy / l) * half}`;
}

const KID: Record<Finger, string> = { thumb: "#ffc531", index: "#e0263c", middle: "#ff8f3f", ring: "#64c46a", pinky: "#c08cf0" };

/** What makes one hand's fingertips different from another's. */
function Tip({ kind, finger, drawn, m }: { kind: Kind; finger: Finger; drawn: Drawn; m: Member }) {
  const { tip, base, up } = drawn;
  if (!up) return null;
  const [x, y] = tip;
  switch (kind) {
    case "nails":
      return (
        <>
          <ellipse cx={x} cy={y - 3} rx={9} ry={12} fill="#ff3d7f" stroke={INK} strokeWidth={3.5} />
          <path d={`M${x - 3} ${y - 8}v7`} stroke="#ffd1e1" strokeWidth={3} strokeLinecap="round" />
        </>
      );
    case "count":
      return <path d={`M${x - 9} ${y + 2} L${x} ${y - 21} L${x + 9} ${y + 2}z`} fill="#241a38" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    case "bone":
    case "robot":
    case "knight":
      return base ? (
        <>
          {[0.45, 0.75].map((k) => (
            <path key={k} d={band(base, tip, k, 13)} stroke={kind === "bone" ? INK : m.shade} strokeWidth={5} strokeLinecap="round" />
          ))}
        </>
      ) : null;
    case "rings":
      return base && finger !== "middle" ? <path d={band(base, tip, 0.42, 13)} stroke="#ffc531" strokeWidth={10} /> : null;
    case "garden":
      return finger === "thumb" ? (
        <g transform={`translate(${x - 6} ${y - 8})`} stroke={INK} strokeWidth={4} strokeLinejoin="round">
          <path d="M0 0c-3-16-20-22-34-16 4 14 18 22 34 16z" fill="#58b45c" />
          <path d="M0 0c-2-18 10-30 26-30 2 16-8 30-26 30z" fill="#7ed07f" />
        </g>
      ) : null;
    default:
      return null;
  }
}

function Marks({ kind }: { kind: Kind }) {
  switch (kind) {
    case "stitch":
      return (
        <>
          <Line d="M22 -50 L48 -20" w={5} />
          <Line d="M24 -34l12 -10M34 -24l12 -10M40 -14l12 -8" w={4} />
        </>
      );
    case "robot":
    case "knight":
      return (
        <>
          {[
            [-42, 46],
            [42, 46],
            [-42, -36],
            [42, -36],
          ].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r={5} fill={INK} />
          ))}
          {kind === "knight" && <path d="M-6 -52h12v14h-12z" fill="#e0263c" stroke={INK} strokeWidth={4} strokeLinejoin="round" />}
        </>
      );
    case "sequin":
      return (
        <>
          {[
            [-40, -34],
            [-44, 40],
            [44, 42],
            [42, -34],
            [0, -46],
            [0, 66],
          ].map(([x, y]) => (
            <path key={`${x}${y}`} d={`M${x} ${y - 8}l3 5 6 3-6 3-3 6-3-6-6-3 6-3z`} fill="#ffe27a" />
          ))}
        </>
      );
    case "kid":
      return <path d="M-44 -38h88M-50 60h100" stroke="#fff1d0" strokeWidth={7} strokeLinecap="round" strokeDasharray="1 13" />;
    case "count":
      return <path d="M-26 -53 L0 -30 L26 -53z" fill="#241a38" stroke="#241a38" strokeWidth={4} strokeLinejoin="round" />;
    default:
      return null;
  }
}

/** Half the cuff's width at height y. */
function cuffHalf(y: number, bottom: number): number {
  return 50 + (22 * (y - 60)) / (bottom - 60);
}

function Cuff({ m, bottom }: { m: Member; bottom: number }) {
  const edge = `M-50 60 L-72 ${bottom} L72 ${bottom} L50 60 Z`;
  const stripes = m.kind === "host" ? [] : [92, 120].filter((y) => y + 14 < bottom);
  return (
    <>
      <path d={edge} fill={m.cuff} stroke={INK} strokeWidth={9} strokeLinejoin="round" />
      {stripes.map((y) => {
        const a = cuffHalf(y, bottom) - 5;
        const b = cuffHalf(y + 11, bottom) - 5;
        return <path key={y} d={`M${-a} ${y} Q0 ${y + 14} ${a} ${y} L${b} ${y + 11} Q0 ${y + 25} ${-b} ${y + 11}Z`} fill={m.trim} />;
      })}
      {m.kind === "host" && <path d="M-62 72 q62 26 124 0 l6 26 q-68 26 -136 0z" fill="#fff" stroke={INK} strokeWidth={7} strokeLinejoin="round" />}
    </>
  );
}

/** The drawing itself, for use inside a larger picture. */
export function HandArt({ who, pose = "open", mood = "grin", cuff = 90 }: { who: Member; pose?: Pose; /** null leaves the palm bare. */ mood?: Mood | null; cuff?: number }) {
  const width = who.kind === "thumbs" ? 36 : who.kind === "bone" ? 25 : 28;
  const reach = who.kind === "thumbs" ? 0.74 : 1;
  const fingers = FINGERS.map((finger) => ({ finger, drawn: draw(finger, pose, finger === "thumb" ? 1 : reach) }));
  const stroke = (d: string, colour: string, w: number) => <path d={d} fill="none" stroke={colour} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  return (
    <g>
      <Cuff m={who} bottom={70 + cuff} />
      <path d={PALM} fill={INK} stroke={INK} strokeWidth={11} strokeLinejoin="round" />
      {fingers.map(({ finger, drawn }) => (
        <g key={finger}>{stroke(drawn.d, INK, width + 11)}</g>
      ))}
      {fingers.map(({ finger, drawn }) => (
        <g key={finger}>
          {/* The finger on top of the cross needs its own outline. */}
          {pose === "cross" && finger === "middle" && stroke(drawn.d, INK, width + 11)}
          {stroke(drawn.d, who.kind === "kid" ? KID[finger] : who.kind === "garden" && finger === "thumb" ? "#7ed07f" : who.skin, width)}
          <Tip kind={who.kind} finger={finger} drawn={drawn} m={who} />
        </g>
      ))}
      <path d={PALM} fill={who.skin} />
      <path d="M-44 52 C-26 70 26 70 46 46 C42 66 26 73 0 73 C-24 73 -38 66 -44 52Z" fill={who.shade} opacity={0.75} />
      <Marks kind={who.kind} />
      <g transform="translate(0,4)">
        {mood && <Face mood={mood} />}
        {who.kind === "count" && (mood === "grin" || mood === "laugh") && <path d="M-15 27l4 11 4-10zM7 28l4 11 4-12z" fill="#fff" stroke={INK} strokeWidth={2} strokeLinejoin="round" />}
      </g>
      {who.kind !== "host" && who.kind !== "bone" && mood && mood !== "shock" && (
        <>
          <ellipse cx={-43} cy={22} rx={9} ry={6} fill="#ff5d73" opacity={0.45} />
          <ellipse cx={43} cy={22} rx={9} ry={6} fill="#ff5d73" opacity={0.45} />
        </>
      )}
    </g>
  );
}

const TOP = -178;

/** A hand, cuff and all. 1em wide; the height follows from the length of the cuff. */
export function Hand({
  index,
  host,
  pose,
  mood,
  flip,
  cuff = 90,
  className,
  style,
}: {
  /** Which member of the company. */
  index?: number;
  /** Miss Direction herself. */
  host?: boolean;
  pose?: Pose;
  mood?: Mood;
  flip?: boolean;
  cuff?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const height = 70 + cuff - TOP + 6;
  return (
    <svg
      aria-hidden
      viewBox={`-135 ${TOP} 270 ${height}`}
      className={cx("fc-hand block shrink-0 overflow-visible", className)}
      style={{ width: "1em", height: `${height / 270}em`, ...style }}
    >
      <g transform={flip ? "scale(-1 1)" : undefined}>
        <HandArt who={host ? HOST : memberOf(index ?? 0)} pose={pose} mood={mood} cuff={cuff} />
      </g>
    </svg>
  );
}

/** Just the face, for badges. Fills its box. */
export function HandFace({ index, mood = "grin" }: { index: number; mood?: Mood }) {
  return (
    <svg aria-hidden viewBox="-88 -98 176 176" className="block size-full">
      <HandArt who={memberOf(index)} mood={mood} pose="open" cuff={60} />
    </svg>
  );
}
