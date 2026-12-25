"use client";

/**
 * A small band for the TV: background music made on the spot, so there is
 * nothing to download. A song is a page of plain text (chords per bar and a
 * few patterns); the band reads it a quarter of a second ahead of the clock.
 *
 *   useMusic(table, "lake", phase === "show" ? "tense" : "easy");
 *
 * It sits well under the sound effects, stops while the game is paused, and
 * follows the mute and music switches of the hub.
 */

import { useEffect } from "react";
import { desk, onSoundReady } from "@/client/sound";
import { useMusicOn } from "@/client/storage";
import { seededRng } from "@/game/rng";
import type { TableView } from "@/hub/contract";
import { midi } from "./audio";

export type Song = "lake" | "bossa" | "tiptoe" | "kitchen" | "oompah" | "toytown" | "walk" | "tango" | "night";

/**
 * easy: everything but the tune now and then. tense: only the bass, muffled, with a clock ticking.
 * soft: chords and one low note a bar, for reading and thinking.
 */
export type Mood = "easy" | "tense" | "soft";

interface Page {
  /** Beats a minute. */
  bpm: number;
  /** 0 is straight eighths, 0.33 a proper shuffle. */
  swing: number;
  /** One chord a bar; two chords share a bar with a slash: "Dm/G7". */
  bars: string;
  /** Per eighth: R root, F fifth, T third, O octave, L just below the next root, "." rest. */
  bass: string;
  bassSound: "upright" | "tuba" | "pizz" | "round";
  /** Per eighth: x a chord, "." rest. Several patterns take turns, bar by bar. */
  comp: string[];
  compSound: "guitar" | "vibes" | "pizz" | "marimba" | "keys" | "accordion";
  /** Per eighth: k kick, s snare, r rim, h hat, b brush, "." rest. */
  drums: string[];
  /** Little phrases over the chord, per eighth: a digit counts the chord's notes upwards from the E above middle C, "." rest. */
  lead: string[];
  leadSound: "vibes" | "marimba" | "whistle" | "twang" | "clarinet";
  gain?: number;
}

