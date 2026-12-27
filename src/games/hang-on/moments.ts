/** The show, moment by moment. Pure, and the same for the TV and for phones alone. */

import type { PlayerId } from "@/hub/contract";
import type { Timeline } from "./engine";
import { FADE_HALF, type Moment } from "./scene";
import { FLIGHT } from "./stage";
import { armLine, leftLine, rideLine, type Tale } from "./told";

/** What has to be known about a picture to tell its story. The TV and the phones each have their own (stage.ts, pocket-stage.ts). */
export interface Plan {
  times: Timeline | null;
  riding: readonly PlayerId[];
  hits: Readonly<Record<PlayerId, number>>;
  lands: Readonly<Record<PlayerId, number>>;
  cuts: readonly number[];
}

/** Everything that happens in a ride, in order: what is heard, what is said and who pulls which face hangs on these. */
export function momentsOf(stage: Plan, tale: Tale, calm: boolean): Moment[] {
  const { times } = stage;
  if (!times) return [];
  const { result, holds, name } = tale;
  const { go, cut } = times;
  const last = times.arms.at(-1) ?? 0.7;
  const list: Moment[] = [];
  const add = (at: number, what: string, say?: string | null) => list.push({ at, name: what, say });

  result.order.forEach((id, i) => {
    add(times.arms[i], `arm:${i}`);
    // A line for every arm, as long as there is time to read it.
    add(times.arms[i] + 0.24, `slap:${i}`, result.order.length <= 6 ? armLine(id, holds[id], name) : undefined);
    add(times.arms[i] + 0.7, `calm:${i}`);
  });
  add(times.hush, "hush");
  // Everybody is delighted. So far.
  add(last + 0.3, "pleased");
  add(last + 0.5, "look");
  add(last + 1, "front");
  add(last + 1.1, "rev");
  add(go, "go", null);
  add(go + 0.6, "faces");
  if (!stage.riding.length) {
    add(go + 1.6, "trombone");
    if (result.left.length) add(go + 1.8, "glance");
    add(times.news, "news", leftLine(tale));
    add(go + 2.6, "flat");
    add(go + 2.8, "hello");
    add(times.points, "points", rideLine(tale));
  } else if (cut !== null) {
    if (result.left.length) {
      add(times.news, "news", leftLine(tale));
      add(times.news, "flat");
    }
    add(times.wave!, "wave");
    const hits = Object.entries(stage.hits);
    const lands = Object.entries(stage.lands);
    // Whatever is on the water ahead gets its moment first. Then the line about it.
    const done = Math.max(...[...hits, ...lands].map(([, at]) => at));
    const over = times.sign === null ? null : hits.length ? done + 0.4 : lands.length ? done + 0.15 : times.sign + 1.6;
    add(cut, "cut", over === null ? rideLine(tale) : tale.sign === "bridge" ? "Low bridge." : null);
    if (times.sign !== null) add(times.sign + 0.3, "enter");
    if (calm) for (const [id] of hits) add(stage.cuts.at(-1)!, `hit:${id}`);
    else {
      for (const [id, at] of hits) add(at, `hit:${id}`);
      for (const [id, at] of hits) add(at + 0.55, `fell:${id}`);
      for (const [id, at] of lands) add(at - FLIGHT, `up:${id}`);
      for (const [id, at] of lands) add(at, `down:${id}`);
    }
    if (over !== null) add(calm ? stage.cuts.at(-1)! : over, "over", rideLine(tale));
    if (times.whip !== null) add(times.whip, "whip");
    add(times.points, "points");
  }
  if (calm) stage.cuts.forEach((at, i) => add(at - FADE_HALF, `fade:${i}`));
  return list.sort((a, b) => a.at - b.at);
}
