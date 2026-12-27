"use client";

/**
 * The show, without a stage: what happens when, and what everybody does at
 * that moment. The TV and the phones in a room without one play by the same
 * list; only where people stand is up to each of them.
 */

import type { ReactNode } from "react";
import type { Mood } from "@/components/cast/Character";
import type { PlayerId, TableView } from "@/hub/contract";
import { aloneSeconds, coastSeconds, showTimes } from "./engine";
import { Wreath, type Arms, type Seat } from "./figure";
import { LID_LANDS } from "./lid";
import type { View } from "./rules";
import { Lid, THINGS, type Look } from "./things";
import { Appear, type Light } from "./world";

/** After each pop: when the smoke is thickest, and when it has gone. */
const SOOT = 0.26;
const CLEAR = 1.3;
/** After the last one: when their light is warm again, and when the first thing falls to pieces. Then nothing moves until everybody laughs. */
const WARM = 1;
export const GAG = 1.1;
/** The counter needs this long to jerk back onto the answer. */
export const JERK = 0.32;

export type Moment = readonly [name: string, at: number];

/** What happens in this phase, and when. Sounds, faces and points hang on these. */
export function momentsOf(view: View, table: TableView): Moment[] {
  const { phase, result, climb } = view;
  if (phase === "ready" && view.go && table.clock) {
    const end = table.clock.total / 1000;
    return [["tap:0", end - 1.6], ["tap:1", end - 1.1], ["tap:2", end - 0.6]];
  }
  if (phase === "coast" && climb) return [["stop", coastSeconds(view.from, climb.bangAt)]];
  if (phase !== "result" || !result) return [];
  const show = showTimes(result, !!result.note, table.pocket);
  const { rows } = result;
  const list: Moment[] = [["land", show.truth + JERK], ["line", show.line], ...rows.map((_, i): Moment => [`row:${i}`, show.rows[i]])];
  show.pops.forEach((at, i) => list.push([`pop:${i}`, at], [`soot:${i}`, at + SOOT], [`clear:${i}`, at + CLEAR]));
  const last = show.pops.at(-1);
  if (last !== undefined) list.push(["warm", last + WARM], ["gag", last + GAG], ["lid", last + GAG + LID_LANDS], ["laugh", show.laugh]);
  if (rows.some((r) => r.solo)) list.push(["solo", show.solo]);
  if (rows.some((r) => r.best)) list.push(["best", show.best]);
  if (rows.some((r) => r.right)) list.push(["guess", show.guess]);
  if (result.note) list.push(["note", show.note]);
  return list.sort((a, b) => a[1] - b[1]);
}

/** The state of somebody's place on the stage. */
export interface Part {
  lamp: Light;
  /** Above the gloom. Everybody else is in it. */
  lit: boolean;
  look: Look;
  mood: Mood;
  arms: Arms;
  /** Turned to the left. */
  left: boolean;
  soot: boolean;
  hat: ReactNode;
  move?: "breathe" | "nod" | "bounce";
}

/** Where somebody is, as far as it matters for which way they look. */
type Standing = Readonly<Record<PlayerId, { x: number; bare?: boolean }>>;

/** Whoever blew a fuse, from left to right: that is how they go. */
export function blownIn(view: View, spots: Standing): PlayerId[] {
  return (view.result?.rows ?? [])
    .filter((r) => r.bang)
    .map((r) => r.id)
    .sort((a, b) => (spots[a]?.x ?? 0) - (spots[b]?.x ?? 0));
}

export interface Cue {
  view: View;
  spots: Standing;
  /** The middle of the stage. */
  middle: number;
  winners: readonly PlayerId[];
  blown: readonly PlayerId[];
  /** Whether a moment of momentsOf() has come. */
  past: (name: string) => boolean;
  /** Who has only just let go, or has just been heard. */
  fresh: readonly PlayerId[];
  calm: boolean;
}

export interface Direction {
  /** Whoever hummed alone and got away with it. */
  hero: PlayerId | null;
  /** How far was it? Nobody makes a face before that is known. */
  waiting: boolean;
  /** How dark it is around the lamps. */
  gloom: number;
  partOf: (id: PlayerId) => Part;
}

