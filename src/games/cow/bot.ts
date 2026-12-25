/**
 * How a computer player decides. It sees what a person sees: names, a limit,
 * and no weights. Like a person it has a rough idea of what a cow weighs, and
 * its idea is off by about as much as yours.
 */

import type { Rng } from "@/game/rng";
import { clamp } from "@/party/rules";
import { FULL, SALVAGE } from "./engine";

const bell = (rng: Rng): number => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** What somebody thinks something weighs. */
export const guess = (weight: number, rng: Rng, fog = 0.25): number => weight * Math.exp(fog * bell(rng));

/** What it expects of the others, from the lightest of five to the heaviest. In a crowd people get bolder. */
const FEW = [0.18, 0.27, 0.25, 0.16, 0.14];
const MANY = [0.15, 0.17, 0.23, 0.19, 0.26];

/** Imagines the others a few dozen times, and leans towards what would have paid. */
export function choose(weights: readonly number[], limit: number, already: number, people: number, rng: Rng): number {
  const order = weights.map((_, i) => i).sort((a, b) => weights[a] - weights[b]);
  const last = order.length - 1;
  const many = clamp((people - 4) / 4, 0, 1);
  const crowd = FEW.map((x, i) => x + (MANY[i] - x) * many);
  const anyone = (): number => {
    if (last !== crowd.length - 1) return Math.floor(rng() * order.length);
    let x = rng();
    let i = 0;
    while (i < last && (x -= crowd[i]) > 0) i++;
    return order[i];
  };
  // Tonight's mood: whether the others look greedy or shy to this one.
  const mood = Math.exp(0.2 * bell(rng));
  const pays = weights.map(() => 0);
  const times = 40;
  for (let t = 0; t < times; t++) {
    let load = already;
    let lightest = Infinity;
    for (let i = 1; i < people; i++) {
      const w = weights[anyone()];
      load += w * mood;
      lightest = Math.min(lightest, w);
    }
    weights.forEach((w, i) => {
      pays[i] += load + w <= limit ? (FULL * w) / limit : w < lightest ? SALVAGE : 0;
    });
  }
  const lean = pays.map((p) => Math.exp(p / times / 5));
  let x = rng() * lean.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lean.length; i++) if ((x -= lean[i]) <= 0) return i;
  return order[0];
}

/** A plausible number for a cartoon character, more often small than big. */
export function madeUp([low, high]: readonly [number, number], rng: Rng): number {
  return Math.round((low + 1) * ((high + 1) / (low + 1)) ** rng()) - 1;
}
