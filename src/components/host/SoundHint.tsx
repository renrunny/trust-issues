"use client";

import { useSyncExternalStore } from "react";
import { enableSound, soundState } from "@/client/sound";
import { useMuted } from "@/client/storage";

/** True while the browser still keeps this TV silent, although nobody has muted it. */
export function useSilenced(): boolean {
  const heard = useSyncExternalStore(soundState.subscribe, soundState.running, () => true);
  const muted = useMuted();
  return !heard && !muted;
}

/**
 * After a reload the TV has lost its voice until somebody touches it, and
 * without this nobody would know why. It goes at the first click anywhere, so
 * it belongs to the left of everything that can be clicked: what stood beside
 * it must not slide away from under the mouse.
 */
export function SoundHint() {
  if (!useSilenced()) return null;
  return (
    <button type="button" className="pill shrink-0 cursor-pointer text-[1.05rem] whitespace-nowrap" data-testid="sound-hint" onClick={enableSound}>
      Click for sound
    </button>
  );
}
