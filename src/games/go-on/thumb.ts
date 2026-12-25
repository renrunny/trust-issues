/**
 * The talker's thumb, as their own phone sees it. A talk lasts for as long as
 * the thumb is down, so this decides what counts as down: a slip, a tap, a
 * pause, a phone call or a reloaded page must not end anybody's speech, and a
 * thumb that is really up must always be reported, once. The thumb is whatever
 * finger is on the pad: hands may change, and a second one may come and go.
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
  /** `document.hidden`: the phone has been put away, or this is a second tab that somebody has forgotten. */
  hidden: boolean;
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
 * - back: the game was paused, the page reloaded, or the phone took the finger away. The thumb has to come back
 * - done: the lift has been sent
 */
export type ThumbIs = "ready" | "holding" | "lifted" | "back" | "done";

export interface Thumb {
  /** A finger lands. `alone`: there is no other one on the glass. */
  press(finger: number, alone?: boolean): ThumbIs;
  /** It leaves. `lost`: nobody lifted it, the phone had something more important. */
  release(finger: number, lost?: boolean): ThumbIs;
  look(): ThumbIs;
}

/** A thumb down that was turned away is sent again after this long, in ms. */
const AGAIN_MS = 500;

export function createThumb(read: () => Moment, send: (move: Move) => Promise<{ ok: boolean; code?: string }>): Thumb {
  const fingers = new Set<number>();
  /** When this talk began, in server time. Null while there is none on this phone. */
  let from: number | null = null;
  /** The thumb is off: since when, and after how many seconds of talk. `lost`: it wasn't lifted on purpose. */
  let off: { ms: number; at: number; lost: boolean } | null = null;
  /** The lift has been sent, and nothing has come back yet. */
  let told: { ms: number; at: number; taps: number } | null = null;
  /** Not before this may the thumb be reported down. */
  let again = 0;
  /** `hidden`, the last time we looked. */
  let away = false;

  // One message after the other: a lift must never overtake its own thumb down.
  let line: Promise<unknown> = Promise.resolve();
  const tell = (move: Move) => {
    line = line
      .then(() => send(move))
      .then(({ ok, code }) => {
        if (ok) return;
        const m = read();
        if (move.type === "down") {
          // Turned away, for a pause this phone hadn't heard of: nothing has begun. A thumb that is still down begins again.
          from = off = null;
          again = m.ms + AGAIN_MS;
        } else if (code === "not_now" && told) {
          // The same for a lift: whoever hears "Pause!" lets go. That ends nobody's speech, and the thumb may come back.
          if (m.phase === "talk") {
            from = m.ms;
            off = fingers.size ? null : { ms: m.ms, at: told.at, lost: true };
          }
          told = null;
        }
      })
      .catch(() => undefined);
  };
  /** The playhead knows about pauses, so it is asked as soon as the talk has begun on this screen too. */
  const spoken = (m: Moment) => (m.phase === "talk" && m.lead !== null ? m.playhead + m.lead : from === null ? 0 : (m.ms - from) / 1000);

  const look = (): ThumbIs => {
    const m = read();
    if (m.phase === null) {
      fingers.clear();
      from = off = told = null;
      return "ready";
    }
    if (m.hidden && fingers.size) {
      // From here on nobody tells us about them any more.
      fingers.clear();
      if (from !== null) off ??= { ms: m.ms, at: spoken(m), lost: true };
    }
    if (m.hidden !== away) {
      // A phone may stand still while it is away. Whoever comes back has as long as after a reload.
      away = m.hidden;
      if (off?.lost) off.ms = m.ms;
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
      // A forgotten tab. The thumb is on another one, and that one knows about it.
      if (m.hidden) return "ready";
      // The page was reloaded in the middle of the talk.
      from = m.ms;
      if (!fingers.size) off = { ms: m.ms, at: spoken(m), lost: true };
    }
    if (from === null && fingers.size && !m.paused && m.ms >= again) {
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
    press(finger, alone = false) {
      // Should one ever leave without a word, it is gone by now.
      if (alone) fingers.clear();
      fingers.add(finger);
      off = null;
      return look();
    },
    release(finger, lost = false) {
      fingers.delete(finger);
      const m = read();
      if (from !== null && !fingers.size) off ??= { ms: m.ms, at: spoken(m), lost: m.paused || lost };
      return look();
    },
  };
}
