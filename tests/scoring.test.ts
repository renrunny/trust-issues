import { describe, expect, it } from "vitest";
import { POINTS } from "@/game/constants";
import {
  potLimit,
  scoreChoiceRead,
  scoreDilemma,
  scoreFib,
  scoreRat,
  scoreScaleRead,
  scoreTrust,
  uniqueMax,
} from "@/game/scoring";
import type { FibOption } from "@/game/types";

const P = ["a", "b", "c", "d", "e"];
const nameOf = (id: string) => id.toUpperCase();

function options(): FibOption[] {
  return [
    { id: "t", text: "TRUTH", truth: true, authors: [], house: false },
    { id: "la", text: "A LIE", truth: false, authors: ["a"], house: false },
    { id: "lb", text: "B LIE", truth: false, authors: ["b"], house: false },
    { id: "h", text: "HOUSE", truth: false, authors: [], house: true },
  ];
}

describe("Fib scoring", () => {
  it("pays for finding the truth and for each player fooled", () => {
    const out = scoreFib({
      mult: 1,
      participants: P,
      options: options(),
      picks: { a: "t", b: "la", c: "la", d: "t", e: "lb" },
      likes: {},
      ratId: null,
    });
    expect(out.deltas.a.total).toBe(POINTS.fibTruth + 2 * POINTS.fibFool);
    expect(out.deltas.b.total).toBe(POINTS.fibFool);
    expect(out.deltas.c.total).toBe(0);
    expect(out.deltas.d.total).toBe(POINTS.fibTruth);
    expect(out.deltas.e.total).toBe(0);
    expect(out.stats.a.fooled).toBe(2);
    expect(out.stats.c.fellFor).toBe(1);
    expect(out.stats.d.truths).toBe(1);
  });

  it("multiplies everything by the round multiplier", () => {
    const base = scoreFib({ mult: 1, participants: P, options: options(), picks: { c: "la", d: "t" }, likes: { e: "la" }, ratId: null });
    const triple = scoreFib({ mult: 3, participants: P, options: options(), picks: { c: "la", d: "t" }, likes: { e: "la" }, ratId: null });
    for (const p of P) expect(triple.deltas[p].total).toBe(base.deltas[p].total * 3);
  });

  it("gives nobody points for a house lie, but still counts the victim as fooled", () => {
    const out = scoreFib({ mult: 1, participants: P, options: options(), picks: { c: "h" }, likes: {}, ratId: null });
    expect(Object.values(out.deltas).every((d) => d.total === 0)).toBe(true);
    expect(out.stats.c.fellFor).toBe(1);
  });

  it("never pays you for picking or hearting your own lie", () => {
    const out = scoreFib({ mult: 1, participants: P, options: options(), picks: { a: "la" }, likes: { a: "la" }, ratId: null });
    expect(out.deltas.a.total).toBe(0);
  });

  it("pays every author of an identical lie in full", () => {
    const opts = options();
    opts[1].authors = ["a", "b"];
    const out = scoreFib({ mult: 1, participants: P, options: opts, picks: { c: "la", a: "la" }, likes: {}, ratId: null });
    // c was fooled; a picking the shared lie is ignored because a co-wrote it.
    expect(out.deltas.a.total).toBe(POINTS.fibFool);
    expect(out.deltas.b.total).toBe(POINTS.fibFool);
  });

  it("pays hearts to the author, and nothing for hearting the truth or a house lie", () => {
    const out = scoreFib({
      mult: 2,
      participants: P,
      options: options(),
      picks: {},
      likes: { c: "la", d: "la", e: "t", b: "h" },
      ratId: null,
    });
    expect(out.deltas.a.total).toBe(2 * POINTS.fibLike * 2);
    expect(out.stats.a.likes).toBe(2);
    expect(out.deltas.b.total).toBe(0);
  });

  it("scores zero for a player who does nothing", () => {
    const out = scoreFib({ mult: 3, participants: P, options: options(), picks: { a: "t" }, likes: {}, ratId: null });
    expect(out.deltas.e.total).toBe(0);
  });

  it("ignores the Rat's cover pick entirely", () => {
    const out = scoreFib({ mult: 1, participants: P, options: options(), picks: { c: "t", d: "la" }, likes: {}, ratId: "c" });
    expect(out.deltas.c.total).toBe(0);
    const out2 = scoreFib({ mult: 1, participants: P, options: options(), picks: { c: "la" }, likes: {}, ratId: "c" });
    expect(out2.deltas.a.total).toBe(0);
    expect(out2.stats.c.fellFor).toBeUndefined();
  });
});

