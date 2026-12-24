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
      <b data-wide={rank === "T" ? "" : undefined}>{rankLabel(rank)}</b>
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
