"use client";

/**
 * The guests. Every one of them is a spy, and none of them is good at it: a
 * wing chair, somebody of the cast in it, and a newspaper up to the eyes.
 *
 * The eyes do all the acting in this game, so the faces are drawn here and not
 * with the cast's moods: whoever holds the ref can turn the pupils.
 */

import type { ReactNode, Ref } from "react";
import { INK, line, type Member } from "@/components/cast/ink";
import { Glove, Hose, Leg, memberOf } from "@/components/cast/Character";
import { SheetFront } from "./papers";

/* ------------------------------------------------------------------ */
/* Faces                                                               */
/* ------------------------------------------------------------------ */

export interface Look {
  eyes: "open" | "wide" | "half" | "happy";
  /** Degrees: positive is stern, negative is worried. */
  brow: number;
  /** How far up the brows have gone. */
  up: number;
  mouth: "flat" | "smirk" | "grin" | "oh" | "frown" | "laugh";
}

export const LOOKS = {
  /** Reading the paper. Really. */
  calm: { eyes: "open", brow: 3, up: 1, mouth: "smirk" },
  /** The light has gone on. This is the picture of the game, and it must not hint at anything: the mouth stays shut. */
  caught: { eyes: "wide", brow: -9, up: 9, mouth: "flat" },
  wide: { eyes: "wide", brow: -8, up: 9, mouth: "oh" },
  proud: { eyes: "half", brow: -4, up: 5, mouth: "smirk" },
  glad: { eyes: "happy", brow: -8, up: 7, mouth: "grin" },
  win: { eyes: "happy", brow: -8, up: 8, mouth: "laugh" },
  sly: { eyes: "half", brow: 15, up: 0, mouth: "smirk" },
  glum: { eyes: "half", brow: -17, up: 2, mouth: "frown" },
  /** Choosing a habit, in plain sight. */
  thinking: { eyes: "open", brow: 8, up: 4, mouth: "flat" },
} as const satisfies Record<string, Look>;
export type LookName = keyof typeof LOOKS;

/** How far the pupils go when somebody looks as far to the side as they can. In units of the face. */
export const GAZE = 6;

const MOUTHS: Record<Look["mouth"], ReactNode> = {
  flat: <path d="M-9 25h18" fill="none" {...line} />,
  smirk: <path d="M-13 24c8 6 20 5 27-5" fill="none" {...line} />,
  frown: <path d="M-14 31c7-10 21-10 28 0" fill="none" {...line} />,
  oh: <ellipse cy="30" rx="8" ry="10" fill="#7a1030" {...line} strokeWidth={4.5} />,
  grin: (
    <>
      <path d="M-17 19c10 3 24 3 34 0-1 13-8 19-17 19s-16-6-17-19z" fill="#7a1030" {...line} strokeWidth={4.5} />
      <path d="M-13.5 21c8 2 19 2 27 0l-1.5 5c-7 1.5-17 1.5-24 0z" fill="#fff" />
    </>
  ),
  laugh: (
    <>
      <path d="M-20 15c13 4 27 4 40 0 0 18-8 28-20 28S-20 33-20 15z" fill="#7a1030" {...line} strokeWidth={4.5} />
      <path d="M-10 36c4-7 16-7 20 0-5 6-15 6-20 0z" fill="#ff7b92" />
      <path d="M-16 17.5c10 3 22 3 32 0l-1.5 5.5c-9 2-20 2-29 0z" fill="#fff" />
    </>
  ),
};

/** The pigeon and the other one with a beak keep it shut, whatever happens. */
const BEAK = (
  <g fill="#ff9d3c" {...line} strokeWidth={4.5}>
    <path d="M-15 20c4-12 26-12 30 0L0 38z" />
    <path d="M-14 21c8 4 20 4 28 0" fill="none" strokeWidth={3.5} />
  </g>
);

