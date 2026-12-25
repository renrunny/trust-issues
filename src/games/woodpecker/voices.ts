"use client";

/**
 * The knock and the ten instruments, made with Web Audio. Each is a mouthful of silliness
 * wrapped round a plain tone at the true pitch (`true` in the recipe), because
 * whatever it sounds like, the tune has to be heard.
 *
 *   playVoice("goose", 67, 0, 0.4)     one note: midi number, seconds from now, length
 *   lengths(tune)                      how long each note of a line should be
 *   tryVoice("goose")                  the three notes on the picking screen
 *   knock()                            one knock, the same from the TV and from a phone
 *   useNotes(table, moments, play)     a whole tune, each note at its moment
 */

import { desk, soundMuted } from "@/client/sound";
import type { TableView } from "@/hub/contract";
import { fx, tone, useBeats, usePlayhead } from "@/party";
import type { VoiceId } from "./instruments";
import type { Sound } from "./timing";

interface Recipe {
  /** Octaves up or down from the written note. */
  octave: number;
  parts: { type: OscillatorType; ratio: number; level: number }[];
  /** Slides in from this many semitones away, and lets go by that many at the end. */
  scoop?: number;
  sag?: number;
  /** Times a second, and how far either way in semitones. */
  vibrato?: [rate: number, width: number];
  /** Flutter in loudness: times a second, and how deep (0 to 1). */
  flutter?: [rate: number, depth: number];
  /** The shape of the mouth: resonances in Hz with their strength. A pair of numbers glides from one to the other. */
  mouth?: { f: number | [number, number]; q: number; level: number }[];
  /** Air, water, wood: noise in a band. `whole` lasts as long as the note, otherwise it is only the start. */
  air?: { f: number; q: number; level: number; whole?: boolean };
  attack: number;
  /** How much of the plain tone is mixed in. */
  true: number;
  gain: number;
}