const SONGS: Record<Song, Page> = {
  // Surf guitar on a lake at sundown.
  lake: {
    bpm: 128,
    swing: 0,
    bars: "Em Em Am Em C B7 Em B7 G D C G Am Em B7 Em",
    bass: "R.RRF.FR",
    bassSound: "round",
    comp: ["..x..x..", "..x..xx."],
    compSound: "guitar",
    drums: ["kh.hsh.h", "khkhsh.h"],
    lead: ["3.2.1.2.", "3..2....", "........", "1.2.3.4.", "5...4.3.", "........", "2.1.2...", "........"],
    leadSound: "twang",
  },
  // Nobody is in a hurry here.
  bossa: {
    bpm: 122,
    swing: 0,
    bars: "Dm7 G7 Cmaj7 A7 Dm7 G7 Cmaj7 Cmaj7 Fmaj7 Fm6 Em7 A7 Dm7 G7 Cmaj7 G7",
    bass: "R..FF..R",
    bassSound: "upright",
    comp: ["x..x..x.", ".x..x..."],
    compSound: "guitar",
    drums: ["kbrb.brk", "kb.brbbk"],
    lead: ["3...2..1", "..2.....", "........", "4..3....", "2..3..4.", "5.......", "........", "........"],
    leadSound: "vibes",
  },
  // Somebody is up to something.
  tiptoe: {
    bpm: 112,
    swing: 0.28,
    bars: "Am E7 Am E7 Dm Am B7 E7 Am C7 F E7 Dm Am/E7 Am E7",
    bass: "R...F...",
    bassSound: "pizz",
    comp: ["..x...x.", "..x...xx"],
    compSound: "pizz",
    drums: ["..r...r.", "..r...rr"],
    lead: ["1.2.3...", "........", "3.2.1...", "........", "4...3.2.", "1.......", "2.3.4.2.", "........"],
    leadSound: "clarinet",
  },
  // Pots, pans and a bass player who also cooks.
  kitchen: {
    bpm: 108,
    swing: 0.14,
    bars: "C7 C7 F7 C7 Am7 D7 Dm7 G7 C7 C7 F7 C7 Dm7 G7 C7 G7",
    bass: "R..R.FO.",
    bassSound: "round",
    comp: ["...x..x.", "..x..x.."],
    compSound: "keys",
    drums: ["khhhshhk", "khhkshh."],
    lead: ["........", "4.3.4...", "........", "2.3..2..", "........", "5..4.3..", "........", "1.2.3.2."],
    leadSound: "vibes",
  },
  // A small town parade that takes itself seriously.
  oompah: {
    bpm: 120,
    swing: 0.1,
    bars: "C C G7 G7 G7 G7 C C F F C A7 D7 G7 C G7",
    bass: "R...F...",
    bassSound: "tuba",
    comp: ["..x...x."],
    compSound: "accordion",
    drums: ["k.s.k.s.", "k.s.k.ss"],
    lead: ["3...3.4.", "5...3...", "4...4.3.", "2.......", "2...2.3.", "4...2...", "3...4.5.", "3......."],
    leadSound: "clarinet",
  },
  // A wind-up shop.
  toytown: {
    bpm: 126,
    swing: 0.18,
    bars: "F Bb C7 F Dm Gm C7 F Bb F Gm C7 F/Dm Gm/C7 F C7",
    bass: "R...F...",
    bassSound: "pizz",
    comp: ["..x...x.", "..x.x.x."],
    compSound: "marimba",
    drums: ["r...r...", "r...r.r."],
    lead: ["1.3.5.3.", "4.......", "2.4.3.2.", "1.......", "5.4.3...", "........", "2.3.4.2.", "3......."],
    leadSound: "marimba",
  },
  // Friday night, slightly out of breath.
  walk: {
    bpm: 144,
    swing: 0.3,
    bars: "Bb7 Eb7 Bb7 Bb7 Eb7 Eb7 Bb7 G7 Cm7 F7 Bb7/G7 Cm7/F7",
    bass: "R.T.F.L.",
    bassSound: "upright",
    comp: ["x..x....", "...x...x", "........"],
    compSound: "keys",
    drums: ["b.bsb.bs", "b.bsb.bb"],
    lead: ["........", "3.4..5..", "4.......", "........", "2.3..4..", "3.......", "........", "5.4.3.2."],
    leadSound: "vibes",
  },
  // Two people who should not be left alone with a rose.
  tango: {
    bpm: 116,
    swing: 0,
    bars: "Dm Dm Gm Dm A7 A7 Dm A7 Gm Dm A7 Dm Bb Gm A7 A7",
    bass: "R..RF.R.",
    bassSound: "upright",
    comp: ["x.x.x.xx", "x...x.x."],
    compSound: "accordion",
    drums: ["k..sk.s.", "k..sk.ss"],
    lead: ["3...2.1.", "2.......", "........", "4.3.2...", "5...4.3.", "4.......", "........", "2.1.2.3."],
    leadSound: "clarinet",
  },
  // The house is asleep. Mostly.
  night: {
    bpm: 84,
    swing: 0,
    bars: "Am7 Am7 Fmaj7 Fmaj7 Dm7 Dm7 E7 E7",
    bass: "R.......",
    bassSound: "round",
    comp: ["..x.....", "....x..."],
    compSound: "vibes",
    drums: ["........"],
    lead: ["........", "4...3...", "........", "........", "2...3...", "........", "........", "1......."],
    leadSound: "whistle",
    gain: 1.15,
  },
};

const NOTES: Record<string, number> = { C: 0, "C#": 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const KINDS: Record<string, number[]> = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m6: [0, 3, 7, 9] };

interface Chord {
  root: number;
  tones: number[];
}

