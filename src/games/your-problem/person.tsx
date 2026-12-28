"use client";

/**
 * A player at work in the dining car: white jacket, brass buttons, and no idea
 * how it came to this. One body with several faces and pairs of arms, of which
 * one is up at a time, so that a face changes on the frame it has to.
 *
 * (0, 0) is the middle of them where the counter begins; the rest is behind it.
 */

import { memo, type ReactNode } from "react";
import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK, type Member } from "@/components/cast/ink";
import { put, show, type Parts } from "./scene";
import { REACHING, type Body } from "./stage";
import { BRASS, Prop } from "./world";

/** So many units of the stage to one of the figure's. */
const K = 0.84;
/** What the figure's y is where the counter begins. */
const EDGE = 188;
/** Hands lie here. */
const REST = 183;

const JACKET = "#fffaf0";
const JACKET_SHADE = "#d9cfe6";
const PIPING = "#5b8be0";
const ink = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function bodyOf(index: number): Body {
  const m = memberOf(index);
  const s = m.face.s * K;
  return { eyes: (EDGE - m.face.y + 2) * K, head: (EDGE - m.crown.y) * K, wide: 33 * s, round: 18 * s };
}

/* ------------------------------------------------------------------ */
/* What they wear                                                      */
/* ------------------------------------------------------------------ */