/** A face in the cast's own proportions, around (0, 0). `pupils` is what turns, `lids` is what blinks. */
function Face({ member, look, gaze = 0, pupils, lids, big = 1 }: { member: Pick<Member, "limb" | "beak">; look: Look; /** From -1, their right, to 1. */ gaze?: number; pupils?: Ref<SVGGElement>; lids?: Ref<SVGGElement>; /** The eyes, on top of the size of the face. */ big?: number }) {
  const wide = look.eyes === "wide";
  const [rx, ry, r] = wide ? [15, 18.5, 5] : [12.5, 15.5, 7];
  const brow = (side: -1 | 1) => <path d={side < 0 ? "M-29 -22q11 -5 21 0" : "M8 -22q10 -5 21 0"} transform={`translate(0 ${-look.up}) rotate(${side < 0 ? look.brow : -look.brow} ${side * 18} -22)`} />;
  return (
    <>
      {look.eyes === "happy" ? (
        <path d="M-29 2q11 -17 22 0M7 2q11 -17 22 0" fill="none" {...line} strokeWidth={5.5} />
      ) : (
        <g transform={big === 1 ? undefined : `translate(0 -2) scale(${big}) translate(0 2)`}>
          <g ref={lids} className="just-do-lids">
            {[-18, 18].map((x) => (
              <ellipse key={x} cx={x} cy="-2" rx={rx} ry={ry} fill="#fff" {...line} strokeWidth={4.5} />
            ))}
            <g ref={pupils} className="just-do-pupils" style={{ transform: `translateX(${gaze * GAZE}px)` }}>
              {[-18, 18].map((x) => (
                <g key={x}>
                  <circle cx={x} cy="-1" r={r} fill={INK} />
                  <circle cx={x - r * 0.35} cy={-1 - r * 0.4} r={r * 0.34} fill="#fff" />
                </g>
              ))}
            </g>
            {look.eyes === "half" &&
              ([-1, 1] as const).map((side) => (
                <path key={side} d={`M${side * 18 - rx - 1} -4a${rx + 1} ${ry + 1} 0 0 1 ${2 * rx + 2} 0z`} fill={member.limb} {...line} strokeWidth={4.5} transform={`rotate(${look.brow > 0 ? side * -8 : side * 6} ${side * 18} -4)`} />
              ))}
          </g>
        </g>
      )}
      <g fill="none" {...line} strokeWidth={5.5}>
        {brow(-1)}
        {brow(1)}
      </g>
      {member.beak ? BEAK : MOUTHS[look.mouth]}
    </>
  );
}

/** Somebody's body with one of our faces on it, in the cast's units: 200 wide, feet at y = 222. */
export function Body({ avatar, look, gaze, pupils, lids, legs = true }: { avatar: number; look: Look; gaze?: number; pupils?: Ref<SVGGElement>; lids?: Ref<SVGGElement>; legs?: boolean }) {
  const m = memberOf(avatar);
  return (
    <>
      {legs && m.legs && (
        <>
          <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
          <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
        </>
      )}
      {m.body}
      <g transform={`translate(${m.face.x} ${m.face.y}) scale(${m.face.s})`}>
        <Face member={m} look={look} gaze={gaze} pupils={pupils} lids={lids} />
      </g>
      {m.over}
    </>
  );
}

/** Both arms, hanging a little away from the body: not one hand near anything, and least of all near the face. */
export function StiffArms({ avatar }: { avatar: number }) {
  const m = memberOf(avatar);
  const { y, l, r } = m.arms;
  const end = Math.max(y + 42, m.face.y + 48);
  return (
    <>
      <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 20} ${y + 8} ${l - 27} ${end - 5}`} />
      <Glove x={l - 29} y={end} turn={196} />
      <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 20} ${y + 8} ${r + 27} ${end - 5}`} />
      <Glove x={r + 29} y={end} turn={-196} flip />
    </>
  );
}

