/** What a phone has to tell the server: a comparison of its thumb with what the server believes. No React here, so the tests can read it. */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { BOARDING } from "./engine";
import type { Move, View } from "./rules";

/** up: nothing yet. down: humming. off: has let go. blown: too late. */
export type Thumb = "up" | "down" | "off" | "blown";

/** A thumb that landed in time may still be announced until this second of the climb. */
export const LAST_CALL = BOARDING + 1.3;

export interface Phone {
  me: PlayerId;
  thumb: Thumb;
  /** The second of the climb, 0 before it. */
  t: number;
  /** The second at which the thumb went up. */
  liftedAt: number | null;
  /** The speaker is awake. */
  sound: boolean;
  /** The TV hums for this phone because the phone itself asked for it. */
  helped: boolean;
  /** Nobody is looking at this page: another tab or another app is in front of it. */
  hidden: boolean;
}

/**
 * The one move that brings the server up to date, or null if it is. "drop": the
 * server never heard of this thumb in time. Nobody is counting it, so nobody
 * should hear it either.
 */
export function news(view: Pick<View, "phase" | "mine" | "deaf">, { me, thumb, t, liftedAt, sound, helped, hidden }: Phone): Move | "drop" | null {
  const { phase, mine, deaf } = view;
  if (!mine || (phase !== "ready" && phase !== "climb")) return null;
  const climbing = phase === "climb";
  if (thumb === "blown") {
    if (!mine.bang && climbing) return { type: "bang" };
  } else if (thumb === "down") {
    if (!mine.holding) return climbing && t >= LAST_CALL ? "drop" : { type: "hold" };
    // No tap has woken this speaker, and a thumb that stays down never will.
    if (climbing && !sound && !deaf.includes(me)) return { type: "heard", ok: false };
  } else if (mine.holding) {
    // Somebody who scans the code again plays in a new tab, and the old one stays open behind it. The thumb is on the new one, and this page knows nothing about it.
    if (hidden && liftedAt === null) return null;
    // Also a phone that has just been reloaded: there is no thumb on it any more.
    return { type: "letgo", at: climbing ? clamp(liftedAt ?? t, 0, 120) : 0 };
  }
  return helped && sound && deaf.includes(me) ? { type: "heard", ok: true } : null;
}