/** Everybody is built differently, and the steward had one size. `hem`: where it ends. */
function Jacket({ m, hem = 232 }: { m: Member; hem?: number }) {
  const { y, l, r } = m.arms;
  const neck = Math.min(EDGE - 16, Math.max(y + 10, m.face.y + 58 * m.face.s));
  const x = m.face.x;
  const front = `M${l + 1} ${y - 9}C${l - 5} ${y + 12} ${l - 6} ${EDGE} ${l - 4} ${hem}H${r + 4}C${r + 6} ${EDGE} ${r + 5} ${y + 12} ${r - 1} ${y - 9}L${x} ${neck}z`;
  return (
    <g strokeLinejoin="round">
      <path d={front} fill={JACKET} />
      <path d={`M${r - 1} ${y - 9}C${r + 5} ${y + 12} ${r + 6} ${EDGE} ${r + 4} ${hem}H${r - 16}C${r - 8} ${EDGE} ${r - 10} ${y + 24} ${r - 14} ${y + 6}z`} fill={JACKET_SHADE} />
      <path d={front} fill="none" {...ink} />
      <path d={`M${l + 1} ${y - 9}L${x} ${neck}L${r - 1} ${y - 9}`} fill="none" stroke={PIPING} strokeWidth="2.600" transform="translate(0 6)" strokeLinecap="round" />
      <path d={`M${x} ${neck}V${hem}`} fill="none" {...ink} strokeWidth="3" />
      {[-1, 1].map((side) => (
        <path key={side} d={[8, 24, 40].filter((d) => neck + d < hem - 9).map((d) => `M${x + side * 11} ${neck + d + 4}v.1`).join("")} stroke={BRASS.base} strokeWidth="7" strokeLinecap="round" />
      ))}
      {/* A bow tie, because there are standards */}
      <path d={`M${x} ${neck - 1}l-15 -9q-4 9 0 18zM${x} ${neck - 1}l15 -9q4 9 0 18z`} fill={PIPING} {...ink} strokeWidth="3.600" />
      <circle cx={x} cy={neck - 1} r="4" fill={PIPING} {...ink} strokeWidth="3.200" />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* What they do                                                        */
/* ------------------------------------------------------------------ */

interface Pose {
  mood: Mood;
  /** Which way they are turned: to the tower beside them, or to one of the neighbors. */
  to: "tower" | "left" | "right";
  /** Behind the body, in front of it, and in front of the counter and what is on it. `reach`: where the tray is. */
  back?: (m: Member) => ReactNode;
  front?: (m: Member) => ReactNode;
  hands?: (m: Member, reach: number) => ReactNode;
}

const Sleeve = ({ d }: { d: string }) => <Hose colour={JACKET} d={d} />;

/** Up over their head, with something flat on it. */
export const carrying = (m: Member): ReactNode => {
  const { y, l, r } = m.arms;
  const { x, y: top } = m.crown;
  const up = Math.min(top - 14, y - 44);
  return (
    <>
      <Sleeve d={`M${l + 4} ${y}Q${Math.min(l, x - 48) - 26} ${(y + up) / 2} ${x - 46} ${up + 6}`} />
      <Glove x={x - 46} y={up} turn={-4} flip />
      <Sleeve d={`M${r - 4} ${y}Q${Math.max(r, x + 48) + 26} ${(y + up) / 2} ${x + 46} ${up + 6}`} />
      <Glove x={x + 46} y={up} turn={4} />
    </>
  );
};
/** In front of them, in both hands. */
export const bringing = (m: Member): ReactNode => {
  const { y, l, r } = m.arms;
  const x = m.face.x;
  return (
    <>
      <Sleeve d={`M${l + 4} ${y}Q${l - 22} ${y + 26} ${x - 26} ${y + 34}`} />
      <Sleeve d={`M${r - 4} ${y}Q${r + 22} ${y + 26} ${x + 26} ${y + 34}`} />
      <Glove x={x - 29} y={y + 32} turn={70} flip />
      <Glove x={x + 29} y={y + 32} turn={-70} />
    </>
  );
};

const lying = (m: Member, side: "l" | "r") => {
  const { y, l, r } = m.arms;
  return side === "l" ? (
    <>
      <Sleeve d={`M${l + 4} ${y}Q${l - 26} ${y + 18} ${l - 12} ${REST - 8}`} />
      <Glove x={l - 10} y={REST} turn={168} flip />
    </>
  ) : (
    <>
      <Sleeve d={`M${r - 4} ${y}Q${r + 26} ${y + 18} ${r + 12} ${REST - 8}`} />
      <Glove x={r + 10} y={REST} turn={-168} />
    </>
  );
};
const onCounter = (m: Member) => (
  <>
    {lying(m, "l")}
    {lying(m, "r")}
  </>
);
/** Both hands on the lowest tray. It won't help. */
const onTray = (m: Member, reach: number) => {
  const { y, l, r } = m.arms;
  return (
    <>
      <Sleeve d={`M${l + 4} ${y}Q${(l + r) / 2 - 10} ${y + 62} ${reach - 12} 172`} />
      <Sleeve d={`M${r - 4} ${y}Q${r + 16} ${y - 4} ${reach - 4} 160`} />
      <Glove x={reach - 4} y={176} turn={84} />
      <Glove x={reach + 3} y={161} turn={96} />
    </>
  );
};
/** Both of them, for what they are worth. */
export const inTheAir = (m: Member) => {
  const { y, l, r } = m.arms;
  return (
    <>
      <Sleeve d={`M${l + 4} ${y}Q${l - 34} ${y - 12} ${l - 25} ${y - 60}`} />
      <Glove x={l - 25} y={y - 67} turn={-14} flip />
      <Sleeve d={`M${r - 4} ${y}Q${r + 34} ${y - 12} ${r + 25} ${y - 60}`} />
      <Glove x={r + 25} y={y - 67} turn={14} />
    </>
  );
};
const palmsUp = (m: Member) => {
  const { y, l, r } = m.arms;
  return (
    <>
      <Sleeve d={`M${l + 4} ${y}Q${l - 16} ${y + 34} ${l - 40} ${y + 8}`} />
      <Glove x={l - 46} y={y + 1} turn={-42} flip />
      <Sleeve d={`M${r - 4} ${y}Q${r + 16} ${y + 34} ${r + 40} ${y + 8}`} />
      <Glove x={r + 46} y={y + 1} turn={42} />
    </>
  );
};

const POSES = {
  /** Nothing is wrong. */
  rest: { mood: "idle", to: "tower", hands: onCounter },
  /** Something is on the hook. */
  aim: {
    mood: "think",
    to: "tower",
    front: (m) => {
      const { x, y, s } = m.face;
      return (
        <>
          <Sleeve d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 24} ${m.arms.y + 14} ${x + 22 * s} ${y + 42 * s}`} />
          <Glove x={x + 16 * s} y={y + 40 * s} turn={-30} />
        </>
      );
    },
    hands: (m) => lying(m, "l"),
  },
  /** It came in like that. */
  fret: {
    mood: "shock",
    to: "tower",
    front: (m) => {
      const { x, y, s } = m.face;
      const { y: a, l, r } = m.arms;
      return (
        <>
          <Sleeve d={`M${l + 4} ${a}Q${l - 26} ${a + 6} ${x - 41 * s} ${y + 28 * s}`} />
          <Glove x={x - 39 * s} y={y + 19 * s} turn={24} flip />
          <Sleeve d={`M${r - 4} ${a}Q${r + 26} ${a + 6} ${x + 41 * s} ${y + 28 * s}`} />
          <Glove x={x + 39 * s} y={y + 19 * s} turn={-24} />
        </>
      );
    },
  },
  /** Something is about to be wrong, and over there. */
  sly: {
    mood: "sly",
    to: "right",
    front: (m) => {
      const { x, y, s } = m.face;
      const { y: a, l, r } = m.arms;
      const low = Math.max(a + 20, y + 52 * s);
      return (
        <g className="cast-scheme">
          <Sleeve d={`M${l + 4} ${a}Q${l - 20} ${a + 24} ${x - 14} ${low}`} />
          <Sleeve d={`M${r - 4} ${a}Q${r + 20} ${a + 24} ${x + 14} ${low}`} />
          <Glove x={x - 9} y={low - 4} turn={26} flip />
          <Glove x={x + 9} y={low - 4} turn={-26} />
        </g>
      );
    },
  },
  steady: { mood: "deadpan", to: "tower", hands: onTray },
  hold: { mood: "shock", to: "tower", hands: onTray },
  peerLeft: { mood: "point", to: "left", hands: onCounter },
  peerRight: { mood: "point", to: "right", hands: onCounter },
  relief: {
    mood: "asleep",
    to: "tower",
    front: (m) => {
      const { x, y, s } = m.face;
      return (
        <>
          <Sleeve d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 34} ${m.arms.y - 10} ${x + 30 * s} ${y - 26 * s}`} />
          <Glove x={x + 18 * s} y={y - 33 * s} turn={-74} />
          <path className="your-problem-phew" d={`M${x - 26 * s} ${y + 34 * s}c-14 -4 -18 8 -28 5c-10 -2 -18 6 -12 13c-8 6 2 16 11 11c8 6 20 0 18 -8c8 0 16 -8 11 -21z`} fill="#fff" {...ink} strokeWidth="3.600" />
        </>
      );
    },
    hands: (m) => lying(m, "l"),
  },
  cheer: { mood: "win", to: "tower", back: inTheAir },
  proud: { mood: "happy", to: "tower", hands: onCounter },
  wave: {
    mood: "wave",
    to: "right",
    back: (m) => (
      <g className="cast-wave" style={{ transformOrigin: `${m.arms.r - 4}px ${m.arms.y}px` }}>
        <Sleeve d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 32} ${m.arms.y - 10} ${m.arms.r + 24} ${m.arms.y - 52}`} />
        <Glove x={m.arms.r + 24} y={m.arms.y - 59} turn={10} />
      </g>
    ),
    hands: (m) => lying(m, "l"),
  },
  /** Has never seen that tower in his life. */
  ceiling: {
    mood: "think",
    to: "left",
    back: (m) => (
      <>
        <Sleeve d={`M${m.arms.l + 4} ${m.arms.y}Q${m.arms.l - 30} ${m.arms.y + 20} ${m.arms.l + 10} ${m.arms.y + 44}`} />
        <Sleeve d={`M${m.arms.r - 4} ${m.arms.y}Q${m.arms.r + 30} ${m.arms.y + 20} ${m.arms.r - 10} ${m.arms.y + 44}`} />
      </>
    ),
  },
  shout: { mood: "shock", to: "tower", back: (m) => <g className="cast-tremble">{inTheAir(m)}</g> },
  palms: { mood: "deadpan", to: "tower", front: palmsUp },
  helpless: { mood: "shock", to: "tower", front: palmsUp },
  glum: { mood: "sad", to: "tower", hands: onCounter },
  /** The smile has gone somewhere else. */
  flat: { mood: "deadpan", to: "right", hands: onCounter },
  asleep: { mood: "asleep", to: "tower", hands: onCounter },
  /** Under it all. */
  hit: { mood: "shock", to: "tower" },
  stare: { mood: "deadpan", to: "tower" },
  /** Something is still on its way. */
  up: { mood: "think", to: "tower" },
  blink: { mood: "asleep", to: "tower" },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;
const NAMES = Object.keys(POSES) as PoseName[];
const LAYERS = ["back", "face", "front", "hands"] as const;
/** Under a heap everybody blinks when play.ts says so. */
const STILL: readonly PoseName[] = ["hit", "stare", "up", "blink"];

export const Steward = memo(function Steward({ index, parts, name }: { index: number; parts: Parts; name: string }) {
  const m = memberOf(index);
  const inside = `scale(${K}) translate(-100 ${-EDGE})`;
  const art = (layer: "back" | "front" | "hands") =>
    NAMES.map((pose) => {
      const draw = (POSES[pose] as Pose)[layer];
      return draw ? (
        <g key={pose} ref={parts.hold(`${name}:${pose}:${layer}`)} data-pose={pose} visibility="hidden">
          {draw(m, 100 + REACHING / K)}
        </g>
      ) : null;
    });
  return (
    <>
      <Prop ref={parts.hold(`${name}:body`)} z={30} className="your-problem-moves">
        <g transform={inside}>
          {art("back")}
          {m.body}
          <Jacket m={m} />
          {NAMES.map((pose) => (
            <g key={pose} ref={parts.hold(`${name}:${pose}:face`)} data-pose={pose} visibility="hidden">
              <FaceArt member={m} mood={POSES[pose].mood} lively={!STILL.includes(pose)} />
            </g>
          ))}
          {m.over}
          {art("front")}
        </g>
      </Prop>
      {/* Hands lie on the counter, and that is in front of whoever they belong to. */}
      <Prop ref={parts.hold(`${name}:hands`)} z={45} className="your-problem-moves">
        <g transform={inside}>{art("hands")}</g>
      </Prop>
    </>
  );
});

/** The same people with their feet on the ground at (100, 222), and one face for good. `children`: their arms, and what is in them. */
export function Figure({ index, mood, children }: { index: number; mood: Mood; children: ReactNode }) {
  const m = memberOf(index);
  return (
    <g>
      <ellipse cx="100" cy="224" rx="50" ry="7" fill={INK} opacity="0.28" />
      {m.legs && <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />}
      {m.legs && <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />}
      {m.body}
      <Jacket m={m} hem={Math.min(194, (m.legs?.y ?? 184) + 10)} />
      <FaceArt member={m} mood={mood} lively />
      {m.over}
      {children}
    </g>
  );
}

const worn = new WeakMap<Element, PoseName>();
/** Puts on one face and one pair of arms, and turns them round if they have to look the other way. Gives back which way they are turned. */
export function strike(parts: Parts, name: string, pose: PoseName, side: -1 | 1): 1 | -1 {
  const body = parts.at(`${name}:body`);
  const { to } = POSES[pose];
  if (body && worn.get(body) !== pose) {
    worn.set(body, pose);
    for (const p of NAMES) for (const layer of LAYERS) show(parts.at(`${name}:${p}:${layer}`), p === pose);
  }
  return to === "left" ? -1 : to === "right" ? 1 : side < 0 ? 1 : -1;
}

/** Both halves of somebody at once. */
export function moveBody(parts: Parts, name: string, transform: string): void {
  for (const half of ["body", "hands"]) put(parts.at(`${name}:${half}`), "transform", transform);
}
