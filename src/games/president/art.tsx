/** Small drawings that only President needs: titles, the throne and the broom. All of them size with the font. */

import type { CSSProperties } from "react";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { FaceArt, Glove, Hose, Leg, memberOf, type Mood } from "@/components/cast/Character";
import { INK, line } from "@/components/cast/ink";
import { Character, cx } from "@/hub/kit";
import type { Title } from "./rules";

interface Sign {
  className?: string;
  style?: CSSProperties;
}

/** For the President, and in silver for the Vice President. */
export function CrownSign({ fill = "var(--color-gold)", className, style }: Sign & { fill?: string }) {
  return (
    <svg viewBox="-50 -52 100 66" aria-hidden className={className} style={{ display: "inline-block", width: "1.5em", height: "1em", overflow: "visible", ...style }}>
      <path d="M-34 6-42-34-20-18 0-42 20-18 42-34 34 6Q0 15-34 6Z" fill={fill} {...line} strokeWidth={7} />
      <circle cx="-42" cy="-36" r="6" fill="var(--color-coral)" {...line} strokeWidth={5} />
      <circle cx="0" cy="-45" r="7" fill="var(--color-mint)" {...line} strokeWidth={5} />
      <circle cx="42" cy="-36" r="6" fill="var(--color-sky)" {...line} strokeWidth={5} />
    </svg>
  );
}

/** A broom standing on its straw, 180 tall, with its foot at (0, 0). */
export function Broom() {
  return (
    <g>
      <path d="M0-178V-44" stroke={INK} strokeWidth="15" strokeLinecap="round" />
      <path d="M0-178V-44" stroke="#ff9d5c" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M-13-50H13C17-32 30-18 35-1Q0 7-35-1C-30-18-17-32-13-50Z" fill="#ffd36b" {...line} />
      <path d="M-8-26-14-6M0-26V-4M8-26 14-6" stroke="#c98a1c" strokeWidth="4" strokeLinecap="round" />
      <path d="M-17-54H17L20-38H-20Z" fill="var(--game)" {...line} />
    </g>
  );
}

/** The broom with a short handle, so that it can still be told apart when it is small. */
export function BroomSign({ className, style }: Sign) {
  return (
    <svg viewBox="-50 -112 100 116" aria-hidden className={className} style={{ display: "inline-block", width: "1em", height: "1.16em", overflow: "visible", ...style }}>
      <g transform="rotate(24 0 -54)" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
        <path d="M0-108V-60" strokeWidth="26" />
        <path d="M0-108V-60" stroke="#ff9d5c" strokeWidth="11" />
        <path d="M-15-56H15C20-34 34-18 40-1Q0 9-40-1C-34-18-20-34-15-56Z" fill="#ffd36b" strokeWidth="8" />
        <path d="M-20-62H20L23-42H-23Z" fill="var(--game)" strokeWidth="8" />
      </g>
    </svg>
  );
}

/** What somebody is called, as a tag. */
export function TitleTag({ title, className }: { title: Title; className?: string }) {
  return (
    <span className={cx("prs-title", className)} data-title={title}>
      {title}
    </span>
  );
}

/** Whoever has to clean up, with both hands on the broom. As large as a Character of the same font size. */
export function Sweeping({ index, mood = "deadpan", className, style }: Sign & { index: number; mood?: Mood }) {
  const m = memberOf(index);
  const { y, l, r } = m.arms;
  const at = r + 30;
  return (
    <svg viewBox="-24 -14 270 254" aria-hidden className={className} style={{ display: "block", width: "1.35em", height: "1.27em", overflow: "visible", ...style }}>
      <ellipse cx="112" cy="229" rx="78" ry="8" fill="#000" opacity="0.32" />
      {m.legs && (
        <>
          <Leg x={m.legs.l} y={m.legs.y} side={-1} m={m} />
          <Leg x={m.legs.r} y={m.legs.y} side={1} m={m} />
        </>
      )}
      {m.body}
      <FaceArt member={m} mood={mood} lively />
      {m.over}
      <g className="prs-stroke" style={{ transformOrigin: `${at}px 60px` }}>
        <g transform={`translate(${at} 226)`}>
          <Broom />
        </g>
        <Hose colour={m.limb} d={`M${r - 4} ${y}Q${r + 16} ${y + 18} ${at} ${y - 14}`} />
        <Glove x={at} y={y - 16} turn={-80} />
        <Hose colour={m.limb} d={`M${l + 4} ${y}Q${(l + r) / 2} ${y + 50} ${at} ${y + 26}`} />
        <Glove x={at} y={y + 24} turn={-80} />
      </g>
    </svg>
  );
}

/** The back of the throne, from the outside in. */
const BACK = [
  { card: "KH", turn: 50 },
  { card: "KS", turn: -50 },
  { card: "AC", turn: 26 },
  { card: "AH", turn: -26 },
  { card: "2S", turn: 0 },
] as const;

/** Somebody important, on a throne made of cards. 1em wide and 1.2em tall. */
export function Enthroned({ index, mood = "win", className, style }: Sign & { index: number; mood?: Mood }) {
  return (
    <span className={cx("prs-throne", className)} style={style} aria-hidden>
      {BACK.map(({ card, turn }) => (
        <span key={card} className="prs-throne-back" style={{ transform: `rotate(${turn}deg)` }}>
          <CardFace card={card} decorative />
        </span>
      ))}
      <span className="prs-throne-seat">
        <CardBack />
      </span>
      <span className="prs-throne-who">
        <Character index={index} mood={mood} crowned />
      </span>
      <i />
      <i />
    </span>
  );
}
