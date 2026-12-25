/** Every dog's own bark, about 0.4 seconds long, out of its owner's phone. In the order of VOICES in dogs.ts. */

import { fx, hiss, tone } from "@/party";
import { VOICES } from "./dogs";

const BARKS: Record<string, () => void> = {
  teacup: () => {
    tone({ f: 1250, to: 1900, len: 0.07, type: "square", gain: 0.3, attack: 0.003 });
    tone({ f: 1350, to: 2050, at: 0.13, len: 0.08, type: "square", gain: 0.34, attack: 0.003 });
  },
  baritone: () => {
    tone({ f: 118, to: 98, len: 0.62, type: "sawtooth", gain: 0.5, vibrato: [6, 7], attack: 0.06 });
    tone({ f: 236, to: 196, len: 0.6, type: "triangle", gain: 0.4, vibrato: [6, 12], attack: 0.06 });
  },
  goose: () => {
    tone({ f: 470, to: 300, len: 0.32, type: "square", gain: 0.34, vibrato: [32, 34], attack: 0.01 });
    tone({ f: 940, to: 560, len: 0.26, type: "sawtooth", gain: 0.2, attack: 0.01 });
  },
  hinge: () => tone({ f: 170, to: 620, len: 0.55, type: "sawtooth", gain: 0.34, vibrato: [27, 26], attack: 0.05 }),
  toy: () => {
    tone({ f: 1100, to: 2300, len: 0.13, type: "sine", gain: 0.5, attack: 0.004 });
    tone({ f: 2100, to: 1000, at: 0.16, len: 0.16, type: "sine", gain: 0.42, attack: 0.004 });
  },
  library: () => {
    hiss({ len: 0.16, f: 700, to: 420, gain: 0.16, q: 1.2, attack: 0.03 });
    tone({ f: 260, to: 170, len: 0.16, type: "sine", gain: 0.1, attack: 0.03 });
  },
  mower: () => {
    for (let i = 0; i < 3; i++) {
      tone({ f: 92 + i * 6, at: i * 0.17, len: 0.12, type: "sawtooth", gain: 0.5, vibrato: [42, 30], attack: 0.006 });
      hiss({ at: i * 0.17, len: 0.11, f: 340, gain: 0.36, q: 0.7 });
    }
  },
  wolf: () => {
    tone({ f: 290, to: 590, len: 0.3, type: "triangle", gain: 0.5, attack: 0.05 });
    tone({ f: 590, to: 400, at: 0.29, len: 0.55, type: "triangle", gain: 0.5, vibrato: [5, 9], attack: 0.02 });
  },
  unsure: () => {
    tone({ f: 330, to: 270, len: 0.12, type: "sawtooth", gain: 0.32, attack: 0.01 });
    tone({ f: 280, to: 560, at: 0.14, len: 0.2, type: "triangle", gain: 0.42, attack: 0.02 });
  },
  large: () => {
    fx.bark(0, 1, 0.9);
    tone({ f: 120, to: 55, len: 0.32, type: "sine", gain: 0.7, attack: 0.004 });
  },
  polite: () => {
    hiss({ len: 0.09, f: 620, gain: 0.34, q: 0.9 });
    tone({ f: 190, to: 160, at: 0.17, len: 0.2, type: "sawtooth", gain: 0.24, attack: 0.03 });
    hiss({ at: 0.17, len: 0.16, f: 480, gain: 0.2, q: 0.9 });
  },
  // Swells up to where a bark would begin, and stops.
  backwards: () => {
    tone({ f: 170, to: 380, len: 0.38, type: "sawtooth", gain: 0.44, attack: 0.19, flat: true });
    hiss({ len: 0.38, f: 500, to: 1500, gain: 0.2, attack: 0.19 });
  },
};

export const barkLike = (voice: number): void => BARKS[VOICES[voice % VOICES.length].id]?.();
