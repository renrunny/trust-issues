/**
 * News from the server, played in full whenever it arrives. The final deals the
 * next six at once, and by the time the TV hears of a find, half a second or
 * more of the new deal is gone: counted on the server's clock the applause
 * would be over before it began. No React in here, so that the tests can run it.
 */

import type { FinalDone } from "./rules";

/** `count` going up is the news. `onStage` hears 0 at once and then 1, 2, ... after so many seconds; `onNews` once. */
export function newsreel(steps: readonly number[], onStage: (stage: number) => void, onNews: () => void): { hear: (count: number) => void; stop: () => void } {
  let known: number | null = null;
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stop = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  return {
    hear(count) {
      const fresh = known !== null && count > known;
      known = count;
      if (!fresh) return;
      // A second find doesn't wait for the first one's applause to end.
      stop();
      onStage(0);
      timers = steps.map((seconds, i) => setTimeout(() => onStage(i + 1), seconds * 1000));
      onNews();
    },
    stop,
  };
}

/** What the TV makes of the last deal: stage 0 is the shouting, stage 1 what somebody was holding instead, and after that it is history. */
export function applause(latest: FinalDone | undefined, stage: number): { found: FinalDone | null; away: FinalDone | null; caught: FinalDone["without"] } {
  if (!latest) return { found: null, away: null, caught: null };
  return { found: latest.found && stage < 1 ? latest : null, away: !latest.found && stage < 2 ? latest : null, caught: stage < 2 ? latest.without : null };
}

/** A new hand lies there for this long before it reacts. A thumb that was on its way meant the old one. */
export const FRESH_SECONDS = 0.35;
/** Whether a hand has been on this phone's own screen for that long, whenever it was dealt. Both in milliseconds. */
export const looked = (shown: number, now = performance.now()): boolean => now - shown >= FRESH_SECONDS * 1000;
