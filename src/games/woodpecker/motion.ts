"use client";

/**
 * Stagehands. Every thing on the stump that walks, drops or is carried has a
 * name (`data-m="who:p1"`) and a goal, and gets there like something that has
 * weight. Nobody animates from A to B: a screen that is opened in the middle
 * simply finds everything where it belongs.
 */

import { useLayoutEffect, useRef, type RefObject } from "react";
import type { TableView } from "@/hub/contract";
import { SCENE, useFrames } from "@/party";

export interface Goal {
  x: number;
  y: number;
  /** Size, from 0. */
  k?: number;
  /** Degrees. */
  turn?: number;
  /** How solid it is. */
  o?: number;
  /** How keen: 5 strolls, 9 walks, 16 snaps. */
  pull?: number;
  /** 1 stops dead, less than that goes too far and comes back. */
  damp?: number;
  /** It has feet. */
  walks?: boolean;
  /** It nods, once, when this becomes true. */
  nods?: boolean;
  /** Once it has got there it is out of sight, all at once: a thing made of wood doesn't fade. */
  gone?: boolean;
  /** Where it comes from if it turns up later than the rest. */
  enter?: { x?: number; y?: number; o?: number; k?: number };
  /** Better still: it comes out of this one, if that is hanging still, at the size it has there. */
  outOf?: string;
}

export interface Body {
  x: number;
  y: number;
  k: number;
  turn: number;
  o: number;
  vx: number;
  vy: number;
  vk: number;
  vt: number;
  /** How far it has walked, for its feet. */
  walked: number;
  /** How long ago it nodded, in seconds. */
  nodded: number;
}

/** What a scene adds to a body for this one frame: a hop, a lean, a squash. */
export interface Nudge {
  dx?: number;
  dy?: number;
  turn?: number;
  sx?: number;
  sy?: number;
}

const unit = (n: number) => `${(n / 16).toFixed(3)}rem`;
/** The springs are worked out in steps of this many seconds, however rarely the picture is drawn. An old laptop drops frames, but nobody walks in slow motion. */
const STEP = 0.017;
/** How long a nod takes. */
const NOD = 0.42;

/** Where something hangs right now, in scene units, and how much of `wide` it fills. */
function measure(what: Element, stage: Element, wide: number): { x: number; y: number; k: number } | null {
  const room = stage.getBoundingClientRect();
  const box = what.getBoundingClientRect();
  if (!room.width || !wide) return null;
  const u = SCENE.w / room.width;
  return { x: (box.left + box.width / 2 - room.left) * u, y: (box.top + box.height / 2 - room.top) * u, k: Math.min(1, Math.max(0.4, box.width / wide)) };
}

export function useStagehands(
  table: Pick<TableView, "clock" | "serverNow" | "paused" | "calm">,
  goals: Readonly<Record<string, Goal | null>>,
  nudge: (name: string, t: number, body: Body) => Nudge | null,
  frame: (t: number, el: (name: string) => HTMLElement | undefined) => void,
): RefObject<HTMLDivElement | null> {
  const root = useRef<HTMLDivElement>(null);
  const store = useRef({ bodies: new Map<string, Body>(), els: new Map<string, HTMLElement>(), goals, last: 0, opened: false });
  const { calm } = table;

  useLayoutEffect(() => {
    const s = store.current;
    s.goals = goals;
    s.els.clear();
    root.current?.querySelectorAll<HTMLElement>("[data-m]").forEach((el) => s.els.set(el.dataset.m!, el));
    for (const name of s.bodies.keys()) if (!s.els.has(name)) s.bodies.delete(name);
  });

  useFrames(table, (t) => {
    const s = store.current;
    const now = performance.now();
    const passed = Math.min(0.25, Math.max(0, (now - s.last) / 1000));
    s.last = now;
    for (const [name, goal] of Object.entries(s.goals)) {
      const el = s.els.get(name);
      if (!el || !goal) continue;
      const k = goal.k ?? 1;
      const turn = goal.turn ?? 0;
      const o = goal.o ?? 1;
      let b = s.bodies.get(name);
      if (!b) {
        const old = goal.outOf && s.opened && !calm ? s.els.get(goal.outOf) : undefined;
        const hangs = old && Math.abs(s.bodies.get(goal.outOf!)?.y ?? 999) < 60;
        const from: Goal["enter"] = !s.opened || calm ? undefined : ((hangs && root.current && measure(old, root.current, el.firstElementChild?.getBoundingClientRect().width ?? 0)) || goal.enter);
        b = { x: from?.x ?? goal.x, y: from?.y ?? goal.y, k: from?.k ?? k, turn, o: from?.o ?? o, vx: 0, vy: 0, vk: 0, vt: 0, walked: 0, nodded: goal.nods ? 9 : 0 };
        s.bodies.set(name, b);
      } else if (calm) {
        // Nothing travels: it goes out here and comes up there.
        if (Math.hypot(goal.x - b.x, goal.y - b.y) > 3 || Math.abs(k - b.k) > 0.05) el.animate([{ opacity: 0 }, { opacity: o }], { duration: 420, easing: "ease-out" });
        Object.assign(b, { x: goal.x, y: goal.y, k, turn });
        b.o = o;
      } else {
        const pull = goal.pull ?? 8;
        const drag = 2 * pull * (goal.damp ?? 0.95);
        for (let left = passed; left > 0; left -= STEP) {
          const dt = Math.min(STEP, left);
          b.vx += ((goal.x - b.x) * pull * pull - b.vx * drag) * dt;
          b.vy += ((goal.y - b.y) * pull * pull - b.vy * drag) * dt;
          b.vk += ((k - b.k) * pull * pull - b.vk * drag) * dt;
          b.vt += ((turn - b.turn) * pull * pull - b.vt * drag) * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.k += b.vk * dt;
          b.turn += b.vt * dt;
          b.o += (o - b.o) * Math.min(1, dt * 9);
          b.walked += Math.hypot(b.vx, b.vy) * dt;
        }
      }
      b.nodded = goal.nods ? b.nodded + passed : 0;
      const nod = goal.nods && !calm && b.nodded < NOD ? Math.sin((b.nodded / NOD) * Math.PI) : 0;
      const n = nudge(name, t, b);
      const step = goal.walks && !calm ? Math.min(1, Math.hypot(b.vx, b.vy) / 140) : 0;
      const swing = Math.sin(b.walked / 26) * step;
      const y = b.y + (n?.dy ?? 0) - Math.abs(swing) * 13 * b.k;
      el.style.transform = `translate(${unit(b.x + (n?.dx ?? 0))}, ${unit(y)}) rotate(${(b.turn + (n?.turn ?? 0) + swing * 5).toFixed(2)}deg) scale(${(b.k * (n?.sx ?? 1) * (1 + nod * 0.05)).toFixed(4)}, ${(b.k * (n?.sy ?? 1) * (1 - nod * 0.08)).toFixed(4)})`;
      el.style.opacity = b.o > 0.995 ? "1" : b.o.toFixed(3);
      const away = b.o < 0.01 || b.k < 0.02 || (goal.gone && Math.hypot(goal.x - b.x, goal.y - b.y) < 14);
      el.style.visibility = away ? "hidden" : "visible";
    }
    s.opened = true;
    frame(t, (name) => s.els.get(name));
  });
  return root;
}