const RECIPES: Record<VoiceId, Recipe> = {
  couch: {
    octave: -1,
    parts: [{ type: "sawtooth", ratio: 1, level: 0.5 }, { type: "sawtooth", ratio: 1.007, level: 0.3 }],
    scoop: -2.5,
    sag: -1.2,
    vibrato: [6, 0.18],
    mouth: [{ f: [420, 640], q: 5, level: 1.6 }, { f: [900, 1080], q: 6, level: 1.1 }, { f: 2400, q: 6, level: 0.3 }],
    air: { f: 700, q: 0.8, level: 0.1, whole: true },
    attack: 0.05,
    true: 0.34,
    gain: 0.9,
  },
  goose: {
    octave: 0,
    parts: [{ type: "sawtooth", ratio: 1, level: 0.5 }, { type: "square", ratio: 0.5, level: 0.18 }],
    scoop: -3,
    sag: -2.5,
    mouth: [{ f: 1050, q: 5, level: 1.7 }, { f: 1900, q: 7, level: 1.2 }],
    air: { f: 1500, q: 1.2, level: 0.35 },
    attack: 0.008,
    true: 0.32,
    gain: 0.8,
  },
  kazoo: {
    octave: 0,
    parts: [{ type: "sawtooth", ratio: 1, level: 0.4 }, { type: "square", ratio: 1.003, level: 0.25 }],
    scoop: -0.8,
    vibrato: [5.5, 0.15],
    mouth: [{ f: 1500, q: 2, level: 0.9 }, { f: 3200, q: 3, level: 0.8 }],
    attack: 0.02,
    true: 0.3,
    gain: 1.0,
  },
  balloon: {
    octave: 1,
    parts: [{ type: "triangle", ratio: 1, level: 0.6 }, { type: "sawtooth", ratio: 1, level: 0.16 }],
    scoop: 2.5,
    sag: 1.5,
    vibrato: [31, 0.35],
    flutter: [23, 0.45],
    air: { f: 3400, q: 2, level: 0.12, whole: true },
    attack: 0.012,
    true: 0.36,
    gain: 0.6,
  },
  ghost: {
    octave: 1,
    parts: [{ type: "sine", ratio: 1, level: 0.6 }, { type: "sine", ratio: 2, level: 0.12 }, { type: "sine", ratio: 3, level: 0.05 }],
    scoop: -1,
    vibrato: [5.6, 0.55],
    air: { f: 1100, q: 1.5, level: 0.14, whole: true },
    attack: 0.07,
    true: 0.28,
    gain: 0.5,
  },
  tuba: {
    octave: -1,
    parts: [{ type: "triangle", ratio: 1, level: 0.6 }, { type: "square", ratio: 1, level: 0.2 }, { type: "sawtooth", ratio: 2, level: 0.12 }],
    scoop: -1.5,
    sag: -2,
    vibrato: [3.5, 0.12],
    mouth: [{ f: 380, q: 1.5, level: 0.7 }],
    air: { f: 260, q: 1, level: 0.25 },
    attack: 0.04,
    true: 0.32,
    gain: 0.85,
  },
  bee: {
    octave: 0,
    parts: [{ type: "sawtooth", ratio: 1, level: 0.4 }, { type: "square", ratio: 1.012, level: 0.2 }, { type: "sawtooth", ratio: 0.5, level: 0.14 }],
    scoop: 1.5,
    vibrato: [22, 0.28],
    flutter: [29, 0.4],
    mouth: [{ f: 2600, q: 2, level: 0.6 }],
    attack: 0.03,
    true: 0.32,
    gain: 1.25,
  },
  door: {
    octave: 0,
    parts: [{ type: "sawtooth", ratio: 1, level: 0.45 }, { type: "sawtooth", ratio: 1.5, level: 0.1 }],
    scoop: -4,
    sag: 1,
    flutter: [17, 0.75],
    mouth: [{ f: [1300, 1700], q: 9, level: 1.6 }, { f: [2300, 2900], q: 10, level: 1 }],
    air: { f: 900, q: 3, level: 0.16, whole: true },
    attack: 0.015,
    true: 0.36,
    gain: 1.0,
  },
  cat: {
    octave: 0,
    parts: [{ type: "sawtooth", ratio: 1, level: 0.5 }, { type: "triangle", ratio: 2, level: 0.12 }],
    scoop: -3,
    sag: -3,
    vibrato: [7, 0.2],
    mouth: [{ f: [1900, 850], q: 4, level: 1.6 }, { f: [2700, 1500], q: 6, level: 0.8 }],
    attack: 0.035,
    true: 0.32,
    gain: 0.8,
  },
  teapot: {
    octave: 1,
    parts: [{ type: "sine", ratio: 1, level: 0.6 }, { type: "sine", ratio: 2.005, level: 0.2 }],
    scoop: -5,
    vibrato: [8, 0.12],
    flutter: [13, 0.2],
    air: { f: 5200, q: 1.4, level: 0.22, whole: true },
    attack: 0.03,
    true: 0.3,
    gain: 0.5,
  },
};

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const bend = (semitones: number) => 2 ** (semitones / 12);

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext): AudioBuffer {
  let b = noises.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = b.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, b);
  }
  return b;
}

