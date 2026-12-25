"use client";

/** The few sounds that only this game needs. */

import { desk, soundMuted } from "@/client/sound";
import { hiss, midi, tone } from "@/party";

/** She says it once, and she isn't sorry. `far` is how she sounds from the bottom of a gorge. */
export function moo(at = 0, gain = 0.5, far = false): void {
  const d = desk();
  if (!d || soundMuted()) return;
  const { ctx } = d;
  const start = ctx.currentTime + at;
  const len = far ? 1.5 : 1.15;
  const env = ctx.createGain();
  const mouth = ctx.createBiquadFilter();
  const nose = ctx.createBiquadFilter();
  // Mmm, then the mouth opens, then it closes again.
  mouth.type = "lowpass";
  mouth.Q.value = 5;
  mouth.frequency.setValueAtTime(260, start);
  mouth.frequency.linearRampToValueAtTime(260, start + len * 0.2);
  mouth.frequency.linearRampToValueAtTime(far ? 640 : 980, start + len * 0.42);
  mouth.frequency.linearRampToValueAtTime(far ? 460 : 620, start + len);
  nose.type = "peaking";
  nose.frequency.value = 340;
  nose.gain.value = 9;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain * (far ? 0.45 : 1), start + 0.09);
  env.gain.setValueAtTime(gain * (far ? 0.45 : 1), start + len * 0.7);
  env.gain.exponentialRampToValueAtTime(0.0001, start + len);
  nose.connect(mouth).connect(env).connect(d.buses.effects);
  for (const [ratio, level] of [[1, 0.5], [1.006, 0.35], [2.003, 0.12]] as const) {
    const osc = ctx.createOscillator();
    const part = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(124 * ratio, start);
    osc.frequency.linearRampToValueAtTime(152 * ratio, start + len * 0.35);
    osc.frequency.linearRampToValueAtTime(136 * ratio, start + len * 0.75);
    osc.frequency.linearRampToValueAtTime(108 * ratio, start + len);
    part.gain.value = level;
    osc.connect(part).connect(nose);
    osc.start(start);
    osc.stop(start + len + 0.05);
  }
}

/** Her bell. */
export function clonk(at = 0, gain = 0.2): void {
  tone({ f: 587, at, len: 0.24, type: "square", gain: gain * 0.35, attack: 0.002 });
  tone({ f: 845, at, len: 0.32, type: "triangle", gain, attack: 0.002 });
  hiss({ at, len: 0.02, f: 3200, gain: gain * 0.6 });
}

/** A rope that has had enough. `thick` 0 is kitchen string, 1 is a ship's. */
export function ping(note: number, thick: number, at = 0): void {
  const f = midi(note - thick * 7);
  // Short: right after the last one everybody hangs in the air, and it has to be quiet for that.
  tone({ f, at, len: 0.12, type: "sawtooth", gain: 0.14, to: f * 1.35, attack: 0.002 });
  tone({ f, at, len: 0.16, type: "triangle", gain: 0.34, attack: 0.002 });
  hiss({ at, len: 0.05, f: 2600, gain: 0.3 });
}
