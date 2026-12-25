/**
 * Somebody who rings the cowbell with their eyes on the TV goes on ringing when
 * faces turn up under their thumb, and doesn't mean to blame anybody. Somebody
 * else has just rung as well, and now taps a face in a hurry. Time can't tell
 * the two apart, but the place can: a ringing thumb comes down where it came
 * down before, and a thumb that wants a face comes from somewhere else.
 */

/** The test id of the bell. */
export const BELL = "cowbell";
/** Closer than this to where the bell was rung, in pixels, and it is the same thumb. A face is a little wider. */
const SPOT = 70;
/** Nobody is ringing any more once this many milliseconds have gone by without it. */
const REST = 1000;

export interface Thumbs {
  /** A finger comes down: on which button ("" for none), where, and when. */
  land(on: string, x: number, y: number, at: number): void;
  /** The last finger on this button was only ringing. */
  blind(on: string): boolean;
}

export function watchThumbs(): Thumbs {
  let rung: { x: number; y: number }[] = [];
  let last = 0;
  const blind = new Set<string>();
  return {
    land(on, x, y, at) {
      if (at - last > REST) rung = [];
      const again = on !== BELL && rung.some((r) => Math.hypot(r.x - x, r.y - y) < SPOT);
      if (again) blind.add(on);
      else blind.delete(on);
      if (!again && on !== BELL) return;
      rung.push({ x, y });
      last = at;
    },
    blind: (on) => blind.has(on),
  };
}
