/**
 * Everything that moves on the steps, as a function of the shared clock: the
 * candidates walk in, wait, are voted against, and one of them falls over. All
 * phones along the bar do the same at the same moment, and one that is opened in
 * the middle is where the others are.
 */

import { bounce, easeBack, easeIn, easeInOut, easeOut, lerp, ramp } from "./ease";
import { TIP_TIMES, type OutTimes } from "./engine";
import { attention, curtsy, flinch, idle, knock, mix, polish, poseCard, sit, standing, walk, type Figure, type Pose } from "./pose";
import type { Out, Tip, View } from "./rules";
import { move, type Parts, put, seconds, see, shift, show, size, turn, whim } from "./scene";
import { ballSize, pileAt, WIDE, type RoomPlan, type Slot } from "./stage";
import type { Tapped } from "./tap";

interface RoomNow {
  parts: Parts;
  plan: RoomPlan;
  calm: boolean;
  view: Pick<View, "phase" | "cards" | "up" | "old" | "here" | "go">;
  out: Out | null;
  tip: Tip | null;
  /** A thumb has just been on this card. */
  tapped: Tapped | null;
}

/** They arrive one behind the other, this many seconds apart, and walk so fast. */
const APART = 0.09;
const PACE = 330;
/** A ball needs this long from the edge of the phone. */
const ROLL = 0.5;
/** How a card goes: stiffly backward, then only its soles are seen, and then not even those. */
const FALL = { flat: 0.42, up: 0.5, down: 0.76, end: 0.88 } as const;
const CURTSY = 0.32;

/** So many balls lay beside a card before the vote that is being shown. */
const before = (now: RoomNow, i: number): number => (now.out && !now.out.out.includes(i) ? now.view.old[i] - now.out.counts[i] : now.view.old[i]);
/** All that will ever lie there on this phone until the next vote. */
export const ballsAt = (old: readonly number[], out: Out | null, i: number): number => old[i] + (out?.out.includes(i) ? out.counts[i] : 0);

/** Where a ball is on its way to its place in a pile. */
function rolling(f: Figure, slot: Slot, j: number, k: number): { x: number; y: number } {
  const to = pileAt(f, slot.side, j);
  if (k >= 1) return to;
  const r = ballSize(f);
  const from = slot.side > 0 ? -slot.x - 14 : WIDE - slot.x + 14;
  // The last ones have to climb.
  const climb = to.y + r;
  return { x: lerp(from, to.x, k ** 0.86), y: -r + climb * easeInOut(ramp(k, 0.72, 0.97)) - (climb < 0 ? Math.sin(ramp(k, 0.7, 1) * Math.PI) * r : 0) };
}

/* ------------------------------------------------------------------ */
/* The towel                                                           */
/* ------------------------------------------------------------------ */

const towelStart = (t: OutTimes): number => (t.votes.at(-1) ?? 0.2) + 0.22;

