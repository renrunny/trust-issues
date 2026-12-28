"use client";

/**
 * The cats. They come to the fence one by one while the count goes up, and they
 * are not amused. Dark shapes with eyes: a cat is a shape, a head that turns,
 * two eyes, and a tail that hangs over the fence.
 */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import { move, put, see, shift, size, turn, type Parts } from "./scene";
import { CATS } from "./stage";
import { LIGHT, Prop } from "./world";

const FUR = "#1f1440";
const EDGE = "#6656ae";
const MARK = "#4a3b86";

interface Coat {
  /** How wide and how high it sits. */
  w: number;
  h: number;
  ears: "sharp" | "bent" | "wide" | "round";
  mark?: "bib" | "stripes" | "mask" | "patch";
  eye?: string;
}
/** In the order in which they come. */
const COATS: readonly Coat[] = [
  { w: 1, h: 1, ears: "sharp" },
  { w: 1.22, h: 0.9, ears: "wide", mark: "bib" },
  { w: 0.86, h: 1.12, ears: "sharp", mark: "stripes" },
  { w: 1.05, h: 1, ears: "bent" },
  { w: 1.36, h: 0.84, ears: "sharp", mark: "stripes" },
  { w: 0.9, h: 0.78, ears: "wide" },
  { w: 1, h: 1.1, ears: "sharp", mark: "patch" },
  { w: 1.12, h: 0.96, ears: "bent", mark: "bib" },
  { w: 0.94, h: 1.04, ears: "wide", mark: "stripes" },
  { w: 1.26, h: 0.94, ears: "sharp" },
  // Nobody has said anything about this one.
  { w: 1.16, h: 0.88, ears: "round", mark: "mask" },
  { w: 0.84, h: 1, ears: "sharp", mark: "bib" },
  { w: 1.06, h: 1.08, ears: "bent" },
  { w: 1, h: 0.86, ears: "wide", mark: "patch" },
  { w: 1.3, h: 1.02, ears: "sharp", mark: "stripes" },
];
const coat = (i: number): Coat => COATS[i % CATS];

const EARS = {
  sharp: "L-15 -34L-6 -25C-2 -26.5 2 -26.5 6 -25L15 -34",
  bent: "L-15 -34L-6 -25C-2 -26.5 2 -26.5 6 -25L9 -30L20 -27",
  wide: "L-19 -30L-8 -25C-3 -27 3 -27 8 -25L19 -30",
  round: "C-20 -26 -17 -33 -11 -30C-8 -29 -7 -26 -6 -25C-2 -26.5 2 -26.5 6 -25C7 -26 8 -29 11 -30C17 -33 20 -26 16.5 -20",
} as const;