function chord(name: string): Chord {
  const [, note, kind] = /^([A-G][#b]?)(.*)$/.exec(name)!;
  return { root: NOTES[note], tones: KINDS[kind] };
}

/** The chord's notes at or above `floor`, going up. */
function spread(c: Chord, floor: number, n: number): number[] {
  const out: number[] = [];
  for (let k = floor; out.length < n; k++) if (c.tones.includes((((k - c.root) % 12) + 12) % 12)) out.push(k);
  return out;
}

/* ------------------------------------------------------------------ */
/* The band                                                            */
/* ------------------------------------------------------------------ */

/** Everything the band plays passes here, so that it can be faded and muffled as one. */
interface Stage {
  ctx: BaseAudioContext;
  to: AudioNode;
  noise: AudioBuffer;
}

type Envelope = { at: number; len: number; gain: number; attack?: number };

function voice(s: Stage, f: number, type: OscillatorType, { at, len, gain, attack = 0.006 }: Envelope, bend?: number): void {
  const osc = s.ctx.createOscillator();
  const env = s.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(bend ? f * bend : f, at);
  if (bend) osc.frequency.exponentialRampToValueAtTime(f, at + 0.05);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, at + len);
  osc.connect(env).connect(s.to);
  osc.start(at);
  osc.stop(at + len + 0.03);
}

function brush(s: Stage, f: number, q: number, { at, len, gain, attack = 0.002 }: Envelope): void {
  const src = s.ctx.createBufferSource();
  src.buffer = s.noise;
  const band = s.ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = f;
  band.Q.value = q;
  const env = s.ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(band).connect(env).connect(s.to);
  src.start(at, (at * 7.3) % 0.8, len + 0.05);
}

const BASS: Record<Page["bassSound"], (s: Stage, n: number, at: number, len: number) => void> = {
  upright: (s, n, at, len) => {
    voice(s, midi(n), "triangle", { at, len: Math.min(0.75, len * 1.1), gain: 0.34 });
    voice(s, midi(n) * 2, "sine", { at, len: 0.2, gain: 0.07 });
    brush(s, 900, 1, { at, len: 0.03, gain: 0.04 });
  },
  round: (s, n, at, len) => voice(s, midi(n), "triangle", { at, len: Math.min(1.6, len * 0.95), gain: 0.32, attack: 0.012 }),
  tuba: (s, n, at) => {
    voice(s, midi(n), "triangle", { at, len: 0.3, gain: 0.36, attack: 0.025 });
    voice(s, midi(n) * 2, "square", { at, len: 0.2, gain: 0.03, attack: 0.025 });
  },
  pizz: (s, n, at) => {
    voice(s, midi(n), "triangle", { at, len: 0.34, gain: 0.34, attack: 0.003 });
    voice(s, midi(n) * 3, "sine", { at, len: 0.06, gain: 0.05, attack: 0.002 });
  },
};

const COMP: Record<Page["compSound"], (s: Stage, notes: number[], at: number) => void> = {
  guitar: (s, ns, at) => ns.forEach((n, i) => voice(s, midi(n), "triangle", { at: at + i * 0.007, len: 0.24, gain: 0.07, attack: 0.003 })),
  pizz: (s, ns, at) => ns.forEach((n) => voice(s, midi(n), "triangle", { at, len: 0.14, gain: 0.075, attack: 0.002 })),
  marimba: (s, ns, at) => ns.slice(0, 2).forEach((n) => voice(s, midi(n), "sine", { at, len: 0.3, gain: 0.12, attack: 0.003 })),
  vibes: (s, ns, at) => ns.forEach((n) => voice(s, midi(n), "sine", { at, len: 1.7, gain: 0.07, attack: 0.008 })),
  keys: (s, ns, at) =>
    ns.forEach((n) => {
      voice(s, midi(n), "sine", { at, len: 0.42, gain: 0.08, attack: 0.004 });
      voice(s, midi(n) * 2, "triangle", { at, len: 0.12, gain: 0.02, attack: 0.002 });
    }),
  accordion: (s, ns, at) => ns.forEach((n) => voice(s, midi(n), "square", { at, len: 0.17, gain: 0.02, attack: 0.014 })),
};

const LEAD: Record<Page["leadSound"], (s: Stage, n: number, at: number, len: number) => void> = {
  vibes: (s, n, at) => {
    voice(s, midi(n), "sine", { at, len: 0.95, gain: 0.13, attack: 0.004 });
    voice(s, midi(n) * 4, "sine", { at, len: 0.12, gain: 0.03, attack: 0.002 });
  },
  marimba: (s, n, at) => {
    voice(s, midi(n), "sine", { at, len: 0.38, gain: 0.17, attack: 0.003 });
    voice(s, midi(n) * 3.93, "sine", { at, len: 0.07, gain: 0.05, attack: 0.002 });
  },
  whistle: (s, n, at, len) => voice(s, midi(n), "sine", { at, len: Math.min(1.6, len), gain: 0.08, attack: 0.08 }, 0.985),
  twang: (s, n, at, len) => {
    voice(s, midi(n), "sawtooth", { at, len: Math.min(0.5, len), gain: 0.05, attack: 0.003 }, 0.97);
    voice(s, midi(n), "triangle", { at, len: Math.min(0.6, len), gain: 0.11, attack: 0.003 }, 0.97);
  },
  clarinet: (s, n, at, len) => voice(s, midi(n), "square", { at, len: Math.min(0.5, len * 0.9), gain: 0.045, attack: 0.03 }),
};

function drum(s: Stage, kind: string, at: number): void {
  if (kind === "k") {
    voice(s, 58, "sine", { at, len: 0.16, gain: 0.3, attack: 0.002 }, 2.1);
  } else if (kind === "s") {
    brush(s, 1900, 0.6, { at, len: 0.11, gain: 0.11 });
    voice(s, 185, "triangle", { at, len: 0.07, gain: 0.05, attack: 0.002 });
  } else if (kind === "r") {
    voice(s, 1650, "triangle", { at, len: 0.035, gain: 0.07, attack: 0.001 });
    brush(s, 2600, 2, { at, len: 0.03, gain: 0.05 });
  } else if (kind === "h") brush(s, 8200, 1.2, { at, len: 0.045, gain: 0.05 });
  else if (kind === "b") brush(s, 5200, 0.7, { at, len: 0.09, gain: 0.035, attack: 0.012 });
}

/** Plays eighth number `i` of a song at `at`. `len` is the length of an eighth in seconds. */
export function playEighth(s: Stage, song: Song, i: number, at: number, len: number, mood: Mood): void {
  const page = SONGS[song];
  const bars = page.bars.split(" ");
  const bar = Math.floor(i / 8);
  const step = i % 8;
  const inBar = (b: number) => bars[b % bars.length].split("/");
  const names = inBar(bar);
  const now = chord(names[names.length > 1 && step >= 4 ? 1 : 0]);
  const next = chord(inBar(bar + 1)[0]);
  // Low, but not so low that a television can't play it.
  const root = 36 + now.root;
  const mark = page.bass[step];
  const rest = page.bass.slice(step + 1).search(/[^.]/);
  const until = (rest < 0 ? 8 - step : rest + 1) * len;

  if (mood !== "soft" && mark !== ".") {
    const fifth = now.root >= 7 ? root - 5 : root + 7;
    const towardsNext = root + ((next.root - now.root + 18) % 12) - 7;
    const n = { F: fifth, T: root + now.tones[1], O: root + 12, L: towardsNext }[mark] ?? root;
    BASS[page.bassSound](s, n, at, until);
  }
  if (mood === "tense") {
    if (step % 2 === 0) voice(s, step % 4 === 0 ? 1250 : 980, "triangle", { at, len: 0.03, gain: 0.05, attack: 0.001 });
    return;
  }
  if (page.comp[bar % page.comp.length][step] === "x") COMP[page.compSound](s, spread(now, 55, mood === "soft" ? 4 : 3), at);
  if (mood === "soft") {
    if (step === 0) BASS.round(s, root, at, 8 * len);
    return;
  }
  const beat = page.drums[bar % page.drums.length][step];
  if (beat !== ".") drum(s, beat, at);
  // The tune comes in after the first half of the song and leaves room again after it.
  const half = Math.floor(bar / 8) % 4;
  if (half === 1 || half === 2) {
    const phrase = page.lead[bar % page.lead.length];
    if (phrase[step] !== ".") {
      const gap = phrase.slice(step + 1).search(/[^.]/);
      LEAD[page.leadSound](s, spread(now, 64, 6)[Number(phrase[step]) - 1], at, (gap < 0 ? 8 - step : gap + 1) * len);
    }
  }
}

/** Seconds from the start of a pair of eighths to its second one. */
const offBeat = (page: Page, len: number) => len * (1 + page.swing);

function noise(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rng = seededRng(3);
  for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
  return buffer;
}

const LEVEL = 0.7;
const AHEAD = 0.25;

interface Playing {
  mood: Mood;
  stop(): void;
}

let playing: Playing | null = null;
let wanted: Mood = "easy";

function begin(song: Song): Playing | null {
  const d = desk();
  if (!d) return null;
  const { ctx } = d;
  const page = SONGS[song];
  const bed = ctx.createGain();
  const muffle = ctx.createBiquadFilter();
  muffle.type = "lowpass";
  muffle.frequency.value = 9000;
  bed.gain.setValueAtTime(0.0001, ctx.currentTime);
  bed.gain.exponentialRampToValueAtTime(LEVEL * (page.gain ?? 1), ctx.currentTime + 0.8);
  muffle.connect(bed).connect(d.buses.music);
  const stage: Stage = { ctx, to: muffle, noise: noise(ctx) };
  const len = 30 / page.bpm;
  let pair = 0;
  let at = ctx.currentTime + 0.1;
  const me: Playing = {
    mood: wanted,
    stop() {
      clearInterval(timer);
      bed.gain.cancelScheduledValues(ctx.currentTime);
      bed.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.18);
      setTimeout(() => bed.disconnect(), 1500);
    },
  };
  const write = () => {
    // After the laptop slept: start the bar again now, instead of catching up all at once.
    if (at < ctx.currentTime - 0.5) at = ctx.currentTime + 0.05;
    muffle.frequency.setTargetAtTime(me.mood === "tense" ? 700 : 9000, ctx.currentTime, 0.2);
    while (at < ctx.currentTime + AHEAD) {
      playEighth(stage, song, pair * 2, at, len, me.mood);
      playEighth(stage, song, pair * 2 + 1, at + offBeat(page, len), len, me.mood);
      pair++;
      at += 2 * len;
    }
  };
  const timer = setInterval(write, 60);
  write();
  return me;
}

