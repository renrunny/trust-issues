"use client";

/**
 * With a TV in the room a phone may make whatever noise its game asks for.
 * Without one it lies on a bar among strangers, so it is silent until its
 * owner switches the sound on in the menu. The phone remembers that.
 */

import { useEffect, useLayoutEffect } from "react";
import { onSoundReady, play, restPhoneSound, setSoundMuted, wakeOnTap, wakePhoneSound } from "@/client/sound";
import { setPhoneSoundOn, usePhoneSoundOn } from "@/client/storage";

export function usePhoneSpeaker(pocket: boolean): void {
  const on = usePhoneSoundOn();
  const quiet = pocket && !on;
  // Before anything on the screen gets to play its first note.
  useLayoutEffect(() => {
    setSoundMuted(quiet);
    if (quiet) restPhoneSound();
    return () => setSoundMuted(false);
  }, [quiet]);
  // After a reload a page has to be touched again before it may be heard.
  const loud = pocket && on;
  useEffect(() => (loud ? wakeOnTap() : undefined), [loud]);
}

/** The very first sound has to wait until the phone has switched its speaker on. */
const SPEAKER_MS = 160;

/** Call it from the tap itself. Switching it on is answered with a sound. */
export function switchPhoneSound(on: boolean): void {
  if (on) {
    setSoundMuted(false);
    wakePhoneSound();
    onSoundReady(() => setTimeout(() => play("pop"), SPEAKER_MS));
  }
  setPhoneSoundOn(on);
}
