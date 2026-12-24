"use client";

/**
 * The noises of a card table, made in the browser: a riffle, a snap, two
 * knocks on the wood for a pass. They go through the site's own sound desk,
 * so muting the TV mutes these as well. Everything they say is also on screen.
 */

import { desk, play as cue, soundMuted } from "@/client/sound";

export type Noise = "riffle" | "slide" | "snap" | "slap" | "knock" | "rake" | "call" | "alone" | "point" | "sweep" | "euchre" | "win";

let hiss: AudioBuffer | null = null;

/** Half a second of white noise, made once. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (hiss && hiss.sampleRate === ctx.sampleRate) return hiss;
  const buffer = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  hiss = buffer;
  return buffer;
}

/** A burst of filtered noise: paper, felt or wood, depending on the filter. */
function brush(ctx: AudioContext, out: AudioNode, at: number, o: { len: number; gain: number; f: number; to?: number; q?: number; type?: BiquadFilterType }): void {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = o.type ?? "bandpass";
  filter.Q.value = o.q ?? 0.8;
  filter.frequency.setValueAtTime(o.f, at);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, at + o.len);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(o.gain, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + o.len);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random() * 0.2);
  source.stop(at + o.len + 0.02);
}

function thump(ctx: AudioContext, out: AudioNode, at: number, f: number, gain: number, len = 0.12): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.frequency.setValueAtTime(f, at);
  osc.frequency.exponentialRampToValueAtTime(f * 0.55, at + len);
  env.gain.setValueAtTime(gain, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(env).connect(out);
  osc.start(at);
  osc.stop(at + len + 0.02);
}

/** Plays a noise, `delay` seconds from now. Silent until the browser allows sound. */
export function play(noise: Noise, delay = 0): void {
  const d = desk();
  if (!d || soundMuted()) return;
  // These have a louder cousin on the show's own desk already.
  const known = { call: "reveal", alone: "drum", point: "score", sweep: "award", euchre: "ouch", win: "winner" } as const;
  if (noise in known) {
    cue(known[noise as keyof typeof known]);
    return;
  }
  try {
    const { ctx } = d;
    const out = d.buses.effects;
    const t = ctx.currentTime + delay;
    switch (noise) {
      case "riffle":
        for (let i = 0; i < 26; i++) brush(ctx, out, t + i * 0.021 + (i % 3) * 0.002, { len: 0.016, gain: 0.05 + i * 0.002, f: 2600 + i * 60, q: 1.2 });
        brush(ctx, out, t + 0.6, { len: 0.12, gain: 0.1, f: 1800, to: 700 });
        return;
      case "slide":
        brush(ctx, out, t, { len: 0.09, gain: 0.09, f: 3200, to: 1500 });
        return;
      case "snap":
        brush(ctx, out, t, { len: 0.05, gain: 0.32, f: 2400, to: 900, q: 0.6 });
        thump(ctx, out, t + 0.004, 190, 0.16, 0.07);
        return;
      case "slap":
        brush(ctx, out, t, { len: 0.08, gain: 0.55, f: 1900, to: 500, q: 0.5 });
        thump(ctx, out, t + 0.004, 130, 0.42, 0.13);
        return;
      case "knock":
        for (const k of [0, 0.15]) {
          thump(ctx, out, t + k, 210, 0.4, 0.09);
          brush(ctx, out, t + k, { len: 0.03, gain: 0.14, f: 700, q: 2 });
        }
        return;
      case "rake":
        brush(ctx, out, t, { len: 0.28, gain: 0.11, f: 900, to: 2600, q: 0.7 });
        return;
    }
  } catch {
    // A noise that fails must never disturb the game.
  }
}
