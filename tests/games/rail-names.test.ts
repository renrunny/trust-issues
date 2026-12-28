import { describe, expect, it } from "vitest";
import { railNames, shorten, wide } from "@/games/_shared/names";

describe("names in the rail", () => {
  it("keep whole words if they fit, and otherwise what tells people apart", () => {
    expect(shorten("Jo", 3.3)).toBe("Jo");
    expect(shorten("Grandma Jo", 6.7)).toBe("Grandma Jo");
    expect(shorten("Grandma Jo", 3.3)).toBe("G. Jo");
    expect(shorten("Grandpa Bill", 3.3)).toBe("G. Bill");
    expect(shorten("Aunt Theresa", 3.3)).toBe("Aunt");
    expect(shorten("Christopher", 3.3)).toBe("Chris");
  });

  it("are never the same twice, and never empty", () => {
    const names = ["Uncle Walter", "Uncle Bob", "Uncle Ben", "Uncle Will"];
    for (const room of [3.3, 4, 6.3]) {
      const taken: string[] = [];
      for (const name of names) taken.push(shorten(name, room, taken));
      expect(new Set(taken).size).toBe(names.length);
    }
    expect(shorten("\u{1F951}\u{1F951}", 0.1)).not.toBe("");
  });

  it("are whole up to four people, and all fit with eight", () => {
    const four = ["Grandma Jo", "Christopher", "Aunt Theresa", "Grandpa Bill"];
    expect(railNames(four)).toEqual(four);
    const eight = [...four, "Elisabeth", "Wilhelmina", "Uncle Walter", "Maximilian"];
    expect(railNames(eight)).toEqual(["G. Jo", "Chris", "Aunt", "G. Bill", "Elisab", "Wilhel", "Uncle", "Maxim"]);
    for (const name of railNames(eight)) expect(wide(name)).toBeLessThanOrEqual(3.45);
  });
});
