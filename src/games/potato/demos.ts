/**
 * How each kind of contest is done, shown on the plinth in three and a half
 * seconds. Potato goes first and wins without trying. Remote goes second and
 * fails, every time in a new way. Pure arithmetic: Duo.tsx asks for a pose
 * before every repaint.
 *
 * (0, 0) is the middle of the plinth, y goes up in negative numbers. All of it
 * is drawn at DUO of its size, so the plinth reaches from -245 to 245.
 */

import { easeBack, easeInOut, easeOut, lerp, ramp } from "@/party/time";
import type { Family } from "./content";
import type { Pose, PotatoFace, RemoteFace } from "./guides";

interface Act {
  x: number;
  y: number;
  /** Degrees: Potato turns around its middle, Remote around its feet. */
  turn: number;
  /** Stretched across and up. */
  sx: number;
  sy: number;
  hide: boolean;
}

export interface PotatoAct extends Act {
  face: PotatoFace;
  back: boolean;
}
export interface RemoteAct extends Act {
  face: RemoteFace;
  l: Pose;
  r: Pose;
  /** Bent in the middle, in degrees. Only a few steps: this one is redrawn. */
  fold: number;
  lit: boolean;
  back: boolean;
}

export type PropKind = "batteries" | "noise" | "glass" | "ball" | "flag" | "plank" | "wind" | "shoe" | "shade" | "megaphone" | "sign" | "hammer" | "tape";
export interface PropAct extends Act {
  kind: PropKind;
  /** Behind the two of them instead of in front. */
  behind?: boolean;
}

export interface Shown {
  p: PotatoAct;
  r: RemoteAct;
  props: PropAct[];
}

const still = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, hide: false };
export const potato = (a: Partial<PotatoAct> = {}): PotatoAct => ({ ...still, x: 72, face: "calm", back: false, ...a });
export const remote = (a: Partial<RemoteAct> = {}): RemoteAct => ({ ...still, x: -78, face: "worried", l: "hang", r: "hang", fold: 0, lit: false, back: false, ...a });
export const prop = (kind: PropKind, a: Partial<PropAct> = {}): PropAct => ({ ...still, kind, ...a });

/** One time round. The last bit of it is the way back to the beginning. */
const LOOP = 3.6;
const RESET = 3.25;

const wave = (t: number, speed: number, wide: number) => Math.sin(t * speed) * wide;
/** Lying down takes room: the body is as thick as it is wide. A little further back as well, or it covers the brass plate. */
const lying = (turn: number) => ({ turn, y: -43 * Math.abs(Math.sin((turn * Math.PI) / 180)) });
/** Falls flat, bounces a little, gets up again at the end. */
function fall(t: number, at: number, way: 1 | -1 = 1) {
  const down = ramp(t, at, at + 0.26);
  const k = t < RESET ? down * down : 1 - easeInOut(ramp(t, RESET, LOOP));
  const knock = 7 * Math.max(0, Math.sin(ramp(t, at + 0.26, at + 0.42) * Math.PI));
  return lying(way * (90 * k - knock));
}
/** A squash that rings out. */
const thud = (t: number, at: number, hard = 0.16) => (t < at ? 0 : hard * Math.exp(-(t - at) * 9) * Math.cos((t - at) * 26));
/** From one place to another in a hop. */
const hop = (from: number, to: number, k: number, high = 40) => ({ x: lerp(from, to, easeInOut(k)), y: -high * Math.sin(k * Math.PI) });
/** Potato is heavier than it looks: this is what is left of Remote under a load, and where Potato sits then. */
const SAG = 0.72;
const ON_TOP = -158 * SAG;
/** Legs going faster than the rest. */
const run = (t: number) => ({ turn: wave(t, 26, 7), y: -Math.abs(wave(t, 26, 9)) });

interface Demo {
  /** Two moments that tell it without moving: Potato's success and Remote's failure. */
  stills: [number, number];
  at(t: number): Shown;
}