/** Along the steps like a caterpillar: to everything that is tied, a sniff at each, and back to the one it wants. */
function playTowel(t: number, now: RoomNow, out: Out): void {
  const { parts, plan, view, calm } = now;
  const el = parts.at("towel");
  const T = out.times;
  const start = towelStart(T);
  const gone = T.fall + 0.85;
  const on = (out.how === "towel" || out.how === "nobody") && t >= start && t < gone;
  show(el, on);
  if (!on) return;
  const all = out.tied.length ? out.tied : view.up;
  const stops = [...all, ...out.out.slice(0, 1)];
  const each = (T.fall - 0.16 - start) / stops.length;
  const at = Math.min(stops.length - 0.001, (t - start) / each);
  const i = Math.floor(at);
  const k = at - i;
  const spot = (n: number): { x: number; y: number } => (n < 0 ? { x: -60, y: plan.slots[stops[0]].y } : plan.slots[stops[Math.min(n, stops.length - 1)]]);
  const [a, b] = [spot(i - 1), spot(i)];
  const hop = easeInOut(ramp(k, 0, 0.52));
  const inAir = Math.sin(hop * Math.PI);
  let [x, y] = [lerp(a.x, b.x, hop), lerp(a.y, b.y, hop) - inAir * 26];
  let hump = inAir * 10 + 13 + Math.sin(t * 11) * 3;
  let head = ramp(k, 0.55, 0.7) * (10 + Math.abs(Math.sin(t * 21)) * 7);
  if (t > T.fall - 0.16) {
    // It has made up its mind. The second one is right behind the first.
    const go = ramp(t, T.fall - 0.16, T.fall + 0.06);
    const second = out.out[1] === undefined ? b : plan.slots[out.out[1]];
    const over = easeInOut(ramp(t, T.fall, T.fall + 0.25));
    const off = easeIn(ramp(t, T.fall + 0.32, gone));
    x = lerp(b.x, second.x, over) + off * 260;
    y = lerp(b.y, second.y, over) - Math.sin(ramp(t, T.fall, T.fall + 0.25) * Math.PI) * 20 - Math.abs(Math.sin(off * Math.PI * 3)) * 12;
    hump = 13 + go * 14 * (1 - over) + off * 6;
    head = (1 - go) * 12;
  }
  if (calm) [x, y, hump, head] = [WIDE / 2, plan.slots[stops[0]].y, 14, 0];
  put(el, "transform", move(x, y + 5));
  const L = 33 - hump * 0.45;
  const d = `M${-L} -10C${(-L * 0.5).toFixed(1)} -10 ${(-L * 0.55).toFixed(1)} ${(-10 - hump * 1.5).toFixed(1)} 0 ${(-10 - hump * 1.5).toFixed(1)}S${(L * 0.5).toFixed(1)} -10 ${L} ${(-10 - head).toFixed(1)}`;
  for (let n = 0; n < 4; n++) put(parts.at(`towel:${n}`), "d", d);
}

/* ------------------------------------------------------------------ */
/* What was under it                                                   */
/* ------------------------------------------------------------------ */

/** So much of a step is free when one card has gone. */
const HALF = 183;
/** Where they stand: the middle of the first one, how large they are, and how far it is from one to the next. */
interface Fan {
  x: number;
  y: number;
  r: number;
  gap: number;
}
/**
 * Fanned like a hand of cards on the free half of the step, over nobody's name.
 * `gone` are the places that have become free. Of two that went together nobody
 * is told how many lay under which: if both stood on one step, all of it is free.
 */
export function fanAt(plan: RoomPlan, gone: readonly Slot[], n: number): Fan {
  const front = gone.reduce((a, b) => (b.y > a.y ? b : a));
  const whole = gone.length > 1 && gone.every(({ y }) => y === front.y);
  const wide = whole ? WIDE - 24 : HALF;
  // This is the picture to look up from, so they are as large as they can be with half of each to be seen.
  const r = Math.min(41, (plan.f.leg + plan.f.p) * 0.45, wide / (n + 1));
  const gap = n > 1 ? Math.min(2 * r + 4, (wide - 2 * r) / (n - 1)) : 0;
  const middle = whole ? WIDE / 2 : front.x < WIDE / 2 ? 8 + HALF / 2 : WIDE - 8 - HALF / 2;
  return { x: middle - (gap * (n - 1)) / 2, y: front.y, r, gap };
}
/** The coasters that lay under what has gone: they stand up with their backs to us, wait, and skid down behind the bar. */
function playCoasters(t: number, { parts, calm, plan }: RoomNow, n: number, gone: readonly Slot[], up: number, slide: number): void {
  const { x, y: ground, r, gap } = fanAt(plan, gone, n);
  for (let i = 0; i < n; i++) {
    const el = parts.at(`under:${i}`);
    const k = ramp(t, up + i * 0.05, up + 0.2 + i * 0.05);
    const off = easeIn(ramp(t, slide + i * 0.05, slide + 0.42 + i * 0.05));
    show(el, k > 0 && off < 1);
    if (k <= 0) continue;
    const y = ground - r - 1;
    if (calm) {
      put(el, "opacity", see(k * (1 - off)));
      put(el, "transform", move(x + i * gap, y));
    } else put(el, "transform", move(x + i * gap, lerp(ground - 4, y, easeBack(k)) + off * (plan.bar + r + 6 - y), `${turn((whim(`c${i}`) - 0.5) * 30 + off * 50)}${size(1, lerp(0.18, 1, easeBack(k)))}`));
  }
}

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

