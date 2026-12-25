"use client";

/**
 * What the game sounds like, apart from the hums themselves. The TV keeps
 * quiet while people listen to each other: a dry clatter, a click when a lamp
 * goes out, and that is all.
 */

import { drone, fx, hiss, marimba, midi, tone, type Drone, type Voice } from "@/party";
import { humAt } from "./engine";

/**
 * A phone's speaker plays next to nothing under 400 Hz, and an ear hears a
 * kettle long before it hears a cello. Worked out from the overtones of every
 * voice, a small speaker and the curve of the ear, this brings all of them to
 * within 2 dB of each other, so that nobody's hum hides behind somebody
 * else's: at the start of a climb, and 15 seconds into it.
 */
const EVEN: Readonly<Record<Voice, readonly [number, number]>> = {
  fridge: [1.3, 0.78],
  kettle: [0.64, 0.4],
  cello: [1.17, 0.52],
  bee: [1.14, 0.6],
  engine: [1.2, 0.7],
  theremin: [1.9, 0.44],
  organ: [1.8, 0.72],
  wind: [1.7, 1],
};
/** Multiply the level of a hum by this, `t` seconds into the climb. */
export function loud(voice: Voice, t: number): number {
  const [low, high] = EVEN[voice];
  return low * (high / low) ** Math.min(1.4, Math.max(0, t) / 15);
}

/* ---- Fuses ---- */

/** How a fuse sounds in each of them: the hum jumps, snaps, and something winds down. */
const WIND_DOWN: Readonly<Record<Voice, (f: number, at: number) => void>> = {
  // The steam goes out of it.
  kettle: (f, at) => {
    tone({ f: f * 5, to: f * 1.6, at, len: 0.7, type: "sine", gain: 0.4, vibrato: [9, 60] });
    hiss({ at, len: 0.8, f: 5200, to: 1500, gain: 0.3, q: 1.2 });
  },
  // Shudders to a stop: clunk, clunk ... clunk.
  fridge: (f, at) => {
    tone({ f: f * 1.5, to: f * 0.5, at, len: 0.45, type: "sawtooth", gain: 0.28 });
    [0, 0.13, 0.32, 0.6].forEach((d, i) => {
      hiss({ at: at + d, len: 0.07, f: 900 - i * 120, gain: 1.5 - i * 0.2, q: 1.2 });
      tone({ f: 520 - i * 60, at: at + d, len: 0.08, type: "square", gain: 0.34, to: 300 });
    });
  },
  cello: (f, at) => {
    tone({ f: f * 2, to: f * 0.8, at, len: 0.7, type: "triangle", gain: 0.5, vibrato: [19, 70] });
    tone({ f: f * 3, at, len: 0.12, type: "sawtooth", gain: 0.2 });
  },
  bee: (f, at) => tone({ f: f * 2.4, to: f * 0.6, at, len: 0.8, type: "sawtooth", gain: 0.34, vibrato: [27, 60] }),
  // Put, put. Put.
  engine: (f, at) => [0, 0.11, 0.25, 0.45, 0.75].forEach((d, i) => tone({ f: f * (1.5 - i * 0.18), to: f * 0.6, at: at + d, len: 0.09, type: "square", gain: 0.5 - i * 0.05 })),
  theremin: (f, at) => tone({ f: f * 3.4, to: f, at, len: 1.1, type: "sine", gain: 0.5, vibrato: [7, 90] }),
  organ: (f, at) => [1, 1.26, 1.5].forEach((k, i) => tone({ f: f * 2 * k, to: f * k * (1.5 - i * 0.12), at, len: 0.9, type: "triangle", gain: 0.2 })),
  wind: (f, at) => {
    hiss({ at, len: 0.9, f: Math.min(4200, f * 1.4), to: 350, gain: 1.6, q: 2.5 });
    // And the door falls shut.
    hiss({ at: at + 0.5, len: 0.12, f: 1200, gain: 1.4 });
  },
};