/** Hands in the lap, for somebody with nothing to hide behind. Well below the face, wherever the arms begin, or somebody would read something into it. */
function LapArms({ avatar }: { avatar: number }) {
  const m = memberOf(avatar);
  const { y, l, r } = m.arms;
  const lap = Math.max(y + 40, m.face.y + 66);
  return (
    <>
      <Hose colour={m.limb} d={`M${l + 4} ${y}Q${l - 22} ${(y + lap) / 2 + 6} ${l + 12} ${lap}`} />
      <Glove x={l + 16} y={lap} turn={96} />
      <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 22} ${(y + lap) / 2 + 6} ${r - 12} ${lap}`} />
      <Glove x={r - 16} y={lap} turn={-96} flip />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Chairs                                                              */
/* ------------------------------------------------------------------ */

/*
 * A station: a chair on the floor at (0, 0), 200 units wide. Everybody's eyes
 * are at the same height, whoever they are, so that one newspaper hides them all.
 */
const EYES = -146;
const SIZE = 0.92;
/** What a layer of a station shows: x, y, width, height. Its middle bottom is the floor under the chair. */
export const FRAME = { x: -120, y: -262, w: 240, h: 272 } as const;

const HIDE = "#7b2f41";
const HIDE_LIGHT = "#9a4353";
const HIDE_DARK = "#54202f";

/** Oxblood leather, older than the hotel. */
export function Chair() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="-1" rx="98" ry="9" fill="#060f14" opacity=".55" />
      <path d="M-72 -22l-5 21h13l7 -21zM72 -22l5 21h-13l-7 -21z" fill="#3d2430" stroke={INK} strokeWidth="5" />
      {/* The back, with its two ears */}
      <path d="M-70 -46L-76 -108C-101 -116 -106 -164 -93 -190C-82 -210 -62 -214 -44 -213C-30 -226 30 -226 44 -213C62 -214 82 -210 93 -190C106 -164 101 -116 76 -108L70 -46z" fill={HIDE} stroke={INK} strokeWidth="5" />
      <path d="M-62 -48V-182C-56 -203 -34 -208 0 -210C34 -208 56 -203 62 -182V-48z" fill={HIDE_LIGHT} />
      <path d="M-78 -112C-72 -140 -72 -168 -62 -184M78 -112C72 -140 72 -168 62 -184" fill="none" stroke={HIDE_DARK} strokeWidth="5" />
      <g fill={HIDE_DARK}>
        <circle cx="-34" cy="-176" r="4.5" />
        <circle cx="34" cy="-176" r="4.5" />
        <circle cy="-190" r="4.5" />
      </g>
      {/* The seat */}
      <path d="M-68 -50q68 -14 136 0v32h-136z" fill={HIDE} stroke={INK} strokeWidth="5" />
      <path d="M-70 -66q70 -14 140 0q6 12 0 20q-70 10 -140 0q-6 -8 0 -20z" fill={HIDE_LIGHT} stroke={INK} strokeWidth="5" />
    </g>
  );
}

/** The arms of the chair, in front of whoever sits in it. */
export function ChairArms() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M64 -88C64 -104 98 -106 100 -86C101 -76 94 -72 93 -64L91 -16H69L70 -64C70 -74 64 -78 64 -88z" fill={HIDE} />
          <path d="M83 -80c-7 0 -8 -10 0 -11c10 -1 12 13 2 17" fill="none" stroke={HIDE_DARK} strokeWidth="4" />
        </g>
      ))}
    </g>
  );
}

export type PaperAt =
  /** Up to the eyes. */
  | "up"
  /** In the lap: they have forgotten to hide. */
  | "down"
  /** Over the eyes as well. */
  | "hide"
  | "none";

/** The figure in the chair. With the paper up only the eyes are to be seen, so those are larger than life. */
export function Sitter({ avatar, look, hidden, gaze, pupils, lids }: { avatar: number; look: Look; hidden: boolean; gaze?: number; pupils?: Ref<SVGGElement>; lids?: Ref<SVGGElement> }) {
  const m = memberOf(avatar);
  return (
    <g transform={`translate(0 ${EYES}) scale(${SIZE}) translate(${-m.face.x} ${-m.face.y})`}>
      {!hidden && m.legs && (
        <>
          <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
          <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
        </>
      )}
      {m.body}
      <g transform={`translate(${m.face.x} ${m.face.y}) scale(${m.face.s})`}>
        <Face member={m} look={look} gaze={gaze} pupils={pupils} lids={lids} big={hidden ? 1.22 : 1} />
      </g>
      {!hidden && m.over}
      {!hidden && <LapArms avatar={avatar} />}
    </g>
  );
}

/** A newspaper seen from outside, with somebody's hands on it. */
export function HeldPaper({ avatar, art }: { avatar: number; art: number }) {
  const { limb } = memberOf(avatar);
  return (
    <g>
      <SheetFront art={art} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 92} -92) scale(${side} 1)`} stroke={INK} strokeLinejoin="round" strokeLinecap="round">
          <path d="M8 -4q10 10 4 26" fill="none" stroke={INK} strokeWidth="15" />
          <path d="M8 -4q10 10 4 26" fill="none" stroke={limb} strokeWidth="7" />
          <path d="M7 -15C-1 -19 -18 -18 -19 -12C-20 -7 -8 -7 -6 -6C-20 -7 -22 1 -17 3C-14 4 -8 3 -6 4C-15 4 -19 9 -14 12C-9 15 4 15 9 10C15 3 14 -11 7 -15z" fill="#fff" strokeWidth="4" />
        </g>
      ))}
    </g>
  );
}
