/**
 * The usual suspects: sixteen original characters, drawn in code.
 *
 * Each one is an everyday object with something to hide. A member only
 * describes its own body; faces, arms, legs and moods are shared (see
 * Character.tsx), which is what makes them look like one cast.
 *
 * Bodies are drawn in a 200 x 240 box, standing on y = 222.
 */

import type { ReactNode } from "react";

/** The one outline colour everything in the cast shares. */
export const INK = "#22143f";

export interface Member {
  /** Stage name. */
  name: string;
  /** What it is, for screen readers. */
  what: string;
  /** Background of the round portrait; also the player's colour in charts and races. */
  color: string;
  /** Centre of the face, and its size relative to the standard one. */
  face: { x: number; y: number; s: number };
  /** Where the arms join the body. */
  arms: { y: number; l: number; r: number };
  /** Where the legs join the body, or null for those who float. */
  legs: { y: number; l: number; r: number } | null;
  shoes: string;
  /** Arms, legs and eyelids. */
  limb: string;
  /** Square crop for the portrait: centre and width. */
  crop: { x: number; y: number; w: number };
  /** Where a crown sits: the middle of its base. */
  crown: { x: number; y: number };
  /** Drawn behind the arms. */
  body: ReactNode;
  /** Drawn on top of the face (moustaches, monocles). */
  over?: ReactNode;
  /** Beaks replace the standard mouth. */
  beak?: boolean;
}

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const thin = { ...line, strokeWidth: 3.5, fill: "none" } as const;

