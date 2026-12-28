"use client";

/** Everybody at the table is on the committee: each has a hat for it, and a portrait on the wall whose eyes work. */

import { memo } from "react";
import { FaceArt, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";
import { put, shift, u, type Parts } from "./scene";
import { BRASS, BRASS_DARK, CoasterBack, CREAM, OXBLOOD, Prop, WOOD } from "./world";

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const NIGHT = "#33235c";

/* eslint-disable react/jsx-key -- drawings, not a list */
/** One for each seat, in units of the figure: (0, 0) is the top of a head, and a head is about 80 wide. */
const HATS = [
  // The fez
  <>
    <path d="M-31 5Q-29 -26 -23 -42Q0 -49 23 -42Q29 -26 31 5Q0 13 -31 5z" fill={OXBLOOD.bright} {...line} />
    <path d="M0 -46Q26 -48 34 -24" fill="none" {...line} strokeWidth={4} />
    <path d="M29 -26H40L43 -4H27z" fill={BRASS} {...line} strokeWidth={4} />
  </>,
  // Something from the navy
  <>
    <path d="M-62 8Q-42 -10 -35 -30Q-16 -58 0 -58Q16 -58 35 -30Q42 -10 62 8Q30 -6 0 -4Q-30 -6 -62 8z" fill={NIGHT} {...line} />
    <path d="M-52 2Q-26 -9 0 -8Q26 -9 52 2" fill="none" stroke={BRASS} strokeWidth="6" strokeLinecap="round" />
    <circle cx="0" cy="-32" r="10" fill={OXBLOOD.bright} {...line} strokeWidth={4} />
  </>,
  // For weddings and rulings
  <g transform="rotate(-8)">
    <path d="M-26 2L-30 -58Q0 -66 30 -58L26 2z" fill={NIGHT} {...line} />
    <path d="M-27.500 -20Q0 -13 27.500 -20L26 -4Q0 3 -26 -4z" fill={OXBLOOD.bright} />
    <path d="M-26 2L-30 -58Q0 -66 30 -58L26 2z" fill="none" {...line} />
    <path d="M-48 0Q0 14 48 0Q46 12 0 14Q-46 12 -48 0z" fill={NIGHT} {...line} />
  </g>,
  // The fire brigade lent it once
  <>
    <path d="M-6 -44C-20 -62 -44 -56 -54 -34C-40 -40 -30 -34 -22 -30Q-10 -34 2 -42z" fill={OXBLOOD.bright} {...line} />
    <path d="M-34 6Q-38 -40 0 -46Q38 -40 34 6Q0 14 -34 6z" fill={BRASS} {...line} />
    <path d="M-40 4Q0 18 40 4" fill="none" {...line} strokeWidth={9} />
    <path d="M-39 4Q0 17 39 4" fill="none" stroke={BRASS_DARK} strokeWidth="4" />
    <path d="M-20 -12C-20 -24 -14 -31 -8 -34" fill="none" stroke="#fffaf0" strokeWidth="6" strokeLinecap="round" />
  </>,
  // The pineapple, for the highest rank
  <>
    <path d="M-6 -44C-18 -52 -24 -62 -24 -76C-12 -70 -4 -60 0 -48zM6 -44C18 -52 24 -62 24 -76C12 -70 4 -60 0 -48zM-7 -42Q-10 -68 0 -84Q10 -68 7 -42z" fill={BRASS_DARK} {...line} strokeWidth={4.5} />
    <path d="M-30 6Q-34 -44 0 -46Q34 -44 30 6Q0 13 -30 6z" fill={BRASS} {...line} />
    <path d="M-30 -16L2 7M-22 -36L24 5M2 -44L31 -18M30 -16L-2 7M22 -36L-24 5M-2 -44L-31 -18" stroke={BRASS_DARK} strokeWidth="4" />
  </>,
  // It was alive when the lodge was founded
  <>
    <path d="M30 0C46 2 56 18 50 44C48 52 38 52 37 44C38 30 34 20 24 14z" fill={WOOD.mid} {...line} />
    <path d="M37 27L51 23M37 40L51 38" stroke={WOOD.deep} strokeWidth="6" />
    <path d="M-38 8Q-44 -34 0 -42Q44 -34 38 8Q28 14 20 7Q10 15 0 8Q-10 15 -20 7Q-28 14 -38 8z" fill={WOOD.mid} {...line} />
    <path d="M-18 -18l-6 9M0 -26v10M18 -18l6 9" stroke={WOOD.deep} strokeWidth="4.500" strokeLinecap="round" />
  </>,
  // The secretary went to college
  <>
    <path d="M-27 8V-16H27V8Q0 15 -27 8z" fill={NIGHT} {...line} />
    <path d="M-58 -26L0 -46L58 -26L0 -6z" fill={NIGHT} {...line} />
    <path d="M0 -26L42 -18V6" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
    <path d="M0 -26L42 -18V6" fill="none" stroke={BRASS} strokeWidth="3.500" strokeLinecap="round" />
    <path d="M37 4H47L49 22H35z" fill={BRASS} {...line} strokeWidth={4} />
  </>,
  // The treasurer rows
  <g transform="rotate(7)">
    <path d="M-29 2V-32Q0 -38 29 -32V2z" fill={CREAM} {...line} />
    <path d="M-29 -18Q0 -12 29 -18V0Q0 6 -29 0z" fill={OXBLOOD.bright} />
    <path d="M-29 2V-32Q0 -38 29 -32V2z" fill="none" {...line} />
    <path d="M-52 0Q0 -8 52 0Q50 12 0 14Q-50 12 -52 0z" fill={CREAM} {...line} />
  </g>,
];
/* eslint-enable react/jsx-key */
/** The hat of a seat, with (0, 0) at the top of a head. */
export function Hat({ hat }: { hat: number }) {
  return HATS[hat % HATS.length];
}
/** How far each of them rises over the head. */
export const TALL = [46, 56, 62, 54, 82, 40, 44, 38];

const LOOKS: readonly Mood[] = ["deadpan", "idle", "happy"];

/** Eyes over the eyes of the face, whose pupils follow lookAt(). */
function Gaze({ index, hold }: { index: number; hold: (el: Element | null) => void }) {
  const { x, y, s } = memberOf(index).face;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-18, 18].map((cx) => (
        <ellipse key={cx} cx={cx} cy="-2" rx="12.5" ry="15.5" fill="#fff" {...line} strokeWidth={4.5} />
      ))}
      <g ref={hold}>
        {[-18, 18].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="-1" r="7" fill={INK} />
            <circle cx={cx - 2.4} cy="-3.8" r="2.3" fill="#fff" />
          </g>
        ))}
      </g>
    </g>
  );
}
/** Where somebody looks, from -1 to 1 each way. */
export const lookAt = (parts: Parts, name: string, x: number, y: number): void => put(parts.at(`${name}:gaze`), "transform", shift(x * 5.6, y * 6.5));

