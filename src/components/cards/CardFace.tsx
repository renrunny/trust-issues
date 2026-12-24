/**
 * The pack, drawn in code: faces, backs, suits.
 *
 * No hooks and no state, so a card renders on the server, on the TV and in a
 * fan of thirteen on a phone. A card is 1em wide and 1.4em tall: set the
 * font size (or a width through `className`) and put it wherever you like. It
 * brings no layout of its own.
 *
 * The rules the drawing follows:
 *  - The corner is huge, because in a fan the corner is all you see, and on the
 *    TV it has to read from the couch.
 *  - Two colours only. Which suits share a colour matters in Euchre and Hearts.
 *  - The court is played by the usual suspects. Kings wear a crown on a solid
 *    panel, queens a tiara on a pale one, jacks a feathered cap on a sunburst,
 *    so the three can't be confused even when the letter is hidden.
 */

import type { CSSProperties, ReactNode } from "react";
import { cardName, isJoker, isRed, rankLabel, rankOf, suitOf, type Card, type Suit } from "@/cards/cards";
import { FaceArt, memberOf, type Mood } from "@/components/cast/Character";
import { INK } from "@/components/cast/ink";

const PAPER = "#fffdf6";
const EDGE = "#22143f";
export const SUIT_COLOURS: Record<"red" | "black", string> = { red: "#d9203f", black: "#1b1330" };

const PIPS: Record<Suit, ReactNode> = {
  H: <path d="M0 44C-15 29-47 9-47-17-47-34-34-45-21-45-11-45-3-39 0-30 3-39 11-45 21-45 34-45 47-34 47-17 47 9 15 29 0 44Z" />,
  D: <path d="M0-49C9-31 23-13 40 0 23 13 9 31 0 49-9 31-23 13-40 0-23-13-9-31 0-49Z" />,
  S: (
    <path d="M0-48C14-31 46-10 46 14 46 29 35 38 23 38 15 38 8 34 5 27 6 37 10 44 18 49H-18C-10 44-6 37-5 27-8 34-15 38-23 38-35 38-46 29-46 14-46-10-14-31 0-48Z" />
  ),
  C: (
    <path d="M0-47A22 22 0 0 1 17-11 23 23 0 1 1 5 21C6 34 10 43 18 49H-18C-10 43-6 34-5 21A23 23 0 1 1-17-11 22 22 0 0 1 0-47Z" />
  ),
};

