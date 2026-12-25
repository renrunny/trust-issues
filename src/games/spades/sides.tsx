/** What the TV and the phones both draw: a side in its colour, its tricks as a row of cards, its bags as bags. No hooks. */

import type { CSSProperties, ReactNode } from "react";
import { SuitSign } from "@/components/cards/CardFace";
import { INK } from "@/components/cast/ink";
import { Avatar, cx } from "@/components/ui";
import type { TableView } from "@/hub/contract";
import type { Side, SideLine, View } from "./rules";
import "./spades.css";

/** The same two the hub uses on the page where the teams are made. */
export const SIDE_COLOURS = ["#ff5470", "#4aa8ff"] as const;

/** Sets --side for everything inside. */
export const inSide = (side: Side): CSSProperties => ({ "--side": SIDE_COLOURS[side] }) as CSSProperties;

/** Tricks nobody has taken yet. */
export const stillOpen = (view: Pick<View, "sides">): number => 13 - view.sides[0].won - view.sides[1].won;

/** Everything after the first full stop, and everything before it. Names are still ids here, so they can't confuse it. */
export function twoParts(text: string): [first: string, rest: string] {
  const at = text.indexOf(". ");
  return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + 2)];
}

/** A trick too many. */
export function Bag({ className, empty }: { className?: string; empty?: boolean }) {
  return (
    <svg viewBox="0 0 40 44" aria-hidden className={cx("sp-bag", className)} data-empty={empty ? "" : undefined}>
      <path d="M14 14C5 20 2 29 4 36c1 5 6 6 16 6s15-1 16-6c2-7-1-16-10-22z" fill={empty ? "none" : "#e0a35a"} stroke={empty ? "currentColor" : INK} strokeWidth="3.5" strokeLinejoin="round" />
      {!empty && <path d="M27 21c4 5 5 11 4 16-1 2-4 2-7 2 4-5 5-11 3-18z" fill="#a9682a" />}
      <path d="M12 3c3 2 5 2 8 0 3 2 5 2 8 0l-3 11H15z" fill={empty ? "none" : "#e0a35a"} stroke={empty ? "currentColor" : INK} strokeWidth="3.5" strokeLinejoin="round" />
      {!empty && <path d="M12.5 14.5h15" stroke="#ff5470" strokeWidth="4.5" strokeLinecap="round" />}
    </svg>
  );
}

/**
 * A side's bid as a row of cards. A trick that is in is filled, one that can't
 * be had any more is crossed out, and every one beyond the bid is a bag.
 */
export function Tally({ side, open, className }: { side: SideLine; open: number; className?: string }) {
  const bid = side.bid ?? 0;
  // Partners who want more tricks than there are cards for a row of them.
  if (bid > 13) return <span className={cx("sp-tally sp-tally-words", className)}>{`${side.won} of ${bid} tricks`}</span>;
  if (!bid && !side.extra) return null;
  const lost = Math.max(0, side.need - open);
  return (
    <span className={cx("sp-tally", className)} style={{ "--n": bid + side.extra } as CSSProperties} role="img" aria-label={`${side.won} of ${bid} tricks`}>
      {Array.from({ length: bid }, (_, i) => (
        <i key={i} data-in={i < side.won ? "" : undefined} data-lost={i >= bid - lost ? "" : undefined}>
          {i < side.won && <SuitSign suit="S" fill="#fff" />}
        </i>
      ))}
      {Array.from({ length: side.extra }, (_, i) => (
        <Bag key={`bag${i}`} />
      ))}
    </span>
  );
}

/** Both partners' faces, one a little behind the other. */
export function Mates({ side, table, mood = "idle", className }: { side: Pick<SideLine, "players">; table: Pick<TableView, "who">; mood?: "idle" | "win" | "sad"; className?: string }) {
  return (
    <span className={cx("sp-mates", className)}>
      {side.players.map((id) => (
        <Avatar key={id} index={table.who(id).avatar} mood={mood} ring="var(--side)" />
      ))}
    </span>
  );
}

/** "Made it!" and the like, slapped on at an angle. */
export function Stamp({ good, children }: { good: boolean; children: ReactNode }) {
  return (
    <span className="sp-stamp" data-good={good ? "" : undefined}>
      {children}
    </span>
  );
}