/** The pop: the hum jerks up for a tenth of a second, one dry crack, and it runs down. `running` is the hum, if this device was humming. */
export function blow(voice: Voice, f: number, running: Drone | null): void {
  const hum = running ?? drone(voice, f, 0.6);
  hum.set(f * 1.8, 0.9, 0.01);
  setTimeout(() => hum.stop(0.008), 100);
  hiss({ at: 0.1, f: 1800, len: 0.16, gain: 2.2, attack: 0.002 });
  hiss({ at: 0.1, f: 3800, len: 0.05, gain: 1.4, q: 0.5, attack: 0.001 });
  WIND_DOWN[voice](f, 0.17);
}

/* ---- The TV ---- */

/** One click of the number drums. Wooden, and quieter than anybody's phone. */
export function clatter(i: number, k: number, muffled: boolean): void {
  tone({ f: (i % 2 ? 640 : 760) * (muffled ? 0.6 : 1), len: 0.045, type: "triangle", gain: (muffled ? 0.3 : 0.24) * k, attack: 0.002 });
  hiss({ f: muffled ? 700 : 1900, len: 0.03, gain: 0.16 * k, q: 1.2 });
}

/** The baton on the desk: three times, and off they go. */
export function baton(i: number): void {
  tone({ f: 980 + i * 60, len: 0.09, type: "triangle", gain: 0.5 + i * 0.14, attack: 0.001 });
  hiss({ f: 2200, len: 0.05, gain: 0.5 + i * 0.12, q: 1.4 });
}

export const lampOn = (): void => void hiss({ f: 1500, len: 0.05, gain: 0.55, q: 1.4 });
/** Somebody has let go: a dry click. */
export function lampOff(): void {
  hiss({ f: 2400, len: 0.05, gain: 0.85, q: 1.1 });
  tone({ f: 520, len: 0.06, type: "square", gain: 0.24, to: 260, attack: 0.001 });
}

export function curtainSound(): void {
  hiss({ f: 700, to: 1700, len: 0.42, gain: 0.2, q: 0.7, attack: 0.16 });
  hiss({ at: 0.46, f: 1700, to: 600, len: 0.5, gain: 0.17, q: 0.7, attack: 0.1 });
}

/** The counter comes down on its ropes. */
export function ropeSound(): void {
  hiss({ f: 1500, to: 800, len: 0.42, gain: 0.22, q: 1.1, attack: 0.05 });
  fx.knock(0.42, 0.35);
}

/** The shutter over the counter. */
export function shutterSound(up: boolean): void {
  for (let i = 0; i < 9; i++) hiss({ at: i * 0.045, f: 1100 + (up ? i : 9 - i) * 70, len: 0.05, gain: 0.5, q: 1.4 });
  if (!up) fx.knock(0.42, 0.4);
}

/** Everybody has let go and the counter races: a drumroll. `k` is how far it has got, or -1 when it is there. */
export function roll(k: number): void {
  if (k >= 0) hiss({ f: 480, len: 0.09, gain: 0.3 + 0.7 * k, q: 0.7 });
}

