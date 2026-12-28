/** Stage props: the things the games are about. Flat colour, ink outline, like the hands. */

import type { CSSProperties, ReactNode } from "react";
import { cx } from "./ui";

const INK = "#1d1530";
const RED = "#e0263c";
const GOLD = "#ffc531";
const CREAM = "#fff1d0";

export type PropName = "bell" | "tag" | "button" | "mask" | "whistle" | "cash" | "bomb" | "grudge" | "book";

function art(name: PropName): ReactNode {
  const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  switch (name) {
    case "bell":
      return (
        <g {...line}>
          <path d="M14 70c0-24 16-40 36-40s36 16 36 40z" fill={GOLD} />
          <path d="M30 60c2-10 8-17 16-19" fill="none" stroke="#fff" />
          <rect x="8" y="70" width="84" height="13" rx="5" fill={RED} />
          <path d="M50 30v-8" />
          <circle cx="50" cy="18" r="7" fill={RED} />
        </g>
      );
    case "tag":
      return (
        <g {...line}>
          <path d="M50 6c-8 6-8 14 0 20" fill="none" />
          <path d="M16 42L34 24h32l18 18v48H16z" fill={CREAM} />
          <circle cx="50" cy="36" r="5" fill={INK} />
          <path d="M61 56c-4-6-20-6-20 2s20 5 20 13-17 8-21 1M50 49v32" fill="none" stroke={RED} strokeWidth="6" />
        </g>
      );
    case "button":
      return (
        <g {...line}>
          <path d="M10 66l10-10h60l10 10v22H10z" fill="#cbd2dc" />
          <path d="M10 66h80" />
          <path d="M22 60V44c0-13 12-21 28-21s28 8 28 21v16c-8 8-48 8-56 0z" fill={RED} />
          <path d="M22 45c8 9 48 9 56 0" fill="none" />
          <path d="M34 34c4-3 9-4 14-4" stroke="#fff" />
        </g>
      );
    case "mask":
      return (
        <g {...line}>
          <path d="M8 34c14-6 28-6 42 2 14-8 28-8 42-2 2 26-10 42-24 42-8 0-13-7-18-7s-10 7-18 7C18 76 6 60 8 34z" fill="#7b4bd6" />
          <path d="M22 48c6-8 16-8 20 1-6 7-15 7-20-1zM78 48c-6-8-16-8-20 1 6 7 15 7 20-1z" fill="#fff" />
        </g>
      );
    case "whistle":
      return (
        <g {...line}>
          <path d="M10 34h52l26 4v16l-18 2a24 24 0 1 1-46-2c1-3 2-5 4-7L10 46z" fill="#4fb8e8" />
          <circle cx="46" cy="62" r="10" fill={CREAM} />
          <path d="M78 24l6-12M66 22l-2-12M90 30l10-6" fill="none" />
        </g>
      );
    case "cash":
      return (
        <g {...line}>
          <path d="M8 40l74-14 10 44-74 16z" fill="#4c9f58" />
          <path d="M8 30h78v44H8z" fill="#86cf86" />
          <circle cx="47" cy="52" r="13" fill={CREAM} />
          <path d="M18 40v2M76 62v2" strokeWidth="7" />
        </g>
      );
    case "bomb":
      return (
        <g {...line}>
          <path d="M62 28c6-14 16-16 24-10" fill="none" />
          <path d="M48 24l16 6-4 12-18-6z" fill="#5a4d78" />
          <circle cx="44" cy="60" r="29" fill="#2b2140" />
          <path d="M26 54c1-7 6-12 12-14" stroke="#fff" fill="none" />
          <path className="fc-prop-spark" d="M88 6l3 8 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1z" fill={GOLD} strokeWidth="3.5" />
        </g>
      );
    case "grudge":
      return (
        <g {...line}>
          <path d="M50 88C10 62 6 40 18 26c10-11 26-7 32 6 6-13 22-17 32-6 12 14 8 36-32 62z" fill={RED} />
          <path d="M54 32l-10 16 14 8-12 14" fill="none" stroke={INK} strokeWidth="6" />
          <path d="M26 44l12 5M74 44l-12 5" strokeWidth="6" />
        </g>
      );
    case "book":
      return (
        <g {...line}>
          <path d="M50 26C38 16 22 16 10 20v58c12-4 28-4 40 6 12-10 28-10 40-6V20c-12-4-28-4-40 6z" fill={CREAM} />
          <path d="M50 26v58" />
          <path d="M20 36c7-1 13 0 19 3M20 50c7-1 13 0 19 3" fill="none" stroke={RED} />
          <path d="M80 36c-7-1-13 0-19 3M80 50c-7-1-13 0-19 3" fill="none" stroke="#0f8b8d" />
        </g>
      );
  }
}

/** 1em square. */
export function Prop({ name, className, style }: { name: PropName; className?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={cx("block shrink-0 overflow-visible", className)} style={{ width: "1em", height: "1em", ...style }}>
      {art(name)}
    </svg>
  );
}
