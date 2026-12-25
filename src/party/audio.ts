"use client";

/**
 * Sounds for the party games, made on the spot with Web Audio and played
 * through the TV's sound desk (src/client/sound.ts), so mute and volume work
 * as everywhere else. Phones may use them too: call usePhoneSound() once in a
 * phone screen that makes noise.
 *
 * Every sound takes `at`, seconds from now, so that a tune or a gag can be
 * laid out ahead of time and land exactly on its beat.
 */

import { useEffect, useRef, type RefObject } from "react";
import { desk, enableSound, soundMuted } from "@/client/sound";
import type { TableView } from "@/hub/contract";

export interface Tone {
  /** Frequency in Hz. */
  f: number;
  /** Seconds from now. */
  at?: number;
  /** Length in seconds. */
  len?: number;
  type?: OscillatorType;
  /** 0 to 1. */
  gain?: number;
  /** Glide to this frequency. */
  to?: number;
  /** Seconds to full volume. */
  attack?: number;
  /** Stays at full volume and then stops, instead of fading all the way. */
  flat?: boolean;
  /** Wobble: how fast (Hz) and how wide (Hz). */
  vibrato?: [rate: number, width: number];
}

function out(): { ctx: AudioContext; to: AudioNode; now: number } | null {
  const d = desk();
  return !d || soundMuted() ? null : { ctx: d.ctx, to: d.buses.effects, now: d.ctx.currentTime };
}

/** Middle C is 60, one step is one semitone. */
export const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);

export function tone({ f, at = 0, len = 0.2, type = "triangle", gain = 0.25, to, attack = 0.01, flat, vibrato }: Tone): void {
  const o = out();
  if (!o) return;
  const start = o.now + at;
  const osc = o.ctx.createOscillator();
  const env = o.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + len);
  if (vibrato) {
    const lfo = o.ctx.createOscillator();
    const width = o.ctx.createGain();
    lfo.frequency.value = vibrato[0];
    width.gain.value = vibrato[1];
    lfo.connect(width).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + len + 0.05);
  }
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + Math.min(attack, len * 0.5));
  if (flat) {
    env.gain.setValueAtTime(gain, start + len * 0.85);
    env.gain.linearRampToValueAtTime(0.0001, start + len);
  } else env.gain.exponentialRampToValueAtTime(0.0001, start + len);
  osc.connect(env).connect(o.to);
  osc.start(start);
  osc.stop(start + len + 0.05);
}

export interface Hiss {
  at?: number;
  len?: number;
  gain?: number;
  /** Centre of the band in Hz: 200 is a thump, 1000 a slap, 5000 a hiss. */
  f?: number;
  /** Sweep the centre to here. */
  to?: number;
  /** Narrower is more pitched. 0.7 is broad. */
  q?: number;
  type?: BiquadFilterType;
  attack?: number;
}

let white: AudioBuffer | null = null;

/** Filtered noise: slaps, splashes, wind, engines, crowds. */
export function hiss({ at = 0, len = 0.2, gain = 0.3, f = 1000, to, q = 0.9, type = "bandpass", attack = 0.004 }: Hiss): void {
  const o = out();
  if (!o) return;
  if (!white || white.sampleRate !== o.ctx.sampleRate) {
    white = o.ctx.createBuffer(1, o.ctx.sampleRate * 2, o.ctx.sampleRate);
    const data = white.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const start = o.now + at;
  const src = o.ctx.createBufferSource();
  src.buffer = white;
  src.loop = true;
  const filter = o.ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(f, start);
  if (to) filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + len);
  const env = o.ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + Math.min(attack, len * 0.5));
  env.gain.exponentialRampToValueAtTime(0.0001, start + len);
  src.connect(filter).connect(env).connect(o.to);
  src.start(start, Math.random());
  src.stop(start + len + 0.05);
}

/* ------------------------------------------------------------------ */
/* Instruments: (note as a midi number, seconds from now, loudness)    */
/* ------------------------------------------------------------------ */

type Instrument = (note: number, at?: number, gain?: number) => void;