/** Backward off the step. `s` in seconds since it went. */
export function topple(parts: Parts, id: string, s: number, calm: boolean, there = 1): void {
  const body = parts.at(`${id}:body`);
  const soles = parts.at(`${id}:soles`);
  if (calm) {
    put(body, "opacity", see(there * (1 - ramp(s, 0, 0.5))));
    show(body, s < 0.5);
    show(soles, false);
    return;
  }
  show(body, s < FALL.flat);
  put(body, "transform", s <= 0 ? "none" : `perspective(34rem) rotateX(${(84 * ramp(s, 0, FALL.flat) ** 2.3).toFixed(1)}deg)`);
  show(soles, s >= FALL.flat - 0.04 && s < FALL.end);
  const up = easeBack(ramp(s, FALL.flat - 0.04, FALL.up)) * (1 - easeIn(ramp(s, FALL.down, FALL.end)));
  put(parts.at(`${id}:feet`), "transform", shift(0, 62 * (1 - up), turn(Math.sin(s * 46) * 5 * ramp(s, FALL.up, FALL.up + 0.05))));
  const puff = ramp(s, FALL.flat - 0.06, FALL.flat + 0.34);
  put(parts.at(`${id}:dust`), "transform", size(0.5 + easeOut(puff) * 1.3, 0.6 + easeOut(puff) * 0.8).trim());
  put(parts.at(`${id}:dust`), "opacity", see(puff > 0 && puff < 1 ? 1 - puff ** 2 : 0));
}

