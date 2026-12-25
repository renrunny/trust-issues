import { describe, expect, it } from "vitest";
import { cleanAnswer, cleanName, editDistance, normalize, onePeriod, sameAnswer, tooCloseToTruth } from "@/game/text";

describe("names", () => {
  it("trims, collapses spaces and caps length", () => {
    expect(cleanName("   Aunt    Kim  ")).toBe("Aunt Kim");
    expect(cleanName("ABCDEFGHIJKLMNOPQRSTUVWXYZ")).toHaveLength(14);
  });
  it("removes control characters and angle brackets", () => {
    expect(cleanName("Sam\u0000\n<script>")).toBe("Sam script");
    expect(cleanName(" \u200b \n ")).toBe("");
  });
  it("keeps emoji and accents intact", () => {
    expect(cleanName("Zoë 🎄")).toBe("Zoë 🎄");
  });
});

describe("answers", () => {
  it("upper-cases and strips trailing punctuation so lies and truth look alike", () => {
    expect(cleanAnswer("  a guinea pig. ")).toBe("A GUINEA PIG");
    expect(cleanAnswer("what?!")).toBe("WHAT");
  });
  it("caps length", () => {
    expect(Array.from(cleanAnswer("x".repeat(200)))).toHaveLength(40);
  });
});

describe("comparison", () => {
  it("normalises case, articles, punctuation and number words", () => {
    expect(normalize("The Guinea-Pig!")).toBe("guinea pig");
    expect(normalize("Thirteen")).toBe("13");
    expect(normalize("1,350")).toBe("1350");
    expect(normalize("4 a.m.")).toBe("4 a m");
  });
  it("treats plurals as the same answer", () => {
    expect(sameAnswer("guinea pig", "Guinea Pigs")).toBe(true);
    expect(sameAnswer("a frisbee", "FRISBEES")).toBe(true);
    expect(sameAnswer("emus", "emu")).toBe(true);
    expect(sameAnswer("cat", "dog")).toBe(false);
  });
  it("measures edit distance", () => {
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("", "abc")).toBe(3);
  });
});

describe("tooCloseToTruth", () => {
  const truths = ["guinea pig", "guinea pigs"];
  it("catches the truth, its plural, and small typos", () => {
    expect(tooCloseToTruth("Guinea Pig", truths)).toBe(true);
    expect(tooCloseToTruth("a guinea pig", truths)).toBe(true);
    expect(tooCloseToTruth("guinae pig", truths)).toBe(true);
    expect(tooCloseToTruth("GUINEA PIGS!!", truths)).toBe(true);
  });
  it("lets real lies through", () => {
    expect(tooCloseToTruth("hamster", truths)).toBe(false);
    expect(tooCloseToTruth("pig", truths)).toBe(false);
    expect(tooCloseToTruth("guinea fowl", truths)).toBe(false);
  });
  it("treats numbers exactly: a neighbouring number is a valid lie", () => {
    expect(tooCloseToTruth("13", ["13"])).toBe(true);
    expect(tooCloseToTruth("thirteen", ["13"])).toBe(true);
    expect(tooCloseToTruth("12", ["13"])).toBe(false);
    expect(tooCloseToTruth("1,350", ["1350"])).toBe(true);
    expect(tooCloseToTruth("1351", ["1350"])).toBe(false);
  });
  it("does not flag short words that merely look similar", () => {
    expect(tooCloseToTruth("cat", ["car"])).toBe(false);
    expect(tooCloseToTruth("art", ["art"])).toBe(true);
  });
});

describe("onePeriod", () => {
  it("drops the second one, after a name, a quote or an abbreviation", () => {
    expect(onePeriod("Poor Rob Jr.. Doomed.")).toBe("Poor Rob Jr. Doomed.");
    expect(onePeriod("Ann wrote the joke “Written by men.”.")).toBe("Ann wrote the joke “Written by men.”");
    expect(onePeriod("Ann said “Never!”.")).toBe("Ann said “Never!”");
    expect(onePeriod("You got an alarm clock set for 4 a.m..")).toBe("You got an alarm clock set for 4 a.m.");
  });
  it("leaves everything else alone", () => {
    for (const fine of ["Fine. Lovely.", "Wait for it...", "He paid 1.50 for “it”.", "And then… nothing.", "Really?"]) expect(onePeriod(fine)).toBe(fine);
  });
});