describe("Rat scoring", () => {
  const blank = () => scoreFib({ mult: 1, participants: P, options: options(), picks: {}, likes: {}, ratId: "a" });

  it("pays the Rat for escaping when fewer than half accuse them", () => {
    const out = blank();
    const res = scoreRat(out, { mult: 2, participants: P, ratId: "a", wrote: true, votes: { b: "a", c: "d", d: "c", e: "b" } });
    expect(res.caught).toBe(false);
    expect(out.deltas.a.total).toBe(POINTS.ratEscape * 2);
    expect(out.deltas.b.total).toBe(POINTS.ratCatch * 2);
    expect(out.deltas.c.total).toBe(0);
  });

  it("catches the Rat when exactly half of the votes name them", () => {
    const out = blank();
    const res = scoreRat(out, { mult: 1, participants: P, ratId: "a", wrote: true, votes: { b: "a", c: "a", d: "c", e: "b" } });
    expect(res.caught).toBe(true);
    expect(out.deltas.a.total).toBe(0);
    expect(res.accusers.sort()).toEqual(["b", "c"]);
  });

  it("lets the Rat escape when nobody votes", () => {
    const out = blank();
    const res = scoreRat(out, { mult: 1, participants: P, ratId: "a", wrote: true, votes: {} });
    expect(res.caught).toBe(false);
    expect(out.deltas.a.total).toBe(POINTS.ratEscape);
  });

  it("doesn't pay a Rat who never wrote a lie", () => {
    const out = blank();
    const res = scoreRat(out, { mult: 1, participants: P, ratId: "a", wrote: false, votes: { b: "c" } });
    expect(res.caught).toBe(false);
    expect(out.deltas.a.total).toBe(0);
  });
});

describe("Read the Room (choices)", () => {
  const score = (answers: Record<string, { own: number; guess: number }>, participants = P) =>
    scoreChoiceRead({ mult: 1, participants, optionCount: 4, answers });

  it("pays for guessing the top answer among everyone else", () => {
    const res = score({
      a: { own: 0, guess: 0 },
      b: { own: 0, guess: 3 },
      c: { own: 0, guess: 0 },
      d: { own: 1, guess: 0 },
      e: { own: 2, guess: 3 },
    });
    expect(res.result).toEqual({ a: "top", b: "miss", c: "top", d: "top", e: "miss" });
    expect(res.deltas.a.total).toBe(POINTS.readTop);
    expect(res.top).toEqual([0]);
    expect(res.counts[0].sort()).toEqual(["a", "b", "c"]);
  });

  it("ignores your own vote when checking your guess, so lying about your answer never helps", () => {
    // a is the only vote for option 3 and guesses it; everyone else said 0.
    const res = score({ a: { own: 3, guess: 3 }, b: { own: 0, guess: 0 }, c: { own: 0, guess: 0 }, d: { own: 0, guess: 0 } }, ["a", "b", "c", "d"]);
    expect(res.result.a).toBe("miss");
    expect(res.deltas.a.total).toBe(0);
  });

  it("pays a smaller amount for the runner-up", () => {
    const res = score({
      a: { own: 0, guess: 1 },
      b: { own: 0, guess: 0 },
      c: { own: 0, guess: 0 },
      d: { own: 1, guess: 0 },
      e: { own: 0, guess: 0 },
    });
    expect(res.result.a).toBe("near");
    expect(res.deltas.a.total).toBe(POINTS.readNear);
  });

  it("splits a tie for top: either tied answer counts", () => {
    const res = score({
      a: { own: 2, guess: 0 },
      b: { own: 0, guess: 0 },
      c: { own: 0, guess: 0 },
      d: { own: 1, guess: 0 },
      e: { own: 1, guess: 0 },
    });
    // For a, the others split 2-2 between options 0 and 1.
    expect(res.result.a).toBe("top");
  });

  it("downgrades to a near miss when the rest of the room has no consensus at all", () => {
    const res = score({ a: { own: 0, guess: 1 }, b: { own: 1, guess: 0 }, c: { own: 2, guess: 0 }, d: { own: 3, guess: 0 } }, ["a", "b", "c", "d"]);
    expect(res.result.a).toBe("near");
  });

  it("gives nothing to players who did not answer", () => {
    const res = score({ a: { own: 0, guess: 0 }, b: { own: 0, guess: 0 }, c: { own: 0, guess: 0 } });
    expect(res.deltas.d.total).toBe(0);
    expect(res.result.d).toBeUndefined();
  });

  it("gives nothing when you are the only one who answered", () => {
    const res = score({ a: { own: 0, guess: 0 } });
    expect(res.deltas.a.total).toBe(0);
  });
});

