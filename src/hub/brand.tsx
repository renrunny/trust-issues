/**
 * What the whole collection is called.
 *
 * The one place for the name: change it here and the home page, the TV, the
 * phones and the browser tab follow. The web address, games.data-roo.com, is
 * a setting of the Vercel project.
 */

import type { CSSProperties } from "react";
import { RooMark, RooWord } from "@/components/brand/DataRoo";
import { cx } from "@/components/ui";

export const BRAND = {
  /** Browser tab, home screen icon, screen readers. */
  name: "Data-Roo Games",
  /** The big line on the home page, and the small one under it. */
  headline: "What are we playing tonight?",
  tagline: "A game show on the big screen, or a round of cards at the bar. Everybody plays on their own phone.",
  /** For link previews. */
  description: "Party games, card games and a game show about lying to people you love. On the TV or on phones alone, no app to install.",
} as const;

/** The name as a sign. 1em tall text; size it with a font-size class. */
export function Wordmark({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span role="img" aria-label={BRAND.name} className={cx("font-display inline-flex items-center gap-[0.32em] leading-none font-extrabold whitespace-nowrap", className)} style={style}>
      <RooMark className="shrink-0" style={{ height: "1.45em", width: "1.5em" }} />
      <RooWord className="shrink-0" style={{ height: "0.74em", width: "4.7em" }} />
      <span aria-hidden>Games</span>
    </span>
  );
}
