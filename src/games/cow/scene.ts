"use client";

/** What the TV's screens share: where the camera is, what has happened in the show, and a cheap way to move things. */

import type { TableView } from "@/hub/contract";
import { easeInOut, lerp, ramp, useBeats } from "@/party";
import type { View } from "./rules";
import { gaze, OVER, PAN, SEAM, turnTo } from "./stage";

/* ------------------------------------------------------------------ */
/* The camera                                                          */
/* ------------------------------------------------------------------ */

/** How long it takes to get from where one step left it to where the next one wants it. */
const WALK = 0.9;
/** Calm mode doesn't pan: a veil goes up this fast, and down again on the other side. */
const VEIL = 0.26;

export interface Eye {
  /** 1 is the near bank, 0 the whole bridge, less than 0 the far bank. */
  pan: number;
  /** The rock in the foreground: 1 is up, 0 is out of the picture. */
  ledge: number;
  /** 0 to 1. Between two crossings, and in calm mode whenever the camera would move. */
  veil: number;
  /** The last crossing ended on the far bank, so everybody has to come back from there. */
  far: boolean;
}

const eye = { pan: 1, ledge: 1, veil: 0, far: false, key: "", frame: -1, since: 0, cut: -Infinity, from: { pan: 1, ledge: 1 } };

/**
 * Where to look right now. The painted gorge and the people in it are drawn by
 * two components that don't know each other, so both ask here, and the first
 * one to ask in a frame decides for both. A step that ends early (the host
 * pressed Skip) is no reason to jump: the camera walks over. Only the end of a
 * show is a cut. The bridge is whole again after it and everybody stands
 * somewhere else, so that happens behind a veil.
 */
export function look(view: View, table: Pick<TableView, "calm" | "step">, t: number): Eye {
  const frame = Number(document.timeline.currentTime ?? performance.now()) / 1000;
  if (frame === eye.frame) return eye;
  const fresh = eye.frame < 0 || frame - eye.frame > 1.5;
  const key = view.phase === "lock" ? eye.key : table.step;
  if (fresh || key !== eye.key) {
    const cut = !fresh && eye.key.startsWith("show");
    eye.far = cut && eye.pan < 0;
    eye.cut = cut ? frame : -Infinity;
    eye.from = { pan: eye.pan, ledge: eye.ledge };
    eye.since = fresh || cut ? -Infinity : frame;
    eye.key = key;
  }
  eye.frame = frame;
  const { show } = view;
  const to = gaze(view, t, table.calm);
  const since = frame - eye.since;
  eye.veil = Math.max(0, 1 - (frame - eye.cut) / SEAM, view.phase === "show" && show ? ramp(t, show.times.end - SEAM, show.times.end) : 0);
  if (table.calm) {
    const moved = eye.from.pan !== to.pan || eye.from.ledge !== to.ledge;
    const late = moved && since < VEIL;
    eye.pan = late ? eye.from.pan : to.pan;
    eye.ledge = late ? eye.from.ledge : to.ledge;
    // The one jump within a show: back to the near bank, or everybody to the far one.
    const back = view.phase === "show" && show?.trip.walk.length ? Math.abs(t - (show.trip.snapped ? turnTo(show) : show.times.verdict + OVER)) : Infinity;
    eye.veil = Math.max(eye.veil, moved || since < VEIL * 2 ? 1 - Math.abs(since - VEIL) / VEIL : 0, 1 - back / VEIL);
    return eye;
  }
  const k = easeInOut(ramp(since, 0, WALK));
  eye.pan = lerp(eye.from.pan, to.pan, k);
  eye.ledge = lerp(eye.from.ledge, to.ledge, k);
  return eye;
}

/** How far a layer is pushed to the right. `near` 1 is the bridge, 0 the sky. */
export const push = (e: Eye, near: number): number => e.pan * PAN * near;

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

export interface Moment {
  at: number;
  /** "hush", "on:2". */
  name: string;
  /** From now on this is the line on the TV. */
  say?: string;
}

/** Runs through a show's moments. `past(name)` says whether one has been, and `onMoment` hears of each as it comes. */
export function useMoments(table: TableView, moments: readonly Moment[], key: string, onMoment: (name: string) => void): { past: (name: string) => boolean; line: string | null } {
  const n = useBeats(
    table,
    moments.map((m) => m.at),
    (i) => onMoment(moments[i].name),
    key,
  );
  const been = moments.slice(0, n);
  return { past: (name) => been.some((m) => m.name === name), line: been.findLast((m) => m.say !== undefined)?.say ?? null };
}

/* ------------------------------------------------------------------ */
/* Moving things                                                       */
/* ------------------------------------------------------------------ */

const written = new WeakMap<Element, Record<string, string>>();

/** Sets a style (or a data attribute) of something on the page, but only when it differs from last time. */
export function put(el: HTMLElement | SVGElement | null | undefined, what: "transform" | "display" | "opacity" | "data-walk", value: string): void {
  if (!el) return;
  let last = written.get(el);
  if (!last) written.set(el, (last = {}));
  if (last[what] === value) return;
  last[what] = value;
  if (what === "data-walk") el.setAttribute(what, value);
  else el.style.setProperty(what, value);
}

/** In the picture or not. In calm mode things don't pop up or vanish, they fade (cow.css). */
export function appear(el: HTMLElement | null | undefined, here: boolean, calm: boolean): void {
  put(el, "display", here || calm ? "block" : "none");
  if (calm) put(el, "opacity", here ? "1" : "0");
}

/** Scene units as a CSS move. */
export const move = (x: number, y: number, extra = ""): string => `translate(${(x / 16).toFixed(3)}rem,${(y / 16).toFixed(3)}rem)${extra}`;