describe("Read the Room (scale)", () => {
  it("pays by distance from the average of everyone else's ratings", () => {
    const res = scoreScaleRead({
      mult: 1,
      participants: ["a", "b", "c", "d"],
      answers: {
        a: { own: 10, guess: 5 }, // others: 4, 5, 6 -> 5.0, exact
        b: { own: 4, guess: 8 }, // others: 10, 5, 6 -> 7.0, off by 1
        c: { own: 5, guess: 5 }, // others: 10, 4, 6 -> 6.67, off by 1.67
        d: { own: 6, guess: 1 }, // others: 10, 4, 5 -> 6.33, way off
      },
    });
    expect(res.deltas.a.total).toBe(400);
    expect(res.deltas.b.total).toBe(300);
    expect(res.deltas.c.total).toBe(150);
    expect(res.deltas.d.total).toBe(0);
    expect(res.avg).toBe(6.3);
    expect(res.off.b).toBe(1);
  });
});

describe("Trust Fall scoring", () => {
  const base = { mult: 1, participants: P, correct: 2, nameOf };

  it("pays for a right answer, for backing a winner, and for carrying others", () => {
    const out = scoreTrust({
      ...base,
      trusts: { a: "a", b: "a", c: "a", d: "e", e: "e" },
      answers: { a: 2, b: 0, c: 2, d: 2, e: 1 },
    });
    // a: right + backed self + carried b and c
    expect(out.deltas.a.total).toBe(POINTS.trustRight + POINTS.trustPaid + 2 * POINTS.trustCarry);
    // b: wrong, but backed a
    expect(out.deltas.b.total).toBe(POINTS.trustPaid);
    // c: right and backed a
    expect(out.deltas.c.total).toBe(POINTS.trustRight + POINTS.trustPaid);
    // d: right, but backed e who was wrong
    expect(out.deltas.d.total).toBe(POINTS.trustRight);
    // e: wrong, backed self
    expect(out.deltas.e.total).toBe(0);
    expect(out.stats.a.trustedBy).toBe(2);
    expect(out.stats.e.trustedBy).toBe(1);
    expect(out.stats.a.selfTrust).toBe(1);
  });

  it("caps the carry bonus so one expert cannot run away with the game", () => {
    const eight = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const trusts = Object.fromEntries(eight.map((p) => [p, "a"]));
    const answers = Object.fromEntries(eight.map((p) => [p, 2]));
    const out = scoreTrust({ ...base, participants: eight, trusts, answers });
    expect(out.deltas.a.total).toBe(POINTS.trustRight + POINTS.trustPaid + POINTS.trustCarryMax * POINTS.trustCarry);
  });

  it("treats no pick as backing yourself, and no answer as wrong", () => {
    const out = scoreTrust({ ...base, trusts: {}, answers: { a: 2 } });
    expect(out.deltas.a.total).toBe(POINTS.trustRight + POINTS.trustPaid);
    expect(out.deltas.b.total).toBe(0);
  });

  it("never makes a deliberately wrong answer profitable", () => {
    const honest = scoreTrust({ ...base, trusts: { a: "b", b: "b" }, answers: { a: 2, b: 2 } });
    const sabotage = scoreTrust({ ...base, trusts: { a: "b", b: "b" }, answers: { a: 2, b: 0 } });
    expect(sabotage.deltas.b.total).toBeLessThan(honest.deltas.b.total);
  });
});