/** Head, shoulders and hat, in units of the figure. */
function Bust({ index, hat, mood, parts, name, slap }: { index: number; /** The seat. */ hat: number; mood: Mood; parts?: Parts; name?: string; /** A hand on the forehead. */ slap?: boolean }) {
  const m = memberOf(index);
  const { x, y, s } = m.face;
  return (
    <>
      {m.body}
      <FaceArt member={m} mood={mood} lively={false} />
      {parts && name && LOOKS.includes(mood) && <Gaze index={index} hold={parts.hold(`${name}:gaze`)} />}
      {m.over}
      <g transform={`translate(${m.crown.x} ${m.crown.y + 5})`}>{HATS[hat % HATS.length]}</g>
      {slap && (
        <g transform={`translate(${x + 6 * s} ${y - 27 * s}) rotate(-62) scale(${1.5 * s})`}>
          <path d="M-10 6c-6-2-8-9-3-12 3-2 6 0 7 2 0-9 3-15 8-14 3 1 3 4 3 6 4-4 9-1 9 4 5 3 4 12 0 16-6 6-18 6-24-2z" fill="#fff" {...line} strokeWidth={3.6} />
          <path d="M4 -10l1 7M12 -6l-1 7" fill="none" {...line} strokeWidth={2.4} />
        </g>
      )}
    </>
  );
}

/** The part of the figure that a picture of `ratio` (height by width) shows, from the top of the hat to the shoulders. */
function cropOf(index: number, hat: number, ratio: number): { x: number; y: number; w: number; h: number } {
  const m = memberOf(index);
  const top = m.crown.y - TALL[hat % TALL.length] - 12;
  const bottom = m.face.y + 58 * m.face.s;
  const h = Math.max(bottom - top, 148 * ratio);
  const w = h / ratio;
  return { x: (m.face.x + m.crop.x) / 2 - w / 2, y: bottom - h, w, h };
}