/** Puts one note on any audio context. `when` is that context's own time. */
function sing(ctx: BaseAudioContext, to: AudioNode, voice: VoiceId, note: number, when: number, len = 0.35, gain = 0.7): void {
  const r = RECIPES[voice];
  const f = hz(note + r.octave * 12);
  const end = when + len;
  const tail = 0.07;

  const out = ctx.createGain();
  const level = gain * r.gain;
  out.gain.setValueAtTime(0.0001, when);
  out.gain.exponentialRampToValueAtTime(level, when + Math.min(r.attack, len * 0.3));
  out.gain.setValueAtTime(level, Math.max(when + len * 0.3, end - tail));
  out.gain.exponentialRampToValueAtTime(0.0001, end + tail);
  out.connect(to);

  const stops: AudioScheduledSourceNode[] = [];
  /** On its way into the note, on it for most of the time, and then letting go. */
  const steer = (p: AudioParam, base: number, loose: number) => {
    const inFor = Math.min(0.09, len * 0.28);
    p.setValueAtTime(base * bend((r.scoop ?? 0) * loose), when);
    p.exponentialRampToValueAtTime(base, when + inFor);
    if (r.sag) {
      p.setValueAtTime(base, when + len * 0.78);
      p.exponentialRampToValueAtTime(base * bend(r.sag * loose), end + tail);
    }
  };
  const lfo = (rate: number) => {
    const o = ctx.createOscillator();
    o.frequency.value = rate;
    stops.push(o);
    return o;
  };

  // The plain tone that carries the tune.
  const plain = ctx.createOscillator();
  plain.type = "triangle";
  steer(plain.frequency, hz(note), 0.35);
  const plainGain = ctx.createGain();
  plainGain.gain.value = r.true;
  plain.connect(plainGain).connect(out);
  stops.push(plain);

  // The silly part: oscillators, through a flutter, through a mouth.
  const throat = ctx.createGain();
  if (r.flutter) {
    const [rate, depth] = r.flutter;
    throat.gain.value = 1 - depth / 2;
    const width = ctx.createGain();
    width.gain.value = depth / 2;
    lfo(rate).connect(width).connect(throat.gain);
  }
  const wobble = r.vibrato ? lfo(r.vibrato[0]) : null;
  for (const p of r.parts) {
    const o = ctx.createOscillator();
    o.type = p.type;
    steer(o.frequency, f * p.ratio, 1);
    if (wobble && r.vibrato) {
      const width = ctx.createGain();
      width.gain.value = f * p.ratio * (bend(r.vibrato[1]) - 1);
      wobble.connect(width).connect(o.frequency);
    }
    const g = ctx.createGain();
    g.gain.value = p.level;
    o.connect(g).connect(throat);
    stops.push(o);
  }
  if (r.mouth) {
    const dry = ctx.createGain();
    dry.gain.value = 0.22;
    throat.connect(dry).connect(out);
    for (const m of r.mouth) {
      const b = ctx.createBiquadFilter();
      b.type = "bandpass";
      b.Q.value = m.q;
      const [a, z] = Array.isArray(m.f) ? m.f : [m.f, m.f];
      b.frequency.setValueAtTime(a, when);
      if (z !== a) b.frequency.linearRampToValueAtTime(z, end);
      const g = ctx.createGain();
      g.gain.value = m.level;
      throat.connect(b).connect(g).connect(out);
    }
  } else throat.connect(out);

  if (r.air) {
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const b = ctx.createBiquadFilter();
    b.type = "bandpass";
    b.frequency.value = r.air.f;
    b.Q.value = r.air.q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(r.air.level, when);
    if (!r.air.whole) g.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    src.connect(b).connect(g).connect(out);
    stops.push(src);
  }
  for (const n of stops) {
    n.start(when);
    n.stop(end + tail + 0.03);
  }
}

/** One note, `at` seconds from now. */
export function playVoice(voice: VoiceId, note: number, at = 0, len = 0.35, gain = 0.7): void {
  const d = desk();
  if (!d || soundMuted()) return;
  sing(d.ctx, d.buses.effects, voice, note, d.ctx.currentTime + at, len, gain);
}

/** One knock, `at` seconds from now. fx.knock is mostly thump, and a phone's speaker leaves that out: the wood in the middle is what comes across the room. */
export function knock(at = 0): void {
  fx.knock(at, 0.45);
  tone({ f: 1150, to: 820, at, len: 0.06, gain: 0.35, attack: 0.002 });
  tone({ f: 640, to: 480, at, len: 0.09, gain: 0.35, attack: 0.002 });
}

/** A note goes to the sound card this long before its moment (s), so that a dropped frame is no dropped beat. */
const AHEAD = 0.12;
/** This long after its moment (s) nobody needs it any more. A TV whose tab was hidden would play everything it missed at once. */
const LATE = 0.2;

/** useBeats for a tune. `play` gets the note and how many seconds from now it is due. */
export function useNotes(table: Pick<TableView, "clock" | "serverNow" | "paused">, moments: readonly number[], play: (i: number, at: number) => void, key: string): void {
  const playhead = usePlayhead(table);
  useBeats(
    table,
    moments.map((m) => m - AHEAD),
    (i) => {
      const at = moments[i] - playhead();
      if (at > -LATE) play(i, Math.max(0, at));
    },
    key,
  );
}

/** How long each note of a line sounds, in seconds: until the next one, but never a hiccup and never a siren. */
export function lengths(tune: readonly Pick<Sound, "at">[]): number[] {
  return tune.map(({ at }, i) => Math.min(1.1, Math.max(0.16, i + 1 < tune.length ? ((tune[i + 1].at - at) / 1000) * 0.94 : 0.8)));
}

/** What an instrument sounds like: do, mi, sol. */
export function tryVoice(voice: VoiceId): void {
  [65, 69, 72].forEach((note, i) => playVoice(voice, note, i * 0.3, i < 2 ? 0.28 : 0.8));
}
