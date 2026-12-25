/**
 * Loops that never end may only move or fade. Anything else (a color, a width)
 * makes the browser draw the whole page again 60 times a second, for as long
 * as the screen is up.
 */

import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CHEAP = new Set(["transform", "opacity", "translate", "scale", "rotate", "animation-timing-function"]);
/** Not cured yet, or not worth it: on for a moment, or in another game. */
const KNOWN = new Set(["glow", "eu-turn", "set-fairy", "tv-lamps"]);

const css = globSync("src/**/*.css").map((f) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");

/** What each set of keyframes changes, by name. */
const changes = new Map<string, string[]>();
for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)/g)) changes.set(m[1], [...m[2].matchAll(/([\w-]+)\s*:/g)].map((p) => p[1]));

/** Every `animation:` with a loop in it, as the list of its parts. */
const loops = [...css.matchAll(/(?:animation|--animate-[\w-]+)\s*:([^;}]*\binfinite\b[^;}]*)/g)].map((m) => m[1].split(/,(?![^(]*\))/).map((part) => part.trim()));

describe("loops that never end", () => {
  it("finds them", () => {
    expect(loops.length).toBeGreaterThan(30);
  });

  it("only move or fade", () => {
    const costly = loops
      .flat()
      .filter((part) => part.includes("infinite"))
      .map((part) => part.split(/\s+/).find((word) => changes.has(word)) ?? `?? ${part}`)
      .filter((name) => !KNOWN.has(name) && !changes.get(name)?.every((property) => CHEAP.has(property)));
    expect(costly).toEqual([]);
  });

  it("have their element to themselves", () => {
    expect(loops.filter((parts) => parts.length > 1)).toEqual([]);
  });
});