/** An oval portrait in a gilt frame, `w` by `h`, with (0, 0) in its middle. */
export const Portrait = memo(function Portrait({ index, hat, mood, w, h, flip, away }: { index: number; hat: number; mood: Mood; w: number; h: number; flip?: boolean; away?: boolean }) {
  const c = cropOf(index, hat, h / w);
  const [rx, ry] = [w / 2 + 2, h / 2 + 2];
  return (
    <>
      <Prop>
        <ellipse rx={rx + 2.4} ry={ry + 2.4} fill={BRASS} stroke={INK} strokeWidth="2.800" />
        <path d={`M-7 ${-ry - 1}Q-6 ${-ry - 8} 0 ${-ry - 8}T7 ${-ry - 1}z`} fill={BRASS} stroke={INK} strokeWidth="2.400" strokeLinejoin="round" />
      </Prop>
      <div className="pineapple-oval" style={{ width: u(w), height: u(h), marginLeft: u(-w / 2), marginTop: u(-h / 2), background: away ? "#a98a63" : "#f1d9a3" }}>
        <svg viewBox={`${c.x} ${c.y} ${c.w} ${c.h}`} aria-hidden style={{ transform: flip ? "scaleX(-1)" : undefined, opacity: away ? 0.45 : undefined }}>
          <Bust index={index} hat={hat} mood={away ? "asleep" : mood} />
        </svg>
      </div>
      <Prop>
        <ellipse rx={w / 2} ry={h / 2} fill="none" stroke={INK} strokeWidth="2.400" />
      </Prop>
    </>
  );
});

/**
 * Somebody on their coaster, `r` from the middle to the edge, with (0, 0) in the
 * middle. The hat sticks out over the edge. `parts` and `name` give it eyes that
 * can be turned, and a blush.
 */
export const CoasterFace = memo(function CoasterFace({ index, hat, mood, r, parts, name, slap }: { index: number; hat: number; mood: Mood; r: number; parts?: Parts; name?: string; slap?: boolean }) {
  const m = memberOf(index);
  // The face fills the round, and everything over the middle of it may stick out.
  const wide = 158;
  const k = (2 * r) / wide;
  const bottom = m.face.y + 66;
  return (
    <>
      <Prop>
        <circle r={r} fill={m.color} stroke={INK} strokeWidth="3.600" />
      </Prop>
      {parts && name && (
        <Prop>
          <circle ref={parts.hold(`${name}:red`)} r={r - 1.6} fill="#e8412f" opacity="0" />
        </Prop>
      )}
      <div className="pineapple-pop" style={{ width: u(2 * r - 3), height: u(4 * r), marginLeft: u(-r + 1.5), marginTop: u(-3 * r - 1.5), borderRadius: `0 0 ${u(r)} ${u(r)}` }}>
        <svg viewBox={`${(m.face.x + m.crop.x) / 2 - wide / 2} ${bottom - (4 * r) / k} ${wide} ${(4 * r) / k}`} aria-hidden>
          <Bust index={index} hat={hat} mood={mood} parts={parts} name={name} slap={slap} />
        </svg>
      </div>
      <Prop>
        <path d={`M${-r} 0A${r} ${r} 0 0 0 ${r} 0`} fill="none" stroke={INK} strokeWidth="3.600" strokeLinecap="round" />
      </Prop>
    </>
  );
});

/** The back of a coaster, `r` from the middle to the edge. */
export function Coaster({ r }: { r: number }) {
  return (
    <Prop>
      <g transform={`scale(${r / 50})`}>
        <CoasterBack />
      </g>
    </Prop>
  );
}

/** Somebody's head for a small round or a signature: only a picture, `w` by `h`. */
export function Head({ index, hat, mood, w, h }: { index: number; hat: number; mood: Mood; w: number; h: number }) {
  const c = cropOf(index, hat, h / w);
  return (
    <svg className="pineapple-head" viewBox={`${c.x} ${c.y} ${c.w} ${c.h}`} style={{ width: u(w), height: u(h) }} aria-hidden>
      <Bust index={index} hat={hat} mood={mood} />
    </svg>
  );
}
