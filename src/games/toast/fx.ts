/**
 * What is in the air over the counter: smears behind runners, crumbs, steam,
 * and the marks of fingers. All of it is painted on canvas, because it is a
 * lot of small things for a very short time. Everything is worked out from the
 * clock alone, so a phone that comes late shows the same crumbs.
 */

import { useLayoutEffect, useRef, type RefObject } from "react";
import { INK } from "@/components/cast/ink";
import { dashAt, WIDE, type Plan, type Run, type Step } from "./stage";

/** Sharper than this nobody can see while it moves. */
const FINE = 2;

interface Air {
  ctx: CanvasRenderingContext2D;
  /** Points of the canvas to one unit of the stage. */
  k: number;
  /** There is something on it that has to be wiped off. */
  used: boolean;
}

/** The ref for a canvas over the whole counter, `h` high, and what to paint on it with. */
export function useAir(h: number): [RefObject<HTMLCanvasElement | null>, RefObject<Air | null>] {
  const ref = useRef<HTMLCanvasElement>(null);
  const air = useRef<Air | null>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const k = Math.min(FINE, window.devicePixelRatio || 1) * (canvas.getBoundingClientRect().width / WIDE || 1);
    canvas.width = Math.round(WIDE * k);
    canvas.height = Math.round(h * k);
    air.current = { ctx, k, used: false };
  }, [h]);
  return [ref, air];
}

export function wipe(air: Air): void {
  if (!air.used) return;
  air.ctx.setTransform(1, 0, 0, 1, 0, 0);
  air.ctx.clearRect(0, 0, air.ctx.canvas.width, air.ctx.canvas.height);
  air.used = false;
}

function begin(air: Air): CanvasRenderingContext2D {
  if (!air.used) air.ctx.setTransform(air.k, 0, 0, air.k, 0, 0);
  air.used = true;
  return air.ctx;
}

/** Always the same "random" number for the same thing. */
const luck = (seed: number, i: number): number => {
  const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** How long the smear behind a runner is, in seconds, and at most in units for somebody who jumps: along the counter it says which way, and up there it would only be in the way. */
export const SMEAR = 0.24;
const TAIL = 150;
const BITS = 20;

/** The smear behind somebody in a hurry, in their color. It stays for a moment after they have gone, and says which way. */
export function smear(air: Air, plan: Plan, dash: Run, t: number, colour: string): void {
  // Whoever has dived into a slot has pulled it in behind them. Over an edge it stays for a moment.
  const rest = t <= dash.end ? 1 : dash.to === "slot" ? 0 : 1 - (t - dash.end) / SMEAR;
  if (t < dash.start || rest <= 0) return;
  const place = (s: number) => dashAt(plan, dash, Math.min(1, (s - dash.start) / (dash.end - dash.start)));
  const { air: high } = place(t);
  const tail = high ? TAIL * (1 - high ** 2) + 1 : Infinity;
  const up: [number, number][] = [];
  const down: [number, number][] = [];
  /** How much of its length is used up. */
  let used = 0;
  let last: Step | null = null;
  for (let i = 0; i <= BITS && used < 1; i++) {
    const s = t - (i / BITS) * SMEAR;
    if (s < dash.start || s > dash.end) continue;
    const a = place(s);
    const b = place(s + 0.01);
    if (last) used = Math.min(1, used + Math.hypot(a.x - last.x, a.y - last.y) / tail);
    last = a;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const d = Math.hypot(dx, dy) || 1;
    // In the air it is narrower: it has to fit between two flags.
    const w = (27 - 8 * Math.min(1, a.air * 5)) * (1 - Math.max(i / BITS, used)) ** 0.8 * rest;
    const y = a.y - 46;
    up.push([a.x - (dy / d) * w, y + (dx / d) * w]);
    down.push([a.x + (dy / d) * w, y - (dx / d) * w]);
  }
  if (up.length < 2) return;
  const ctx = begin(air);
  ctx.beginPath();
  up.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = down.length - 1; i >= 0; i--) ctx.lineTo(down[i][0], down[i][1]);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 7 * rest;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fill();
}

/** A finger on somebody: short strokes all around, and crumbs that fall. */
export function burst(air: Air, x: number, y: number, since: number, seed: number, colour: string): void {
  if (since < 0 || since > 0.62) return;
  const ctx = begin(air);
  ctx.lineCap = "round";
  if (since < 0.17) {
    const k = since / 0.17;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6 * (1 - k * 0.7);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      if (Math.sin(a) > 0.55) continue;
      const [near, far] = [58 + k * 34, 80 + k * 30 + luck(seed, i) * 12];
      ctx.moveTo(x + Math.cos(a) * near * 1.35, y + Math.sin(a) * near * 0.7);
      ctx.lineTo(x + Math.cos(a) * far * 1.35, y + Math.sin(a) * far * 0.7);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const vx = (luck(seed, i) - 0.5) * 460;
    const vy = -150 - luck(seed, i + 20) * 260;
    // From the rim, and not out of their eyes.
    const px = x + vx * since + Math.sign(vx) * (52 + luck(seed, i + 40) * 26);
    const py = y - 6 + vy * since + 900 * since * since;
    const r = (4 + luck(seed, i + 60) * 4) * (1 - since / 1.1);
    ctx.fillStyle = i % 3 ? "#d08a3f" : colour;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r * 0.4);
    ctx.lineTo(px + r * 0.4, py - r);
    ctx.lineTo(px + r, py + r * 0.6);
    ctx.lineTo(px - r * 0.4, py + r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/** Two threads of steam out of an empty slot. */
export function steam(air: Air, x: number, y: number, since: number, seed: number): void {
  if (since < 0 || since > 1.5) return;
  const ctx = begin(air);
  const k = since / 1.5;
  ctx.globalAlpha = Math.min(1, since * 6) * (1 - k) ** 0.8 * 0.9;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const from = y - 8 - k * 26;
    const long = 18 + k * 30;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const px = x + side * (24 + luck(seed, side + 3) * 12) + Math.sin(i * 0.9 + since * 5 + side) * (3 + i * 0.7);
      const py = from - (i / 8) * long;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = 7 - k * 3;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Where a finger has landed. Even if there was nobody, the phone has felt it. */
export function mark(air: Air, x: number, y: number, since: number): void {
  if (since < 0 || since > 0.24) return;
  const ctx = begin(air);
  const k = since / 0.24;
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4 * (1 - k * 0.6);
  ctx.beginPath();
  ctx.arc(x, y, 22 + k * 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
