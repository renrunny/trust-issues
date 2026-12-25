/**
 * The talker's thumb, as their own phone sees it. A talk lasts for as long as
 * the thumb is down, so this decides what counts as down: a slip, a tap, a
 * pause, a phone call or a reloaded page must not end anybody's speech, and a
 * thumb that is really up must always be reported, once.
 *
 * No React and no timers in here. The screen passes on what the pad says and
 * calls look() ten times a second.
 */

import { BACK_SECONDS, liftMs } from "./engine";
import type { Move } from "./rules";

/** Everything the phone knows right now. */
export interface Moment {
  /** `table.serverNow()` */
  ms: number;
  /** `view.phase` if it is one of these two and I'm the talker, otherwise null. */
  phase: "stage" | "talk" | null;
  /** `view.taps` */
  taps: number;
  /** `table.paused` */
  paused: boolean;
  /** `usePlayhead(table)()` */
  playhead: number;
  /** `view.lead` */
  lead: number | null;
}

/**
 * What the pad should say:
 * - ready: nothing has happened yet
 * - holding: they are talking
 * - lifted: the thumb is off and there is still time to put it back
 * - back: the game was paused or the page reloaded. The thumb has to come back
 * - done: the lift has been sent
 */
export type ThumbIs = "ready" | "holding" | "lifted" | "back" | "done";

export interface Thumb {
  press(): ThumbIs;
  release(): ThumbIs;
  look(): ThumbIs;
}

export function createThumb(read: () => Moment, send: (move: Move) => Promise<unknown>): Thumb {
  let on = false;
  /** When this talk began, in server time. Null while there is none on this phone. */
  let from: number | null = null;
  /** The thumb is off: since when, and after how many seconds of talk. `lost`: it wasn't lifted on purpose. */
  let off: { ms: number; at: number; lost: boolean } | null = null;
  /** The lift has been sent, and nothing has come back yet. */
  let told: { ms: number; at: number; taps: number } | null = null;

  // One message after the other: a lift must never overtake its own thumb down.
  let line: Promise<unknown> = Promise.resolve();
  const tell = (move: Move) => {
    line = line.then(() => send(move)).catch(() => undefined);
  };
  /** The playhead knows about pauses, so it is asked as soon as the talk has begun on this screen too. */
  const spoken = (m: Moment) => (m.phase === "talk" && m.lead !== null ? m.playhead + m.lead : from === null ? 0 : (m.ms - from) / 1000);

  const look = (): ThumbIs => {
    const m = read();
    if (m.phase === null) {
      on = false;
      from = off = told = null;
      return "ready";
    }
    if (told) {
      const patient = m.ms - told.ms < BACK_SECONDS * 1000;
      const same = m.taps === told.taps;
      if (same && (patient || m.paused)) return "done";
      if (same && m.phase === "talk") {
        told.ms = m.ms;
        tell({ type: "up", at: told.at });
        return "done";
      }
      // It was a tap, or it came to nothing. They may try again.
      told = null;
    }
    if (from === null && m.phase === "talk") {
      // The page was reloaded in the middle of the talk.
      from = m.ms;
      if (!on) off = { ms: m.ms, at: spoken(m), lost: true };
    }
    if (from === null && on && !m.paused) {
      from = m.ms;
      tell({ type: "down", at: m.playhead });
    }
    if (from === null) return "ready";
    if (!off) return "holding";
    if (m.paused) {
      off.ms = m.ms;
      off.lost = true;
      return "back";
    }
    if (m.ms - off.ms < (off.lost ? BACK_SECONDS * 1000 : liftMs(off.at))) return off.lost ? "back" : "lifted";
    told = { ms: m.ms, at: off.at, taps: m.taps };
    tell({ type: "up", at: off.at });
    from = off = null;
    return "done";
  };

  return {
    look,
    press() {
      on = true;
      off = null;
      return look();
    },
    release() {
      on = false;
      const m = read();
      if (from !== null) off ??= { ms: m.ms, at: spoken(m), lost: m.paused };
      return look();
    },
  };
}
