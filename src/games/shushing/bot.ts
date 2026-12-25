/**
 * Plays from one player's own view. There are no computer players in this
 * game, because they can't be heard, so this only keeps the shared tests
 * honest. In the middle of a stretch it is deterministic for a given view:
 * what it does there is public, and there is nothing to choose but the moment.
 */

import { pickOne, type Rng } from "@/game/rng";
import type { PlayerId, TableInfo } from "@/hub/contract";
import { present } from "@/party/rules";
import { speaking } from "./engine";
import type { Move, View } from "./rules";
import { sleepAt } from "./sleep";

function dice(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export function botMove(view: View, me: PlayerId, rng: Rng, table: TableInfo): Move | null {
  if (view.phase === "ear") return { type: rng() < 0.5 ? "ear" : "thumbs" };

  if (view.phase === "blame") {
    if (view.vote) return null;
    const others = present(table.seats).filter((id) => id !== me);
    const loud = others.filter((id) => (view.outcome?.mystery.length ? !view.speakers.includes(id) : view.speakers.includes(id)));
    return others.length ? { type: "blame", who: pickOne(loud.length && rng() < 0.6 ? loud : others, rng) } : null;
  }

  if (view.phase !== "stretch" || !view.line) return null;
  const { line } = view;
  const t = view.base + (table.clock?.elapsed ?? 0);
  const luck = dice(`${me}:${line.text}`);
  const mine = view.bubbles.find((b) => b.id === me);

  // The phone on the table passes on what it hears.
  if (view.ear === me && !view.deaf && t - view.upTo > 1) {
    const spans = view.bubbles.map((b): [number, number] => [b.from, b.on ? t : b.to]).filter(([a, b]) => b > a);
    return { type: "heard", since: Math.max(0, t - 5), upTo: t, on: view.bubbles.some((b) => b.on), spans };
  }
  if (mine) {
    if (!mine.on) return null;
    // One in eight has said it, but only taps.
    const done = luck > 0.88 || t - mine.from >= speaking(line.text) * (0.8 + luck * 0.4);
    return { type: "pad", what: "line", from: mine.from, to: luck > 0.88 ? mine.from + 0.1 : t, on: !done };
  }
  if (t >= view.lastCall) return null;
  // Not my turn yet, or somebody else is talking. Something that does nothing, or the clock in the tests stands still.
  if (t < line.opens) return { type: "here" };
  if (view.bubbles.some((b) => b.on)) return null;
  // One in five loses their nerve when she stirs.
  if (sleepAt(view.sound, view.her, t) + speaking(line.text) * view.her.lift > 100 && luck < 0.6) return null;
  return { type: "pad", what: "line", from: t, to: t, on: true };
}