/** One thing per question falls to pieces in its own way. */
export function gag(voice: Voice | undefined): void {
  if (voice === "fridge") {
    fx.creak(0, 0.35, 0.12);
    fx.thud(0.45, 0.7);
    hiss({ at: 0.45, f: 800, len: 0.18, gain: 0.8, q: 0.8 });
    tone({ f: 1250, at: 0.47, len: 0.25, type: "sine", gain: 0.14 });
  } else if (voice === "kettle") {
    [0.4, 0.55, 0.65].forEach((at, i) => tone({ f: 1480 - i * 40, at, len: 0.32, type: "sine", gain: 0.26 - i * 0.07, attack: 0.002 }));
  } else if (voice === "cello") {
    // Two strings let go, one after the other.
    fx.boing(0, 0.6);
    tone({ f: 520, to: 780, len: 0.4, type: "triangle", gain: 0.35, vibrato: [24, 110], attack: 0.003 });
    tone({ f: 660, to: 990, at: 0.22, len: 0.45, type: "triangle", gain: 0.3, vibrato: [21, 130], attack: 0.003 });
  } else if (voice === "engine") {
    tone({ f: 130, to: 340, len: 1.2, type: "sawtooth", gain: 0.42, vibrato: [22, 24] });
    fx.thud(0.6, 0.7);
    hiss({ at: 0.6, f: 600, len: 0.12, gain: 0.7 });
  } else if (voice === "theremin") {
    fx.fall(0, 0.3, 0.24);
    fx.thud(0.28, 0.6);
    tone({ f: 640, at: 0.29, len: 0.4, type: "square", gain: 0.16 });
  } else if (voice === "organ") {
    [70, 69, 67].forEach((n, i) => tone({ f: midi(n), to: midi(n - 5), at: i * 0.1, len: 0.7, type: "triangle", gain: 0.3 }));
  } else if (voice === "wind") {
    fx.creak(0, 0.3, 0.2);
    fx.thud(0.36, 0.8);
    hiss({ at: 0.36, f: 700, len: 0.25, gain: 1, q: 0.7 });
  } else fx.fall(0, 0.4, 0.22);
}

/** The pop as the TV hears it, a good two seconds late. `i` counts them when several go, each a little lower than the one before. */
export function tvPop(i = 0): void {
  const k = 0.86 ** i;
  // The fuse, the bang in the room, and what is left of it.
  hiss({ f: 1700 * k, len: 0.32, gain: 3, q: 0.5, attack: 0.002 });
  tone({ f: 420 * k, to: 60, len: 0.5, type: "triangle", gain: 0.95, attack: 0.002 });
  tone({ f: 900 * k, to: 180 * k, len: 0.16, type: "square", gain: 0.4, attack: 0.001 });
  hiss({ at: 0.14, f: 1100 * k, to: 380, len: 1.2, gain: 0.5, q: 0.7, attack: 0.06 });
}

/** Exactly on the answer: one stroke on the triangle. */
export function triangle(): void {
  tone({ f: 2637, len: 2.6, type: "sine", gain: 0.3, attack: 0.002 });
  tone({ f: 2651, len: 2.2, type: "sine", gain: 0.12, attack: 0.002 });
  tone({ f: 6890, len: 0.7, type: "sine", gain: 0.08, attack: 0.002 });
}

const SCALE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
/** One tag after the other, a step higher each time. */
export const step = (i: number): void => marimba(SCALE[Math.min(i, SCALE.length - 1)] + 12, 0, 0.42);
/** The card pays. */
export const trill = (): void => [72, 76, 79, 84, 79, 84].forEach((n, i) => marimba(n, i * 0.075, 0.26));
/** Somebody saw it coming. A little lower than the bell for the best. */
export function called(): void {
  tone({ f: midi(81), len: 0.8, type: "sine", gain: 0.32, attack: 0.003 });
  tone({ f: midi(93), len: 0.35, type: "sine", gain: 0.1, attack: 0.003 });
}

/** The winner, properly for once: eight notes of the Ode to Joy, on a fridge if need be. Gives back a way to stop it. */
export function encore(voice: Voice, key: number): () => void {
  const notes = [4, 4, 5, 7, 7, 5, 4, 2];
  const beat = 340;
  const base = humAt(8, key);
  const hum = drone(voice, base * 2 ** (notes[0] / 12), 0.0002);
  const timers = notes.flatMap((n, i) => [
    setTimeout(() => hum.set(base * 2 ** (n / 12), 0.42 * loud(voice, 8), 0.012), i * beat),
    setTimeout(() => hum.set(base * 2 ** (n / 12), 0.03, 0.03), i * beat + beat * (i === notes.length - 1 ? 2.4 : 0.8)),
  ]);
  timers.push(setTimeout(() => hum.stop(), notes.length * beat + beat * 2));
  return () => {
    timers.forEach(clearTimeout);
    hum.stop();
  };
}
