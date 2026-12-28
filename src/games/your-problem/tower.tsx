"use client";

/**
 * A tower: trays, and one thing on each. Everything in it is a drawing of its
 * own right on the stage, so that it can sway, come down on somebody's head and
 * go over the edge of the counter without ever being taken down and put up
 * again.
 */

import { memo } from "react";
import { INK } from "@/components/cast/ink";
import { easeInOut, lerp, ramp } from "@/party/time";
import { reachOf, Thing, Tray } from "./cargo";
import { FALL_SECONDS, poseOf, weightOf, type Layer, type Piece } from "./engine";
import { at, fade, put, show, size, turn, type Parts } from "./scene";
import { clearAt, dropAt, give, onStage, scaleOf, thingFalls, trayDrops, trayFalls, TRAY_AFTER, type Fall, type Plan, type Put } from "./stage";
import { Prop } from "./world";

/** So many units of a drawing to half a tray. */
const DRAWN = 100;

/** `fresh`: the thing on top was only put there in this round, and has no tray on it yet. All the others have already been in the bend. */
export const Stack = memo(function Stack({ parts, name, layers, fresh }: { parts: Parts; name: string; layers: readonly Layer[]; fresh: boolean }) {
  return (
    <>
      {Array.from({ length: layers.length + 1 }, (_, i) => (
        <Prop key={`tray:${i}`} ref={parts.hold(`${name}:tray:${i}`)} z={50 + i * 2} className="your-problem-moves">
          <Tray />
        </Prop>
      ))}
      {layers.map((l, i) => (
        <Prop key={`thing:${i}`} ref={parts.hold(`${name}:thing:${i}`)} z={51 + i * 2} className="your-problem-moves">
          {fresh && i === layers.length - 1 && (
            <g ref={parts.hold(`${name}:bare`)}>
              <Thing id={l.id} />
            </g>
          )}
          <g ref={parts.hold(`${name}:under:${i}`)}>
            <Thing id={l.id} loaded travelled={!fresh || i < layers.length - 1} />
          </g>
        </Prop>
      ))}
    </>
  );
});

/** Water stays level in a bowl that doesn't, and a door has its own idea of down. */
const special = new WeakMap<Element, { level: NodeListOf<Element>; door: NodeListOf<Element> }>();
function quirks(el: Element | null | undefined, deg: number): void {
  if (!el) return;
  let it = special.get(el);
  if (!it) special.set(el, (it = { level: el.querySelectorAll("[data-level]"), door: el.querySelectorAll("[data-door]") }));
  for (const water of it.level) put(water, "transform", `rotate(${(-Math.max(-24, Math.min(24, deg))).toFixed(1)}deg)`);
  for (const door of it.door) put(door, "transform", `scaleX(${(1 - Math.min(1.7, Math.max(0, (Math.abs(deg) - 3) / 9))).toFixed(3)})`);
}

/** Puts a drawing where it belongs, and as large as it is there. */
export function put3(el: Element | null | undefined, p: Put, opacity = 1): void {
  if (!el) return;
  put(el, "transform", at(p.x, p.y, turn(p.turn) + size(p.k / DRAWN)));
  put(el, "opacity", opacity.toFixed(3));
  show(el, opacity > 0);
}

interface Look {
  plan: Plan;
  layers: readonly Layer[];
  lean: number;
  /** How far the whole of it has slid. */
  dx: number;
  opacity: number;
  /** Seconds since the bump of the thing on top, and where that came from. Leave it out for one that has long been there. */
  bump?: { s: number; from: Put | null };
  /** It gave way so many seconds ago, or will if that is less than 0. `t`: the second of the show, if the heap is to be cleared away. */
  fall?: { it: Fall; s: number; t: number | null };
}

/** How large everything is while something lands. `s`: seconds since the bump. */
export function bumped(layers: readonly Layer[], s: number, plan: Plan): number {
  if (s >= TRAY_AFTER + 0.5) return scaleOf(layers, plan);
  return lerp(scaleOf(layers.slice(0, -1), plan), scaleOf(layers, plan), easeInOut(ramp(s, TRAY_AFTER - 0.05, TRAY_AFTER + 0.45)));
}

