"use client";

/**
 * The Fish. An old haddock of good family who has been on this menu for longer
 * than the menu. He lies in whatever the old dish is, and it is always him.
 *
 * He is drawn from the side, looking right, because then there is no doubt
 * whom he looks at. (0, 0) is the middle of his head, which is about 160 wide
 * and 120 high. Everything that he can still move, which is an eyelid and an
 * eye, is a group with a ref.
 */

import { useId, type Ref } from "react";
import { INK } from "@/components/cast/ink";

const SKIN = { base: "#a9a1c4", dark: "#7f769f", light: "#cbc5dc", lid: "#8d84ad", lip: "#8b7ba6", sick: "#a9bb92" } as const;

/** It is dark under a lasagna. */
export const CAVE = "#1d1133";

/** The middle of his eye, and how large it is. */
const EYE = { x: 14, y: -18, r: 27 } as const;

/** How far the lid is up: 0 shut, 1 as far as it still goes, which is half way. */
export const lidAt = (open: number): string => `translate(0 ${(-EYE.r * 1.02 * open).toFixed(1)})`;
/** Where he looks: -1 to 1, right and down. */
export const gazeAt = (x: number, y: number): string => `translate(${(x * 11).toFixed(1)} ${(y * 8).toFixed(1)})`;

interface Head {
  /** See lidAt() and gazeAt(). */
  open?: number;
  gaze?: readonly [number, number];
  /** The width of the outline, for when he is drawn small. */
  w?: number;
  /** Where the rest of him is: nowhere, behind the gills, or down in his dinner. */
  body?: "behind" | "below";
  /** 1: only his eye catches the light. */
  shade?: number;
  lid?: Ref<SVGGElement>;
  look?: Ref<SVGGElement>;
  dark?: Ref<SVGPathElement>;
}

