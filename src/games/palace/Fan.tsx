"use client";

/**
 * My hand. Whoever takes the pile may hold thirty cards, so equals share a
 * place: thirteen places at most, seven in a row, and never more than two rows.
 * With a few cards each one is a button of its own. With many, a tap anywhere
 * on the sevens pulls up one more seven, and after the last one none.
 */

import { cardName, rankOf, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Secret } from "@/games/_shared/Pocket";
import { countName } from "@/games/president/sets";

/** Up to here every card has room for a thumb. */
export const FEW = 7;
/** Places in one row. */
export const PER_ROW = 7;
/** How far apart two cards lie, as a share of the space between two ranks. */
const TWINS = { few: 0.8, many: 0.3 } as const;
/** Cards never lie further apart than this, in card widths. */
const SPREAD = 0.86;

interface Spot {
  card: Card;
  /** From the left edge of the row, in spaces between two ranks. */
  at: number;
}

interface Group {
  cards: Spot[];
  from: number;
  /** Where the next one starts. */
  to: number;
}

/** The hand in rows, each card with its place. */
function layOut(cards: readonly Card[]): { groups: Group[]; long: number }[] {
  const step = cards.length > FEW ? TWINS.many : TWINS.few;
  const ranks = [...new Set(cards.map(rankOf))];
  const first = ranks.length > PER_ROW ? Math.ceil(ranks.length / 2) : ranks.length;
  return [ranks.slice(0, first), ranks.slice(first)]
    .filter((row) => row.length)
    .map((row) => {
      let at = 0;
      let last = 0;
      const groups = row.map((rank) => {
        const from = at;
        const spots = cards.filter((c) => rankOf(c) === rank).map((card, i) => ({ card, at: from + i * step }));
        last = spots.at(-1)!.at;
        at = last + 1;
        return { cards: spots, from, to: at };
      });
      return { groups, long: last };
    });
}

/** The same number of cards face down. Evenly, or the gaps would say how many pairs there are. */
function coveredRows(count: number, rows: number): number[] {
  const first = Math.ceil(count / rows);
  return rows > 1 ? [first, count - first] : [first];
}

/** A place in the row, as a css length. The last card needs its whole width. */
const place = (at: number, long: number): string => (long ? `calc((100% - 1em) * ${(at / long).toFixed(4)})` : "0");

export function Fan({ cards, legal, picked = [], fresh = [], came, onPick, onBlocked }: {
  /** Low to high. */
  cards: readonly Card[];
  /** The ones that can be played now. Null when there is only something to look at. */
  legal: readonly Card[] | null;
  picked?: readonly Card[];
  fresh?: readonly Card[];
  /** The ones that have just come with the pile. */
  came?: readonly Card[];
  onPick?: (cards: Card[]) => void;
  onBlocked?: (card: Card) => void;
}) {
  if (!cards.length) return null;
  const rows = layOut(cards);
  const few = cards.length <= FEW;
  const width = (long: number) => ({ width: `min(100%, ${(1 + long * SPREAD).toFixed(2)}em)` });

  /** One card more, or one card less. Another rank starts again. */
  const tapCard = (card: Card) => {
    if (!legal) return;
    if (!legal.includes(card)) return onBlocked?.(card);
    const same = picked.filter((c) => rankOf(c) === rankOf(card));
    onPick?.(same.includes(card) ? same.filter((c) => c !== card) : [...same, card]);
  };
  const tapRank = (all: Card[]) => {
    if (!legal) return;
    if (!legal.includes(all[0])) return onBlocked?.(all[0]);
    const up = all.filter((c) => picked.includes(c)).length;
    onPick?.(up === all.length ? [] : all.slice(all.length - up - 1));
  };

  return (
    <Secret
      covered={
        <span className="tb-hand pal-fan" data-rows={rows.length}>
          {coveredRows(cards.length, rows.length).map((n, r) => (
            <span key={r} className="tb-row" style={width(n - 1)}>
              {Array.from({ length: n }, (_, i) => (
                <span key={i} className="pal-card" style={{ left: place(i, n - 1) }}>
                  <CardBack />
                </span>
              ))}
            </span>
          ))}
        </span>
      }
    >
      <div role="group" aria-label="Your hand" className="tb-hand pal-fan" data-rows={rows.length}>
        {rows.map((row, r) => (
          <div key={r} className="tb-row" style={width(row.long)}>
            {row.groups.map((g) => {
              const all = g.cards.map((s) => s.card);
              const can = !legal || legal.includes(all[0]);
              const state = { "data-can": legal && can ? "" : undefined, "aria-disabled": !legal || !can };
              const faces = g.cards.map(({ card, at }, i) => {
                const up = picked.includes(card);
                const face = <CardFace decorative card={card} dim={!can} raised={up} ring={up ? "var(--color-gold)" : undefined} />;
                const spot = {
                  className: few ? "pal-card tb-slot" : "pal-card",
                  style: { left: place(at, row.long), ...(came?.includes(card) ? { animationDelay: `${(i * 0.04 + at * 0.05).toFixed(2)}s` } : {}) },
                  "data-fresh": fresh.includes(card) ? "" : undefined,
                  "data-came": came?.includes(card) ? "" : undefined,
                };
                return few ? (
                  <button key={card} type="button" data-card={card} {...spot} {...state} aria-pressed={up} aria-label={cardName(card)} onClick={() => tapCard(card)}>
                    {face}
                  </button>
                ) : (
                  <span key={card} {...spot}>
                    {face}
                  </span>
                );
              });
              if (few) return faces;
              const up = all.filter((c) => picked.includes(c)).length;
              const last = g === row.groups.at(-1);
              return [
                ...faces,
                <button
                  key={`${rankOf(all[0])}-all`}
                  type="button"
                  className="pal-rank"
                  data-rank={rankOf(all[0])}
                  {...state}
                  style={{ left: place(g.from, row.long), right: last ? 0 : `calc(100% - ${place(g.to, row.long).replace(/^calc/, "")})` }}
                  aria-pressed={up > 0}
                  aria-label={`${countName(rankOf(all[0]), all.length)}${up ? `, ${up} picked` : ""}`}
                  onClick={() => tapRank(all)}
                />,
              ];
            })}
          </div>
        ))}
      </div>
    </Secret>
  );
}