describe("Dilemma: The Pot", () => {
  const run = (choices: Record<string, string>, participants = P) =>
    scoreDilemma({ mult: 1, sub: "pot", param: potLimit(participants.length), participants, choices, nameOf });

  it("tolerates one snatcher per three players", () => {
    expect([3, 4, 5, 6, 8, 9, 10].map(potLimit)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });
  it("rewards everyone when all share", () => {
    const res = run({ a: "share", b: "share", c: "share", d: "share", e: "share" });
    expect(P.map((p) => res.deltas[p].total)).toEqual([300, 300, 300, 300, 300]);
  });
  it("rewards a lone snatcher and leaves sharers with crumbs", () => {
    const res = run({ a: "snatch", b: "share", c: "share", d: "share", e: "share" });
    expect(res.deltas.a.total).toBe(700);
    expect(res.deltas.b.total).toBe(100);
    expect(res.stats.a.betrayals).toBe(1);
  });
  it("punishes snatchers and rewards the loyal when too many grab", () => {
    const res = run({ a: "snatch", b: "snatch", c: "share", d: "share", e: "share" });
    expect(res.deltas.a.total).toBe(-200);
    expect(res.deltas.c.total).toBe(400);
  });
  it("doesn't tell stories about people who never answered", () => {
    expect(run({ a: "share" })).toMatchObject({ headline: "Nobody snatched." });
    expect(run({ a: "snatch" }).lines).toEqual(["Nobody was there to stop it."]);
  });
  it("gives nothing for abstaining, which is worse than every sharing outcome", () => {
    const res = run({ a: "share", b: "share", c: "share", d: "share" });
    expect(res.deltas.e.total).toBe(0);
    expect(res.deltas.a.total).toBeGreaterThan(0);
  });
});

describe("Dilemma: Lone Wolf", () => {
  const run = (choices: Record<string, string>) =>
    scoreDilemma({ mult: 1, sub: "unique", param: uniqueMax(5), participants: P, choices, nameOf });

  it("offers between four and seven numbers", () => {
    expect([3, 4, 5, 7, 10].map(uniqueMax)).toEqual([4, 4, 5, 7, 7]);
  });
  it("pays lone numbers, with a bonus for the highest, and nothing for crashes", () => {
    const res = run({ a: "5", b: "5", c: "4", d: "2", e: "1" });
    expect(res.deltas.a.total).toBe(0);
    expect(res.deltas.b.total).toBe(0);
    expect(res.deltas.c.total).toBe(400 + 300);
    expect(res.deltas.d.total).toBe(200);
    expect(res.deltas.e.total).toBe(100);
    expect(res.winners).toEqual(["c"]);
  });
  it("pays nobody when every number crashes", () => {
    const res = run({ a: "3", b: "3", c: "1", d: "1" });
    expect(Object.values(res.deltas).every((d) => d.total === 0)).toBe(true);
    expect(res.headline).toMatch(/Nobody scores/);
  });
  it("ignores numbers outside the range", () => {
    const res = run({ a: "9", b: "0", c: "2" });
    expect(res.deltas.a.total).toBe(0);
    expect(res.deltas.c.total).toBe(200 + 300);
  });
});

describe("Dilemma: Pickpocket", () => {
  const run = (choices: Record<string, string>) =>
    scoreDilemma({ mult: 1, sub: "rob", param: 0, participants: P, choices, nameOf });

  it("lets a lone robber steal from their target", () => {
    const res = run({ a: "b", b: "home", c: "home", d: "home", e: "home" });
    expect(res.deltas.a.total).toBe(300);
    expect(res.deltas.b.total).toBe(100 - 300);
    expect(res.deltas.c.total).toBe(100);
  });
  it("trips the alarm when two robbers pick the same victim, so ganging up on the leader backfires", () => {
    const res = run({ a: "e", b: "e", c: "e", d: "home", e: "home" });
    expect(res.deltas.a.total).toBe(-150);
    expect(res.deltas.b.total).toBe(-150);
    expect(res.deltas.c.total).toBe(-150);
    expect(res.deltas.e.total).toBe(100 + 200);
  });
  it("can rob and be robbed in the same round", () => {
    const res = run({ a: "b", b: "a" });
    expect(res.deltas.a.total).toBe(0);
    expect(res.deltas.b.total).toBe(0);
    expect(res.lines).toHaveLength(2);
  });
  it("gives nothing for abstaining and ignores robbing yourself", () => {
    const res = run({ a: "a", b: "home" });
    expect(res.deltas.a.total).toBe(0);
    expect(res.deltas.c.total).toBe(0);
    expect(res.deltas.b.total).toBe(100);
  });
});
