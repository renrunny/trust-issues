"use client";

/**
 * My cards on the phone. Suits mean nothing in this game, so equals always lie
 * together. An ordinary hand is a fan, like everywhere else. Whoever has just
 * been caught can hold ninety cards: those lie in columns, one for each rank,
 * and a tap on a column pulls out one more of them.
 */

import type { CSSProperties } from "react";
import { cardName, rankLabel, rankOf, type Card, type Rank } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { cx } from "@/hub/kit";

/** More than this is too much for a fan of two rows. */
export const FAN = 16;
const PER_ROW = 8;
const ROWS: readonly Rank[][] = [
  ["A", "2", "3", "4", "5", "6", "7"],
  ["8", "9", "T", "J", "Q", "K"],
];

export interface CheatHandProps {
  /** Sorted by rank, aces first. */
  cards: readonly Card[];
  /** The ones that would be the truth. */
  marked?: readonly Card[];
  picked?: readonly Card[];
  /** They came with the pile. */
  fresh?: readonly Card[];
  /** Leave out for a hand that is only for looking at. */
  onPick?: (picked: Card[]) => void;
  /** The most that may be picked, and what to do when somebody wants more. */
  most?: number;
  onLimit?: () => void;
  /** Little room: the columns are pushed together, and a number says how many cards there are in each. */
  tight?: boolean;
}

export function CheatHand(props: CheatHandProps) {
  return props.cards.length > FAN ? <Columns {...props} /> : <FanOut {...props} />;
}

const ringOf = (card: Card, { picked = [], marked = [] }: CheatHandProps): string | undefined =>
  picked.includes(card) ? "var(--color-gold)" : marked.includes(card) ? "var(--color-mint)" : undefined;

/* ------------------------------------------------------------------ */

const sameRank = (cards: readonly Card[], rank: Rank): Card[] => cards.filter((c) => rankOf(c) === rank);

/** One or two rows, as even as possible without cutting through cards of one rank. */
function rowsOf(cards: readonly Card[]): Card[][] {
  if (cards.length <= PER_ROW) return cards.length ? [[...cards]] : [];
  let cut = 0;
  for (let i = 1; i < cards.length; i++) {
    const better = Math.abs(i * 2 - cards.length) < Math.abs(cut * 2 - cards.length);
    if (rankOf(cards[i]) !== rankOf(cards[i - 1]) && better) cut = i;
  }
  // Nothing but one rank: then it can't be helped.
  if (!cut) cut = Math.ceil(cards.length / 2);
  return [cards.slice(0, cut), cards.slice(cut)];
}

function FanOut(props: CheatHandProps) {
  const { cards, picked = [], fresh = [], onPick, most = 4, onLimit } = props;
  const tap = (card: Card) => {
    if (picked.includes(card)) onPick!(picked.filter((c) => c !== card));
    else if (picked.length >= most) onLimit?.();
    else onPick!([...picked, card]);
  };
  return (
    <div role="group" aria-label="Your hand" className="tb-hand">
      {rowsOf(cards).map((row) => (
        <div key={row[0]} className="tb-row" data-n={row.length}>
          {row.map((card, i) => {
            const up = picked.includes(card);
            const twin = i + 1 < row.length && rankOf(row[i + 1]) === rankOf(card);
            return (
              <button
                key={card}
                type="button"
                data-card={card}
                data-can={onPick ? "" : undefined}
                className={cx("tb-slot", twin && "cht-twin")}
                aria-pressed={up}
                aria-disabled={!onPick}
                aria-label={cardName(card)}
                onClick={() => onPick && tap(card)}
              >
                <CardFace decorative card={card} raised={up} ring={ringOf(card, props)} />
                {fresh.includes(card) && !up && <i className="cht-new" />}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Columns(props: CheatHandProps) {
  const { cards } = props;
  const deepest = Math.max(...ROWS.flat().map((r) => sameRank(cards, r).length));
  return (
    <div role="group" aria-label={`Your hand, ${cards.length} cards`} className="cht-columns" data-tight={props.tight ? "" : undefined} style={{ "--deep": Math.max(4, deepest) } as CSSProperties}>
      {ROWS.map((ranks) => (
        <div key={ranks[0]}>
          {ranks.map((rank) => (
            <Column key={rank} rank={rank} {...props} cards={sameRank(cards, rank)} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Column({ rank, ...props }: CheatHandProps & { rank: Rank }) {
  const { cards, picked = [], fresh = [], onPick, most = 4, onLimit, tight } = props;
  if (!cards.length) return <span className="cht-none">{rankLabel(rank)}</span>;
  const out = cards.filter((c) => picked.includes(c));
  const others = picked.filter((c) => !out.includes(c));
  // The front one goes first. With nothing left to pull out, they all go back.
  const pull = () => {
    if (out.length < cards.length && picked.length < most) onPick!([...others, ...cards.slice(-out.length - 1)]);
    else if (out.length) onPick!(others);
    else onLimit?.();
  };
  return (
    <button
      type="button"
      className="cht-column"
      data-card={cards[Math.max(0, cards.length - 1 - out.length)]}
      data-can={onPick ? "" : undefined}
      aria-disabled={!onPick}
      aria-label={`${cards.length} of rank ${rankLabel(rank)}${out.length ? `, ${out.length} picked` : ""}`}
      onClick={() => onPick && pull()}
    >
      {cards.map((card, i) => (
        <CardFace key={card} decorative card={card} ring={ringOf(card, props)} style={{ "--i": i, "--out": out.includes(card) ? 1 : 0 } as CSSProperties} />
      ))}
      {tight && (cards.length > 1 || out.length > 0) && (
        <b aria-hidden data-out={out.length ? "" : undefined}>
          {out.length || cards.length}
        </b>
      )}
      {tight && cards.some((c) => fresh.includes(c)) && !out.length && <i className="cht-new" />}
    </button>
  );
}
