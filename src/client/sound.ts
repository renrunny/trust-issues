"use client";

/**
 * The sound desk, and sound cues synthesised with the Web Audio API.
 *
 * Every cue here is a few oscillators and an envelope: nothing to download.
 * On the TV, client/show-audio.ts plays recorded clips, music and the host's
 * voice through the same desk and falls back to these cues when a recording
 * is missing. Sound is optional by design: everything a cue signals is also
 * shown on screen, so the game plays fine muted.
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
  | "winner"
  /** The room liked a joke. */
  | "laugh"
  /** The room did not. */
  | "crickets"
  /** A vault door swings open. */
  | "door"
  /** Got away with it. */
  | "safe"
  /** Did not. */
  | "alarm"
  /** The parcel goes off. */
  | "boom"
  /** The parcel changes hands. */
  | "toss"
  /** Someone changed character in the lobby. */
  | "pop"
  /** The studio card. */
  | "ident"
  /** A playing card lands on the table. */
  | "card"
  /** A pack is shuffled and dealt. */
  | "shuffle"
  /** Dice across a table. */
  | "dice"
  /** Chips into the pot. */
  | "chips"
  /** Knuckles on wood: a pass. */
  | "knock";

type Ctx = AudioContext;

export type Bus = "effects" | "music" | "voice";

/** Synthesised cues are quieter than recordings, so they bring their own level. */
const CUE_LEVEL = 0.5;

interface Desk {
  ctx: Ctx;
  /** Everything passes through here; muting turns it to zero. */
  master: GainNode;
  buses: Record<Bus, GainNode>;
  cues: GainNode;
}

let current: Desk | null = null;
let muted = false;
const ready = new Set<() => void>();
/** Told whenever the browser starts or stops letting sound through. */
const watchers = new Set<() => void>();

/** The desk, once a click or key press has allowed the browser to make sound. */
export function desk(): Desk | null {
  return current && current.ctx.state === "running" ? current : null;
}

/** For useSyncExternalStore: is anything to be heard, and when does that change? */
export const soundState = {
  subscribe: (listener: () => void): (() => void) => {
    watchers.add(listener);
    return () => void watchers.delete(listener);
  },
  running: (): boolean => desk() !== null,
};

export function soundMuted(): boolean {
  return muted;
}

/** Calls back as soon as the browser allows sound (at once if it already does). */
export function onSoundReady(listener: () => void): () => void {
  if (desk()) listener();
  else ready.add(listener);
  return () => ready.delete(listener);
}

function announce(): void {
  const waiting = [...ready];
  ready.clear();
  for (const listener of waiting) listener();
}

/** Must be called from a click or key press once; browsers block audio until then. */
export function enableSound(): void {
  try {
    if (!current) {
      const Impl =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Impl) return;
      const ctx = new Impl();
      ctx.addEventListener("statechange", () => watchers.forEach((tell) => tell()));
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      // Voice, music and effects can pile up; the compressor keeps the sum from clipping a TV's speakers.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(ctx.destination);
      const bus = (level: number, to: AudioNode = master) => {
        const gain = ctx.createGain();
        gain.gain.value = level;
        gain.connect(to);
        return gain;
      };
      const effects = bus(1);
      current = { ctx, master, buses: { effects, music: bus(1), voice: bus(1) }, cues: bus(CUE_LEVEL, effects) };
    }
    const { ctx } = current;
    if (ctx.state === "running") announce();
    else void ctx.resume().then(announce, () => {});
  } catch {
    current = null;
  }
}

export function setSoundMuted(value: boolean): void {
  muted = value;
  if (current) current.master.gain.setTargetAtTime(value ? 0 : 1, current.ctx.currentTime, 0.02);
}

/* ---- phones ---- */

/** A blink of silence, for older iPhones: a playing <audio> element makes them ignore the mute switch. */
const SILENCE = `data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACA${"gICA".repeat(133)}`;
let loop: HTMLAudioElement | null = null;

type AudioSession = { type: string };
const audioSession = (): AudioSession | undefined => (navigator as unknown as { audioSession?: AudioSession }).audioSession;

/**
 * Allows this phone to make sound, also with the ringer switched off. Call it
 * from a tap. It stops the music that an iPhone was playing, so a phone that
 * is to be silent (see hub/client/usePhoneSpeaker) stays out of it.
 */
