/** Everything scripts/audio.ts should record, as ready-to-send ElevenLabs requests. */

import auditions from "../../content/audio/auditions.json";
import { clipName } from "./clip";

export interface AudioJob {
  kind: "speech" | "effect" | "music";
  /** File name under /audio. */
  file: string;
  path: string;
  body: Record<string, unknown>;
  /** Bits per second, to work out the clip's length. */
  bitrate: number;
}

export interface Voice {
  id: string;
  model: string;
  stability: number;
}

export function speechClip(text: string, voice: Voice): string {
  return clipName(`speech|${voice.id}|${voice.model}|${voice.stability}|${text}`);
}

function speech(text: string, voice: Voice): AudioJob {
  return {
    kind: "speech",
    file: `${speechClip(text, voice)}.mp3`,
    path: `/v1/text-to-speech/${voice.id}?output_format=mp3_44100_64`,
    body: { text, model_id: voice.model, voice_settings: { stability: voice.stability, similarity_boost: 0.75 } },
    bitrate: 64_000,
  };
}

export function audioJobs(): AudioJob[] {
  const { model, stability } = auditions;
  return auditions.voices.flatMap((v) => auditions.lines.map((line) => speech(line, { id: v.id, model, stability })));
}