const line = { stroke: EDGE, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Head({ i, parts, name }: { i: number; parts: Parts; name: string }) {
  const { ears, mark, eye = i % 4 === 3 ? "#ffe9a6" : LIGHT } = coat(i);
  return (
    <>
      <path d={`M-16 -9C-17 -13 -17 -17 -16.5 -20${EARS[ears]}L16.5 -20C17 -17 17 -13 16 -9C14 1 6 5 0 5S-14 1 -16 -9z`} fill={FUR} {...line} />
      {mark === "mask" && <path d="M-15 -14Q-7 -23 0 -17Q7 -23 15 -14Q12 -4 4 -7L0 -1L-4 -7Q-12 -4 -15 -14z" fill="#9285bd" />}
      {mark === "mask" && <path d="M-14 -13Q-7 -19 -1 -13Q-4 -7 -10 -8zM14 -13Q7 -19 1 -13Q4 -7 10 -8z" fill={FUR} />}
      {mark === "patch" && <path d="M1 -26Q12 -28 15 -18Q14 -10 7 -6Q1 -14 1 -26z" fill={MARK} />}
      {mark === "stripes" && <path d="M-4 -25v5M0 -26v7M4 -25v5" stroke={MARK} strokeWidth="2.4" strokeLinecap="round" />}
      <g ref={parts.hold(`${name}:open`)}>
        <ellipse cx="-6.8" cy="-11.5" rx="5" ry="5.2" fill={eye} />
        <ellipse cx="6.8" cy="-11.5" rx="5" ry="5.2" fill={eye} />
        <g ref={parts.hold(`${name}:pupils`)} fill={INK}>
          <ellipse cx="-6.8" cy="-11" rx="1.9" ry="4" />
          <ellipse cx="6.8" cy="-11" rx="1.9" ry="4" />
        </g>
        {/* Lids like a ruler: not amused. */}
        <path d="M-13 -18.4H-1.4V-13.6L-13 -14.4zM13 -18.4H1.4V-13.6L13 -14.4z" fill={mark === "patch" ? undefined : FUR} />
        <path d="M-12 -14.2L-1.6 -13.5M12 -14.2L1.6 -13.5" stroke={EDGE} strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <g ref={parts.hold(`${name}:shut`)} style={{ opacity: 0 }}>
        <path d="M-11 -11q4.200 3.600 8.400 0M2.600 -11q4.200 3.600 8.400 0" fill="none" stroke={EDGE} strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <path d="M-2.200 -5h4.400l-2.200 2.600z" fill="#a08fdc" />
      <g ref={parts.hold(`${name}:mouth`)} style={{ transform: "scale(0)", transformOrigin: "0 -1px" }}>
        <ellipse cy="1" rx="5" ry="6.500" fill="#8c2f5e" stroke={EDGE} strokeWidth="1.500" />
      </g>
    </>
  );
}

/** One cat. It sits on (0, 0), and is moved by poseCat(), so it is drawn only once. */
export const Cat = memo(function Cat({ i, parts, name = `cat:${i}`, z }: { i: number; parts: Parts; name?: string; z?: number }) {
  const { w, h, mark } = coat(i);
  return (
    <div ref={parts.hold(name)} className="nine-cats-spot nine-cats-cat" data-as="none" style={{ zIndex: z }}>
      <Prop>
        <g ref={parts.hold(`${name}:body`)}>
          <g data-pose="sit">
            <g ref={parts.hold(`${name}:tail`)} style={{ transformOrigin: "9px -5px" }}>
              <path d="M9 -5C21 -1 16 13 20 25" fill="none" stroke={EDGE} strokeWidth="9.500" strokeLinecap="round" />
              <path d="M9 -5C21 -1 16 13 20 25" fill="none" stroke={FUR} strokeWidth="6" strokeLinecap="round" />
              {mark === "mask" && <path d="M13 5l7 1M14 14l7 0M16 22l7 -1" stroke="#9285bd" strokeWidth="3" />}
            </g>
            <g transform={`scale(${w} ${h})`}>
              <path d="M-9 -37C-16 -30 -19 -14 -17 -3C-17 2 -12 3 -8 2H8C12 3 17 2 17 -3C19 -14 16 -30 9 -37z" fill={FUR} {...line} />
              {mark === "bib" && <path d="M-6 -36H6Q9 -24 0 -15Q-9 -24 -6 -36z" fill={MARK} />}
              {mark === "stripes" && <path d="M-15 -20h7M-16 -13h7M15 -20h-7M16 -13h-7" stroke={MARK} strokeWidth="2.600" strokeLinecap="round" />}
              <path d="M0 -8V2M-8 2V-4M8 2V-4" fill="none" stroke={EDGE} strokeWidth="1.600" strokeLinecap="round" />
            </g>
          </g>
          <g data-pose="walk">
            <path d="M-25 -28C-36 -34 -29 -48 -37 -58" fill="none" stroke={EDGE} strokeWidth="9" strokeLinecap="round" />
            <path d="M-25 -28C-36 -34 -29 -48 -37 -58" fill="none" stroke={FUR} strokeWidth="5.500" strokeLinecap="round" />
            {[0, 1].map((k) => (
              <g key={k} ref={parts.hold(`${name}:legs${k}`)}>
                <path d={k ? "M-20 -16L-22 -2M14 -16L13 -2" : "M-13 -16L-13 -2M20 -16L21 -2"} stroke={EDGE} strokeWidth="9" strokeLinecap="round" />
                <path d={k ? "M-20 -16L-22 -2M14 -16L13 -2" : "M-13 -16L-13 -2M20 -16L21 -2"} stroke={FUR} strokeWidth="6" strokeLinecap="round" />
              </g>
            ))}
            <path d="M-26 -31C-12 -38 8 -35 20 -34C29 -31 28 -17 22 -13H-22C-31 -15 -32 -26 -26 -31z" fill={FUR} {...line} />
            {mark === "stripes" && <path d="M-16 -33v8M-8 -34v9M0 -34v8" stroke={MARK} strokeWidth="2.600" strokeLinecap="round" />}
          </g>
          <g ref={parts.hold(`${name}:head`)}>
            <Head i={i} parts={parts} name={name} />
          </g>
        </g>
      </Prop>
    </div>
  );
});

export interface Pose {
  x: number;
  y: number;
  as?: "sit" | "walk" | "none";
  /** Larger than life, for a cat on its own. */
  k?: number;
  /** Which way it walks. */
  way?: 1 | -1;
  /** Under 1 it is squeezed, over 1 it stretches. */
  tall?: number;
  turn?: number;
  /** Where it looks, from -1 to 1. (0, 0) is at you. */
  look?: readonly [number, number];
  /** Eyes shut, from 0 to 1. */
  shut?: number;
  /** The mouth, from 0 to 1. */
  sing?: number;
  /** Flat on its paws. */
  low?: number;
  /** Degrees. */
  tail?: number;
  /** How far a walk has got, in steps. */
  step?: number;
}

/** Puts a cat somewhere, in a pose. */
export function poseCat(parts: Parts, name: string, i: number, pose: Pose): void {
  const { as = "sit", way = 1, tall = 1, low = 0, look = [0, 0], shut = 0, sing = 0, k = 1 } = pose;
  const root = parts.at(name);
  put(root, "data-as", as);
  if (as === "none") return;
  const { h } = coat(i);
  put(root, "transform", move(pose.x, pose.y));
  const down = tall * (1 - low * 0.42);
  put(parts.at(`${name}:body`), "transform", `${pose.turn ? turn(pose.turn) : ""}${size((k * way * (2 - tall) * (1 + low * 0.18)) || k, k * down)}`.trim());
  // The head keeps its shape when the body is squeezed.
  const neck = as === "walk" ? shift(23, -29) : shift(look[0] * 2.4, -35 * h + low * 5 + look[1] * 1.2);
  put(parts.at(`${name}:head`), "transform", `${neck}${turn(sing * -9 + look[0] * 5 + (as === "walk" ? -8 * shut : 0))}${size(as === "walk" ? way : 1 / Math.max(0.6, 2 - tall + low * 0.18), 1 / down)}`);
  put(parts.at(`${name}:pupils`), "transform", shift(look[0] * 2.7, look[1] * 1.7));
  put(parts.at(`${name}:open`), "opacity", see(shut > 0.5 ? 0 : 1));
  put(parts.at(`${name}:shut`), "opacity", see(shut > 0.5 ? 1 : 0));
  put(parts.at(`${name}:mouth`), "transform", size(sing));
  put(parts.at(`${name}:tail`), "transform", turn(pose.tail ?? 0).trim());
  if (as === "walk") {
    const s = Math.sin((pose.step ?? 0) * Math.PI);
    put(parts.at(`${name}:legs0`), "transform", shift(s * 4, 0));
    put(parts.at(`${name}:legs1`), "transform", shift(-s * 4, 0));
  }
}
