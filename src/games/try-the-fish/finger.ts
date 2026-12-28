"use client";

/**
 * The guest's finger. The rows of a menu are no buttons: the finger points,
 * slides, stays, thinks better of it, and only what rests long enough on one
 * dish orders it. Everything it does is written down here, on this phone, and
 * leaves it in one piece together with the order.
 *
 * It lives next to the menu and not in it, because at the end of the time the
 * menu is gone before the last order has been sent.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SendResult, TableView } from "@/hub/contract";
import { buzz } from "@/hub/kit";
import { useFrames } from "@/party";
import { LOOKS, looksOf, stay, walk, type Dish, type Stay } from "./engine";
import type { Move, View } from "./rules";
import { put } from "./scene";
import { filled } from "./stage";

/** This long before the end a phone hands in what it has, in seconds. */
const LAST_CALL = 0.3;
/** Two pictures that are further apart than this were a phone catching its breath and not a finger, in ms. */
const GASP = 400;
/** A path may have 500 stays. Nobody ever gets there, but if they do they still want dinner. */
const MANY = 400;

export interface Finger {
  /** The dish under it. */
  on: Dish | null;
  /** How many dishes it has been on, this one included. */
  looks: number;
  /** Where on a row it was last, from 0 on the left to 1. */
  marks: Partial<Record<Dish, number>>;
  /** Ordered, though the server may not have said so yet. */
  sent: boolean;
  /** For the rows, from the top, and for the light that runs through them. */
  row: (dish: number, el: HTMLElement | null) => void;
  fill: (dish: number, el: HTMLElement | null) => void;
  /** For the page they are on. Undo in the clean-up. */
  hold: (page: HTMLElement | null) => (() => void) | undefined;
}

interface Memory {
  path: Stay[];
  now: { dish: Dish; ms: number; came: boolean } | null;
  /** When `now` was last brought up to date. */
  at: number;
  /** The number of the finger that counts: the last one that came down on a dish. A hand that lies on the phone as well doesn't. */
  finger: number | "mouse" | null;
  x: number;
  busy: boolean;
  /** The deadline of a last call that was turned away, because somebody had added time. */
  refused: number | null;
}

const fresh = (): Memory => ({ path: [], now: null, at: 0, finger: null, x: 0.5, busy: false, refused: null });
const whole = (m: Memory): Stay[] => (m.now ? [...m.path, stay(m.now.dish, Math.round(m.now.ms), false)] : m.path);