export function drawStack(parts: Parts, name: string, look: Look): void {
  const { plan, layers, lean, dx, opacity, bump, fall } = look;
  const n = layers.length;
  const thing = (i: number) => parts.at(`${name}:thing:${i}`);
  const tray = (i: number) => parts.at(`${name}:tray:${i}`);
  /** On the hook, and until the next tray lands on it, a thing is as tall as it likes to be. */
  const under = !bump || bump.s >= TRAY_AFTER;
  fade(parts.at(`${name}:bare`), under ? 0 : 1);
  if (n > 0) fade(parts.at(`${name}:under:${n - 1}`), under ? 1 : 0);

  if (fall && fall.s >= 0) {
    const { it, s, t } = fall;
    for (let i = 0; i < n; i++) {
      const clear = t === null ? { down: 0, behind: false } : clearAt(i, t);
      const p = thingFalls(it, i, s, plan);
      const y = p.y + clear.down;
      put(thing(i), "z-index", clear.behind ? "35" : s < it.hits[i] ? String(56 + i) : String(it.slots[i].up === 0 ? 66 : 56 + Math.round(it.slots[i].up / 12)));
      put3(thing(i), { ...p, y }, y > plan.h + 90 ? 0 : opacity);
      quirks(thing(i), p.turn);
    }
    for (let i = 0; i <= n; i++) {
      const p = trayFalls(it, i, s, plan);
      put(tray(i), "z-index", i === 0 ? "50" : String(67 + (i % 2)));
      put3(tray(i), { ...p, x: p.x + (i === 0 ? dx : 0) }, p.y > plan.h + 60 ? 0 : opacity);
    }
    return;
  }

  const landing = bump && n > 0;
  const k = landing ? bumped(layers, bump.s, plan) : scaleOf(layers, plan);
  const pose = poseOf(layers, lean);
  const soft = landing ? give(bump.s, weightOf(layers[n - 1])) : 1;
  const spot = (s: { x: number; y: number; turn: number }) => onStage({ ...s, y: s.y * soft }, k, plan, dx);
  layers.forEach((_, i) => {
    let p = spot(pose.things[i]);
    if (landing && i === n - 1 && bump.s < 0) p = bump.from ? dropAt(bump.from, p, bump.s + FALL_SECONDS) : p;
    put(thing(i), "z-index", String(51 + i * 2));
    put3(thing(i), p, landing && i === n - 1 && bump.s < 0 && !bump.from ? 0 : opacity);
    quirks(thing(i), p.turn);
  });
  pose.trays.forEach((s, i) => {
    const p = spot(s);
    const high = landing && i === n ? trayDrops(bump.s) : 0;
    put(tray(i), "z-index", String(50 + i * 2));
    put3(tray(i), { ...p, y: p.y - (high ?? 0) }, high === null ? 0 : opacity);
  });
}

/* ------------------------------------------------------------------ */
/* On the hook                                                         */
/* ------------------------------------------------------------------ */

/** From the foot of a thing up to where its ropes meet, in the units of a drawing. */
export const ropeOf = (id: string): number => reachOf(id)[2] + 24;

/** With two ropes and a plank. (0, 0) is the middle of its foot, as in a tower. */
export const Hanging = memo(function Hanging({ piece }: { piece: Piece }) {
  const [left, right] = reachOf(piece.id);
  const wide = Math.min(96, Math.max(34, (Math.min(left, right) + 20) * 0.8));
  const top = -ropeOf(piece.id);
  const ropes = `M${-wide} 4L0 ${top}L${wide} 4`;
  return (
    <>
      <path d={ropes} fill="none" stroke={INK} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      <path d={ropes} fill="none" stroke="#e8cf9a" strokeWidth="3.600" strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${-wide - 4} 0H${wide + 4}V9H${-wide - 4}z`} fill="#c9824a" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <Thing id={piece.id} />
    </>
  );
});
