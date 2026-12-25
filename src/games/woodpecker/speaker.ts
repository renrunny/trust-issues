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

const turned = (look: () => void) => {
  document.addEventListener("visibilitychange", look);
  return () => document.removeEventListener("visibilitychange", look);
};
/** Whether the page is behind another app, or the phone in a pocket. It draws nothing there, and plays nothing. */
const useHidden = (): boolean => useSyncExternalStore(turned, () => document.hidden, () => false);

/**
 * In the last round nobody touches anything before the music starts. If this
 * phone still can't be heard by then, the TV gets its part, and gives it back
 * at the first touch. The same goes for a phone that is put away, and there
 * the TV has to hear of it at once: a moment later the page is asleep. What
 * people have said themselves about their phone stays.
 */
export function useStandIn(view: View, awake: boolean, send: (move: Move) => Promise<SendResult>): void {
  const quiet = !!view.me?.quiet;
  const lent = useRef(false);
  const was = useRef(quiet);
  const hidden = useHidden();
  const mute = (view.phase === "relay" && !awake) || (view.last !== null && hidden);
  useEffect(() => {
    // Only now is it ours again, and not when we ask for it: a phone that has just woken up asks for the step it fell asleep in, and is turned away.
    if (was.current && !quiet) lent.current = false;
    was.current = quiet;
    if (mute && !quiet && !lent.current) {
      lent.current = true;
      // If it never got there, the next chance is a new one.
      void send({ type: "quiet", quiet: true }).then((res) => void (lent.current &&= res.ok));
    } else if (awake && !hidden && quiet && lent.current) void send({ type: "quiet", quiet: false });
  }, [mute, awake, hidden, quiet, send]);
}
