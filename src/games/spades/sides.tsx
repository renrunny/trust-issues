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

/** A spade, with a lock on it for as long as spades may not be led. */
export function Emblem({ open }: { open: boolean }) {
  return (
    <svg viewBox="-60 -60 120 128" aria-hidden className="sp-emblem" data-open={open ? "" : undefined}>
      <path d="M0-48C14-31 46-10 46 14 46 29 35 38 23 38 15 38 8 34 5 27 6 37 10 44 18 49H-18C-10 44-6 37-5 27-8 34-15 38-23 38-35 38-46 29-46 14-46-10-14-31 0-48Z" />
      {!open && (
        <g className="sp-lock">
          <path d="M-12 6v-9a12 12 0 0 1 24 0v9" />
          <rect x="-19" y="5" width="38" height="29" rx="6" />
          <circle cx="0" cy="17" r="4" />
          <path d="M0 18v8" />
        </g>
      )}
    </svg>
  );
}

const TRICKS = 13;

/** What the four bids leave: read in three seconds, so no longer than this. */
export function leftOver(wanted: number): string {
  const spare = TRICKS - wanted;
  if (spare === TRICKS) return `${TRICKS} tricks, and nobody wants one!`;
  if (spare > 0) return `${spare} ${spare === 1 ? "trick" : "tricks"} nobody asked for`;
  return spare ? `Only ${TRICKS} tricks. Somebody will be sorry!` : "Nothing to spare!";
}
