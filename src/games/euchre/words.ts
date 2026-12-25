/** What the screens say. Kept in one place so that the TV and the phones never disagree. */

import { SUIT_NAMES, twin, type Card, type Suit } from "./cards";
import type { Call, HandResult } from "./engine";
import type { View } from "./rules";

export const suitName = (suit: Suit): string => SUIT_NAMES[suit];
export const suitTitle = (suit: Suit): string => SUIT_NAMES[suit][0].toUpperCase() + SUIT_NAMES[suit].slice(1);

const COUNT = ["no", "one", "two", "three", "four", "five", "six"];
export const count = (n: number): string => COUNT[n] ?? String(n);
export const tricksWord = (n: number): string => `${count(n)} ${n === 1 ? "trick" : "tricks"}`;
export const pointsWord = (n: number): string => `${n} ${n === 1 ? "point" : "points"}`;

/** What somebody says out loud at the table. */
export function spoken(call: Call, dealer: number): string {
  if (call.say === "pass") return "Pass";
  const alone = call.alone ? ", alone" : "";
  if (call.say === "order") return call.seat === dealer ? `I'll pick it up${alone}` : `Pick it up${alone}`;
  return `${suitTitle(call.suit!)}${alone}`;
}

/** The one-word verdict on a hand. */
export function verdict(result: HandResult): { stamp: string; tone: "mint" | "gold" | "coral" } {
  switch (result.kind) {
    case "made":
      return { stamp: "Made it", tone: "mint" };
    case "march":
      return { stamp: "All five", tone: "gold" };
    case "loner":
      return { stamp: "Alone, all five", tone: "gold" };
    case "euchre":
      return { stamp: "Euchred", tone: "coral" };
  }
}

/** "Ana and Bo called hearts and took two tricks." */
export function story(result: HandResult, names: readonly string[]): string {
  const makers = result.alone ? names[result.maker] : `${names[result.maker]} and ${names[(result.maker + 2) % 4]}`;
  const took = tricksWord(result.tricks[result.maker % 2]);
  const verb = result.alone ? "went alone in" : "played";
  const line = `${makers} ${verb} ${suitName(result.trump)} and took ${took}.`;
  if (result.kind === "euchre" && result.loneDefender !== null) return `${line} ${names[result.loneDefender]} stopped them single-handed.`;
  return line;
}

/** One point short of winning. Players say this side is "in the barn". */
export const inTheBarn = (view: Pick<View, "score" | "rules">, team: 0 | 1): boolean => view.score[team] === view.rules.target - 1;

/** The seven trumps from the top, for the card order on phones. */
export const trumpOrder = (trump: Suit): readonly Card[] => [`J${trump}`, `J${twin(trump)}`, `A${trump}`, `K${trump}`, `Q${trump}`, `T${trump}`, `9${trump}`];