export function useFinger(view: View, table: TableView, send: (move: Move) => Promise<SendResult>): Finger {
  const { phase, meal, mine } = view;
  const { paused, clock } = table;
  const choosing = mine?.job === "guest" && mine.order === null;
  const open = phase === "sell" && choosing;
  const memory = useRef<Memory>(fresh());
  const rows = useRef<(HTMLElement | null)[]>([]);
  const fills = useRef<(HTMLElement | null)[]>([]);
  const blank = { meal, on: null as Dish | null, looks: 0, marks: {} as Finger["marks"], sent: false };
  const [shown, setShown] = useState(blank);
  if (shown.meal !== meal) setShown(blank);
  const state = useRef({ open, paused, meal });
  useEffect(() => {
    if (state.current.meal !== meal) memory.current = fresh();
    state.current = { open, paused, meal };
  });

  /** Time goes by under the finger, but not during a pause. */
  const tick = useCallback(() => {
    const m = memory.current;
    const t = performance.now();
    if (m.now && !state.current.paused) m.now.ms += Math.min(GASP, t - m.at);
    m.at = t;
  }, []);

  /** The finger is on another dish now, or on none. */
  const go = useCallback(
    (dish: Dish | null) => {
      const m = memory.current;
      const was = m.now?.dish ?? null;
      if (dish === was) return;
      tick();
      if (m.now) {
        m.path.push(stay(m.now.dish, Math.round(m.now.ms), m.now.came && dish !== null));
        if (m.path.length > MANY) m.path = walk(m.path);
      }
      m.now = dish === null ? null : { dish, ms: 0, came: was !== null };
      const x = m.x;
      setShown((s) => ({ ...s, on: dish, looks: looksOf(whole(m)), marks: { ...s.marks, ...(was === null ? {} : { [was]: x }), ...(dish === null ? {} : { [dish]: x }) } }));
    },
    [tick],
  );

  const order = useCallback(
    async (late: boolean) => {
      const m = memory.current;
      const path = whole(m);
      if (m.busy || !path.length) return;
      m.busy = true;
      if (!late) {
        m.path = path;
        m.now = null;
        m.finger = null;
        setShown((s) => ({ ...s, sent: true }));
        buzz(40);
      }
      const res = await send(late ? { type: "order", path, late: true } : { type: "order", path });
      if (res.ok || memory.current !== m) return;
      // Turned away, or it never got there. The menu is open again, and the finger has to come down anew.
      m.busy = false;
      setShown((s) => ({ ...s, on: null, sent: false }));
    },
    [send],
  );

  useFrames(
    table,
    (t) => {
      const m = memory.current;
      tick();
      const looks = m.now ? looksOf(whole(m)) : 0;
      const k = m.now && looks >= LOOKS ? filled(m.now.ms / 1000) : 0;
      for (const dish of [0, 1, 2] as const) {
        const light = m.now?.dish === dish ? k : m.busy && m.path.at(-1)?.[0] === dish ? 1 : 0;
        // Its front is ragged, so at nothing it has to start a little further back.
        put(fills.current[dish], "transform", light ? `translateX(${((light * 1.06 - 1.06) * 100).toFixed(2)}%)` : "translateX(-107%)");
      }
      if (paused || m.busy) return;
      if (k >= 1) void order(false);
      else if (clock && clock.total / 1000 - t < LAST_CALL && m.refused !== clock.deadline) {
        m.refused = clock.deadline;
        void order(true);
      }
    },
    open,
  );

  // Time is up. What the finger is on now is what they get.
  const late = phase === "lock" && choosing;
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(() => void order(true));
    return () => clearTimeout(timer);
  }, [late, order]);

  // It isn't a page to scroll, and an iPhone shows a magnifying glass over a finger that stays put, unless the touch is taken away from it.
  const hold = useCallback(
    (page: HTMLElement | null) => {
      if (!page) return;
      const find = (x: number, y: number): Dish | null => {
        const i = rows.current.findIndex((row) => {
          const box = row?.getBoundingClientRect();
          return box && y >= box.top && y < box.bottom;
        });
        const box = page.getBoundingClientRect();
        memory.current.x = Math.min(0.9, Math.max(0.1, (x - box.left) / (box.width || 1)));
        return i < 0 ? null : (i as Dish);
      };
      const down = (finger: number | "mouse", x: number, y: number) => {
        const m = memory.current;
        if (!state.current.open || state.current.paused || m.busy) return;
        const dish = find(x, y);
        if (dish === null) return;
        // Another finger takes over: the first one has left its dish.
        if (m.finger !== null) go(null);
        m.finger = finger;
        go(dish);
      };
      const move = (finger: number | "mouse", x: number, y: number) => {
        if (memory.current.finger === finger && state.current.open && !state.current.paused) go(find(x, y));
      };
      const up = (finger: number | "mouse") => {
        if (memory.current.finger !== finger) return;
        memory.current.finger = null;
        go(null);
      };
      const touches = (what: (finger: number, x: number, y: number) => void) => (e: TouchEvent) => {
        if (e.cancelable) e.preventDefault();
        for (const t of Array.from(e.changedTouches)) what(t.identifier, t.clientX, t.clientY);
      };
      const mouse = (what: (finger: "mouse", x: number, y: number) => void) => (e: PointerEvent) => {
        if (e.pointerType !== "touch") what("mouse", e.clientX, e.clientY);
      };
      const list: [string, (e: never) => void][] = [
        ["touchstart", touches(down)],
        ["touchmove", touches(move)],
        ["touchend", touches(up)],
        ["touchcancel", touches(up)],
        ["pointerdown", mouse(down)],
        ["pointermove", mouse(move)],
        ["pointerup", mouse(up)],
        ["pointerleave", mouse(up)],
      ];
      for (const [name, f] of list) page.addEventListener(name, f as EventListener, { passive: false });
      return () => {
        for (const [name, f] of list) page.removeEventListener(name, f as EventListener);
        up(memory.current.finger ?? "mouse");
      };
    },
    [go],
  );

  // A call, the lock button, another app: the finger has gone, whatever the phone says.
  useEffect(() => {
    const gone = () => {
      if (!document.hidden) return;
      memory.current.finger = null;
      go(null);
    };
    document.addEventListener("visibilitychange", gone);
    return () => document.removeEventListener("visibilitychange", gone);
  }, [go]);

  const row = useCallback((dish: number, el: HTMLElement | null) => void (rows.current[dish] = el), []);
  const fill = useCallback((dish: number, el: HTMLElement | null) => void (fills.current[dish] = el), []);
  return useMemo(() => ({ on: open || shown.sent ? shown.on : null, looks: shown.looks, marks: shown.marks, sent: shown.sent, row, fill, hold }), [open, shown, row, fill, hold]);
}