/** Background music on the TV. Pass null for silence. Changing the mood keeps the song going. */
export function useMusic(table: Pick<TableView, "paused">, song: Song | null, mood: Mood = "easy"): void {
  const on = useMusicOn() && !table.paused;
  useEffect(() => {
    if (!on || !song) return;
    const off = onSoundReady(() => {
      playing?.stop();
      playing = begin(song);
    });
    return () => {
      off();
      playing?.stop();
      playing = null;
    };
  }, [on, song]);
  useEffect(() => {
    wanted = mood;
    if (playing) playing.mood = mood;
  }, [mood, on, song]);
}

/** For the sound test: a whole stretch of a song, rendered without a speaker. */
export async function renderSong(song: Song, seconds: number, mood: Mood = "easy"): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.ceil(44100 * seconds), 44100);
  const bed = ctx.createGain();
  bed.gain.value = LEVEL * (SONGS[song].gain ?? 1);
  bed.connect(ctx.destination);
  const stage: Stage = { ctx, to: bed, noise: noise(ctx) };
  const len = 30 / SONGS[song].bpm;
  for (let pair = 0; pair * 2 * len < seconds; pair++) {
    playEighth(stage, song, pair * 2, pair * 2 * len + 0.02, len, mood);
    playEighth(stage, song, pair * 2 + 1, pair * 2 * len + 0.02 + offBeat(SONGS[song], len), len, mood);
  }
  return ctx.startRendering();
}
