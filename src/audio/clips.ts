/** Names of the recorded sound effects and music. The prompts they were made from are in content/audio. */

import effects from "../../content/audio/effects.json";
import music from "../../content/audio/music.json";
import { clipName } from "./clip";

export type Effect = keyof typeof effects.effects;
export type Track = keyof typeof music.tracks;

export const EFFECTS = Object.keys(effects.effects) as Effect[];
export const TRACKS = Object.keys(music.tracks) as Track[];

export function isEffect(cue: string): cue is Effect {
  return cue in effects.effects;
}

export function effectClip(cue: Effect): string {
  const e = effects.effects[cue];
  return clipName(`effect|${effects.model}|${e.seconds}|${e.prompt}`);
}

export function effectGain(cue: Effect): number {
  return effects.effects[cue].gain;
}

export function trackClip(track: Track): string {
  const t = music.tracks[track];
  return clipName(`music|${music.model}|${t.seconds}|${t.prompt}`);
}

export function trackGain(track: Track): number {
  return music.tracks[track].gain;
}
