"use client";

/**
 * What stands on the stump. Every part that moves on its own is its own small
 * drawing, so that a scene can slide it about without painting it again.
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { ink, WOOD } from "./world";

const LACQUER = "#2c2348";
const LACQUER_LIGHT = "#4b3f76";
const BRASS = "#f0c469";

/** Where the table stands, and later the piano. In scene units. */
export const DESK = { x: 322, left: 148, right: 496, top: 392, crate: 418 } as const;

/* ------------------------------------------------------------------ */
/* The table, which turns out to be a piano                            */
/* ------------------------------------------------------------------ */

export const Logs = () => (
  <>
    {[190, 452].map((x) => (
      <g key={x}>
        <path d={`M${x - 26} 408V470q26 12 52 0V408z`} fill={WOOD.bark} {...ink} />
        <path d={`M${x - 8} 430v26M${x + 10} 424v22`} stroke={WOOD.dark} strokeWidth="5" strokeLinecap="round" />
      </g>
    ))}
  </>
);

export const Slab = () => (
  <>
    <path d={`M${DESK.left + 18} 380H${DESK.right - 18}L${DESK.right} 400H${DESK.left}z`} fill="#f6cf9a" {...ink} />
    <path d={`M${DESK.left} 400H${DESK.right}V420H${DESK.left}z`} fill={WOOD.cut} {...ink} />
    <path d={`M${DESK.left + 40} 411h80M${DESK.left + 190} 410h110`} stroke={WOOD.ring} strokeWidth="4" strokeLinecap="round" />
  </>
);

/** The slab, tipped up. It is hinged at y = 392. */
export const Lid = () => (
  <>
    <path d="M486 270L404 392" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    <path d="M338 392V318Q338 262 392 258Q446 256 462 282T508 300V392z" fill={LACQUER} {...ink} />
    <path d="M350 392V322Q350 274 394 270Q438 268 452 292T496 310V392z" fill={WOOD.cut} {...ink} strokeWidth={4} />
    <path d="M366 380V330Q366 292 396 288M392 380V322" fill="none" stroke={WOOD.ring} strokeWidth="5" strokeLinecap="round" />
  </>
);

/** The case, without its feet. The instrument lives behind this. */
export const PianoCase = () => (
  <>
    <path d="M338 392H508V420Q508 448 480 448H164Q142 448 142 424V408H338z" fill={LACQUER} {...ink} />
    <path d="M356 408H488" stroke={LACQUER_LIGHT} strokeWidth="6" strokeLinecap="round" />
    <path d="M150 384H336V406H142z" fill="#fffaf0" {...ink} />
    <path d="M168 385l-3 20M189 385l-3 20M210 385l-2 20M231 385l-1 20M252 385v20M273 385l1 20M294 385l2 20M315 385l3 20" stroke={INK} strokeWidth="3" />
    <path d="M178 386l-1 9M199 386l-1 9M241 386v9M262 386v9M283 386l1 9M326 386l1 9" stroke={INK} strokeWidth="8" />
    <path d="M160 428H320" stroke={LACQUER_LIGHT} strokeWidth="5" strokeLinecap="round" />
  </>
);

export const BrassFeet = () => (
  <>
    {[172, 330, 482].map((x) => (
      <g key={x}>
        <path d={`M${x - 10} 446H${x + 10}L${x + 6} 474H${x - 6}z`} fill={LACQUER} {...ink} />
        <circle cx={x} cy="479" r="8" fill={BRASS} {...ink} strokeWidth={4} />
      </g>
    ))}
  </>
);

/* ------------------------------------------------------------------ */
/* The crate                                                           */
/* ------------------------------------------------------------------ */

/** 110 wide, standing on (0, 0). Always the same size, whatever is in it. */
export const CrateBox = () => (
  <>
    <path d="M-48 -66H48V0H-48z" fill="#c98a55" {...ink} />
    <path d="M-48 -44H48M-48 -22H48" {...ink} strokeWidth={4} />
    <path d="M-36 -66V0M36 -66V0" stroke={INK} strokeWidth="4" />
    <path d="M-48 -66H-34V0H-48zM34 -66H48V0H34z" fill="#dfa06a" {...ink} strokeWidth={4} />
  </>
);

