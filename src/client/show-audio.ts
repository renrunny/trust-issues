"use client";

/**
 * The TV's recordings: Polly's voice, the music and the sound effects.
 *
 * Clips are files made while the site was built (see scripts/audio.ts); the
 * generated CLIPS table says which exist and how long they are. Anything
 * missing is skipped quietly: effects fall back to the synthesised cues, the
 * voice to its captions, and the music to silence.
 */

import { CLIPS } from "../../content/audio.generated";
import { effectClip, effectGain, EFFECTS, isEffect, trackClip, trackGain, type Track } from "@/audio/clips";
import { speechClip } from "@/audio/host";
import { desk, play, soundMuted, type Cue } from "./sound";

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */

const held = new Map<string, Promise<AudioBuffer | null>>();

function load(clip: string): Promise<AudioBuffer | null> {
  const d = desk();
  if (!d || !CLIPS[clip]) return Promise.resolve(null);
  let loading = held.get(clip);
  if (!loading) {
    loading = fetch(`/audio/${clip}.mp3`)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((bytes) => d.ctx.decodeAudioData(bytes))
      .catch(() => {
        // Try again next time it is wanted.
        held.delete(clip);
        return null;
      });
    held.set(clip, loading);
  }
  return loading;
}

/* ------------------------------------------------------------------ */
/* Effects                                                             */
/* ------------------------------------------------------------------ */

const effects = new Map<Cue, AudioBuffer>();
let stopDrum: (() => void) | null = null;

/** Fetches the sound effects ahead of time, so that each one lands on its beat. */
export function preloadEffects(): void {
  for (const cue of EFFECTS) {
    void load(effectClip(cue)).then((buffer) => {
      if (buffer) effects.set(cue as Cue, buffer);
    });
  }
}

/** Plays a cue: the recording if there is one, otherwise the synthesised version. */
export function cue(name: Cue): void {
  const d = desk();
  if (!d || soundMuted()) return;
  // Whatever comes after a drum roll is what the roll was for.
  stopDrum?.();
  stopDrum = null;
  const buffer = effects.get(name);
  if (!buffer || !isEffect(name)) {
    play(name);
    return;
  }
  const source = d.ctx.createBufferSource();
  const gain = d.ctx.createGain();
  gain.gain.value = effectGain(name);
  source.buffer = buffer;
  source.connect(gain).connect(d.buses.effects);
  source.start();
  if (name === "drum") {
    stopDrum = () => {
      gain.gain.setTargetAtTime(0, d.ctx.currentTime, 0.03);
      source.stop(d.ctx.currentTime + 0.2);
    };
  }
}

/* ------------------------------------------------------------------ */
/* Voice                                                               */
/* ------------------------------------------------------------------ */

const DUCKED = 0.3;
let speaking: { stop: () => void } | null = null;

function duck(on: boolean): void {
  const d = desk();
  d?.buses.music.gain.setTargetAtTime(on ? DUCKED : 1, d.ctx.currentTime, on ? 0.12 : 0.6);
}

/** True while a line is being spoken. */
export function isSpeaking(): boolean {
  return speaking !== null;
}

/** Length of the recording of a line in seconds, or null if there is none. */
export function lineSeconds(text: string): number | null {
  return CLIPS[speechClip(text)] ?? null;
}

export function hush(): void {
  speaking?.stop();
}

/** Says a line, cutting off the one before it. Resolves when it is over, or false if it could not be said. */
export async function speak(text: string): Promise<boolean> {
  const clip = speechClip(text);
  hush();
  // Claims the microphone while the file loads, so a newer line can take it away again.
  let cancelled = false;
  let source: AudioBufferSourceNode | null = null;
  let done: (() => void) | null = null;
  const turn = {
    stop: () => {
      cancelled = true;
      if (speaking === turn) speaking = null;
      try {
        source?.stop();
      } catch {
        // It never started.
      }
      duck(false);
      done?.();
    },
  };
  if (soundMuted() || !desk() || !CLIPS[clip]) return false;
  speaking = turn;
  const buffer = await load(clip);
  // Spoken lines are used once or twice a night; don't keep them decoded.
  held.delete(clip);
  const d = desk();
  if (cancelled) return true;
  if (!buffer || !d) {
    speaking = null;
    return false;
  }
  source = d.ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(d.buses.voice);
  duck(true);
  await new Promise<void>((resolve) => {
    done = resolve;
    source!.onended = () => resolve();
    source!.start();
  });
  if (speaking === turn) {
    speaking = null;
    duck(false);
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Music                                                               */
/* ------------------------------------------------------------------ */

const MUSIC_LEVEL = 0.26;
const FADE = 1.4;

let track: Track | null = null;
let deck: { gain: GainNode; source: AudioBufferSourceNode } | null = null;
let turnover: ReturnType<typeof setTimeout> | null = null;

function fadeOut(seconds: number): void {
  if (turnover) clearTimeout(turnover);
  turnover = null;
  const d = desk();
  if (!deck || !d) return;
  const { gain, source } = deck;
  deck = null;
  const now = d.ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + seconds);
  source.stop(now + seconds + 0.05);
}

/** Starts a track from the top, and lines up its own successor just before it ends. */
function roll(name: Track, buffer: AudioBuffer): void {
  const d = desk();
  if (!d || track !== name) return;
  fadeOut(FADE);
  const now = d.ctx.currentTime;
  const gain = d.ctx.createGain();
  const source = d.ctx.createBufferSource();
  source.buffer = buffer;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(MUSIC_LEVEL * trackGain(name), now + FADE);
  source.connect(gain).connect(d.buses.music);
  source.start();
  deck = { gain, source };
  turnover = setTimeout(() => roll(name, buffer), Math.max(5, buffer.duration - FADE - 0.3) * 1000);
}

/** Crossfades to a track, or to silence. Asking for the track already playing changes nothing. */
export function setMusic(next: Track | null): void {
  if (!desk() || next === track) return;
  const before = track;
  track = next;
  if (next === null) {
    fadeOut(0.8);
    return;
  }
  const clip = trackClip(next);
  void load(clip).then((buffer) => {
    if (track !== next) return;
    if (buffer) roll(next, buffer);
    else fadeOut(FADE);
    // Decoded music is large; keep only what is playing. The browser still has the file.
    if (before) held.delete(trackClip(before));
  });
}