export function FishHead({ open = 1, gaze = [0.9, -0.5], w = 5, body, shade = 0, lid, look, dark }: Head) {
  const id = useId();
  const line = { stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const thin = { ...line, strokeWidth: w * 0.6, fill: "none" } as const;
  const below = body === "below";
  const front = "-18 -67C18 -67 42 -53 58 -34C68 -22 86 -16 93 -5C97 4 91 12 82 12C64 12 50 18 41 27C33 35 30 43 24 50";
  const head = below ? `M-88 160C-94 90 -100 20 -88 -18C-78 -50 -50 -67 ${front}C20 70 26 110 28 160` : `M-92 -42C-74 -56 -48 -67 ${front}C14 60 -8 64 -30 64C-54 64 -76 60 -92 54`;
  return (
    <g stroke="none">
      {/* Lower jaw first: the upper lip hangs over it. */}
      <path d="M40 14H86V26H40z" fill={INK} />
      <path d="M36 18C50 24 70 22 82 14C93 20 92 36 78 44C60 56 24 64 -14 61L-20 30z" fill={SKIN.dark} {...line} />
      <path d="M48 26C60 28 74 25 82 19C87 24 85 31 78 35C66 37 54 34 48 26z" fill={SKIN.lip} />
      {/* His beard. A haddock has exactly one hair in it. */}
      <path d="M54 54C56 64 51 72 57 82" fill="none" {...line} strokeWidth={w * 1.5} />
      <path d="M54 54C56 64 51 72 57 82" fill="none" stroke={SKIN.light} strokeWidth={w * 0.55} strokeLinecap="round" />
      {/* The head */}
      <path d={`${head}z`} fill={SKIN.base} />
      {/* Belly and cheek: not a good colour. */}
      <path d={`M${below ? "-40 160C-44 110 -30 62 -26 32C-20 31 -14 30" : "-92 28C-66 36 -36 36"} -8 29C6 26 18 29 32 31C27 40 28 44 22 50${below ? "C20 70 26 110 28 160" : "C12 60 -8 63 -30 63C-54 63 -76 60 -92 54"}z`} fill={SKIN.light} />
      <path d="M8 13C20 9 36 10 43 15C39 22 28 26 18 25C10 23 6 18 8 13z" fill={SKIN.sick} opacity="0.75" />
      <path d={body ? head : `${head}z`} fill="none" {...line} />
      {/* The corner of his mouth has given up. */}
      <path d="M93 -5C97 4 91 12 82 12C64 12 50 18 41 27C35 33 31 40 29 49" fill="none" {...line} strokeWidth={w * 1.2} />
      <path d="M80 -9q6 -1 9 4" {...thin} />
      {/* Gill cover */}
      <path d="M-38 -50C-18 -30 -14 16 -34 54" fill="none" {...line} />
      <path d="M-47 -34C-33 -16 -31 14 -43 38" {...thin} stroke={SKIN.dark} strokeWidth={w * 0.9} />
      {/* Age */}
      <g fill={SKIN.dark} opacity="0.8">
        <ellipse cx="-30" cy="-54" rx="7" ry="4.5" transform="rotate(-8 -30 -54)" />
        <ellipse cx="-66" cy="-38" rx="6" ry="4" />
        <ellipse cx="-62" cy="6" rx="4" ry="3" />
        <ellipse cx="66" cy="-12" rx="3.4" ry="2.4" />
      </g>
      <path d="M49 -33q9 6 13 14" {...thin} stroke={SKIN.dark} strokeWidth={w * 0.8} />
      {below && <path ref={dark} d="M-98 160C-104 60 -108 10 -96 -20C-84 -56 -52 -73 -18 -73C22 -73 46 -58 62 -39C74 -27 94 -20 100 -4V44L60 90L40 160z" fill={CAVE} style={{ opacity: shade }} />}
      {/* The eye */}
      <g transform={`translate(${EYE.x} ${EYE.y})`}>
        <clipPath id={`${id}e`}>
          <circle r={EYE.r} />
        </clipPath>
        <circle r={EYE.r} fill="#f6edc8" />
        <g clipPath={`url(#${id}e)`}>
          <path d="M-25 7q8 1 11 5M22 13q-8 0 -10 6M-23 0q5 0 8 2" fill="none" stroke="#d98a6a" strokeWidth={w * 0.4} strokeLinecap="round" />
          <g ref={look} transform={gazeAt(...gaze)}>
            <circle cy="5" r="12" fill={INK} />
            <circle cx="-4" cy="1" r="3.6" fill="#f6edc8" />
          </g>
          <g ref={lid} transform={lidAt(open)}>
            <path d="M-36 -70H36V20Q0 35 -36 20z" fill={SKIN.lid} {...line} strokeWidth={w * 1.15} />
            <path d="M-23 3Q0 13 23 3" {...thin} />
          </g>
        </g>
        <circle r={EYE.r} fill="none" {...line} />
        {/* Bags. Packed. */}
        <path d="M-22 24C-12 38 14 39 25 23M-15 35C-5 45 12 45 21 35" {...thin} />
      </g>
      {/* A brow like a small dead shrimp */}
      <path d="M-18 -49C-9 -63 14 -67 40 -53C47 -49 49 -43 44 -41C30 -48 12 -51 -1 -45C-10 -40 -21 -43 -18 -49z" fill="#ece8f4" {...line} strokeWidth={w * 0.85} />
    </g>
  );
}

/** All of him, as he hangs when somebody holds him up in the middle. About 330 wide; (0, 0) is where the hands go. */
export function FishWhole({ open, gaze, w = 5 }: Pick<Head, "open" | "gaze" | "w">) {
  const line = { stroke: INK, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g>
      {/* Tail */}
      <path d="M-122 12C-140 20 -154 30 -178 24C-168 40 -170 52 -180 72C-154 70 -134 58 -116 40z" fill={SKIN.dark} {...line} />
      {/* Three fins on top, as befits a haddock */}
      <path d="M-104 -6C-98 -24 -84 -32 -70 -35C-71 -25 -66 -18 -56 -16z" fill={SKIN.dark} {...line} />
      <path d="M-54 -20C-46 -40 -32 -48 -16 -52C-17 -40 -10 -32 2 -30z" fill={SKIN.dark} {...line} />
      <path d="M4 -28C8 -54 18 -72 36 -88C37 -66 46 -46 60 -32z" fill={SKIN.dark} {...line} />
      <path d="M-128 14C-98 -18 -46 -36 4 -36C40 -36 70 -34 104 -20L84 78C56 60 26 44 -12 42C-54 40 -92 46 -122 40z" fill={SKIN.base} />
      <path d="M-122 30C-80 22 -26 20 20 32C46 39 60 46 84 56L82 77C56 58 26 44 -12 42C-54 40 -92 46 -122 40z" fill={SKIN.light} />
      <path d="M-116 12C-70 -8 0 -10 48 4" fill="none" stroke={SKIN.dark} strokeWidth={w * 0.9} strokeLinecap="round" />
      <path d="M98 -27C70 -34 40 -36 4 -36C-46 -36 -98 -18 -128 14L-122 40C-92 46 -54 40 -12 42C22 44 52 58 84 78" fill="none" {...line} />
      {/* Every haddock has a thumbprint on its shoulder. */}
      <g transform="rotate(14 34 4)">
        <ellipse cx="34" cy="4" rx="13" ry="16" fill="#6d6490" />
        <path d="M27 4a7 9 0 0 1 14 0M31 9V5a3 4 0 0 1 6 0v7" fill="none" stroke={SKIN.base} strokeWidth={w * 0.4} strokeLinecap="round" />
      </g>
      <g transform="translate(142 32) rotate(22) scale(0.86)">
        <FishHead body="behind" open={open} gaze={gaze} w={w / 0.86} />
      </g>
      <path d="M50 34C46 58 32 70 16 76C20 60 24 46 30 32z" fill={SKIN.dark} {...line} />
    </g>
  );
}

/** What is left of one. 60 x 28, for the bill. */
export function Bones() {
  return (
    <svg viewBox="-34 -16 68 32" className="try-the-fish-bones" aria-hidden>
      <g fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 0H-22M-22 0L-31 -9M-22 0L-31 9M4 -9Q0 0 4 9M-5 -8Q-9 0 -5 8M-14 -6Q-17 0 -14 6" />
        <path d="M12 -10C22 -10 30 -4 31 1C30 6 22 10 12 10C9 4 9 -4 12 -10z" fill="#fff6e2" />
        <path d="M18 -5l5 5M23 -5l-5 5" strokeWidth="2.6" />
      </g>
    </svg>
  );
}
