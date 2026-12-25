"use client";

/**
 * A hand of cards on a phone.
 *
 * Cards overlap by themselves to fit whatever width there is, and split into
 * two rows once a single one would leave less than a thumb's width of each
 * card. One tap picks a card up, so nobody plays the wrong one by brushing the
 * screen; what a second tap or a button does is up to the game.
 */

import type { CSSProperties } from "react";
import { cardName, type Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import "./tables.css";

export interface HandProps {
  /** In the order they are held. */
  cards: readonly Card[];
  /** The ones pulled up. */
  picked?: readonly Card[];
  /** Cards that can be played now. Leave out when the hand is only for looking at. */
  playable?: readonly Card[] | null;
  onTap?: (card: Card) => void;
  /** A card that can't be played was tapped: say why (see useWhy in Phone.tsx). */
  onBlocked?: (card: Card) => void;
  /** Small gold tag per card. */
  labels?: Partial<Record<Card, string>>;
  /** Freshly drawn, so that the eye finds them. */
  fresh?: readonly Card[];
  /** Cards in one row before it splits. Default 8. */
  perRow?: number;
  /** Card width, any CSS length. Default fits a phone. */
  size?: string;
  label?: string;
  className?: string;
}

/** Splits a hand into rows as even as possible, the longer one in front. */
export function rowsOf(cards: readonly Card[], perRow: number): Card[][] {
  if (cards.length <= perRow) return cards.length ? [[...cards]] : [];
  const rows = Math.ceil(cards.length / perRow);
  const out: Card[][] = [];
  let from = 0;
  for (let r = 0; r < rows; r++) {
    const size = Math.floor((cards.length - from) / (rows - r));
    out.push(cards.slice(from, from + size));
    from += size;
  }
  return out;
}

export function Hand({ cards, picked = [], playable, onTap, onBlocked, labels, fresh, perRow = 8, size, label = "Your hand", className }: HandProps) {
  const rows = rowsOf(cards, perRow);
  const lookOnly = playable === undefined || playable === null;
  return (
    <div role="group" aria-label={label} className={`tb-hand ${className ?? ""}`} style={size ? ({ "--cw": size } as CSSProperties) : undefined}>
      {rows.map((row, r) => (
        <div key={r} className="tb-row" data-n={row.length}>
          {row.map((card) => {
            const up = picked.includes(card);
            const can = lookOnly || playable.includes(card);
            return (
              <button
                key={card}
                type="button"
                data-card={card}
                data-can={can && !lookOnly ? "" : undefined}
                data-fresh={fresh?.includes(card) ? "" : undefined}
                className="tb-slot"
                aria-pressed={up}
                aria-disabled={!can || !onTap}
                aria-label={labels?.[card] ? `${cardName(card)}, ${labels[card]}` : cardName(card)}
                onClick={() => {
                  if (lookOnly) return;
                  if (can) onTap?.(card);
                  else onBlocked?.(card);
                }}
              >
                <CardFace decorative card={card} dim={!can} raised={up} ring={up ? "var(--color-gold)" : undefined} label={labels?.[card]} />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
