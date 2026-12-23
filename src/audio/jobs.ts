/** Everything scripts/audio.ts should record, as ready-to-send ElevenLabs requests. Runs only while the site builds. */

import effects from "../../content/audio/effects.json";
import music from "../../content/audio/music.json";
import { PACKS } from "../../content/packs.generated";
import { mergePacks } from "../game/content-merge";
import { effectClip, EFFECTS, TRACKS, trackClip } from "./clips";
import { aloud, categoryAloud, memoAloud, scriptedLines, speechClip, VOICE } from "./host";

export interface AudioJob {
  kind: "speech" | "effect" | "music";
  /** File name under /audio. */
  file: string;
  path: string;
  body: Record<string, unknown>;
  /** Bits per second, to work out the clip's length. */
  bitrate: number;
}

function speech(text: string): AudioJob {
  return {
    kind: "speech",
    file: `${speechClip(text)}.mp3`,
    path: `/v1/text-to-speech/${VOICE.id}?output_format=mp3_44100_64`,
    body: { text, model_id: VOICE.model, voice_settings: { stability: VOICE.stability, similarity_boost: 0.75 } },
    bitrate: 64_000,
  };
}

/** Everything in the packs that Polly reads out. Answers are never recorded: the room should read those together. */
function readAlouds(): string[] {
  const library = mergePacks(PACKS);
  return [library.teens, library.kids].flatMap((content) => [
    ...content.fib.map((q) => aloud(q.prompt)),
    ...[...content.polls, ...content.who, ...content.scales, ...content.faces].map((q) => aloud(q.prompt)),
    ...content.trivia.map((q) => aloud(q.question)),
    ...content.trivia.map((q) => categoryAloud(q.category)),
    ...content.memos.flatMap((q) => [memoAloud(q.a), memoAloud(q.b)]),
  ]);
}

export function audioJobs(): AudioJob[] {
  const jobs: AudioJob[] = [
    // The script first: if a build runs out of time, the host's own lines matter more than read-alouds.
    ...scriptedLines().map(speech),
    ...EFFECTS.map((cue): AudioJob => {
      const e = effects.effects[cue];
      return {
        kind: "effect",
        file: `${effectClip(cue)}.mp3`,
        path: "/v1/sound-generation?output_format=mp3_44100_128",
        body: { text: e.prompt, duration_seconds: e.seconds, prompt_influence: 0.45, model_id: effects.model },
        bitrate: 128_000,
      };
    }),
    ...TRACKS.map((track): AudioJob => {
      const t = music.tracks[track];
      return {
        kind: "music",
        file: `${trackClip(track)}.mp3`,
        path: "/v1/music?output_format=mp3_44100_128",
        body: { prompt: t.prompt, music_length_ms: t.seconds * 1000, model_id: music.model, force_instrumental: true },
        bitrate: 128_000,
      };
    }),
    ...readAlouds().map(speech),
  ];
  return [...new Map(jobs.map((j) => [j.file, j])).values()];
}
