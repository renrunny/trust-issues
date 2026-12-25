/**
 * Who stands where on the tape. The culprits have to fit in, and the owners,
 * and whomever the owners blamed with a sign as wide as they are, and nobody
 * may stand behind anybody's sign or outside the picture. Pure, so that the
 * tests can try every crowd there is.
 */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit";
import type { Clip } from "./rules";
import { AHEAD } from "./track";

/** Where everybody's feet are, and how wide a racer is this close. In scene units. */
export const FLOOR = 474;
export const SIZE = 236;
export const VICTIM = 256;
export const HIDE = VICTIM + AHEAD * SIZE;
/** Where the frame of the tape begins on the right, less a little air. */
export const EDGE = 1204;

export interface Spot {
  id: PlayerId;
  x: number;
  size: number;
}

export interface Lineup {
  culprits: Spot[];
  owners: Spot[];
  /** Whom they blamed: somebody innocent with a sign, or a very good likeness of the culprit. */
  accused: (Spot & { right: boolean })[];
}

/** How wide the "WHO, ME?" sign of somebody of this size is: never too small to read. */
export const paperOf = (size: number): number => Math.max(size * 0.87, 140);

/** Smaller than this, and two signs next to each other are one sign too many. */
const TWO = 130;

interface Head {
  id: PlayerId;
  accused: boolean;
}

/** From the middle of one to the middle of the next. An owner points at whoever comes next, so they get an arm's length. */
function step(a: Head, b: Head, size: number): number {
  if (!a.accused && !b.accused) return size * 0.64;
  const paper = paperOf(size);
  return a.accused && b.accused ? paper + size * 0.14 : Math.max(size * 0.98, paper / 2 + size * 0.34);
}
const half = (h: Head, size: number) => (h.accused ? paperOf(size) / 2 + size * 0.06 : size * 0.37);
const across = (crowd: readonly Head[], size: number) => (crowd.length ? half(crowd[0], size) + half(crowd.at(-1)!, size) + crowd.slice(1).reduce((sum, h, i) => sum + step(crowd[i], h, size), 0) : 0);

export function lineup(clip: Pick<Clip, "culprits" | "blames" | "promise">, owners: readonly PlayerId[]): Lineup {
  const n = clip.culprits.length;
  const size = n === 1 ? 214 : n === 2 ? 198 : n === 3 ? 176 : n <= 5 ? 150 : 124;
  // The first one has a hand on the banana, so the others line up behind.
  const first = n === 1 ? HIDE : HIDE - 24;
  const room = EDGE - first - (n - 1) * size * 0.5 - size * 0.42;

  // One joke at a time. Somebody innocent is a better one than somebody who was there anyway.
  const blamed = clip.promise ? [] : [...new Set(clip.blames.map((b) => b.who))].sort((a, b) => Number(clip.culprits.includes(a)) - Number(clip.culprits.includes(b)));
  const own = owners.map((id): Head => ({ id, accused: false }));
  const crowdOf = (count: number): Head[] => [...own, ...blamed.slice(0, count).map((id) => ({ id, accused: true }))];
  /** As large as there is room for, down to a size at which the gang behind the barrel has to move closer together instead. */
  const fit = (crowd: readonly Head[]): number => {
    const least = crowd.length > 7 ? 60 : crowd.length > 5 ? 84 : 104;
    let s = crowd.length === 1 ? 196 : crowd.length === 2 ? 180 : crowd.length === 3 ? 160 : 150;
    while (s > least && across(crowd, s) > room) s -= 2;
    return s;
  };
  const crowd = blamed.length > 1 && fit(crowdOf(2)) >= TWO ? crowdOf(2) : crowdOf(1);
  const small = fit(crowd);
  const wide = across(crowd, small);
  const gap = n > 1 ? Math.min(size * 0.68, (EDGE - wide - size * 0.42 - first) / (n - 1)) : 0;
  const left = EDGE - wide - first - (n - 1) * gap - size * 0.42;

  let x = EDGE - wide - Math.min(100, Math.max(0, left) * 0.4);
  const spots = crowd.map((h, i) => {
    x += i ? step(crowd[i - 1], h, small) : half(h, small);
    return { ...h, x, size: small };
  });
  return {
    culprits: clip.culprits.map((id, i) => ({ id, x: first + i * gap, size })),
    owners: spots.filter((s) => !s.accused).map(({ id, x, size }) => ({ id, x, size })),
    accused: spots.filter((s) => s.accused).map(({ id, x, size }) => ({ id, x, size, right: clip.culprits.includes(id) })),
  };
}

/** The size of what they promised, in rem, and how wide the paper gets with that: the kit's bubble is 13 ems at most. */
export const PROMISE = 1.5;
const widthOf = (line: string): number => Math.min(13, ems(line) * 1.06 + 1.8) * PROMISE * 16;

/** The promise hangs over whoever was given it, but never out of the picture. `tail` is how far its point has to go to the side to reach them. */
export function bubbleOver(line: string, owner: Spot): { x: number; half: number; tail: number } {
  const half = widthOf(line) / 2;
  const x = Math.min(owner.x, EDGE - half);
  return { x, half, tail: Math.min(owner.x - x, half - 30) };
}
