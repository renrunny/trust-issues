"use client";

/**
 * Sound cues for the TV, synthesised with the Web Audio API.
 *
 * No audio files: every cue is a few oscillators and an envelope, so there is
 * nothing to download or license. Sound is optional by design. Everything a
 * cue signals is also shown on screen, so the game plays fine muted.
 */

export type Cue =
  /** A player joined the lobby. */
  | "join"
  /** The show starts. */
  | "start"
  /** A new round title card. */
  | "round"
  /** A player locked in an answer. */
  | "lock"
  /** One of the last five seconds. */
  | "tick"
  /** Time is up / everyone is in. */
  | "timeup"
  /** A reveal card appears. */
  | "reveal"
  /** People fell for a lie. */
  | "lie"
  /** The real answer. */
  | "truth"
  /** The Rat alarm. */
  | "rat"
  /** Points being handed out. */
  | "score"
  /** Something bad happened to someone (robbed, crashed, collapsed). */
  | "ouch"
  /** Drum roll before a big reveal. */
  | "drum"
  /** An award or podium place. */
  | "award"
  /** The winner. */
  | "winner";

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let muted = false;

/** Must be called from a click or key press once; browsers block audio until then. */
export function enableSound(): void {
  try {
    if (!ctx) {
      const Impl =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Impl) return;
      ctx = new Impl();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function setSoundMuted(value: boolean): void {
  muted = value;
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.02);
}

interface Note {
  /** Frequency in Hz. */
  f: number;
  /** Start, in seconds from now. */
  at?: number;
  /** Length in seconds. */
  len?: number;
  type?: OscillatorType;
  gain?: number;
  /** Glide to this frequency over the note. */
  to?: number;
}

function tone(c: Ctx, out: AudioNode, n: Note): void {
  const start = c.currentTime + (n.at ?? 0);
  const len = n.len ?? 0.15;
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = n.type ?? "triangle";
  osc.frequency.setValueAtTime(n.f, start);
  if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + len);
  const peak = n.gain ?? 0.3;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + len);
  osc.connect(env).connect(out);
  osc.start(start);
  osc.stop(start + len + 0.03);
}

function noise(c: Ctx, out: AudioNode, at: number, len: number, gain: number, cutoff: number): void {
  const start = c.currentTime + at;
  const buffer = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * len)), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = cutoff;
  const env = c.createGain();
  env.gain.setValueAtTime(gain, start);
  env.gain.exponentialRampToValueAtTime(0.0001, start + len);
  src.connect(filter).connect(env).connect(out);
  src.start(start);
  src.stop(start + len + 0.02);
}

const C4 = 261.63;
const semis = (n: number) => C4 * 2 ** (n / 12);

const CUES: Record<Cue, (c: Ctx, out: AudioNode) => void> = {
  join: (c, o) => {
    tone(c, o, { f: semis(7), len: 0.09 });
    tone(c, o, { f: semis(12), at: 0.08, len: 0.14 });
  },
  start: (c, o) => {
    [0, 4, 7, 12, 16].forEach((s, i) => tone(c, o, { f: semis(s), at: i * 0.09, len: 0.22, type: "sawtooth", gain: 0.16 }));
    tone(c, o, { f: semis(19), at: 0.5, len: 0.5, type: "triangle", gain: 0.3 });
  },
  round: (c, o) => {
    noise(c, o, 0, 0.35, 0.25, 1800);
    tone(c, o, { f: semis(0), at: 0.12, len: 0.18, type: "square", gain: 0.12 });
    tone(c, o, { f: semis(7), at: 0.26, len: 0.3, type: "square", gain: 0.12 });
  },
  lock: (c, o) => tone(c, o, { f: semis(16), len: 0.07, type: "sine", gain: 0.22 }),
  tick: (c, o) => tone(c, o, { f: 880, len: 0.05, type: "square", gain: 0.1 }),
  timeup: (c, o) => {
    tone(c, o, { f: semis(9), len: 0.12, type: "square", gain: 0.14 });
    tone(c, o, { f: semis(9), at: 0.16, len: 0.12, type: "square", gain: 0.14 });
    tone(c, o, { f: semis(4), at: 0.32, len: 0.3, type: "square", gain: 0.14 });
  },
  reveal: (c, o) => {
    noise(c, o, 0, 0.18, 0.2, 2600);
    tone(c, o, { f: semis(12), at: 0.05, len: 0.16, gain: 0.2 });
  },
  lie: (c, o) => {
    tone(c, o, { f: semis(3), len: 0.22, type: "sawtooth", gain: 0.16, to: semis(1) });
    tone(c, o, { f: semis(-2), at: 0.22, len: 0.4, type: "sawtooth", gain: 0.16, to: semis(-6) });
  },
  truth: (c, o) => {
    [0, 4, 7].forEach((s) => tone(c, o, { f: semis(s + 12), len: 0.6, type: "triangle", gain: 0.16 }));
    tone(c, o, { f: semis(24), at: 0.12, len: 0.6, type: "sine", gain: 0.2 });
  },
  rat: (c, o) => {
    for (let i = 0; i < 4; i++) {
      tone(c, o, { f: semis(6), at: i * 0.22, len: 0.1, type: "square", gain: 0.16 });
      tone(c, o, { f: semis(0), at: i * 0.22 + 0.11, len: 0.1, type: "square", gain: 0.16 });
    }
  },
  score: (c, o) => {
    [0, 4, 7, 12].forEach((s, i) => tone(c, o, { f: semis(s + 12), at: i * 0.06, len: 0.12, type: "sine", gain: 0.2 }));
  },
  ouch: (c, o) => {
    tone(c, o, { f: semis(0), len: 0.35, type: "sawtooth", gain: 0.2, to: semis(-12) });
    noise(c, o, 0, 0.15, 0.2, 600);
  },
  drum: (c, o) => {
    for (let i = 0; i < 14; i++) noise(c, o, i * 0.07, 0.06, 0.1 + i * 0.012, 400);
  },
  award: (c, o) => {
    [7, 12, 16].forEach((s, i) => tone(c, o, { f: semis(s), at: i * 0.1, len: 0.25, type: "triangle", gain: 0.2 }));
  },
  winner: (c, o) => {
    const melody = [0, 0, 0, 4, 7, 4, 7, 12];
    const times = [0, 0.14, 0.28, 0.42, 0.6, 0.78, 0.9, 1.08];
    melody.forEach((s, i) => tone(c, o, { f: semis(s + 12), at: times[i], len: i === 7 ? 0.9 : 0.16, type: "sawtooth", gain: 0.14 }));
    [0, 4, 7].forEach((s) => tone(c, o, { f: semis(s), at: 1.08, len: 0.9, type: "triangle", gain: 0.14 }));
    noise(c, o, 1.08, 0.5, 0.14, 5000);
  },
};

export function play(cue: Cue): void {
  if (muted || !ctx || !master || ctx.state !== "running") return;
  try {
    CUES[cue](ctx, master);
  } catch {
    // A failed sound must never break the game.
  }
}

/** Gentle buzz on phones that support it, to say "your turn" without a sound. */
export function buzz(pattern: number | number[] = 40): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // not supported
  }
}
