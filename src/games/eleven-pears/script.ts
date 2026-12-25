/** What happens on the TV in each step, second by second. All times come from engine.ts. */

import { callTimes, courseTimes, ORDERS, planOf, showTimes } from "./engine";
import type { Moment } from "./moments";
import type { View } from "./rules";
import { INTRO } from "./words";

/** From the opening of the kitchen door until the new sign hangs on the slate. */
const HUNG = 0.72;

function courseMoments(view: View): Moment[] {
  const { lines, card } = courseTimes(view.n);
  const list: Moment[] = lines.map((at, i) => ({ at, name: `line:${i}`, say: INTRO[i] }));
  if (lines.length) {
    const [, all, bring] = lines;
    list.push(
      { at: all + 1.1, name: "show:3" },
      { at: all + 1.5, name: "show:2" },
      { at: all + 1.9, name: "show:1" },
      { at: all + 2.3, name: "shout" },
      { at: all + 3, name: "calm" },
      { at: bring + 0.5, name: "serve" },
      { at: bring + 1.4, name: "proud" },
      { at: bring + 1.7, name: "goat" },
    );
  }
  return [
    ...list,
    { at: card, name: "card", say: null },
    { at: card + 0.25, name: "hand" },
    { at: card + HUNG, name: "hung" },
    { at: card + 1.15, name: "back" },
    { at: card + 1.5, name: "shut" },
    { at: card + 1.75, name: "act" },
    // Something falls first. Then people jump.
    { at: card + 2.2, name: "heard" },
    { at: card + 3.7, name: "acted" },
  ];
}

function callMoments(view: View): Moment[] {
  const { drums, turns } = callTimes(view.n, view.helping, view.turns.length);
  return [
    ...(doubled(view) ? [{ at: 0.7, name: "chalk" }] : []),
    ...drums.map((at, i): Moment => ({ at, name: `drum:${i}` })),
    ...turns.flatMap(({ say, hush }, k): Moment[] => [
      { at: say, name: `say:${k}` },
      { at: hush, name: `hush:${k}` },
    ]),
  ];
}

/**
 * One mistake, in seconds after its lid: first everybody sees what is on the
 * plate, then somebody gasps, then it is said, then the wrong half is marked,
 * and then comes the look.
 */
export const AFTER = { gasp: 0.35, told: 0.55, mark: 0.8, stare: 1 } as const;

function showMoments(view: View): Moment[] {
  const show = view.show;
  if (!show) return [];
  const times = showTimes(show.beats);
  const list = show.beats.flatMap((b, i): Moment[] => {
    const at = times.at[i];
    const lid = times.lids[i];
    // The line that tells what happened comes when it has happened. Close up, the words are on the tablecloth.
    if (b.kind !== "wrong") return [{ at, name: `beat:${i}`, say: null }, { at: lid, name: `lid:${i}`, say: b.line }];
    return [
      { at, name: `beat:${i}`, say: null },
      { at: lid, name: `lid:${i}` },
      { at: lid + AFTER.gasp, name: `gasp:${i}` },
      { at: lid + AFTER.told, name: `told:${i}` },
      { at: lid + AFTER.mark, name: `mark:${i}` },
      { at: lid + AFTER.stare, name: `stare:${i}` },
    ];
  });
  if (times.note !== null) list.push({ at: times.note, name: "note" });
  list.push({ at: times.points, name: "points" });
  // The lights go down on the last order before they come up on the last picture.
  if (view.n >= ORDERS) list.push({ at: times.end - 0.65, name: "leave" });
  return list;
}

export function momentsOf(view: View): Moment[] {
  const list = view.phase === "course" ? courseMoments(view) : view.phase === "call" ? callMoments(view) : view.phase === "show" ? showMoments(view) : [];
  return list.sort((a, b) => a.at - b.at);
}

/** Somebody writes a bigger number on the slate, now that this order has begun: the last one. */
export const doubled = (view: Pick<View, "n" | "helping">): boolean => view.helping === 1 && view.n > 1 && planOf(view.n).course === planOf(view.n - 1).course && planOf(view.n).times > planOf(view.n - 1).times;

/** Pots, pans and singing. In a quiet house only the picture is loud. */
export const isLoud = (view: Pick<View, "mode" | "quiet">): boolean => !view.quiet && (view.mode === "shout" || view.mode === "opera");
