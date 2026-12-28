/**
 * The sentences that are put together: at which table somebody is, what a
 * finger gave away, and the bill at the end. Every one of them has to be true
 * however people order: tests/games/try-the-fish.test.ts goes through all of
 * them. Pure and without the menu, so a screen may import it.
 */

import type { PlayerId } from "@/hub/contract";
import { LOOKS, type Fate, type Trail, type Where } from "./engine";

/** Never he or she: we don't ask. */
type Name = (id: PlayerId) => string;

const list = (all: readonly string[]): string => (all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`);

const WHERE: Readonly<Record<Where, string>> = {
  left: " on your left",
  right: " on your right",
  left2: ", two to your left",
  right2: ", two to your right",
  far: "",
};

/** Who I have to do with this time, for the waiter: "Bo on your left and Cy on your right", and for a guest: "Ana on your left". */
export function mates(ids: readonly PlayerId[], where: Readonly<Record<PlayerId, Where>>, name: Name): string {
  return list(ids.map((id) => `${name(id)}${WHERE[where[id]]}`));
}

/**
 * For the waiter whose guest isn't within reach, or null. True at a straight
 * bar and round a table. `again`: they sat together at the last meal, so one of
 * them has walked already and is standing there.
 */
export function walkLine(ids: readonly PlayerId[], where: Readonly<Record<PlayerId, Where>>, name: Name, again = false): string | null {
  const far = again ? [] : ids.filter((id) => where[id] === "far");
  return far.length ? `If ${list(far.map(name))} ${far.length > 1 ? "aren't" : "isn't"} right beside you, get up. Waiters walk.` : null;
}

/**
 * The one line at the bottom of the guest's menu. It is all the teaching there
 * is, so it always says the next thing to do. `looks`: how many dishes the
 * finger has been on, the one under it now included. `down`: it is on one now.
 */
export function hintLine(looks: number, down: boolean): string {
  if (!looks) return "Ask first. Then point.";
  if (looks < LOOKS) return "Now point at another one.";
  return down ? "Ordering. Lift to stop." : "Hold one to order it.";
}

/** What it is called on the plate and on the menu. */
export const FATE: Readonly<Record<Fate, string>> = { old: "The old fish", best: "The chef's best", fine: "Just dinner" };

/** How it came to be on the plate. */
export type How =
  /** Held for as long as it takes. */
  | "ordered"
  /** Time was up, and this is what the finger was on last. */
  | "late"
  /** Nothing was touched, so the kitchen chose. The kitchen has fish. */
  | "kitchen";

/** Where the finger had been: the third line of a reveal. `who` is "You" on that guest's own phone. */
export function fingerLine(who: string, how: How, fate: Fate, trail: Trail): string {
  const you = who === "You";
  if (how === "kitchen") return `${who} ordered nothing. The kitchen has fish.`;
  if (how === "late") return `Time was up. ${you ? "You get what your" : `${who} gets what the`} finger was on.`;
  const had = `${who} had`;
  if (fate === "old") {
    if (trail.back) return `${had} left it. ${who} came back for it.`;
    return trail.best ? `${had} a finger on the chef's best. And moved on.` : `${who} never touched the chef's best.`;
  }
  if (fate === "best") return trail.old ? `${had} a finger on the old fish. And got away.` : `${who} never touched the old fish.`;
  if (trail.old && trail.best) return `${who} touched all three and took this one.`;
  if (trail.old) return `${had} a finger on the old fish. Close.`;
  return trail.best ? `${had} a finger on the chef's best. And moved on.` : `${who} went straight for it.`;
}

/** Somebody went home in the middle of dinner. */
export const hasLeft = (names: readonly string[]): string => `${list(names)} ${names.length > 1 ? "have" : "has"} left.`;

/** For a waiter who gets nothing because nobody was there to be one. */
export const unreadLine = (who: string): string => `${who} never read the kitchen's note. No tip.`;

/** What somebody did all evening, by plates. */
export interface Tally {
  /** Old fish eaten, and sold to others. */
  ate: number;
  sold: number;
  /** Times they got the chef's best. */
  best: number;
}

function most(tally: Readonly<Record<PlayerId, Tally>>, ids: readonly PlayerId[], what: keyof Tally): { ids: PlayerId[]; n: number } {
  const n = Math.max(0, ...ids.map((id) => tally[id]?.[what] ?? 0));
  return { n, ids: n ? ids.filter((id) => tally[id]?.[what] === n) : [] };
}

export interface Bill {
  /** Who ate the most old fish, who sold the most and who found the most of the chef's best. Nobody if there was none. */
  ate: { ids: PlayerId[]; n: number };
  sold: { ids: PlayerId[]; n: number };
  best: { ids: PlayerId[]; n: number };
}

export function billOf(tally: Readonly<Record<PlayerId, Tally>>, ids: readonly PlayerId[]): Bill {
  return { ate: most(tally, ids, "ate"), sold: most(tally, ids, "sold"), best: most(tally, ids, "best") };
}

const COUNT = ["none", "once", "twice"];
const times = (n: number): string => COUNT[n] ?? `${n} times`;

/** The two lines at the end. With many who share it, they are counted and not named. */
export function billLines(bill: Bill, everybody: readonly PlayerId[], name: Name): [ate: string, sold: string] {
  const who = (ids: readonly PlayerId[]) => (ids.length === everybody.length ? (ids.length === 2 ? "Both" : "Everybody") : ids.length > 3 ? `${ids.length} people` : list(ids.map(name)));
  const each = (ids: readonly PlayerId[]) => (ids.length > 1 ? " each" : "");
  const { ate, sold } = bill;
  return [
    ate.n ? `${who(ate.ids)} ate the old fish ${times(ate.n)}${each(ate.ids)}.` : "Nobody ate any old fish. The kitchen still has it.",
    sold.n ? `${who(sold.ids)} sold it ${times(sold.n)}${each(sold.ids)}.` : "Nobody sold any.",
  ];
}
