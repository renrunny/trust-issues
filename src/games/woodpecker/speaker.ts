"use client";

/**
 * A phone only makes noise for somebody who has touched it, and an iPhone not
 * before the finger has left the glass again. After a reload that starts over.
 */

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { SendResult } from "@/hub/contract";
import { canSound, wakePhoneSound } from "@/party";
import type { Move, View } from "./rules";

/** How often to look whether the speaker is on by now (ms), and how many times before it is too late for this sound. */
const LOOK = 40;
const TRIES = 15;

/** Plays it now, or as soon as the speaker has woken up. Returns a function that calls it off. */
export function playAwake(play: () => void): () => void {
  if (canSound()) {
    play();
    return () => {};
  }
  wakePhoneSound();
  let tries = 0;
  const id = setInterval(() => {
    if (!canSound() && ++tries < TRIES) return;
    clearInterval(id);
    if (canSound()) play();
  }, LOOK);
  return () => clearInterval(id);
}

const often = (look: () => void) => {
  const id = setInterval(look, 200);
  return () => clearInterval(id);
};
/** Whether this phone can be heard right now. */
export const useAwake = (): boolean => useSyncExternalStore(often, canSound, () => true);

/**
 * In the last round nobody touches anything before the music starts. If this
 * phone still can't be heard by then, the TV gets its part, and gives it back
 * at the first touch. What people have said themselves about their phone stays.
 */
export function useStandIn(view: View, awake: boolean, send: (move: Move) => Promise<SendResult>): void {
  const quiet = !!view.me?.quiet;
  const lent = useRef(false);
  const playing = view.phase === "relay";
  useEffect(() => {
    if (playing && !awake && !quiet && !lent.current) {
      lent.current = true;
      void send({ type: "quiet", quiet: true });
    } else if (awake && quiet && lent.current) {
      lent.current = false;
      void send({ type: "quiet", quiet: false });
    }
  }, [playing, awake, quiet, send]);
}