/** The cloth over it. Something underneath is breathing. */
export const Cloth = () => (
  <>
    <path d="M-52 -30Q-60 -62 -46 -88Q-24 -112 4 -106Q38 -108 48 -86Q58 -60 54 -26Q44 -36 34 -24Q24 -36 12 -24Q0 -38 -10 -24Q-22 -38 -32 -24Q-42 -36 -52 -30z" fill={WOOD.cream} {...ink} />
    <path d="M-26 -88Q-32 -62 -28 -44M6 -92Q10 -66 6 -44M34 -80Q38 -60 34 -44" fill="none" stroke="#d9c190" strokeWidth="5" strokeLinecap="round" />
  </>
);

/** A paper tag on a string. Blank, until everybody may know. */
export function Tag({ children }: { children?: ReactNode }) {
  return (
    <>
      <path d="M0 0q-3 12 0 22" fill="none" {...ink} strokeWidth={3.5} />
      <path d="M-13 30L0 18L13 30V58H-13z" fill="#fffaf0" {...ink} strokeWidth={4} />
      <circle cx="0" cy="30" r="3" fill={INK} />
      {children}
    </>
  );
}

export function Crate({ cloth = true }: { cloth?: boolean }) {
  return (
    <>
      <CrateBox />
      {cloth && <Cloth />}
      <g transform="translate(-40 -34) rotate(8)">
        <Tag />
      </g>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Everything else                                                     */
/* ------------------------------------------------------------------ */

/** Where the others sit: a fallen log, as long as it has to be. */
export function Bench({ from = 530, to = 1196 }: { from?: number; to?: number }) {
  return (
    <>
      <path d={`M${from} 440H${to}q18 0 18 22t-18 22H${from}z`} fill={WOOD.bark} {...ink} />
      <path d={`M${from + 60} 454h120M${from + 250} 470h90M${from + 400} 452h140`} stroke={WOOD.dark} strokeWidth="6" strokeLinecap="round" />
      <ellipse cx={from} cy="462" rx="15" ry="22" fill={WOOD.cut} {...ink} />
      <ellipse cx={from} cy="462" rx="6" ry="10" fill="none" stroke={WOOD.ring} strokeWidth="4" />
    </>
  );
}

/** A conductor needs something to stand on. Its top is at (0, 0). */
export const Podium = () => (
  <>
    <path d="M-44 0V150H44V0z" fill={WOOD.bark} {...ink} />
    <path d="M-24 34v50M16 24v36M26 84v40" stroke={WOOD.dark} strokeWidth="6" strokeLinecap="round" />
    <ellipse rx="44" ry="13" fill={WOOD.cut} {...ink} />
    <ellipse rx="22" ry="6" fill="none" stroke={WOOD.ring} strokeWidth="4" />
  </>
);

/** Sheet music, held to the chest so that nobody can read it. In figure units. */
export const Sheet = () => (
  <g transform="rotate(-5 100 150)">
    <path d="M66 122H134V186H66z" fill="#fffaf0" {...ink} />
    <path d="M78 138h44M78 150h44M78 162h30" stroke="#c9b99a" strokeWidth="4" strokeLinecap="round" />
  </g>
);

/**
 * Half of a wooden sign, 190 x 128 around (0, 0). It is made of two pieces
 * because it is going to come apart, and always in the same place.
 */
const CRACK = "L6 -36L-10 -14L8 8L-8 30L4 64";
export const SignHalf = ({ side, cracked }: { side: "l" | "r"; cracked: boolean }) => {
  const [from, to] = side === "l" ? ["M-4 -64H-87q-8 0 -8 8V56q0 8 8 8H4", "M-95 -56q0 -8 8 -8H-4"] : ["M-4 -64H87q8 0 8 8V56q0 8 -8 8H4", "M95 -56q0 -8 -8 -8H-4"];
  return (
    <>
      <path d={`${to}${CRACK}H${side === "l" ? "-87q-8 0 -8 -8" : "87q8 0 8 -8"}z`} fill={WOOD.cut} stroke={WOOD.cut} strokeWidth="2" />
      <path d={from} fill="none" {...ink} />
      {cracked && <path d={`M-4 -64${CRACK}`} fill="none" {...ink} />}
    </>
  );
};