export function wakePhoneSound(): void {
  if (muted) return;
  enableSound();
  try {
    const session = audioSession();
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

/** Gives the speaker back to whatever else the phone was doing. */
export function restPhoneSound(): void {
  try {
    loop?.pause();
    loop = null;
    const session = audioSession();
    if (session && session.type !== "auto") session.type = "auto";
    if (current?.ctx.state === "running") void current.ctx.suspend().catch(() => {});
  } catch {
    // Muted it is anyway.
  }
}

/** Wakes this phone's speaker at any tap, for as long as it sleeps. Returns how to stop. */
export function wakeOnTap(): () => void {
  const wake = () => {
    if (!desk()) wakePhoneSound();
  };
  // iPhones only accept the end of a touch as permission.
  const events = ["pointerdown", "pointerup", "touchend", "click"] as const;
  for (const e of events) window.addEventListener(e, wake, { passive: true });
  return () => {
    for (const e of events) window.removeEventListener(e, wake);
  };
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
  laugh: (c, o) => {
    [0, 0.13, 0.26, 0.39, 0.52].forEach((at, i) => tone(c, o, { f: semis(14 - i), at, len: 0.09, type: "triangle", gain: 0.22, to: semis(11 - i) }));
  },
  crickets: (c, o) => {
    for (const start of [0, 0.7, 1.4]) for (let i = 0; i < 4; i++) tone(c, o, { f: 4300, at: start + i * 0.055, len: 0.035, type: "sine", gain: 0.08 });
  },
  door: (c, o) => {
    tone(c, o, { f: 70, len: 0.5, type: "sawtooth", gain: 0.16, to: 120 });
    noise(c, o, 0.45, 0.2, 0.3, 300);
  },
  safe: (c, o) => {
    [4, 9, 16].forEach((s, i) => tone(c, o, { f: semis(s), at: i * 0.07, len: 0.3, type: "triangle", gain: 0.2 }));
  },
  alarm: (c, o) => {
    for (let i = 0; i < 5; i++) {
      tone(c, o, { f: 620, at: i * 0.32, len: 0.16, type: "square", gain: 0.16, to: 940 });
      tone(c, o, { f: 940, at: i * 0.32 + 0.16, len: 0.16, type: "square", gain: 0.16, to: 620 });
    }
  },
  boom: (c, o) => {
    noise(c, o, 0, 0.9, 0.6, 180);
    noise(c, o, 0, 0.25, 0.35, 1400);
    tone(c, o, { f: 150, len: 0.8, type: "sine", gain: 0.5, to: 34 });
  },
  toss: (c, o) => tone(c, o, { f: 320, len: 0.16, type: "sine", gain: 0.2, to: 760 }),
  pop: (c, o) => tone(c, o, { f: 420, len: 0.08, type: "sine", gain: 0.24, to: 980 }),
  ident: (c, o) => {
    tone(c, o, { f: 180, len: 0.24, type: "sine", gain: 0.24, to: 420 });
    tone(c, o, { f: 220, at: 0.45, len: 0.24, type: "sine", gain: 0.24, to: 520 });
    [0, 4, 7, 12].forEach((s) => tone(c, o, { f: semis(s), at: 1.05, len: 0.9, type: "triangle", gain: 0.13 }));
    tone(c, o, { f: semis(24), at: 1.25, len: 0.7, type: "sine", gain: 0.16 });
  },
  card: (c, o) => {
    noise(c, o, 0, 0.05, 0.5, 2400);
    noise(c, o, 0.03, 0.05, 0.35, 700);
  },
  shuffle: (c, o) => {
    for (let i = 0; i < 16; i++) noise(c, o, i * 0.028, 0.03, 0.12 + (i % 4) * 0.05, 2600 - i * 60);
    noise(c, o, 0.52, 0.09, 0.4, 800);
  },
  dice: (c, o) => {
    [0, 0.07, 0.12, 0.2, 0.26, 0.36].forEach((at, i) => {
      noise(c, o, at, 0.04, 0.5 - i * 0.06, 1500 + (i % 3) * 500);
      tone(c, o, { f: 300 - i * 14, at, len: 0.04, type: "sine", gain: 0.12 });
    });
  },
  chips: (c, o) => {
    [0, 0.05, 0.11, 0.16].forEach((at, i) => tone(c, o, { f: 2600 + (i % 2) * 480, at, len: 0.06, type: "triangle", gain: 0.12 }));
  },
  knock: (c, o) => {
    [0, 0.14].forEach((at) => {
      noise(c, o, at, 0.05, 0.5, 260);
      tone(c, o, { f: 150, at, len: 0.07, type: "sine", gain: 0.35, to: 90 });
    });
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
  const d = desk();
  if (muted || !d) return;
  try {
    CUES[cue](d.ctx, d.cues);
  } catch {
    // A failed sound must never break the game.
  }
}

/** Gentle buzz on phones that support it, to say "your turn" without a sound. */
export function buzz(pattern: number | number[] = 40): void {
  // Chrome logs an error if a page buzzes before anybody has touched it, after a refresh for example.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // not supported
  }
}