/** A hand bell. Carries well from a phone. */
export const bell: Instrument = (n, at = 0, gain = 0.4) => {
  const f = midi(n);
  tone({ f, at, len: 1.4, type: "sine", gain: gain * 0.7, attack: 0.003 });
  tone({ f: f * 2.76, at, len: 0.6, type: "sine", gain: gain * 0.28, attack: 0.002 });
  tone({ f: f * 5.4, at, len: 0.25, type: "sine", gain: gain * 0.16, attack: 0.002 });
  hiss({ at, len: 0.02, f: 5000, gain: gain * 0.3 });
};

export const marimba: Instrument = (n, at = 0, gain = 0.45) => {
  const f = midi(n);
  tone({ f, at, len: 0.45, type: "sine", gain, attack: 0.004 });
  tone({ f: f * 3.93, at, len: 0.09, type: "sine", gain: gain * 0.35, attack: 0.002 });
};

export const pluck: Instrument = (n, at = 0, gain = 0.3) => {
  const f = midi(n);
  tone({ f, at, len: 0.35, type: "sawtooth", gain: gain * 0.35, attack: 0.003 });
  tone({ f, at, len: 0.5, type: "triangle", gain, attack: 0.003 });
};

/** Oompah. For bass lines and pompous arrivals. */
export const tuba: Instrument = (n, at = 0, gain = 0.4) => {
  const f = midi(n);
  tone({ f, at, len: 0.26, type: "triangle", gain, attack: 0.03, flat: true });
  tone({ f: f * 2, at, len: 0.22, type: "square", gain: gain * 0.14, attack: 0.03 });
};

export const brass: Instrument = (n, at = 0, gain = 0.2) => {
  const f = midi(n);
  tone({ f, at, len: 0.32, type: "sawtooth", gain: gain * 0.6, attack: 0.03, flat: true });
  tone({ f: f * 1.004, at, len: 0.32, type: "sawtooth", gain: gain * 0.45, attack: 0.03, flat: true });
};

/** Plays a little tune: [note or null, length in beats] one after the other. Returns how long it lasts. */
export function tune(play: Instrument, notes: readonly (readonly [number | null, number])[], beat = 0.25, at = 0, gain?: number): number {
  let t = at;
  for (const [n, beats] of notes) {
    if (n !== null) play(n, t, gain);
    t += beats * beat;
  }
  return t - at;
}

/* ------------------------------------------------------------------ */
/* Ready-made effects                                                  */
/* ------------------------------------------------------------------ */