/** A soft light patch, always top left: the whole cast is lit by the same lamp. */
function Shine({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={7} strokeLinecap="round" />;
}

export const MEMBERS: readonly Member[] = [
  {
    name: "Big Dill",
    what: "pickle",
    color: "#fde68a",
    face: { x: 100, y: 82, s: 1 },
    arms: { y: 122, l: 66, r: 134 },
    legs: { y: 178, l: 86, r: 114 },
    shoes: "#ff5470",
    limb: "#6cc644",
    crop: { x: 100, y: 80, w: 126 },
    crown: { x: 100, y: 19 },
    body: (
      <>
        <path d="M97 24c-2-9 4-16 12-15 2 6-1 12-6 16z" fill="#3f8f2c" {...line} />
        <path d="M63 74C60 36 78 20 101 20s40 18 38 56l-3 62c-2 28-16 44-36 44s-33-15-34-42z" fill="#6cc644" {...line} />
        <path d="M130 60c6 40 2 88-22 112 18-3 26-16 27-36l3-60c0-7-1-13-3-18z" fill="#3f8f2c" opacity=".45" />
        <g fill="#3f8f2c">
          <ellipse cx="76" cy="122" rx="4.5" ry="6" />
          <ellipse cx="121" cy="136" rx="4.5" ry="6" />
          <ellipse cx="93" cy="152" rx="4.5" ry="6" />
          <ellipse cx="120" cy="42" rx="4" ry="5" />
          <ellipse cx="104" cy="128" rx="3.5" ry="5" />
        </g>
        <Shine d="M74 66c1-14 7-24 16-28" />
      </>
    ),
  },
  {
    name: "Boo Dunnit",
    what: "ghost",
    color: "#a78bfa",
    face: { x: 100, y: 84, s: 1.08 },
    arms: { y: 120, l: 52, r: 148 },
    legs: null,
    shoes: "#ffffff",
    limb: "#fbfaff",
    crop: { x: 100, y: 86, w: 128 },
    crown: { x: 100, y: 34 },
    body: (
      <>
        <path
          d="M48 92C48 48 70 24 100 24s52 24 52 68v74c0 22-10 32-19 32-10 0-11-13-20-13s-8 17-18 17-10-16-19-16-8 13-16 13c-8 0-12-9-12-26z"
          fill="#fbfaff"
          {...line}
        />
        <path d="M144 72c5 34 4 78-6 116 9-3 14-13 14-30V92c0-7-2-14-8-20z" fill="#b9aef0" opacity=".55" />
        <Shine d="M61 86c1-20 10-36 24-42" />
      </>
    ),
  },
  {
    name: "Crusty",
    what: "slice of toast",
    color: "#fb7f73",
    face: { x: 100, y: 98, s: 1.05 },
    arms: { y: 128, l: 50, r: 150 },
    legs: { y: 176, l: 80, r: 120 },
    shoes: "#5b3df5",
    limb: "#e09a4e",
    crop: { x: 100, y: 94, w: 134 },
    crown: { x: 100, y: 30 },
    body: (
      <>
        <path d="M52 100C28 88 32 42 72 44h56c40-2 44 44 20 56v66c0 10-6 16-16 16H68c-10 0-16-6-16-16z" fill="#b96a2c" {...line} />
        <path d="M64 98c-19-8-17-42 11-42h50c28 0 30 34 11 42v64c0 5-3 8-8 8H72c-5 0-8-3-8-8z" fill="#ffd99a" />
        <path d="M126 58c16 4 26 32 10 40v64c0 5-3 8-8 8h-10c8-30 10-78 8-112z" fill="#e9ab5e" opacity=".6" />
        <g transform="rotate(-9 104 34)">
          <path d="M80 30l38-6 14 12-4 16-40 6-10-12z" fill="#ffe45c" {...line} />
          <path d="M80 32l12 12 38-6M92 44l-3 13" {...thin} strokeWidth={3} />
        </g>
        <path d="M120 54c1 8 7 6 7 14 0 5-7 5-7 0" fill="#ffe45c" stroke={INK} strokeWidth={3} />
      </>
    ),
  },
  {
    name: "Spike",
    what: "cactus",
    color: "#ffb56b",
    face: { x: 100, y: 96, s: 1 },
    arms: { y: 134, l: 64, r: 136 },
    legs: { y: 184, l: 86, r: 114 },
    shoes: "#ffcc3d",
    limb: "#2fb98a",
    crop: { x: 100, y: 88, w: 138 },
    crown: { x: 100, y: 18 },
    body: (
      <>
        <path d="M64 86c0-34 14-54 36-54s36 20 36 54v78c0 16-14 24-36 24s-36-8-36-24z" fill="#2fb98a" {...line} />
        <path d="M124 44c8 10 12 24 12 42v78c0 14-10 21-26 23 12-40 18-96 14-143z" fill="#157a5a" opacity=".5" />
        <path d="M80 60c-2 8-3 16-3 26M120 60c2 8 3 16 3 26M77 134v36M123 134v36M100 140v38" stroke="#157a5a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M63 74l-10-4M63 98l-11 1M137 74l10-4M137 98l11 1M64 158l-9 4M136 158l9 4" {...thin} />
        <g transform="translate(108 28)">
          <g fill="#ff6fae" {...line} strokeWidth={4}>
            <circle cx="-11" cy="0" r="9" />
            <circle cx="11" cy="0" r="9" />
            <circle cx="-6" cy="-11" r="9" />
            <circle cx="6" cy="-11" r="9" />
          </g>
          <circle cx="0" cy="-3" r="7" fill="#ffcc3d" stroke={INK} strokeWidth={3.5} />
        </g>
        <Shine d="M75 84c0-16 4-28 11-36" />
      </>
    ),
  },
  {
    name: "Shady Earl",
    what: "teapot",
    color: "#f9a8d4",
    face: { x: 98, y: 110, s: 1.02 },
    arms: { y: 146, l: 52, r: 146 },
    legs: { y: 182, l: 82, r: 116 },
    shoes: "#ff5470",
    limb: "#5aa9ff",
    crop: { x: 98, y: 102, w: 146 },
    crown: { x: 98, y: 42 },
    body: (
      <>
        <path d="M144 92c26-12 42 4 38 26-3 20-22 32-40 28" fill="none" stroke={INK} strokeWidth="18" strokeLinecap="round" />
        <path d="M144 92c26-12 42 4 38 26-3 20-22 32-40 28" fill="none" stroke="#5aa9ff" strokeWidth="8" strokeLinecap="round" />
        <path d="M54 140C32 132 30 104 14 96c4-10 18-12 26-4 10 10 10 20 20 24z" fill="#5aa9ff" {...line} />
        <ellipse cx="98" cy="122" rx="54" ry="62" fill="#5aa9ff" {...line} />
        <path d="M136 80c14 22 18 60-4 88-9 10-21 16-34 16 30-24 42-64 38-104z" fill="#2563c9" opacity=".45" />
        <path d="M52 152c26 12 66 12 92 0" stroke="#fff" strokeWidth="6" fill="none" opacity=".85" />
        <path d="M58 76c6-16 22-24 40-24s34 8 40 24c-22 8-58 8-80 0z" fill="#ffcc3d" {...line} />
        <circle cx="98" cy="42" r="10" fill="#ff5470" {...line} />
        <Shine d="M58 116c2-10 6-18 12-24" />
      </>
    ),
    over: (
      <path d="M98 122c-8-8-24-6-30 6 10 6 24 6 30-1 6 7 20 7 30 1-6-12-22-14-30-6z" fill={INK} />
    ),
  },
  {
    name: "Luna Tick",
    what: "moon",
    color: "#6d6af8",
    face: { x: 100, y: 112, s: 1.1 },
    arms: { y: 142, l: 46, r: 154 },
    legs: { y: 176, l: 84, r: 116 },
    shoes: "#ff8fb8",
    limb: "#ffe58a",
    crop: { x: 102, y: 98, w: 148 },
    crown: { x: 102, y: 38 },
    body: (
      <>
        <circle cx="100" cy="120" r="60" fill="#fff0a8" {...line} />
        <path d="M136 74c24 26 22 70-6 94-11 9-24 13-38 11 42-18 58-60 44-105z" fill="#e0b13f" opacity=".5" />
        <g fill="#e9c65b">
          <circle cx="64" cy="146" r="9" />
          <circle cx="134" cy="150" r="7" />
          <circle cx="142" cy="116" r="5" />
          <circle cx="110" cy="166" r="6" />
        </g>
        <path d="M50 86C58 44 92 22 128 30c20 4 34 16 38 34-10-4-18-4-24 0 4 6 7 14 8 22-28-18-68-18-100 0z" fill="#ff5470" {...line} />
        <path d="M74 56l12 18M100 38l10 24M130 32l6 22" stroke="#fff" strokeOpacity=".75" strokeWidth="6" strokeLinecap="round" />
        <path d="M46 92c28-22 80-22 108 0" stroke={INK} strokeWidth="18" strokeLinecap="round" fill="none" />
        <path d="M46 92c28-22 80-22 108 0" stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none" />
        <circle cx="168" cy="70" r="11" fill="#fff" {...line} />
      </>
    ),
  },
  {
    name: "Benedict",
    what: "egg in a bowler hat",
    color: "#5bdc8b",
    face: { x: 100, y: 112, s: 1.05 },
    arms: { y: 142, l: 52, r: 148 },
    legs: { y: 184, l: 84, r: 116 },
    shoes: "#8b5cf6",
    limb: "#ffe3bd",
    crop: { x: 100, y: 98, w: 140 },
    crown: { x: 100, y: 34 },
    body: (
      <>
        <path d="M100 50c30 0 52 44 52 80 0 34-22 56-52 56s-52-22-52-56c0-36 22-80 52-80z" fill="#fff3dc" {...line} />
        <path d="M134 74c12 16 18 38 18 56 0 34-22 56-50 56 34-22 44-68 32-112z" fill="#e2b98a" opacity=".5" />
        <path d="M56 158l12-9 9 11 10-12 10 11 9-10" {...thin} />
        <path d="M62 66c0-26 14-42 38-42s38 16 38 42z" fill="#3b2a63" {...line} />
        <path d="M64 58c20 7 52 7 72 0" stroke="#ff5470" strokeWidth="8" fill="none" />
        <path d="M44 68c10-6 16 4 56 4s46-10 56-4c4 8-20 16-56 16s-60-8-56-16z" fill="#3b2a63" {...line} />
        <Shine d="M76 46c3-6 8-9 13-10" />
      </>
    ),
  },
  {
    name: "Cloudia",
    what: "storm cloud",
    color: "#4cc3ff",
    face: { x: 100, y: 102, s: 1.12 },
    arms: { y: 128, l: 40, r: 160 },
    legs: { y: 156, l: 82, r: 120 },
    shoes: "#ffcc3d",
    limb: "#dbe6ff",
    crop: { x: 100, y: 98, w: 152 },
    crown: { x: 100, y: 40 },
    body: (
      <>
        <path
          d="M56 160c-22 0-34-14-34-30 0-15 11-26 25-28-2-24 14-40 34-40 6-16 22-24 38-20 16 3 26 15 27 30 20 1 32 14 32 32 0 4-1 8-2 11 8 6 12 13 12 21 0 14-12 24-28 24z"
          fill="#eef4ff"
          {...line}
        />
        <path d="M158 80c14 6 20 18 18 34 8 6 12 13 12 22 0 14-12 24-28 24H84c44-4 84-26 74-80z" fill="#93a8dd" opacity=".55" />
        <Shine d="M60 100c-1-12 6-22 18-25" />
        <path d="M108 18l-14 20h12l-6 16 20-24h-12l8-12z" fill="#ffcc3d" stroke={INK} strokeWidth={4} strokeLinejoin="round" transform="translate(44 -6) rotate(14 108 34)" />
      </>
    ),
  },
  {
    name: "The Pit",
    what: "avocado half",
    color: "#ffa6b4",
    face: { x: 100, y: 78, s: 0.96 },
    arms: { y: 124, l: 52, r: 148 },
    legs: { y: 184, l: 84, r: 116 },
    shoes: "#8b5cf6",
    limb: "#5fa04a",
    crop: { x: 100, y: 84, w: 134 },
    crown: { x: 100, y: 30 },
    body: (
      <>
        <path d="M100 20c22 0 32 20 36 46 4 24 20 38 20 68 0 32-24 54-56 54s-56-22-56-54c0-30 16-44 20-68 4-26 14-46 36-46z" fill="#2f6b2a" {...line} />
        <path d="M100 34c14 0 21 15 25 37 4 25 19 38 19 63 0 25-19 42-44 42s-44-17-44-42c0-25 15-38 19-63 4-22 11-37 25-37z" fill="#dcf08a" />
        <path d="M100 176c25 0 44-17 44-42 0-14-5-25-10-35 4 36-10 66-44 76z" fill="#a9cc4b" opacity=".8" />
        <circle cx="100" cy="140" r="24" fill="#9a5a2b" {...line} />
        <Shine d="M88 136c1-6 4-10 9-11" />
      </>
    ),
  },
  {
    name: "Connie Cone",
    what: "traffic cone",
    color: "#6fe7f2",
    face: { x: 100, y: 122, s: 0.98 },
    arms: { y: 136, l: 64, r: 136 },
    legs: { y: 186, l: 82, r: 118 },
    shoes: "#ffcc3d",
    limb: "#ff8f4d",
    crop: { x: 100, y: 108, w: 146 },
    crown: { x: 100, y: 32 },
    body: (
      <>
        <path d="M86 32c2-14 26-14 28 0l36 140H50z" fill="#ff7a2f" {...line} />
        <path d="M80 56h40l8 30H72zM64 142h72l7 27H57z" fill="#fff" />
        <path d="M112 30l38 142h-26c4-46-2-100-12-142z" fill="#c2410c" opacity=".42" />
        <path d="M86 32c2-14 26-14 28 0l36 140H50z" fill="none" {...line} />
        <path d="M36 172h128c6 0 8 16 0 16H36c-8 0-6-16 0-16z" fill="#ff7a2f" {...line} />
        <Shine d="M84 62l-6 22" />
      </>
    ),
  },
  {
    name: "Lefty",
    what: "odd sock",
    color: "#c5f068",
    face: { x: 96, y: 88, s: 1 },
    arms: { y: 124, l: 60, r: 132 },
    legs: { y: 184, l: 88, r: 122 },
    shoes: "#ffcc3d",
    limb: "#8b6cff",
    crop: { x: 98, y: 84, w: 134 },
    crown: { x: 98, y: 38 },
    body: (
      <>
        <path d="M60 40h72v84c0 14 38 14 42 40 3 20-14 26-40 26-44 0-74-10-74-48z" fill="#8b6cff" {...line} />
        <path d="M61 118h71v6c0 5 5 8 12 11H61z" fill="#ffcc3d" />
        <path d="M66 164c8 14 24 22 42 24l8-18c-20 0-36-6-46-16z" fill="#ffcc3d" />
        <path d="M148 138c14 6 24 14 26 26 3 20-14 26-34 26-2-18 0-36 8-52z" fill="#ff5470" />
        <path d="M118 58h14v66c0 10 20 14 32 24-20-4-46-4-50-24 6-20 6-44 4-66z" fill="#4c2fc4" opacity=".4" />
        <path d="M60 40h72v84c0 14 38 14 42 40 3 20-14 26-40 26-44 0-74-10-74-48z" fill="none" {...line} />
        <path d="M54 28h84c6 0 8 26 0 26H54c-8 0-6-26 0-26z" fill="#fff" {...line} />
        <path d="M70 32v18M86 32v18M102 32v18M118 32v18" stroke="#b9aef0" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "Fun Gus",
    what: "mushroom",
    color: "#8df0d2",
    face: { x: 100, y: 130, s: 0.98 },
    arms: { y: 154, l: 62, r: 138 },
    legs: { y: 186, l: 86, r: 114 },
    shoes: "#5b3df5",
    limb: "#ffe3bd",
    crop: { x: 100, y: 102, w: 156 },
    crown: { x: 100, y: 36 },
    body: (
      <>
        <path d="M66 98c-2 30-8 48-8 64 0 20 18 28 42 28s42-8 42-28c0-16-6-34-8-64z" fill="#fff3dc" {...line} />
        <path d="M130 100c2 28 12 46 12 62 0 18-16 27-36 28 18-22 26-56 24-90z" fill="#e2b98a" opacity=".55" />
        <path d="M100 26c44 0 74 28 74 62 0 16-16 22-34 20-26-3-54-3-80 0-18 2-34-4-34-20 0-34 30-62 74-62z" fill="#ff4d5e" {...line} />
        <path d="M142 40c20 12 32 28 32 48 0 16-16 22-34 20 10-20 12-44 2-68z" fill="#a8142c" opacity=".42" />
        <g fill="#fff">
          <ellipse cx="66" cy="66" rx="14" ry="12" />
          <ellipse cx="110" cy="50" rx="16" ry="12" />
          <ellipse cx="146" cy="82" rx="11" ry="12" />
          <ellipse cx="98" cy="88" rx="10" ry="7" />
          <ellipse cx="42" cy="92" rx="8" ry="8" />
        </g>
        <path d="M100 26c44 0 74 28 74 62 0 16-16 22-34 20-26-3-54-3-80 0-18 2-34-4-34-20 0-34 30-62 74-62z" fill="none" {...line} />
      </>
    ),
  },
  {
    name: "Wicked",
    what: "candle",
    color: "#8f7bff",
    face: { x: 100, y: 126, s: 1 },
    arms: { y: 146, l: 64, r: 136 },
    legs: { y: 190, l: 86, r: 114 },
    shoes: "#ff5470",
    limb: "#ffc4d8",
    crop: { x: 100, y: 98, w: 150 },
    crown: { x: 100, y: 20 },
    body: (
      <>
        <path d="M100 58V44" {...line} />
        <g className="cast-flame">
          <path d="M100 4c14 16 20 24 20 34a20 18 0 0 1-40 0c0-8 4-14 10-20 1 6 4 8 6 8 2-8 1-14 4-22z" fill="#ffb02e" {...line} strokeWidth={4.5} />
          <path d="M101 28c6 6 8 9 8 13a9 8 0 0 1-18 0c0-5 6-7 10-13z" fill="#fff3a3" />
        </g>
        <path d="M64 74c0-12 14-18 36-18s36 6 36 18v104c0 10-14 14-36 14s-36-4-36-14z" fill="#ffd9e6" {...line} />
        <path d="M122 60c10 4 14 8 14 14v104c0 8-8 12-22 13 8-36 12-90 8-131z" fill="#d9749d" opacity=".42" />
        <path d="M64 78c4 6 4 16 8 16s4-9 9-9 4 13 9 13 4-12 10-13 5 7 10 7 4-13 9-13 4 9 8 8 6-6 9-9c0-12-14-20-36-20s-36 8-36 22z" fill="#fff" {...line} strokeWidth={4} />
        <path d="M40 188c0-8 120-8 120 0 0 12-24 16-60 16s-60-4-60-16z" fill="#ffcc3d" {...line} />
      </>
    ),
  },
  {
    name: "Stool Pigeon",
    what: "pigeon",
    color: "#ffd45c",
    face: { x: 104, y: 72, s: 0.98 },
    arms: { y: 128, l: 54, r: 146 },
    legs: { y: 184, l: 88, r: 114 },
    shoes: "#ff7a2f",
    limb: "#a9b4d0",
    crop: { x: 102, y: 78, w: 128 },
    crown: { x: 100, y: 28 },
    beak: true,
    body: (
      <>
        <path d="M54 142c-22 6-36 20-40 36 18 4 38 2 52-8z" fill="#6f7a99" {...line} />
        <path d="M104 26c28 0 42 20 42 44 0 14-2 22 2 38 4 14 6 24 6 34 0 30-22 46-52 46s-54-18-54-48c0-16 8-28 12-42 3-12 2-20 2-28 0-24 14-44 42-44z" fill="#a9b4d0" {...line} />
        <path d="M60 102c26 12 62 12 88 2 4 12 5 18 6 26-30 14-74 14-102-2 2-10 5-17 8-26z" fill="#35c08e" />
        <path d="M54 118c28 14 70 14 98 0l2 12c-30 14-74 14-102-2z" fill="#a05be0" />
        <path d="M134 38c10 10 12 22 12 34 0 14-2 22 2 38 4 14 6 24 6 34 0 26-18 42-42 45 26-34 34-96 22-151z" fill="#4d587a" opacity=".4" />
        <path d="M104 26c28 0 42 20 42 44 0 14-2 22 2 38 4 14 6 24 6 34 0 30-22 46-52 46s-54-18-54-48c0-16 8-28 12-42 3-12 2-20 2-28 0-24 14-44 42-44z" fill="none" {...line} />
        <path d="M96 28c-4-8-2-16 4-20 2 6 4 8 8 8 0-4 2-8 6-10 2 8 0 16-4 22" fill="#6f7a99" {...line} strokeWidth={4} />
      </>
    ),
  },
  {
    name: "Glazey",
    what: "donut",
    color: "#7fb4ff",
    face: { x: 100, y: 102, s: 1.12 },
    arms: { y: 140, l: 42, r: 158 },
    legs: { y: 176, l: 84, r: 116 },
    shoes: "#34e8ad",
    limb: "#e9b06b",
    crop: { x: 100, y: 110, w: 152 },
    crown: { x: 100, y: 60 },
    body: (
      <>
        <circle cx="100" cy="116" r="66" fill="#e2a35a" {...line} />
        <path
          d="M100 58c34 0 58 24 58 54 0 12-6 10-10 20s-10 4-16 14-14 0-22 8-16-2-26 0-14-8-22-12-8-14-14-18-6-8-6-14c0-28 24-52 58-52z"
          fill="#ff8fc7"
          stroke={INK}
          strokeWidth={4}
        />
        <path d="M140 74c12 10 18 24 18 38 0 12-6 10-10 20s-10 4-16 14c-4 6-9 6-13 6 20-22 28-50 21-78z" fill="#d0408c" opacity=".4" />
        <g strokeWidth="6" strokeLinecap="round">
          <path d="M66 82l7-7" stroke="#ffe45c" />
          <path d="M94 68l9 2" stroke="#fff" />
          <path d="M126 74l5 8" stroke="#62d2ff" />
          <path d="M56 112l3 8" stroke="#fff" />
          <path d="M146 104l-2 9" stroke="#ffe45c" />
          <path d="M76 140l8 3" stroke="#62d2ff" />
          <path d="M122 144l7-5" stroke="#fff" />
        </g>
      </>
    ),
  },
  {
    name: "The Big Cheese",
    what: "wedge of cheese",
    color: "#f77fbe",
    face: { x: 98, y: 130, s: 1.02 },
    arms: { y: 152, l: 38, r: 164 },
    legs: { y: 184, l: 80, r: 122 },
    shoes: "#ff5470",
    limb: "#ffd23f",
    crop: { x: 100, y: 112, w: 152 },
    crown: { x: 100, y: 54 },
    body: (
      <>
        <path d="M34 104L128 44c26 6 40 28 40 58v72c0 8-4 12-12 12H46c-8 0-12-4-12-12z" fill="#ffd23f" {...line} />
        <path d="M34 104L128 44c26 6 40 28 40 58z" fill="#fff0a0" {...line} />
        <path d="M148 104h20v70c0 8-4 12-12 12h-28c14-22 20-50 20-82z" fill="#d18b00" opacity=".4" />
        <g fill="#e6a400" stroke={INK} strokeWidth="3.5">
          <ellipse cx="54" cy="164" rx="9" ry="9" />
          <ellipse cx="148" cy="150" rx="8" ry="9" />
          <ellipse cx="124" cy="172" rx="6" ry="6" />
          <ellipse cx="120" cy="76" rx="13" ry="7" />
          <ellipse cx="86" cy="90" rx="8" ry="4.5" />
        </g>
      </>
    ),
  },
];