const DEMOS: Record<Family, Demo> = {
  roll: {
    stills: [1.5, 2.6],
    at(t) {
      const k = t < RESET ? easeOut(ramp(t, 0.25, 1.5)) : 1;
      const back = ramp(t, RESET, LOOP);
      const p = back ? hop(120, -14, back, 60) : { x: lerp(-14, 120, k), y: 0 };
      return {
        p: potato({ ...p, turn: 360 * k }),
        r: remote({ x: -112, ...fall(t, 1.95), sy: 1 - 0.12 * ramp(t, 1.7, 1.9) + 0.12 * ramp(t, 1.9, 2), face: t > 2.15 && t < RESET ? "shut" : t > 1.6 && t < 2.15 ? "down" : "worried", l: t > 1.9 && t < RESET ? "up" : "hang", r: t > 1.9 && t < RESET ? "up" : "hang" }),
        props: [],
      };
    },
  },
  spin: {
    stills: [0.05, 2.7],
    at(t) {
      const c = Math.cos(t * 8.7);
      const k = easeInOut(ramp(t, 1.75, 2.15));
      const rc = Math.cos(k * 2 * Math.PI);
      const dizzy = t > 2.15 && t < RESET;
      return {
        p: potato({ x: 78, sx: Math.sign(c || 1) * Math.max(0.16, Math.abs(c)), back: c < 0 }),
        r: remote({ sx: Math.sign(rc || 1) * Math.max(0.16, Math.abs(rc)), back: rc < 0, lit: t > 2.15 && t < 2.6, face: dizzy ? "shock" : "worried", l: t > 1.6 && t < RESET ? "out" : "hang", r: t > 1.6 && t < RESET ? "out" : "hang", turn: dizzy ? wave(t - 2.15, 9, 7) * Math.exp(-(t - 2.15)) : 0 }),
        props: [],
      };
    },
  },
  slide: {
    stills: [1.4, 2.8],
    at(t) {
      const k = easeOut(ramp(t, 0.35, 1.35));
      const back = ramp(t, RESET, LOOP);
      const p = back ? hop(128, -10, back, 60) : { x: lerp(-10, 128, k), y: 0 };
      const rk = easeOut(ramp(t, 1.75, 2.45));
      const rx = back ? hop(10, -136, back, 60) : { x: lerp(-136, 10, rk), y: 0 };
      return {
        p: potato({ ...p, turn: -9 * Math.sin(ramp(t, 0.3, 1.35) * Math.PI), face: t > 0.35 && t < 1.3 ? "side" : "calm" }),
        r: remote({ ...rx, turn: -12 * Math.sin(ramp(t, 1.75, 2.45) * Math.PI), sy: 1 - 0.07 * ramp(t, 2.5, 2.8) * (back ? 0 : 1), face: t > 2.5 && t < RESET ? "sad" : t > 1.75 && t < RESET ? "shock" : "worried", l: t > 1.75 && t < 2.5 ? "out" : "hang", r: t > 1.75 && t < 2.5 ? "out" : "hang" }),
        props: [prop("batteries", { x: -138, hide: t < 1.8 || t > RESET })],
      };
    },
  },
  stand: {
    stills: [0.6, 2.8],
    at(t) {
      const sway = wave(t - 1.1, 7, 9) * ramp(t, 1.1, 1.9);
      const flat = fall(t, 2.1, -1);
      return {
        p: potato({ x: 88 }),
        r: remote({ x: 8, ...(t < 2.1 ? { turn: sway } : flat), face: t < 1.1 || t > RESET ? "up" : t < 1.7 ? "down" : t < 2.4 ? "shock" : "shut", l: t > 1.1 && t < RESET ? (t < 2.3 ? "out" : "up") : "hang", r: t > 1.1 && t < RESET ? (t < 2.3 ? "out" : "up") : "hang" }),
        props: [],
      };
    },
  },
  balance: {
    stills: [0.8, 2.6],
    at(t) {
      const swap = easeInOut(t < 2 ? ramp(t, 1.5, 1.85) : 1 - ramp(t, RESET, LOOP));
      const wob = t > 1.85 && t < RESET ? wave(t - 1.85, 8, 10) : 0;
      return {
        p: potato({ x: 0, y: lerp(ON_TOP, 0, swap) - 34 * Math.sin(swap * Math.PI), turn: t < 1.5 ? wave(t, 3, 2.5) : 0, face: t < 1.5 || t > LOOP - 0.1 ? "asleep" : "calm" }),
        r: remote({ x: swap ? 110 * Math.sin(swap * Math.PI) : 0, y: lerp(0, -80, swap) - 40 * Math.sin(swap * Math.PI), sy: SAG, turn: wob, face: t < 1.5 ? "up" : "shock", l: t < 1.5 || t > RESET ? "out" : { x: 44, y: 62, bend: 26 }, r: t < 1.5 || t > RESET ? "out" : { x: 44, y: 62, bend: 26 } }),
        props: [],
      };
    },
  },
  sound: {
    stills: [0.85, 2.3],
    at(t) {
      const up = Math.sin(ramp(t, 0.35, 0.75) * Math.PI);
      const s = thud(t, 0.75, 0.22);
      const press = t > 1.8 && t < 2.6;
      return {
        p: potato({ x: 76, y: -34 * up, sx: 1 + s, sy: 1 - s }),
        r: remote({ face: press ? "proud" : t >= 2.6 && t < RESET ? "left" : "worried", l: t > 1.6 && t < 2.6 ? { x: -4, y: -46, bend: 30 } : "hang", r: t > 1.6 && t < 2.6 ? "hip" : "hang", lit: press, sy: 1 - 0.05 * (press ? Math.sin(ramp(t, 1.8, 2) * Math.PI) : 0) }),
        props: [t < 1.7 ? prop("noise", { x: 76, y: -4, hide: t < 0.75 || t > 1.15, sx: 1 + 0.25 * ramp(t, 0.75, 1.15), sy: 1 + 0.25 * ramp(t, 0.75, 1.15) }) : prop("noise", { x: -78, y: -158, hide: t < 1.85 || t > 2.2, sx: 0.32, sy: 0.32 })],
      };
    },
  },
  look: {
    stills: [0.9, 2.2],
    at(t) {
      const mine = t > 1.7 && t < RESET;
      // Down over its own buttons, loses track, starts again at the top.
      const down = t < 2.55 ? ramp(t, 1.75, 2.5) : ramp(t, 2.65, RESET);
      const g = mine ? { x: -72, y: lerp(-134, -52, down) } : { x: 40 + wave(t, 5, 12), y: -58 + wave(t, 7, 9) };
      return {
        p: potato({ x: 62 }),
        r: remote({ x: -76, face: mine ? "down" : t < 1.7 ? "worried" : "up", r: mine ? { x: 14, y: lerp(-34, 34, Math.round(down * 5) / 5), bend: 34 } : { x: 78, y: 28, bend: 4 } }),
        props: [prop("glass", { ...g, turn: mine ? 40 : 0, sx: mine ? 0.72 : 1, sy: mine ? 0.72 : 1 })],
      };
    },
  },
  shift: {
    stills: [0.8, 2.7],
    at(t) {
      const trying = t > 0.25 && t < 1.4;
      const w = trying ? wave(t, 34, 0.035) + 0.08 : 0;
      const bent = t > 2 && t < RESET;
      return {
        p: potato({ x: 78, sx: 1 + w, sy: 1 - w, face: trying ? "effort" : "calm" }),
        r: remote({ x: -88, face: bent ? "shock" : t > 1.6 && t < 2 ? "shut" : "worried", fold: bent ? (t < 2.08 ? 30 : t < 2.16 ? 62 : 84) : 0, l: t > 1.6 && !bent && t < RESET ? "hip" : bent ? "out" : "hang", r: t > 1.6 && !bent && t < RESET ? "hip" : bent ? "out" : "hang", turn: bent ? wave(t - 2, 14, 5) * Math.exp(-(t - 2) * 2) : 0 }),
        props: [],
      };
    },
  },
  clash: {
    stills: [0.5, 2.6],
    at(t) {
      const bx = t < 0.5 ? lerp(230, 82, ramp(t, 0.1, 0.5)) : lerp(82, 250, easeOut(ramp(t, 0.5, 1.2)));
      const by = t < 0.5 ? -40 : -40 - 90 * Math.sin(ramp(t, 0.5, 1.2) * Math.PI);
      const back = ramp(t, RESET, LOOP);
      const go = ramp(t, 1.65, 2);
      const off = easeOut(ramp(t, 2, 2.35));
      const lie = lying(-90 * (back ? 1 - back : off));
      const x = t < 2 ? lerp(-168, -72, go * go) : lerp(-72, -60, off);
      return {
        p: potato({ x: 22, sx: 1 - Math.abs(thud(t, 2, 0.04)) }),
        r: remote({ x: back ? lerp(-60, -168, back) : x, ...(t < 2 ? (t > 1.65 ? run(t) : {}) : { ...lie, y: lie.y - (back ? 0 : 46 * Math.sin(ramp(t, 2, 2.35) * Math.PI)) }), face: t > 2 && t < RESET ? "shut" : "worried", l: t > 2 && t < RESET ? "up" : "hang", r: t > 2 && t < RESET ? "up" : t > 1.65 && t < 2 ? "out" : "hang" }),
        props: [prop("ball", { x: bx, y: by, turn: t * 300, hide: t < 0.1 || t > 1.2 })],
      };
    },
  },
  race: {
    stills: [0.7, 2.75],
    at(t) {
      const carry = ramp(t, 0.1, 1.2);
      const down = ramp(t, 1.25, 1.55);
      const back = ramp(t, RESET, LOOP);
      const rx = t < 1.55 ? lerp(-130, 78, carry) : t < 1.85 ? lerp(78, -20, ramp(t, 1.55, 1.85)) : t < RESET ? lerp(-20, -172, ramp(t, 2, 2.65)) : lerp(-172, -130, back);
      const running = (t > 0.1 && t < 1.2) || (t > 2 && t < 2.65);
      const p = back ? { x: lerp(96, -130, back), y: lerp(0, ON_TOP, back) - 60 * Math.sin(back * Math.PI) } : t < 1.25 ? { x: rx, y: ON_TOP + (running ? run(t).y : 0) } : { x: lerp(78, 96, down), y: lerp(ON_TOP, 0, down * down) };
      return {
        p: potato({ ...p, face: t < 1.5 || back > 0.5 ? "asleep" : "calm" }),
        r: remote({ x: rx, ...(running ? run(t) : {}), sy: t < 1.25 ? SAG : back > 0.8 ? lerp(1, SAG, (back - 0.8) / 0.2) : lerp(SAG, 1, ramp(t, 1.25, 1.4)), face: t < 1.55 || back ? "worried" : t < 2.65 ? "proud" : "shock", l: t < 1.3 || back > 0.5 ? { x: 30, y: -74, bend: 12 } : t < 2.65 ? "up" : "mouth", r: t < 1.3 || back > 0.5 ? { x: 30, y: -74, bend: 12 } : t < 2.65 ? "up" : "mouth" }),
        props: [prop("flag", { x: 172, behind: true })],
      };
    },
  },
  grip: {
    stills: [1, 2.55],
    at(t) {
      const tilt = 27 * (t < 1.65 ? easeInOut(ramp(t, 0.2, 0.7)) - easeInOut(ramp(t, 1.25, 1.5)) : easeInOut(ramp(t, 1.95, 2.3)) - easeInOut(ramp(t, 2.95, RESET)));
      const on = (d: number) => ({ x: -150 + Math.cos((tilt * Math.PI) / 180) * d, y: -14 - Math.sin((tilt * Math.PI) / 180) * d });
      const off = ramp(t, 1.5, 1.85);
      const back = ramp(t, RESET, LOOP);
      const p = t < 1.5 ? on(118) : back ? { x: lerp(142, -32, back), y: lerp(0, -14, back) - 60 * Math.sin(back * Math.PI) } : { x: lerp(-32, 142, off), y: lerp(-14, 0, off) - 60 * Math.sin(off * Math.PI) };
      const slip = ramp(t, 2.3, 2.75);
      const d = lerp(120, 34, slip * slip);
      const seat = on(d);
      const r = t < 1.5 ? { x: -172, y: 0 } : back ? { x: lerp(seat.x, -172, back), y: lerp(seat.y, 0, back) } : t < 1.9 ? { x: lerp(-172, seat.x, off), y: lerp(0, seat.y, off) - 50 * Math.sin(off * Math.PI) } : seat;
      return {
        p: potato({ ...p, turn: t < 1.5 ? -tilt : 0 }),
        r: remote({ ...r, sy: t > 1.85 && t < RESET ? 0.8 : 1, turn: t > 1.85 && !back ? -tilt * 0.75 : 0, face: t > 2.3 && t < RESET ? "shut" : t > 1.85 ? "shock" : "worried", l: t > 1.85 && t < RESET ? { x: -34, y: 60, bend: -8 } : "hang", r: t > 1.85 && t < RESET ? { x: 42, y: 64, bend: 14 } : "hang" }),
        props: [prop("plank", { x: -150, y: 0, turn: -tilt, behind: true })],
      };
    },
  },
  air: {
    stills: [0.8, 2.05],
    at(t) {
      const one = ramp(t, 0.25, 1.15);
      const two = ramp(t, 1.65, 2.5);
      const gone = ramp(t, 1.85, 2.4);
      const land = ramp(t, RESET - 0.2, LOOP - 0.1);
      const s = thud(t, LOOP - 0.1, 0.1);
      return {
        p: potato({ x: 62, face: (t > 0.45 && t < 1.2) || (t > 1.8 && t < 2.6) ? "brow" : "calm" }),
        // The wind comes past Potato first. Remote leaves past the people on the left, low enough to miss the text, and slides back in later.
        r: remote({ ...(land ? { x: lerp(-900, -84, easeOut(land)) } : { x: -84 - 700 * gone * gone, y: -34 * easeOut(gone) }), turn: land ? 0 : 14 * ramp(t, 1.65, 1.85) - 420 * gone * gone, sy: 1 - s, hide: t > 2.4 && !land, face: t > 1.6 || t < 0.1 ? "shock" : "worried", l: t > 1.65 && t < LOOP - 0.1 ? "up" : "hang", r: t > 1.65 && t < LOOP - 0.1 ? "up" : "hang" }),
        props: [prop("wind", { x: lerp(330, -330, t < 1.4 ? one : two), y: -66, sx: -1, hide: !((one > 0 && one < 1) || (two > 0 && two < 1)) })],
      };
    },
  },
  job: {
    stills: [0.8, 2.9],
    at(t) {
      const over = ramp(t, 1.45, 1.8);
      const back = ramp(t, RESET, LOOP);
      const crush = easeOut(ramp(t, 2.55, 2.68)) * (1 - easeBack(back));
      const shake = t > 1.8 && t < 2.55 ? wave(t, 60, 3.5) * ramp(t, 1.8, 2.5) : 0;
      const high = (x: number) => lerp(-92, x, over);
      const shoe = t < 1.8 ? { x: lerp(74, -78, over), y: high(-158) - 60 * Math.sin(over * Math.PI) } : back ? { x: lerp(-78, 74, back), y: lerp(-34, -92, back) - 90 * Math.sin(back * Math.PI) } : { x: -78 + shake, y: lerp(-158, -34, crush) };
      return {
        p: potato({ x: 74 }),
        r: remote({ x: -78 + shake, sx: 1 + 0.3 * crush, sy: Math.max(0.12, 1 - 0.8 * crush), face: t > 1.8 && t < RESET ? "shock" : "worried", l: t > 1.5 && t < 2.55 ? "up" : "hang", r: t > 1.5 && t < 2.55 ? "up" : "hang" }),
        props: [prop("shoe", { ...shoe, turn: shake })],
      };
    },
  },
  silly: {
    stills: [0.8, 2.85],
    at(t) {
      const over = ramp(t, 1.35, 1.7);
      const back = ramp(t, RESET, LOOP);
      const k = easeInOut(ramp(t, 1.8, 2.25));
      const c = Math.cos(k * 2 * Math.PI);
      const bow = t > 2.4 && t < RESET;
      const drop = ramp(t, 2.5, 2.75);
      const shade = t < 1.7 ? { x: lerp(76, -84, over), y: lerp(-86, -140, over) - 60 * Math.sin(over * Math.PI) } : back ? { x: lerp(4, 76, back), y: lerp(0, -86, back) - 70 * Math.sin(back * Math.PI) } : t < 2.4 ? { x: -84, y: -140 } : { x: lerp(-20, 4, drop), y: lerp(-104, 0, drop * drop), turn: 80 * (1 - drop) };
      return {
        p: potato({ x: 76, y: t < 1.35 ? -3 * Math.abs(Math.sin(t * 2.4)) : 0, face: t < 1.35 ? "calm" : "side" }),
        r: remote({ x: -84, sx: Math.sign(c || 1) * Math.max(0.16, Math.abs(c)), back: c < 0, fold: bow ? (t < 2.48 ? 34 : t < 2.56 ? 58 : 72) : 0, face: t > 1.7 && t < RESET ? "proud" : "worried", l: t > 1.7 && t < RESET ? "out" : "hang", r: t > 1.7 && !bow && t < RESET ? "up" : "hang" }),
        props: [prop("shade", shade)],
      };
    },
  },
};

/** The demonstration at `t` seconds. In calm mode it is two pictures that take turns. */
export function demo(family: Family, t: number, calm: boolean): Shown {
  const d = DEMOS[family];
  return d.at(calm ? d.stills[Math.floor(t / 2.5) % 2] : t % LOOP);
}

/** For the tests: every kind there is. */
export const FAMILIES = Object.keys(DEMOS) as Family[];