export const fx = {
  /** A knuckle on a door. The thump is below what a phone's speaker can play: there, the wood in the middle is what comes across the room. */
  knock: (at = 0, gain = 0.5) => {
    tone({ f: 190, at, len: 0.07, type: "sine", gain, to: 120, attack: 0.002 });
    tone({ f: 640, at, len: 0.09, gain: gain * 0.6, to: 480, attack: 0.002 });
    tone({ f: 1150, at, len: 0.06, gain: gain * 0.6, to: 820, attack: 0.002 });
    hiss({ at, len: 0.03, f: 900, gain: gain * 0.6 });
  },
  /** Something soft and heavy lands. */
  thud: (at = 0, gain = 0.6) => {
    tone({ f: 110, at, len: 0.28, type: "sine", gain, to: 38, attack: 0.004 });
    hiss({ at, len: 0.12, f: 260, gain: gain * 0.6 });
  },
  /** A wet or friendly slap. */
  slap: (at = 0, gain = 0.5) => {
    hiss({ at, len: 0.09, f: 1500, gain, q: 0.6 });
    tone({ f: 260, at, len: 0.06, type: "sine", gain: gain * 0.5, to: 130, attack: 0.002 });
  },
  splash: (at = 0, gain = 0.45) => {
    hiss({ at, len: 0.55, f: 900, to: 3200, gain, q: 0.5 });
    hiss({ at: at + 0.09, len: 0.7, f: 3600, gain: gain * 0.45, q: 0.6 });
    for (let i = 0; i < 4; i++) tone({ f: 500 + i * 170, at: at + 0.16 + i * 0.09, len: 0.07, type: "sine", gain: gain * 0.25, to: 900 + i * 240 });
  },
  whoosh: (at = 0, len = 0.45, gain = 0.3) => hiss({ at, len, f: 400, to: 2600, gain, q: 1.1, attack: len * 0.4 }),
  /** Up it goes. */
  rise: (at = 0, len = 0.5, gain = 0.22) => tone({ f: 260, at, len, type: "sine", gain, to: 1050, attack: 0.03 }),
  /** Down it comes. */
  fall: (at = 0, len = 0.6, gain = 0.22) => tone({ f: 980, at, len, type: "sine", gain, to: 190, attack: 0.03 }),
  boing: (at = 0, gain = 0.3) => tone({ f: 150, at, len: 0.5, type: "triangle", gain, to: 330, vibrato: [22, 60], attack: 0.004 }),
  pop: (at = 0, gain = 0.32) => tone({ f: 420, at, len: 0.08, type: "sine", gain, to: 1050, attack: 0.003 }),
  /** A lift, a till, a correct answer. */
  ding: (at = 0, gain = 0.35) => {
    tone({ f: 1319, at, len: 0.9, type: "sine", gain, attack: 0.003 });
    tone({ f: 2637, at, len: 0.4, type: "sine", gain: gain * 0.3, attack: 0.003 });
  },
  buzzer: (at = 0, gain = 0.2) => {
    tone({ f: 116, at, len: 0.5, type: "sawtooth", gain, attack: 0.01, flat: true });
    tone({ f: 123, at, len: 0.5, type: "square", gain: gain * 0.6, attack: 0.01, flat: true });
  },
  /** An old door, a rope, a floorboard. */
  creak: (at = 0, len = 0.6, gain = 0.16) => {
    for (let i = 0; i < 9; i++) tone({ f: 210 + i * 14 + (i % 3) * 30, at: at + (i * len) / 9, len: len / 11, type: "sawtooth", gain: gain * (0.6 + (i % 2) * 0.4), attack: 0.004 });
  },
  siren: (at = 0, len = 1.6, gain = 0.16) => {
    const n = Math.max(2, Math.round(len / 0.4));
    for (let i = 0; i < n; i++) tone({ f: i % 2 ? 950 : 640, at: at + i * 0.4, len: 0.4, type: "square", gain, to: i % 2 ? 640 : 950, attack: 0.02, flat: true });
  },
  boom: (at = 0, gain = 0.7) => {
    hiss({ at, len: 0.9, f: 170, gain, q: 0.6 });
    hiss({ at, len: 0.22, f: 1500, gain: gain * 0.6, q: 0.5 });
    tone({ f: 140, at, len: 0.8, type: "sine", gain: gain * 0.8, to: 32, attack: 0.003 });
  },
  crash: (at = 0, gain = 0.4) => {
    hiss({ at, len: 0.7, f: 4200, gain, q: 0.4 });
    for (let i = 0; i < 6; i++) tone({ f: 700 + ((i * 377) % 1500), at: at + i * 0.045, len: 0.16, type: "square", gain: gain * 0.18, attack: 0.002 });
  },
  drumroll: (at = 0, len = 1.2, gain = 0.2) => {
    const n = Math.round(len / 0.055);
    for (let i = 0; i < n; i++) hiss({ at: at + i * 0.055, len: 0.05, f: 420, gain: gain * (0.45 + (0.55 * i) / n), q: 0.7 });
  },
  /** One stroke of a drum. */
  drum: (at = 0, gain = 0.6) => {
    tone({ f: 170, at, len: 0.2, type: "sine", gain, to: 62, attack: 0.002 });
    hiss({ at, len: 0.05, f: 700, gain: gain * 0.4 });
  },
  tick: (at = 0, gain = 0.16) => tone({ f: 1700, at, len: 0.03, type: "square", gain, attack: 0.001 }),
  /** Small coins. */
  coins: (at = 0, n = 3, gain = 0.2) => {
    for (let i = 0; i < n; i++) {
      tone({ f: 1568, at: at + i * 0.09, len: 0.07, type: "square", gain: gain * 0.5, attack: 0.002 });
      tone({ f: 2093, at: at + i * 0.09 + 0.05, len: 0.16, type: "square", gain: gain * 0.5, attack: 0.002 });
    }
  },
  /** Ta-daa. */
  fanfare: (at = 0, gain = 0.2) => {
    [67, 67, 67, 72].forEach((n, i) => brass(n, at + [0, 0.12, 0.24, 0.36][i], gain));
    [64, 67, 76].forEach((n) => tone({ f: midi(n), at: at + 0.36, len: 0.9, type: "sawtooth", gain: gain * 0.35, attack: 0.03 }));
  },
  /** Wah, wah, waaah. */
  trombone: (at = 0, gain = 0.2) => {
    [58, 57, 56].forEach((n, i) => tone({ f: midi(n), at: at + i * 0.32, len: 0.28, type: "sawtooth", gain, attack: 0.04, flat: true }));
    tone({ f: midi(55), at: at + 0.96, len: 0.9, type: "sawtooth", gain, to: midi(53), vibrato: [6, 5], attack: 0.04 });
  },
  /** A dog. `size` 0 is a terrier, 1 is a very large dog. */
  bark: (at = 0, size = 0.5, gain = 0.5) => {
    const f = 620 - size * 400;
    tone({ f, at, len: 0.13, type: "sawtooth", gain, to: f * 0.55, attack: 0.008 });
    hiss({ at, len: 0.12, f: f * 2.4, to: f * 1.2, gain: gain * 0.8, q: 1.4 });
  },
} as const;

