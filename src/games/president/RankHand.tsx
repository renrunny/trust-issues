"use client";

/**
 * My cards on the phone, in the look of the shared Hand. Here equals belong
 * together: they sit closer, and a new row never starts in the middle of a pair.
 */

import type { CSSProperties } from "react";
import { cardName, rankOf, type Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { cx } from "@/hub/kit";
import { groupsOf } from "./sets";

/** Cards in one row before it splits. */
const PER_ROW = 8;

/** Rows as even as possible without cutting through cards of one rank. */
export function rankRows(cards: readonly Card[], perRow = PER_ROW): Card[][] {
  const rows: Card[][] = [];
  let left = Math.ceil(cards.length / perRow);
  let rest = groupsOf(cards).map((g) => g.cards);
  while (rest.length) {
    const share = rest.flat().length / left--;
    let row: Card[] = [];
    while (rest.length && (!row.length || !left || Math.abs(row.length + rest[0].length - share) <= Math.abs(row.length - share))) {
      row = [...row, ...rest[0]];
      rest = rest.slice(1);
    }
    rows.push(row);
  }
  return rows;
}

export function RankHand({ cards, legal, picked = [], marked = [], fresh, perRow, onTap, onBlocked }: {
  /** From low to high. */
  cards: readonly Card[];
  /** The ones that can be used now. Null when there is only something to look at. */
  legal: readonly Card[] | null;
  picked?: readonly Card[];
  /** Came in the swap. */
  marked?: readonly Card[];
  /** The hand has just been dealt. */
  fresh?: boolean;
  /** Cards in one row before it splits. Default 8. */
  perRow?: number;
  onTap?: (card: Card) => void;
  onBlocked?: (card: Card) => void;
}) {
  return (
    <div role="group" aria-label="Your hand" className="tb-hand mt-auto">
      {rankRows(cards, perRow).map((row) => (
        <div key={rankOf(row[0])} className="tb-row" data-n={row.length}>
          {row.map((card, i) => {
            const can = !legal || legal.includes(card);
            const up = picked.includes(card);
            const twin = i + 1 < row.length && rankOf(row[i + 1]) === rankOf(card);
            return (
              <button
                key={card}
                type="button"
                data-card={card}
                data-can={legal && can ? "" : undefined}
                className={cx("tb-slot", twin && "prs-twin", fresh && "prs-new")}
                style={fresh ? ({ "--i": cards.indexOf(card) } as CSSProperties) : undefined}
                aria-pressed={up}
                aria-disabled={!legal || !can}
                aria-label={cardName(card)}
                onClick={() => legal && (can ? onTap : onBlocked)?.(card)}
              >
                <CardFace decorative card={card} dim={!can} raised={up} ring={up ? "var(--color-gold)" : marked.includes(card) ? "var(--color-mint)" : undefined} />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
