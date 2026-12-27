/**
 * People, as far as this game has to do with them: where their thumbs land and
 * what they do about a sausage. For bot() in the rules, for the tests and for
 * the simulations that the numbers in engine.ts come from.
 */

import type { Rng } from "@/game/rng";
import { GO, meets, momentOf, REVEAL, slideAt, slideOf, TRIP, type Plan, type Press } from "./engine";

export interface Person {
  /** How far off their thumb lands on average, and how far that scatters, in seconds. */
  bias: number;
  scatter: number;
  /** How often they are looking at somebody else. */
  dreamy: number;
  /** In the dark: do they do what the legs before them do? If not, they wait until they can see it themselves. */
  looks: boolean;
  /** Something on the ground and a sausage on his back at the same time: how often do they stand still? "cheap": only when nobody else has to. "price": then, and when the bag is full enough for glory. */
  stands: number | "cheap" | "price";
  /** Ways to play without looking, and two ways to be clever. "nothing" was never there, "idle" says ready and then talks to somebody. */
  habit?: "mash" | "beat" | "flat" | "hop-only" | "clingy" | "nothing" | "idle";
}

/** Roughly a bell, from four dice. Two thirds are within 1. */
export const bell = (rng: Rng): number => (rng() + rng() + rng() + rng() - 2) * 1.73;
const between = (rng: Rng, a: number, b: number): number => a + (b - a) * rng();

/** Somebody at a bar, on their second drink of whatever it is. */
export const anybody = (rng: Rng): Person => ({ bias: 0.02 * bell(rng), scatter: between(rng, 0.04, 0.12), dreamy: between(rng, 0.02, 0.06), looks: rng() < 0.75, stands: 0.7 });
/** Every row has one: misses 15 percent, because the waiter is so interesting. */
export const dreamer = (rng: Rng): Person => ({ ...anybody(rng), dreamy: 0.15 });
export const good = (rng: Rng): Person => ({ ...anybody(rng), scatter: between(rng, 0.04, 0.07), dreamy: 0.015, looks: true, stands: 0.9 });
export const careless = (rng: Rng): Person => ({ ...anybody(rng), scatter: between(rng, 0.1, 0.14), dreamy: between(rng, 0.12, 0.18), looks: rng() < 0.4, stands: 0.4 });

/** All thumbs of one person in one stretch. `bag` is what they believe is left when they have to choose. */
export function thumbs(plan: Plan, place: number, who: Person, bag: number, rng: Rng): Press[] {
  const mine = plan.things.filter((t) => meets(plan, t, place)).map((t) => ({ kind: t.kind, at: momentOf(plan, t, place) }));
  const slides = plan.sausages.map((s) => ({ from: slideAt(plan, s, place), to: slideAt(plan, s, place) + slideOf(plan.step), price: s.price.length }));
  const out: Press[] = [];
  const press = (down: number, long: number) => {
    const before = out[out.length - 1];
    if (before && before.up !== null && down < before.up + 0.05) down = before.up + 0.05;
    out.push({ down, up: down + Math.max(0.05, long) });
  };
  const { habit } = who;
  if (habit === "nothing" || habit === "idle") return out;
  if (habit === "mash") for (let t = GO; t < plan.end; t += 0.17 + 0.02 * bell(rng)) press(t, 0.08);
  if (habit === "beat") for (let t = GO; t < plan.end; t += plan.step / 2) press(t + who.bias + who.scatter * 0.6 * bell(rng), 0.1);
  if (habit === "flat") press(GO - 1, plan.end);
  if (out.length) return out;

  mine.forEach((t, i) => {
    const slide = slides.find((s) => t.at > s.from && t.at < s.to);
    // Standing still for it. Nobody does that with the last treats.
    if (slide && t.kind === "low" && bag > TRIP * slide.price) {
      const cheap = slide.price === 1;
      if (who.stands === "cheap" ? cheap : who.stands === "price" ? cheap || bag > slide.price + 3 * plan.stretch : rng() < who.stands) return;
    }
    if (rng() < who.dreamy) {
      // Half of them notice, too late, and tap anyway.
      if (rng() < 0.5) press(t.at + 0.32 + 0.05 * Math.abs(bell(rng)), 0.1);
      return;
    }
    const blind = plan.dark && place > 0 && t.kind !== "cat";
    let high = t.kind === "high";
    // When they know what it is.
    let known = t.at - 1.1;
    if (blind && who.looks) {
      if (rng() < 0.04) high = !high;
    } else if (blind) known = t.at - REVEAL + Math.max(0.28, 0.45 + 0.09 * bell(rng));
    else if (rng() < 0.01) high = !high;
    if (habit === "hop-only") high = false;
    if (high) {
      const down = Math.max(known, t.at - 0.65 + 0.1 * bell(rng));
      press(down, t.at + 0.16 + who.scatter * bell(rng) - down);
    } else {
      const down = Math.max(known, t.at + who.bias + who.scatter * bell(rng));
      // Somebody who has found out that one thumb does both stays down until just before the next thing.
      const next = mine[i + 1]?.at ?? plan.end;
      press(down, habit === "clingy" && !slides.some((s) => next > s.from - 0.2 && down < s.to) ? next - down - 0.22 + 0.04 * bell(rng) : 0.07 + 0.05 * rng());
    }
  });
  return out;
}

