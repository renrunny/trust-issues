/** "A Data-Roo Game": the studio's name, wherever the game signs its work. */

import type { CSSProperties } from "react";
import { cx } from "@/components/ui";
import { ROO_BODY, ROO_COAT, ROO_FACE, WORD_DATA, WORD_ROO } from "./shapes";

/** The kangaroo's orange. */
export const ORANGE = "#ff8a1f";
const NAVY = "#141d33";

/** The kangaroo and the little bar chart in its pouch. 1em tall. */
export function RooMark({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 199 192" className={cx("block", className)} style={{ height: "1em", width: "1.036em", overflow: "visible", ...style }} aria-hidden>
      <path d={ROO_BODY} fill="#fff" />
      <path d={ROO_COAT} fill={ORANGE} fillRule="evenodd" />
      <path d={ROO_FACE} fill={NAVY} fillRule="evenodd" />
      <rect className="roo-bar" x="125" y="149" width="9.5" height="10.4" fill={ORANGE} />
      <rect className="roo-bar" x="137" y="141" width="9.2" height="18.4" fill={ORANGE} />
      <rect className="roo-bar" x="149" y="132.5" width="9.3" height="26.9" fill={NAVY} />
      <rect x="122" y="162.2" width="37.4" height="2.6" fill={NAVY} />
    </svg>
  );
}

/** The name alone, for dark backgrounds. 1em tall. */
export function RooWord({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 131 20.6" className={cx("block", className)} style={{ height: "1em", width: "6.36em", ...style }} aria-hidden>
      <path d={WORD_DATA} fill="#fff" fillRule="evenodd" />
      <path d={WORD_ROO} fill={ORANGE} fillRule="evenodd" />
    </svg>
  );
}

/** The signature line. Sizes with the font. */
export function RooLockup({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span role="img" aria-label="A Data-Roo Game" className={cx("font-display inline-flex items-center gap-[0.4em] leading-none font-bold whitespace-nowrap", className)} style={style}>
      <RooMark className="shrink-0" style={{ height: "1.9em", width: "1.97em" }} />
      <span aria-hidden>A</span>
      <RooWord className="shrink-0" style={{ height: "0.82em", width: "5.2em" }} />
      <span aria-hidden>Game</span>
    </span>
  );
}
