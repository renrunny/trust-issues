/** When things happen on this phone while something is being paid out. Pure. All in bar time. */

import type { PlayerId, TableView } from "@/hub/contract";
import { GUST, HIT, HIT_LEAD, type Hit } from "./engine";

/** The bang runs along the bar, from phone to phone, and faster along a long one: it is over before the price jumps. */
export function bangOf(h: Pick<Hit, "show" | "on">, table: Pick<TableView, "seats">, me: PlayerId): number {
  const row = table.seats.filter((s) => !s.gone || s.id === me);
  const stool = Math.max(0, row.findIndex((s) => s.id === me));
  return h.show + (h.on.length ? stool * Math.min(GUST, 0.6 / row.length) : 0);
}

/** The stroke through the line waits for the bang, also at the far end of a long bar. */
export const strikeOf = (h: Pick<Hit, "show" | "on">, table: Pick<TableView, "seats">, me: PlayerId): number => Math.max(h.show + HIT.strike, bangOf(h, table, me) + 0.26);

/** From here on, after the bang, whoever gets something stands on the bar, and my own coasters have made room for them. */
export const ENTER = 0.85;

/** A show that is on, from the shadow of the hand to the last crumb of chalk. */
export const isOn = (h: Pick<Hit, "show">, t: number): boolean => t >= h.show - HIT_LEAD && t < h.show + HIT.end;