/** One suit sign as an SVG group, 100 units across, centred on (x, y). */
function PipAt({ suit, x, y, size, fill, opacity }: { suit: Suit; x: number; y: number; size: number; fill: string; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 100})`} fill={fill} opacity={opacity}>
      {PIPS[suit]}
    </g>
  );
}

/** A suit sign on its own, for sentences and score sheets. 1em square. Takes the suit's colour unless told otherwise. */
export function SuitSign({ suit, className, fill, style }: { suit: Suit; className?: string; fill?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-52 -52 104 104" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1em", verticalAlign: "-0.14em", ...style }}>
      <g fill={fill ?? (suit === "H" || suit === "D" ? "#ff5470" : "#fff8ec")}>{PIPS[suit]}</g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* The court                                                           */
/* ------------------------------------------------------------------ */

/** Who plays whom. Miss Fortune is the queen of spades, as anyone who plays Hearts will understand. */
const COURT: Record<string, { member: number; mood: Mood }> = {
  KS: { member: 20, mood: "sly" },
  KH: { member: 15, mood: "happy" },
  KD: { member: 27, mood: "idle" },
  KC: { member: 4, mood: "deadpan" },
  QS: { member: 28, mood: "sly" },
  QH: { member: 14, mood: "happy" },
  QD: { member: 31, mood: "idle" },
  QC: { member: 7, mood: "happy" },
  JS: { member: 17, mood: "sly" },
  JH: { member: 23, mood: "sly" },
  JD: { member: 30, mood: "happy" },
  JC: { member: 13, mood: "sly" },
};

const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** What each rank wears, drawn around (0, 0) = the middle of the headband. */
function Hat({ rank, colour }: { rank: "K" | "Q" | "J"; colour: string }) {
  if (rank === "K") {
    return (
      <g>
        <path d="M-34 2-42-36-20-20 0-46 20-20 42-36 34 2Q0 11-34 2Z" fill="#ffcc3d" {...line} />
        <circle cx="-42" cy="-38" r="6" fill={colour} {...line} strokeWidth={4} />
        <circle cx="0" cy="-49" r="7.5" fill={colour} {...line} strokeWidth={4} />
        <circle cx="42" cy="-38" r="6" fill={colour} {...line} strokeWidth={4} />
      </g>
    );
  }
  if (rank === "Q") {
    return (
      <g>
        <path d="M-36 3C-30-12-22-16-15-9-11-24-6-32 0-36 6-32 11-24 15-9 22-16 30-12 36 3Q0-7-36 3Z" fill="#fff" {...line} />
        <circle cx="0" cy="-17" r="7" fill={colour} {...line} strokeWidth={4} />
        <circle cx="0" cy="-40" r="4.5" fill="#ffcc3d" {...line} strokeWidth={3.5} />
      </g>
    );
  }
  return (
    <g>
      <path d="M22-14C40-52 66-62 78-52 72-34 52-18 26-6Z" fill="#fff" {...line} />
      <path d="M30-14C44-30 56-40 68-46" fill="none" {...line} strokeWidth={3} />
      <path d="M-40 2C-44-22-22-34 2-32 26-30 38-16 38 2Q0 12-40 2Z" fill={colour} {...line} />
      <path d="M-44 4Q0 18 42 4" fill="none" {...line} strokeWidth={9} />
      <path d="M-42 3Q0 16 40 3" fill="none" stroke="#ffcc3d" strokeWidth={4.5} strokeLinecap="round" />
    </g>
  );
}

function Court({ card, colour }: { card: Card; colour: string }) {
  const rank = rankOf(card) as "K" | "Q" | "J";
  const suit = suitOf(card);
  const { member, mood } = COURT[card.slice(0, 2)];
  const m = memberOf(member);
  // The panel sits to the right of the corner index and runs off the bottom.
  const panel = rank === "K" ? colour : rank === "Q" ? "#ffe9c9" : "#ffcc3d";
  const w = Math.max(m.crop.w + 26, 158);
  const h = (w * 184) / 134;
  // Everyone is a different height, so centre whatever lies between hat and hem.
  const top = Math.min(m.crown.y - 56, (m.crown.y - 54 + m.crop.y + m.crop.w / 2) / 2 - h / 2);
  return (
    <>
      <svg x="58" y="84" width="134" height="188" viewBox="0 0 134 188">
        <rect width="134" height="188" rx="14" fill={panel} />
        {rank === "J" && (
          <g fill="#ff9f1c" opacity="0.6">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M0 0-15-220H15Z" transform={`translate(67 104) rotate(${i * 30})`} />
            ))}
          </g>
        )}
        {rank === "K" && <circle cx="67" cy="96" r="58" fill="#fff" opacity="0.16" />}
        {rank === "Q" && (
          <g fill={colour} opacity="0.16">
            {[
              [20, 26],
              [114, 26],
              [20, 88],
              [114, 88],
            ].map(([x, y]) => (
              <PipAt key={`${x}${y}`} suit={suit} x={x} y={y} size={26} fill={colour} />
            ))}
          </g>
        )}
        <svg x="0" y="4" width="134" height="184" viewBox={`${100 - w / 2} ${top} ${w} ${h}`} preserveAspectRatio="xMidYMin slice">
          {m.body}
          <FaceArt member={m} mood={mood} lively={false} />
          {m.over}
          <g transform={`translate(${m.crown.x} ${m.crown.y}) rotate(-5)`}>
            <Hat rank={rank} colour={rank === "K" ? "#ff5470" : colour} />
          </g>
        </svg>
        <rect x="1.75" y="1.75" width="130.5" height="184.5" rx="13" fill="none" stroke={EDGE} strokeWidth="3.5" />
      </svg>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* A whole card                                                        */
/* ------------------------------------------------------------------ */

export interface CardFaceProps {
  card: Card;
  className?: string;
  style?: CSSProperties;
  /** Can't be played right now. The card stays solid, so nothing shows through a fan. */
  dim?: boolean;
  /** Pulled up out of the hand. */
  raised?: boolean;
  /** A few words at the top right, e.g. "counts as hearts". */
  label?: string;
  /** A coloured rim, e.g. "var(--color-gold)" for the card that is winning. */
  ring?: string;
  /** Hidden from screen readers when the same thing is said in words nearby. */
  decorative?: boolean;
}

const sheet = { width: "1em", height: "1.4em", display: "block", overflow: "visible" } as const;

export function CardFace({ card, className, style, dim, raised, label, ring, decorative }: CardFaceProps) {
  const joker = isJoker(card);
  const colour = joker ? "#6b4cff" : SUIT_COLOURS[isRed(card) ? "red" : "black"];
  const rank = joker ? "" : rankOf(card);
  const suit = suitOf(card);
  const court = rank === "K" || rank === "Q" || rank === "J";
  const name = label ? `${cardName(card)}, ${label}` : cardName(card);
  return (
    <svg
      viewBox="0 0 200 280"
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : name}
      className={className}
      style={{ ...sheet, transform: raised ? "translateY(-18%)" : undefined, transition: "transform 140ms cubic-bezier(0.2, 1.2, 0.4, 1)", ...style }}
    >
      {ring && <rect x="-7" y="-7" width="214" height="294" rx="27" fill={ring} />}
      <rect x="2.5" y="2.5" width="195" height="275" rx="20" fill={PAPER} stroke={EDGE} strokeWidth="5" />
      {joker ? (
        <Joker />
      ) : (
        <>
          {court && <Court card={card} colour={colour} />}
          {!court && rank === "A" && (
            <>
              <circle cx="122" cy="178" r="70" fill={colour} opacity="0.1" />
              <PipAt suit={suit} x={122} y={178} size={112} fill={colour} />
            </>
          )}
          {!court && rank !== "A" && <PipAt suit={suit} x={128} y={196} size={106} fill={colour} />}
          <text
            x={rank === "T" ? 10 : 41}
            y={rank === "Q" ? 70 : 74}
            textAnchor={rank === "T" ? "start" : "middle"}
            textLength={rank === "T" ? 72 : undefined}
            lengthAdjust="spacingAndGlyphs"
            fontSize={rank === "Q" ? 78 : 86}
            fontWeight="800"
            fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif"
            fill={colour}
          >
            {rankLabel(rank as never)}
          </text>
          <PipAt suit={suit} x={court ? 32 : 41} y={rank === "Q" ? 116 : court ? 110 : 112} size={court ? 44 : 54} fill={colour} />
        </>
      )}
      {dim && <rect x="2.5" y="2.5" width="195" height="275" rx="20" fill="#1d1842" opacity="0.46" stroke={EDGE} strokeWidth="5" />}
      {label && (
        <g>
          <rect x="84" y="-10" width="126" height="46" rx="14" fill="#ffcc3d" stroke={EDGE} strokeWidth="4" />
          <text x="147" y="20" textAnchor="middle" fontSize="21" fontWeight="800" fontFamily="var(--ff-body), system-ui, sans-serif" fill="#2e2000" textLength={label.length > 9 ? 112 : undefined} lengthAdjust="spacingAndGlyphs">
            {label}
          </text>
        </g>
      )}
    </svg>
  );
}

/** Nobody trusts the ghost. */
function Joker() {
  const m = memberOf(1);
  return (
    <>
      <svg x="14" y="66" width="172" height="200" viewBox="22 -6 156 181" preserveAspectRatio="xMidYMin slice">
        {m.body}
        <FaceArt member={m} mood="win" lively={false} />
        <g transform="translate(100 34)">
          <path d="M-36 4C-62-8-70-34-58-46-46-34-30-30-22-20-18-38-8-48 0-54 8-48 18-38 22-20 30-30 46-34 58-46 70-34 62-8 36 4Q0 14-36 4Z" fill="#6b4cff" {...line} />
          <path d="M0-54C8-48 18-38 22-20 30-30 46-34 58-46 70-34 62-8 36 4Q18 9 0 9Z" fill="#ff5470" {...line} />
          {[
            [-60, -48],
            [0, -58],
            [60, -48],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="8" fill="#ffcc3d" {...line} strokeWidth={4} />
          ))}
        </g>
      </svg>
      <text x="100" y="52" textAnchor="middle" fontSize="44" fontWeight="800" fontFamily="var(--ff-display), 'Arial Black', system-ui, sans-serif" fill="#6b4cff">
        JOKER
      </text>
    </>
  );
}

/** The other side. Same size as a face. */
export function CardBack({ className, style, dim }: { className?: string; style?: CSSProperties; dim?: boolean }) {
  return (
    <svg viewBox="0 0 200 280" aria-hidden className={className} style={{ ...sheet, ...style }}>
      <rect x="2.5" y="2.5" width="195" height="275" rx="20" fill={PAPER} stroke={EDGE} strokeWidth="5" />
      <svg x="15" y="15" width="170" height="250" viewBox="0 0 170 250">
        <rect width="170" height="250" rx="11" fill="#5b45d6" />
        <g stroke="#8d7bff" strokeWidth="5" opacity="0.55">
          {Array.from({ length: 13 }, (_, i) => (
            <path key={`a${i}`} d={`M${i * 34 - 250} 0l250 250`} />
          ))}
          {Array.from({ length: 13 }, (_, i) => (
            <path key={`b${i}`} d={`M${i * 34} 0l-250 250`} />
          ))}
        </g>
        <circle cx="85" cy="125" r="45" fill="#ffcc3d" stroke={EDGE} strokeWidth="5" />
        {/* One raised eyebrow: the house is watching. */}
        <g fill="none" stroke={EDGE} strokeWidth="5.5" strokeLinecap="round">
          <path d="M55 107q9-8 20-3" />
          <path d="M95 97q12-7 21 4" />
        </g>
        <ellipse cx="68" cy="125" rx="8" ry="10" fill="#fff" stroke={EDGE} strokeWidth="4.5" />
        <ellipse cx="103" cy="125" rx="8" ry="10" fill="#fff" stroke={EDGE} strokeWidth="4.5" />
        <circle cx="71" cy="126" r="3.8" fill={EDGE} />
        <circle cx="106" cy="126" r="3.8" fill={EDGE} />
        <path d="M70 149c9 5 22 3 29-5" fill="none" stroke={EDGE} strokeWidth="5" strokeLinecap="round" />
        <rect x="2" y="2" width="166" height="246" rx="10" fill="none" stroke={EDGE} strokeWidth="4" />
      </svg>
      {dim && <rect x="2.5" y="2.5" width="195" height="275" rx="20" fill="#1d1842" opacity="0.5" />}
    </svg>
  );
}
