/**
 * A rank on a card of its own: what you ask for, what you hold, and what you
 * have collected. It shows which of the four suits are there, so a child who
 * can't read "two sevens" can still see that two are missing.
 *
 * Like every card it is 1em wide and 1.4em tall.
 */

import type { CSSProperties } from "react";
import { isRed, rankLabel, SUITS, suitOf, type Card, type Rank } from "@/cards/cards";
import { SUIT_COLOURS, SuitSign } from "@/components/cards/CardFace";
import { cx } from "@/components/ui";
import "./go-fish.css";

export function RankCard({ rank, held, fresh = [], className, style }: {
  rank: Rank;
  /** The cards of this rank that are there. Leave out to show the rank and nothing else. */
  held?: readonly Card[];
  /** Those of them that have only just arrived. */
  fresh?: readonly Card[];
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span aria-hidden className={cx("gf-card", className)} style={style}>
      <b data-rank={rank} data-alone={held ? undefined : ""}>{rankLabel(rank)}</b>
      {held && (
        <span className="gf-suits">
          {SUITS.map((suit) => {
            const card = held.find((c) => suitOf(c) === suit);
            return <SuitSign key={suit} suit={suit} className={card && fresh.includes(card) ? "gf-new" : undefined} fill={card ? SUIT_COLOURS[isRed(card) ? "red" : "black"] : "#22143f21"} />;
          })}
        </span>
      )}
    </span>
  );
}

/** Four of a kind, squared up into a pile. */
export function Book({ rank, isNew }: { rank: Rank; isNew?: boolean }) {
  return <RankCard rank={rank} className={cx("gf-book", isNew && "gf-book-new")} />;
}

/** The point of a speech bubble. Put it inside; it hangs on to the left edge, or the right one if the bubble says so. */
export function Tail() {
  return (
    <svg viewBox="0 0 24 30" aria-hidden className="gf-point">
      <path d="M24 3C17 13 9 20 2 24c8 2 16 1 22-1" fill="#fff" stroke="#22143f" strokeWidth="3.6" strokeLinejoin="round" />
      <path d="M22 0h8v30h-8z" fill="#fff" />
    </svg>
  );
}