export function direct({ view, spots, middle, winners, blown, past, fresh, calm }: Cue): Direction {
  const { phase, voices, holding, on, alone, result } = view;
  const over = phase === "over";
  const moving = phase === "climb" || phase === "coast";
  const rows = result?.rows ?? [];
  const hero = phase === "coast" ? (alone?.until && aloneSeconds(alone.since, alone.until) ? alone.id : null) : (rows.find((r) => r.solo)?.id ?? null);
  /** After a solo the room holds its breath for a second longer, with one lamp on. */
  const waiting = phase === "coast" || (phase === "result" && !blown.length && !past(hero ? "row:0" : "land"));
  const cheering = past("solo");
  const focus = over ? null : alone ? [alone.id] : phase === "climb" ? holding : phase === "result" ? (hero ? [hero] : blown) : null;
  const focusX = focus?.length ? focus.reduce((sum, id) => sum + (spots[id]?.x ?? middle), 0) / focus.length : null;
  const partOf = (id: PlayerId): Part => {
    const x = spots[id].x;
    const row = rows.find((r) => r.id === id);
    const nth = blown.indexOf(id);
    const lost = nth >= 0 && (over || past(`soot:${nth}`));
    const look: Look = { on: false, broken: lost, gag: false, free: false };
    const at: Seat["legs"] = THINGS[voices[id]?.voice ?? "fridge"].seat.legs;
    const part: Part = { lamp: "off", lit: false, look, mood: "asleep", arms: THINGS[voices[id]?.voice ?? "fridge"].arms, left: false, soot: lost, hat: null, move: at === "hidden" ? undefined : "breathe" };
    const bright = { lamp: "on", lit: true } as const;
    const turned = focusX !== null && focusX < x - 1;
    if (phase === "check") {
      if (!view.checked.includes(id) && !view.go) return { ...part, mood: "idle" };
      return { ...part, ...bright, look: { ...look, on: true }, mood: "happy" };
    }
    if (phase === "ready") {
      if (!holding.includes(id)) return { ...part, move: "nod" };
      return { ...part, ...bright, look: { ...look, on: true }, mood: view.go ? "think" : "idle" };
    }
    if (phase === "climb") {
      if (holding.includes(id)) return { ...part, ...bright, look: { ...look, on: true }, mood: alone ? "shock" : "think", move: undefined };
      if (!on.includes(id)) return { ...part, move: "nod" };
      return { ...part, mood: fresh.includes(id) ? "happy" : "sly", left: turned, move: alone ? undefined : part.move };
    }
    const played = moving ? on.includes(id) : !!row && row.n !== null;
    if (waiting) {
      if (id === hero) return { ...part, ...bright, mood: "shock", move: undefined };
      return played ? { ...part, mood: "think", left: x > middle + 32 } : { ...part, move: "nod" };
    }
    if (over) {
      if (winners.includes(id)) return { ...part, ...bright, look: { on: true, broken: false, gag: false, free: true }, soot: false, mood: "win", arms: "up", hat: <Wreath />, move: "bounce" };
      if (!winners.length) return { ...part, move: "nod" };
      return { ...part, look: { ...look, broken: lost && !spots[id].bare, free: true }, mood: lost ? "deadpan" : "happy", arms: "clap", left: x > middle };
    }
    // The result.
    const popped = past("pop:0");
    if (nth >= 0) {
      // Up at the number, and only then does it dawn on them. Two or more were still thinking when it stopped.
      if (!past(`pop:${nth}`)) return { ...part, ...bright, look: { ...look, on: true }, mood: !popped && (blown.length > 1 || past("land")) ? "think" : "shock", move: undefined };
      const mine = nth === 0 && past("gag");
      const lid = nth === 0 && voices[id].voice === "kettle";
      const back = <Lid y={6} />;
      return { ...part, lamp: past("warm") ? "on" : "blown", lit: true, look: { on: false, broken: lost || lid, gag: mine, free: false }, mood: lost ? "deadpan" : "shock", hat: !lid || !past(calm ? "gag" : "lid") ? null : calm ? <Appear>{back}</Appear> : back };
    }
    const jumps = popped && !past("laugh");
    const best = !!row?.best && past("best");
    const cheers = best || (cheering && id === hero);
    const called = !!row?.right && past("guess");
    // For whoever dared. Until there is something to read.
    const claps = cheering && played && !past("note");
    const waits = blown.length > 0 && !popped;
    return {
      ...part,
      ...(played && (past("laugh") || !blown.length) ? bright : null),
      look: { ...look, free: cheers || called || claps },
      mood: cheers ? "win" : called ? "point" : jumps ? "shock" : !played ? "asleep" : waits ? "sly" : "happy",
      arms: cheers ? "up" : called ? "point" : claps ? "clap" : part.arms,
      left: turned && !cheers,
      hat: best ? <Wreath bow={row!.n === result!.truth} /> : null,
      move: cheers ? "bounce" : played ? part.move : "nod",
    };
  };
  const gloom = phase === "check" ? 0.3 : phase === "climb" ? (alone ? 0.7 : 0.56) : waiting ? (hero ? 0.56 : 0.2) : phase === "result" ? (blown.length && !past("laugh") ? 0.56 : 0.4) : over ? 0.18 : 0.56;
  return { hero, waiting, gloom, partOf };
}
