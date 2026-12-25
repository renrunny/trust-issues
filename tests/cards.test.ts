import { describe, expect, it } from "vitest";
import { byRank, bySuit, cardName, cardShort, dealAll, dealSome, holds, pack, without } from "@/cards/cards";
import { follow, fromSeat, ledSuit, nextSeat, winning, type Play } from "@/cards/tricks";

const t = (...cards: string[]): Play[] => cards.map((card, i) => ({ seat: `p${i + 1}`, card }));

describe("the pack", () => {
  it("has 52 different cards, and jokers or a second pack on request", () => {
    expect(new Set(pack()).size).toBe(52);
    expect(new Set(pack({ jokers: 2 })).size).toBe(54);
    expect(new Set(pack({ packs: 2, jokers: 2 })).size).toBe(108);
    expect(pack({ ranks: ["9", "T", "J", "Q", "K", "A"] })).toHaveLength(24);
  });
  it("names cards in words", () => {
    expect(cardName("QS")).toBe("queen of spades");
    expect(cardShort("TD'")).toBe("10♦");
    expect(cardName("X1")).toBe("joker");
  });
  it("deals round the table", () => {
    const hands = dealAll(pack(), 5);
    expect(hands.map((h) => h.length)).toEqual([11, 11, 10, 10, 10]);
    const { hands: some, stock } = dealSome(pack(), 4, 7);
    expect(some.every((h) => h.length === 7)).toBe(true);
    expect(stock).toHaveLength(24);
    expect(new Set([...some.flat(), ...stock]).size).toBe(52);
  });
  it("sorts for holding", () => {
    expect(bySuit(["2D", "AS", "3H", "KS", "9C"])).toEqual(["AS", "KS", "3H", "9C", "2D"]);
    expect(bySuit(["2D", "AS", "3H"], "D")).toEqual(["2D", "AS", "3H"]);
    expect(byRank(["AS", "3H", "3S"])).toEqual(["3S", "3H", "AS"]);
  });
  it("takes cards out, and refuses cards that aren't there", () => {
    expect(without(["AS", "2S", "3S"], ["2S"])).toEqual(["AS", "3S"]);
    expect(() => without(["AS"], ["2S"])).toThrow();
    expect(holds(["AS", "2S"], ["AS", "AS"])).toBe(false);
    expect(holds(["AS", "2S"], ["2S", "AS"])).toBe(true);
  });
});

describe("tricks", () => {
  it("goes to the highest card of the suit led", () => {
    expect(winning(t("5H", "KH", "AS", "2H"))?.seat).toBe("p2");
    expect(winning([])).toBeNull();
  });
  it("goes to the highest trump, if there is one", () => {
    expect(winning(t("AH", "2S", "KH", "9S"), { trumps: "S" })?.seat).toBe("p4");
  });
  it("lets a game decide what counts as which suit", () => {
    // The jack of clubs counts as a spade, and beats the ace.
    const suit = (c: string) => (c === "JC" ? "S" : c[1]) as "S" | "H" | "D" | "C";
    const rank = (c: string) => (c === "JC" ? 20 : "23456789TJQKA".indexOf(c[0]));
    expect(winning(t("AH", "AS", "JC"), { trumps: "S", suit, rank })?.seat).toBe("p3");
    expect(follow(["JC", "2C"], t("AS"), { suit })).toEqual(["JC"]);
    expect(ledSuit(t("JC"), { suit })).toBe("S");
  });
  it("makes you follow suit if you can", () => {
    expect(follow(["2H", "AS"], t("KH"))).toEqual(["2H"]);
    expect(follow(["2C", "AS"], t("KH"))).toEqual(["2C", "AS"]);
  });
  it("goes round the table", () => {
    const seats = ["a", "b", "c"];
    expect(nextSeat(seats, "c")).toBe("a");
    expect(nextSeat(seats, "a", -1)).toBe("c");
    expect(fromSeat(seats, "b")).toEqual(["b", "c", "a"]);
  });
});
