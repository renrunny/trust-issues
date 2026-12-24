"use client";

/** Playing cards, for the TV and for thumbs. Size them with a font-size: a card is 5em x 7em. */

import type { CSSProperties } from "react";
import { cx } from "@/components/ui";
import "./kit.css";

export type Suit = "S" | "H" | "D" | "C";
export type Rank = "A" | "K" | "Q" | "J" | "10" | "9" | "8" | "7" | "6" | "5" | "4" | "3" | "2";
export type CardFace = { suit: Suit; rank: Rank } | { joker: "red" | "black" };

const SUIT_NAMES: Record<Suit, string> = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
const RANK_NAMES: Partial<Record<Rank, string>> = { A: "ace", K: "king", Q: "queen", J: "jack" };
const PATHS: Record<Suit, string> = {
  H: "M16 29C6 21 2 15.5 2 10a7.5 7.5 0 0 1 14-3.7A7.5 7.5 0 0 1 30 10c0 5.5-4 11-14 19z",
  D: "M16 1.5 28 16 16 30.5 4 16z",
  S: "M16 2c8 7 13.5 11 13.5 16.5a6.5 6.5 0 0 1-11.3 4.3c.3 3 1.3 5.2 3.3 7.200h-11c2-2 3-4.2 3.3-7.200A6.5 6.5 0 0 1 2.5 18.5C2.5 13 8 9 16 2z",
  C: "M16 2a6.7 6.7 0 0 1 5.7 10.2 6.7 6.7 0 1 1-3.5 11.3c.3 2.7 1.2 4.7 3.2 6.5H10.600c2-1.8 2.9-3.8 3.2-6.5a6.7 6.7 0 1 1-3.5-11.3A6.7 6.7 0 0 1 16 2z",
};

export function isRed(face: CardFace): boolean {
  return "joker" in face ? face.joker === "red" : face.suit === "H" || face.suit === "D";
}

/** "queen of hearts", for screen readers. */
export function cardName(face: CardFace): string {
  if ("joker" in face) return `${face.joker} joker`;
  return `${RANK_NAMES[face.rank] ?? face.rank} of ${SUIT_NAMES[face.suit]}`;
}

/** The suit's shape. 1em high, in the text colour. */
export function SuitMark({ suit, className }: { suit: Suit; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} style={{ width: "1em", height: "1em" }} aria-hidden>
      <path d={PATHS[suit]} fill="currentColor" />
    </svg>
  );
}

function Pip({ suit }: { suit: Suit }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden>
      <path d={PATHS[suit]} fill="currentColor" />
    </svg>
  );
}

function Face({ face }: { face: CardFace }) {
  if ("joker" in face) {
    return (
      <>
        <span className="kit-card-corner" aria-hidden>
          <b>★</b>
        </span>
        <span className="kit-card-middle" aria-hidden style={{ fontSize: "0.85em" }}>
          JOKER
        </span>
      </>
    );
  }
  const court = face.rank === "K" || face.rank === "Q" || face.rank === "J";
  const corner = (
    <>
      <b>{face.rank}</b>
      <Pip suit={face.suit} />
    </>
  );
  return (
    <>
      <span className="kit-card-corner" aria-hidden>
        {corner}
      </span>
      <span className="kit-card-middle" data-court={court || undefined} aria-hidden>
        {court ? <b>{face.rank}</b> : <Pip suit={face.suit} />}
      </span>
      <span className="kit-card-corner" data-flip aria-hidden>
        {corner}
      </span>
    </>
  );
}

export function Card({
  face,
  dim,
  glow,
  className,
  style,
}: {
  face: CardFace;
  /** Can't be played, or lost the trick. */
  dim?: boolean;
  /** Winning, or trump. */
  glow?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      role="img"
      aria-label={cardName(face)}
      className={cx("kit-card", className)}
      data-red={isRed(face) || undefined}
      data-dim={dim || undefined}
      data-glow={glow || undefined}
      style={style}
    >
      <Face face={face} />
    </span>
  );
}

export function CardBack({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span role="img" aria-label="face-down card" className={cx("kit-card kit-card-back", className)} style={style} />;
}

/**
 * A hand of cards on a phone: they overlap as much as they need to fit the
 * width, and each is a button. Give cards stable keys through `id`.
 */
export function Hand<C extends { id: string; face: CardFace }>({
  cards,
  legal,
  chosen,
  onPick,
  disabled,
  className,
}: {
  cards: readonly C[];
  /** Ids that may be played now; the rest are dimmed. Leave it out if all of them may. */
  legal?: readonly string[];
  /** Ids that stand up from the hand. */
  chosen?: readonly string[];
  onPick?: (card: C) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("kit-hand", className)} role="group" aria-label="Your cards">
      {cards.map((card) => {
        const ok = !legal || legal.includes(card.id);
        const up = chosen?.includes(card.id) ?? false;
        return (
          <div key={card.id} data-up={up || undefined}>
            <button
              type="button"
              data-testid={`card-${card.id}`}
              aria-label={cardName(card.face)}
              aria-pressed={chosen ? up : undefined}
              className="kit-card"
              data-red={isRed(card.face) || undefined}
              data-dim={(!ok && !disabled) || undefined}
              disabled={disabled || !ok || !onPick}
              onClick={() => onPick?.(card)}
            >
              <Face face={card.face} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
