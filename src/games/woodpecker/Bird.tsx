"use client";

/**
 * The woodpecker. A professional. It has perfect rhythm, it is the only one in
 * the clearing nobody asks, and it never says a word about it.
 *
 * It stands on (0, 0), looks to the right and is about 125 high.
 */

import type { ReactNode } from "react";
import { INK } from "@/components/cast/ink";

const ink = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const CREST = "#f2604d";
const COAT = "#3a3563";
const COAT_LIGHT = "#524b86";
const SHIRT = "#f6e7c8";
const BEAK = "#e3b65c";

export type BirdPose =
  /** Minding its own business. */
  | "rest"
  /** A wing behind its ear. */
  | "ear"
  /** Noting something down. It won't be a compliment. */
  | "write"
  /** Leaning out and looking straight at somebody. */
  | "stare"
  /** One wing up with a twig. */
  | "twig"
  /** Both wings up: here we go. */
  | "both"
  /** Moving somebody aside. */
  | "push"
  /** At the piano. */
  | "keys"
  /** Its big moment, eyes shut. */
  | "bow"
  /** Holding out a plaque without looking up. */
  | "hand";

type Eye = "half" | "open" | "shut";

const LOOK: Record<BirdPose, { eye: Eye; head: number; lean: number }> = {
  rest: { eye: "half", head: 0, lean: 0 },
  ear: { eye: "shut", head: -8, lean: 4 },
  write: { eye: "half", head: 16, lean: 0 },
  stare: { eye: "open", head: 6, lean: 13 },
  twig: { eye: "half", head: -6, lean: 0 },
  both: { eye: "shut", head: -14, lean: -3 },
  push: { eye: "shut", head: -12, lean: 6 },
  keys: { eye: "shut", head: 4, lean: 4 },
  bow: { eye: "shut", head: 30, lean: 34 },
  hand: { eye: "shut", head: -16, lean: 0 },
};

function Wing({ d, tip }: { d: string; tip?: ReactNode }) {
  return (
    <g>
      {tip}
      <path d={d} fill={COAT_LIGHT} {...ink} />
    </g>
  );
}

const Twig = ({ x, y, turn }: { x: number; y: number; turn: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    <path d="M0 8V-46M0 -28l9 -8" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
    <path d="M0 8V-46M0 -28l9 -8" fill="none" stroke="#b9784a" strokeWidth="3.5" strokeLinecap="round" />
  </g>
);

function Front({ pose }: { pose: BirdPose }) {
  switch (pose) {
    case "write":
      return (
        <>
          <g transform="translate(48 -44) rotate(-14)">
            <path d="M-17 -20H17V22H-17z" fill="#fff6dd" {...ink} strokeWidth={4} />
            <path d="M-9 -9H8M-9 0H9M-9 9H3" {...ink} strokeWidth={3} />
          </g>
          <Wing d="M-10 -62Q18 -58 40 -40Q34 -28 16 -30Q-8 -34 -10 -62z" />
        </>
      );
    case "push":
      return <Wing d="M-6 -66Q30 -84 70 -62Q74 -52 62 -50Q24 -50 4 -36Q-8 -46 -6 -66z" />;
    case "keys":
      return <Wing d="M-8 -64Q22 -62 52 -36Q52 -26 40 -26Q12 -32 -4 -38Q-12 -50 -8 -64z" />;
    case "hand":
      return <Wing d="M-6 -64Q28 -72 60 -58Q62 -48 50 -46Q20 -44 2 -36Q-10 -46 -6 -64z" />;
    case "both":
      return null;
    default:
      return <Wing d="M-14 -64Q12 -62 10 -34Q6 -14 -14 -6Q-28 -30 -14 -64z" />;
  }
}

function Back({ pose }: { pose: BirdPose }) {
  const left = <Wing d="M-14 -62Q-40 -92 -62 -108Q-72 -102 -66 -90Q-52 -62 -24 -40z" tip={<Twig x={-65} y={-102} turn={-16} />} />;
  if (pose === "twig") return left;
  if (pose === "both")
    return (
      <>
        {left}
        <Wing d="M6 -56Q22 -104 44 -132Q56 -134 56 -122Q54 -80 30 -44z" />
      </>
    );
  // Behind the ear, or where an ear would be.
  if (pose === "ear") return <Wing d="M-16 -56Q-48 -70 -50 -100Q-48 -120 -34 -122Q-20 -112 -18 -90z" />;
  return null;
}

/** `beak`: a ref for the head alone, so that it can knock: it turns about its neck. */
export function BirdArt({ pose = "rest", eye, legs = true }: { pose?: BirdPose; eye?: Eye; legs?: boolean }) {
  const look = LOOK[pose];
  const lid = eye ?? look.eye;
  return (
    <g>
      {legs && <path d="M-12 -8V0h12M8 -8V0h12" fill="none" {...ink} strokeWidth={6} />}
      <g transform={`rotate(${look.lean} 0 -4)`}>
        <path d="M-24 -28L-46 4L-30 6L-12 -10z" fill={COAT} {...ink} />
        <Back pose={pose} />
        <path d="M-32 -46Q-32 -84 0 -84T34 -46Q34 -6 0 -6T-32 -46z" fill={COAT} {...ink} />
        <path d="M8 -80Q34 -76 34 -46Q34 -8 4 -6Q26 -40 8 -80z" fill={SHIRT} {...ink} strokeWidth={4} />
        <path d="M22 -56l6 3M20 -42l8 2M18 -28l7 1" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
        <g className="woodpecker-beak" style={{ transformOrigin: "0px -78px" }}>
          <g transform={`rotate(${look.head} 0 -78)`}>
            {/* The crest does the shouting for it. */}
            <path d="M12 -116Q0 -142 -26 -140Q-18 -132 -20 -126Q-34 -130 -44 -120Q-30 -114 -30 -106Q-42 -104 -44 -94Q-30 -92 -22 -86z" fill={CREST} {...ink} />
            <path d="M24 -103Q56 -100 78 -90Q56 -82 24 -83z" fill={BEAK} {...ink} />
            <path d="M28 -92Q52 -92 70 -90" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            <path d="M-26 -94Q-26 -120 4 -120T32 -94Q32 -70 4 -70T-26 -94z" fill={COAT} {...ink} />
            <path d="M-22 -86Q2 -80 30 -88Q28 -70 4 -70Q-16 -70 -22 -86z" fill={SHIRT} {...ink} strokeWidth={4} />
            {lid === "shut" ? (
              <path d="M2 -100q9 8 18 0" fill="none" stroke={SHIRT} strokeWidth="5" strokeLinecap="round" />
            ) : (
              <>
                <circle cx="12" cy="-101" r="10.5" fill="#fff" {...ink} strokeWidth={4} />
                <circle cx="15" cy="-99" r="4.4" fill={INK} />
                {lid === "half" && <path d="M0 -102a12 12 0 0 1 24 0z" fill={COAT_LIGHT} {...ink} strokeWidth={4} transform="rotate(7 12 -101)" />}
              </>
            )}
          </g>
        </g>
        <Front pose={pose} />
      </g>
    </g>
  );
}
