/**
 * Small drawings for the TV's own furniture: the crown on last time's winner,
 * the skull of the doomed, the remote. Drawn with the cast's outline, so they
 * look the same on every television. Each is 1em tall and grows with the text.
 */

import type { CSSProperties, ReactNode } from "react";
import { INK } from "@/components/cast/ink";
import { cx } from "@/components/ui";

const line = { stroke: INK, strokeWidth: 9, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Mark({
  label,
  box = "0 0 100 100",
  wide = 1,
  className,
  style,
  children,
}: {
  /** Read out. Without one the drawing is only decoration. */
  label?: string;
  box?: string;
  /** Width for a height of 1. */
  wide?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox={box}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("inline-block shrink-0", className)}
      style={{ height: "1em", width: `${wide}em`, overflow: "visible", ...style }}
    >
      {children}
    </svg>
  );
}

type MarkProps = { label?: string; className?: string; style?: CSSProperties };

/** Last time's winner, and whoever leads. */
export function CrownMark(props: MarkProps) {
  return (
    <Mark box="0 0 110 86" wide={1.28} {...props}>
      <path d="M16 78L8 24l26 19L55 9l21 34 26-19-8 54Q55 88 16 78z" fill="#ffcc3d" {...line} />
      <path d="M72 80l9-30 21-26-8 54q-10 2-22 2z" fill="#c96f10" opacity="0.4" />
      <circle cx="55" cy="10" r="7" fill="#ff5470" {...line} strokeWidth={6} />
    </Mark>
  );
}

/** Doomed by the prophecy. */
export function SkullMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M50 8c26 0 41 17 41 38 0 13-6 21-14 26v13c0 4-3 7-7 7H30c-4 0-7-3-7-7V72C15 67 9 59 9 46 9 25 24 8 50 8z" fill="#fff8ec" {...line} />
      <circle cx="33" cy="47" r="11" fill={INK} />
      <circle cx="67" cy="47" r="11" fill={INK} />
      <path d="M50 60l-6 10h12z" fill={INK} />
      <path d="M41 80v11M59 80v11" fill="none" {...line} strokeWidth={6} />
    </Mark>
  );
}

/** Holds the remote. */
export function RemoteMark(props: MarkProps) {
  return (
    <Mark box="0 0 70 100" wide={0.7} {...props}>
      <rect x="10" y="6" width="50" height="88" rx="16" fill="#c1bbe3" {...line} />
      <circle cx="35" cy="28" r="9" fill="#ff5470" {...line} strokeWidth={6} />
      <path d="M26 52h.1M44 52h.1M26 70h.1M44 70h.1" stroke={INK} strokeWidth="12" strokeLinecap="round" />
    </Mark>
  );
}

/** A phone, face up. */
export function PhoneMark(props: MarkProps) {
  return (
    <Mark box="0 0 66 100" wide={0.66} {...props}>
      <rect x="7" y="6" width="52" height="88" rx="13" fill="#34e8ad" {...line} />
      <path d="M17 20h32v50H17z" fill="#fff8ec" {...line} strokeWidth={5} />
      <circle cx="33" cy="82" r="4" fill={INK} />
    </Mark>
  );
}

/** Something whispered to Polly. Hollow until it has been. */
export function SecretMark({ told, ...props }: MarkProps & { told: boolean }) {
  return (
    <Mark {...props}>
      <path
        d="M50 12c24 0 40 14 40 32S74 76 50 76c-5 0-9 0-13-2L18 90l3-24C14 60 10 53 10 44c0-18 16-32 40-32z"
        fill={told ? "#ff5470" : "#d9cfe0"}
        stroke={told ? INK : "#a99bb8"}
        strokeWidth={9}
        strokeLinejoin="round"
      />
      {told && <path d="M34 45l12 11 21-24" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />}
    </Mark>
  );
}

/** Points going up. */
export function RisingMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <path d="M8 92V66h24v26zM38 92V46h24v46zM68 92V22h24v70z" fill="#ffcc3d" {...line} />
      <path d="M10 44L40 20l12 10L80 6M80 6H62M80 6v17" fill="none" stroke="#fff8ec" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -4)" />
    </Mark>
  );
}

/** Finger on the lips. */
export function HushMark(props: MarkProps) {
  return (
    <Mark {...props}>
      <circle cx="50" cy="50" r="42" fill="#ffcc3d" {...line} />
      <path d="M30 36v6M70 36v6" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M36 66h28" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <path d="M44 100V58c0-9 14-9 14 0v14c10-3 20 2 20 12v16z" fill="#fff" {...line} strokeWidth={7} />
    </Mark>
  );
}

/** A torn-off scroll, for the prophecy. */
export function ScrollMark(props: MarkProps) {
  return (
    <Mark box="0 0 110 100" wide={1.1} {...props}>
      <path d="M22 14h70v62c0 10-6 14-14 14H22z" fill="#fff0cf" {...line} />
      <path d="M22 14C8 14 6 32 18 34h8V22c0-4-1-8-4-8zM22 90c-14 0-14-20 0-20h54c-8 6-8 16 2 20z" fill="#e0b56c" {...line} />
      <path d="M40 32h38M40 46h38M40 60h22" stroke="#9a6a1f" strokeWidth="7" strokeLinecap="round" />
    </Mark>
  );
}