/* ------------------------------------------------------------------ */
/* A sound that goes on                                                */
/* ------------------------------------------------------------------ */

export type Voice = "kettle" | "bee" | "cello" | "fridge" | "engine" | "wind" | "organ" | "theremin";

const VOICES: Record<Voice, { parts: { type: OscillatorType; ratio: number; level: number }[]; vibrato?: [number, number]; tremolo?: [number, number]; noise?: { f: number; q: number; level: number } }> = {
  kettle: { parts: [{ type: "sine", ratio: 4, level: 0.5 }, { type: "sine", ratio: 6.02, level: 0.16 }], vibrato: [7, 0.012], noise: { f: 5200, q: 2, level: 0.12 } },
  bee: { parts: [{ type: "sawtooth", ratio: 1, level: 0.4 }, { type: "square", ratio: 1.01, level: 0.2 }], vibrato: [24, 0.03] },
  cello: { parts: [{ type: "sawtooth", ratio: 0.5, level: 0.42 }, { type: "sawtooth", ratio: 0.503, level: 0.32 }, { type: "sine", ratio: 1, level: 0.3 }], vibrato: [5, 0.008] },
  fridge: { parts: [{ type: "square", ratio: 0.5, level: 0.24 }, { type: "sawtooth", ratio: 1.5, level: 0.16 }], tremolo: [9, 0.35], noise: { f: 240, q: 1, level: 0.3 } },
  engine: { parts: [{ type: "sawtooth", ratio: 0.5, level: 0.42 }, { type: "square", ratio: 0.25, level: 0.25 }], tremolo: [18, 0.4], noise: { f: 420, q: 0.8, level: 0.2 } },
  wind: { parts: [], noise: { f: 600, q: 2.4, level: 0.9 } },
  organ: { parts: [{ type: "sine", ratio: 1, level: 0.4 }, { type: "sine", ratio: 2, level: 0.2 }, { type: "sine", ratio: 3, level: 0.12 }] },
  theremin: { parts: [{ type: "sine", ratio: 2, level: 0.6 }], vibrato: [6, 0.02] },
};

export interface Drone {
  /** Glides there. `f` in Hz, `level` 0 to 1. */
  set(f: number, level?: number, glide?: number): void;
  stop(fade?: number): void;
}

