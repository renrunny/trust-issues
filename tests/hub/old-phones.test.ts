import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { cq, sentences } from "@/hub/kit/text";

const script = createRequire(import.meta.url);
const containerUnits = script("../../scripts/container-units.cjs") as (css: string) => string;
const outlines = script("../../scripts/outlines.cjs") as (css: string) => string;

describe("sentences()", () => {
  it("cuts where a pattern that looks behind would", () => {
    for (const text of ["One. Two.", "One.", "", "No stop", "Dr. Who. Yes! No? Maybe.", "a.b. c", "Two.  Spaces.", ". .", "Ends with a space. "]) {
      expect(sentences(text), text).toEqual(text.split(/(?<=\.) /));
      expect(sentences(text, ".?!"), text).toEqual(text.split(/(?<=[.?!]) /));
    }
  });
});

describe("container units on phones that have none", () => {
  it("are the same thing where nobody sets --cqw", () => {
    expect(cq("22cqw")).toBe("calc(22 * var(--cqw, 1cqw))");
    expect(cq("clamp(5rem, 100cqh, 12rem)")).toBe("clamp(5rem, calc(100 * var(--cqh, 1cqh)), 12rem)");
    expect(cq("calc(-3.5cqw - 1em)")).toBe("calc(calc(-3.5 * var(--cqw, 1cqw)) - 1em)");
    expect(cq("2rem")).toBe("2rem");
  });

  it("are rewritten in stylesheets, and every container says that it is there", () => {
    const css = containerUnits(".room { container-type: size; color: red } @media print { .room > .\\[2cqw\\] { width: -2cqw; --x: .5cqh } }");
    expect(css).toContain("width: calc(-2 * var(--cqw, 1cqw))");
    expect(css).toContain("--x: calc(.5 * var(--cqh, 1cqh))");
    expect(css).toContain(".room > .\\[2cqw\\]");
    expect(css.replace(/\s+/g, "")).toContain("@supportsnot(width:1cqw){.room{contain:sizelayoutstyle;animation:cq-size1msboth}}");
    expect(containerUnits(".a { width: 2rem }")).toBe(".a { width: 2rem }");
  });

  it("stop the build if they are of a kind that isn't rewritten", () => {
    expect(() => containerUnits(".a { width: 3cqmin }")).toThrow(/cqw or cqh/);
  });
});

describe("outlined letters in browsers that paint the outline on top", () => {
  it("get shadows around them instead, half as far out as the outline is wide", () => {
    const css = outlines("@media print { .a > b { color: gold; paint-order: stroke; -webkit-text-stroke: 0.2em var(--ink); } } .b { color: red }");
    const [before, after] = css.split("@supports not (color: light-dark(#000, #fff))");
    expect(before).toContain("-webkit-text-stroke: 0.2em var(--ink)");
    expect(after).toMatch(/^\s*\{\s*\.a > b\s*\{\s*-webkit-text-stroke: 0;/);
    expect(after).toContain("calc(0.5 * 0.2em) calc(0 * 0.2em) var(--ink)");
    expect(after.match(/var\(--ink\)/g)).toHaveLength(16);
  });

  it("are left alone where the outline is meant to be on top, or there is none", () => {
    for (const css of [".a { -webkit-text-stroke: 0.2rem gold; color: transparent }", ".a { paint-order: stroke; stroke-width: 3 }"]) expect(outlines(css)).toBe(css);
  });
});
