import { describe, expect, it } from "vitest";
import { SORT_COUNT } from "@/game/constants";
import { halfway, pileAt, swappedAfter, tradesAt, type Pile, type Side } from "@/components/play/sort-piles";

/** Plays a whole round by looking at the screen: tap the side the right pile is on. */
function play(items: readonly Pile[], swap: boolean): { sent: Pile[]; tapped: Side[] } {
  const sent: Pile[] = [];
  const tapped: Side[] = [];
  for (const wanted of items) {
    const side = ([0, 1] as const).find((s) => pileAt(s, sent.length, items.length, swap) === wanted)!;
    tapped.push(side);
    sent.push(pileAt(side, sent.length, items.length, swap));
  }
  return { sent, tapped };
}

const DECK: Pile[] = [0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0];

describe("which pile a tap means", () => {
  it("is the side itself when nothing swaps", () => {
    for (let sorted = 0; sorted <= SORT_COUNT; sorted++) {
      expect(pileAt(0, sorted, SORT_COUNT, false)).toBe(0);
      expect(pileAt(1, sorted, SORT_COUNT, false)).toBe(1);
    }
  });

  it("turns around after half of the things, rounded down", () => {
    expect(halfway(16)).toBe(8);
    expect(halfway(15)).toBe(7);
    for (const count of [16, 15, 9]) {
      const half = halfway(count);
      expect(pileAt(0, half - 1, count, true)).toBe(0);
      expect(pileAt(1, half - 1, count, true)).toBe(1);
      expect(pileAt(0, half, count, true)).toBe(1);
      expect(pileAt(1, half, count, true)).toBe(0);
      expect(pileAt(0, count - 1, count, true)).toBe(1);
    }
  });

  it("always has one pile on each side", () => {
    for (const swap of [true, false])
      for (let sorted = 0; sorted <= SORT_COUNT; sorted++) expect(pileAt(0, sorted, SORT_COUNT, swap)).not.toBe(pileAt(1, sorted, SORT_COUNT, swap));
  });

  it("sends the original piles, whatever the screen looked like", () => {
    expect(play(DECK, false).sent).toEqual(DECK);
    expect(play(DECK, true).sent).toEqual(DECK);
  });

  it("makes the thumbs do the opposite in the second half", () => {
    const { tapped } = play(DECK, true);
    expect(tapped.slice(0, 8)).toEqual(DECK.slice(0, 8));
    expect(tapped.slice(8)).toEqual(DECK.slice(8).map((p) => 1 - p));
  });

  it("marks someone who never noticed the swap as wrong from there on", () => {
    const sent = DECK.map((side, i) => pileAt(side, i, DECK.length, true));
    expect(sent.slice(0, 8)).toEqual(DECK.slice(0, 8));
    expect(sent.slice(8).every((pile, i) => pile !== DECK[8 + i])).toBe(true);
  });

  it("trades places exactly once, on the answer that fills the first half", () => {
    const at = Array.from({ length: SORT_COUNT + 1 }, (_, i) => i).filter((i) => tradesAt(i, SORT_COUNT, true));
    expect(at).toEqual([8]);
    expect(Array.from({ length: SORT_COUNT + 1 }, (_, i) => i).some((i) => tradesAt(i, SORT_COUNT, false))).toBe(false);
  });

  it("starts the other way around for a phone that comes back in the second half", () => {
    expect(swappedAfter(12, SORT_COUNT, true)).toBe(true);
    expect(swappedAfter(4, SORT_COUNT, true)).toBe(false);
    expect(swappedAfter(0, 1, true)).toBe(false);
  });
});