/** Starts a sound that lasts until it is stopped. Always stop it in the clean-up of the effect that started it. */
export function drone(voice: Voice, f: number, level = 0.5): Drone {
  const o = out();
  if (!o) return { set: () => {}, stop: () => {} };
  const { ctx } = o;
  const spec = VOICES[voice];
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), ctx.currentTime + 0.06);
  env.connect(o.to);
  const running: AudioScheduledSourceNode[] = [];
  const pitches: { param: AudioParam; ratio: number }[] = [];
  const bends: { param: AudioParam; k: number }[] = [];

  let lfo: OscillatorNode | null = null;
  if (spec.vibrato) {
    lfo = ctx.createOscillator();
    lfo.frequency.value = spec.vibrato[0];
    lfo.start();
    running.push(lfo);
  }
  let body: AudioNode = env;
  if (spec.tremolo) {
    const shaker = ctx.createGain();
    const depth = ctx.createGain();
    const trem = ctx.createOscillator();
    trem.frequency.value = spec.tremolo[0];
    depth.gain.value = spec.tremolo[1];
    trem.connect(depth).connect(shaker.gain);
    trem.start();
    running.push(trem);
    shaker.connect(env);
    body = shaker;
  }
  for (const p of spec.parts) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = p.type;
    osc.frequency.value = f * p.ratio;
    gain.gain.value = p.level;
    if (lfo && spec.vibrato) {
      const width = ctx.createGain();
      width.gain.value = f * p.ratio * spec.vibrato[1];
      lfo.connect(width).connect(osc.frequency);
      bends.push({ param: width.gain, k: p.ratio * spec.vibrato[1] });
    }
    osc.connect(gain).connect(body);
    osc.start();
    running.push(osc);
    pitches.push({ param: osc.frequency, ratio: p.ratio });
  }
  if (spec.noise) {
    const src = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = spec.noise.f;
    filter.Q.value = spec.noise.q;
    const gain = ctx.createGain();
    gain.gain.value = spec.noise.level;
    src.connect(filter).connect(gain).connect(body);
    src.start();
    running.push(src);
    if (!spec.parts.length) pitches.push({ param: filter.frequency, ratio: 1 });
  }
  let stopped = false;
  return {
    set(next, lvl, glide = 0.05) {
      if (stopped) return;
      for (const p of pitches) p.param.setTargetAtTime(next * p.ratio, ctx.currentTime, glide);
      for (const b of bends) b.param.setTargetAtTime(next * b.k, ctx.currentTime, glide);
      if (lvl !== undefined) env.gain.setTargetAtTime(Math.max(0.0001, lvl), ctx.currentTime, glide);
    },
    stop(fade = 0.04) {
      if (stopped) return;
      stopped = true;
      env.gain.cancelScheduledValues(ctx.currentTime);
      env.gain.setTargetAtTime(0.0001, ctx.currentTime, fade);
      for (const n of running) n.stop(ctx.currentTime + fade * 6 + 0.05);
      setTimeout(() => env.disconnect(), (fade * 6 + 0.3) * 1000);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Phones                                                              */
/* ------------------------------------------------------------------ */

/** A blink of silence, for older iPhones: a playing <audio> element makes them ignore the mute switch. */
const SILENCE = `data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACA${"gICA".repeat(133)}`;
let loop: HTMLAudioElement | null = null;

/** Allows this phone to make sound, also with the ringer switched off. Call it from a tap. */
export function wakePhoneSound(): void {
  enableSound();
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) {
      if (session.type !== "playback") session.type = "playback";
    } else if (!loop && /iPhone|iPad/.test(navigator.userAgent)) {
      loop = new Audio(SILENCE);
      loop.loop = true;
      loop.setAttribute("playsinline", "");
      void loop.play().catch(() => (loop = null));
    }
  } catch {
    // Then it is only as loud as the ringer switch allows.
  }
}

/** Keeps this phone's speaker awake while a noisy game is on: any tap will do. */
export function usePhoneSound(): void {
  useEffect(() => {
    const wake = () => {
      if (!desk()) wakePhoneSound();
    };
    // iPhones only accept the end of a touch as permission.
    const events = ["pointerdown", "pointerup", "touchend", "click"] as const;
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, wake);
    };
  }, []);
}

/** Whether this device can be heard right now. */
export const canSound = (): boolean => desk() !== null && !soundMuted();

/**
 * A sound that goes on for as long as `on` (an engine, a crowd). It stops by
 * itself when the game is paused or the screen goes away. Change it while it
 * runs through the ref: `hum.current?.set(...)`.
 */
export function useDrone(table: Pick<TableView, "paused">, on: boolean, voice: Voice, f: number, level = 0.5): RefObject<Drone | null> {
  const running = useRef<Drone | null>(null);
  const audible = on && !table.paused;
  useEffect(() => {
    if (!audible) return;
    const d = drone(voice, f, level);
    running.current = d;
    return () => {
      running.current = null;
      d.stop();
    };
  }, [audible, voice, f, level]);
  return running;
}
