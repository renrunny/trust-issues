/**
 * Who sits beside whom. In a room without a TV the seats are in the order in
 * which people really sit, left to right as they see it themselves, so a game
 * can use the person next to you. Pure, for the rules and for the screens.
 */

import type { PlayerId, Seat } from "@/hub/contract";

/** The people who are here, from the left end of the bar to the right end. */
export function rowOf(seats: readonly Pick<Seat, "id" | "gone">[]): PlayerId[] {
  return seats.filter((s) => !s.gone).map((s) => s.id);
}

export interface Sides {
  /** Nobody at the end of the bar. */
  left: PlayerId | null;
  right: PlayerId | null;
}

export function sidesOf(row: readonly PlayerId[], id: PlayerId): Sides {
  const at = row.indexOf(id);
  return at < 0 ? { left: null, right: null } : { left: row[at - 1] ?? null, right: row[at + 1] ?? null };
}

/** The gaps between two stools, from the left: three people have two. */
export function gapsOf(row: readonly PlayerId[]): [PlayerId, PlayerId][] {
  return row.slice(1).map((id, i) => [row[i], id]);
}