export function playRoom(t: number, now: RoomNow): void {
  const { parts, plan, view, out, tip, calm, tapped } = now;
  const { f, slots } = plan;
  const { phase, cards, up, old, here, go } = view;
  const local = seconds();
  const T = out?.times;
  const asked = phase === "pick" || phase === "vote" || phase === "lock";
  // Whoever is still there and has had the most votes so far.
  const left = up.filter((i) => !out?.out.includes(i));
  const proud = left.reduce((best, i) => (old[i] > old[best] ? i : best), left[0] ?? 0);

  cards.forEach((name, i) => {
    const slot = slots[i];
    const stands = up.includes(i);
    const id = `card:${i}`;
    const falls = out?.out.includes(i) ? T!.fall : tip?.card === i ? TIP_TIMES.tip + 0.1 : null;
    const s = falls === null ? -1 : t - falls;
    show(parts.at(`${id}:prints`), !stands || s > 0.5);
    if (!stands) {
      show(parts.at(`${id}:body`), false);
      show(parts.at(`${id}:soles`), false);
      return;
    }
    const seed = whim(name);
    let [x, y, there] = [0, 0, 1];
    let p: Pose = standing(seed);
    if (asked) {
      const nerves = Math.min(1, old[i] / Math.max(2, here * 1.3));
      if (!calm) p = idle(f, local, seed, nerves);
      if (phase === "pick" && !go) {
        // In from the left, the ones with the longest way first.
        const far = slot.x + 110;
        const order = (i % 2 ? 0 : 1) + (i >> 1) * 0.5;
        const [from, long] = [0.1 + order * APART * 2, far / PACE];
        const k = ramp(t, from, from + long);
        if (calm) there = ramp(t, 0.1, 0.6);
        else if (k < 1) {
          x = -far * (1 - k);
          p = walk(f, (k * far) / (f.leg * 0.9), 1);
        } else p = mix(attention(f), p, ramp(t, from + long + 0.25, from + long + 0.5));
      }
      const k = tapped?.card === i ? (seconds() - tapped.at) / CURTSY : 1;
      if (k < 1 && calm) there *= 1 - 0.45 * Math.sin(k * Math.PI);
      else if (k < 1) p = mix(p, curtsy(f, k), Math.min(1, k * 8));
    } else if (phase === "hold") {
      y = 9 * f.k;
      p = sit(f, calm ? 0 : local, seed);
    } else if (out && T) {
      p = mix(p, attention(f), calm ? 0 : ramp(t, 0, 0.12));
      if (!calm) {
        const hit = out.order.reduce((last, card, n) => (card === i && T.votes[n] <= t ? T.votes[n] : last), -9);
        if (t - hit < 0.4) p = flinch(f, slot.side > 0 ? -1 : 1, t - hit);
        const worried = out.how === "most" ? false : out.tied.length ? out.tied.includes(i) : true;
        const from = out.how === "nobody" || out.how === "towel" ? towelStart(T) + 0.1 : T.hush;
        if (worried && t > from && t < T.fall) p = knock(f, t, ramp(t, from, from + 0.25) * (out.out.includes(i) && t > T.fall - 0.1 ? 0 : 1));
        if (s < 0 && t > T.fall + 0.35) p = mix(p, standing(seed), ramp(t, T.fall + 0.35, T.fall + 0.6));
        // Whoever everybody was against has marks on its shoes.
        const wipe = (T.slide ?? T.under + 0.5) + 0.1;
        if (i === proud && old[i] > 0 && t > wipe) p = mix(p, polish(f, t), ramp(t, wipe, wipe + 0.2));
      }
    } else if (tip) {
      if (tip.card === i) {
        // Higher and higher, on more friends than is good for it.
        const layer = 6.2 * f.k;
        for (let n = 0; n < tip.coasters; n++) {
          const k = ramp(t, TIP_TIMES.rock + (n * 1.1) / tip.coasters, TIP_TIMES.rock + (n * 1.1) / tip.coasters + 0.16);
          show(parts.at(`stack:${n}`), k > 0 && s < 0.5);
          put(parts.at(`stack:${n}`), "transform", shift(Math.sin(t * 9 + n) * (calm ? 0 : 1.4) * n, -n * layer - (1 - k) * -7));
          y -= layer * easeOut(k);
        }
        if (!calm && t > TIP_TIMES.rock) {
          const much = ramp(t, TIP_TIMES.rock, TIP_TIMES.tip);
          p = knock(f, t, 0.4 + much * 0.6);
          p.lean += Math.sin((t - TIP_TIMES.rock) * 7.4) * 7 * much;
          if (s > -0.22) p = { ...p, lean: lerp(p.lean, 13, easeOut(ramp(s, -0.22, 0))) };
        }
      } else if (!calm && s < 0 && t > TIP_TIMES.tip + 0.1 && t < TIP_TIMES.tip + 0.6) p = mix(attention(f), p, ramp(t, TIP_TIMES.tip + 0.3, TIP_TIMES.tip + 0.6));
    }
    poseCard(parts, id, f, p);
    put(parts.at(`${id}:at`), "transform", x || y ? move(x, y) : "none");
    topple(parts, id, s, calm, there);
  });

  /* The balls */
  const piles = cards.map((_, i) => before(now, i));
  const flight: Record<string, number> = {};
  out?.order.forEach((card, n) => {
    flight[`${card}:${piles[card]++}`] = calm ? (t >= T!.votes[n] ? 1 : -1) : (t - T!.votes[n] + ROLL) / ROLL;
  });
  cards.forEach((_, i) => {
    const gone = !up.includes(i);
    const s = out?.out.includes(i) ? t - T!.fall : tip?.card === i ? t - TIP_TIMES.tip : -1;
    for (let j = 0; j < ballsAt(old, out, i); j++) {
      const el = parts.at(`ball:${i}:${j}`);
      const k = flight[`${i}:${j}`] ?? 1;
      // What lay beside a card that has gone rolls away.
      const off = ramp(s, 0.34 + (j % 5) * 0.03, 0.76 + (j % 5) * 0.02);
      show(el, !gone && k > 0 && off < 1);
      if (gone || k <= 0) continue;
      const { x, y } = rolling(f, slots[i], j, Math.min(1, k));
      const at = off > 0 && !calm ? { x: x - slots[i].side * off ** 1.4 * 230, y: lerp(y, -ballSize(f), bounce(Math.min(1, off * 2.2))) } : { x, y };
      put(el, "transform", move(at.x, at.y));
    }
  });

  if (out) playTowel(t, now, out);
  else show(parts.at("towel"), false);
  if (out && T?.slide) playCoasters(t, now, out.under, out.out.map((i) => slots[i]), T.under, T.slide);
  else if (tip) playCoasters(t, now, tip.coasters, [slots[tip.card]], TIP_TIMES.tip + 0.95, TIP_TIMES.slide);
}
