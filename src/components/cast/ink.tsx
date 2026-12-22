/**
 * What the whole cast shares: one outline, one lamp, and the shape of a
 * member's description.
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

export const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const thin = { ...line, strokeWidth: 3.5, fill: "none" } as const;

/** A soft light patch, always top left: the whole cast is lit by the same lamp. */
export function Shine({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={7} strokeLinecap="round" />;
}
