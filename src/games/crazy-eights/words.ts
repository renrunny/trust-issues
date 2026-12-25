/** What both screens say about the table, and the few things they work out for themselves. */

import { RANKS, rankLabel, rankName, rankOf, SUIT_NAMES, SUITS, suitOf, type Suit } from "@/cards/cards";
import type { PlayerId } from "@/hub/contract";
import type { View } from "./rules";

export type Rule = View["rules"][number];
/** A rule on offer has nobody's name on it yet. */
export type Offered = Omit<Rule, "by">;

/** "1 point", "45 points" */
export const points = (n: number): string => `${n} ${n === 1 ? "point" : "points"}`;
export const cards = (n: number): string => `${n} ${n === 1 ? "card" : "cards"}`;

/** Something that fits: any card of a suit, or any card of a rank. */
export type Fitting = { suit: Suit } | { rank: string; colour?: "red" | "black" };

/** `wanted` as things to look at instead of words. The rules have worked out what fits, so this only reads it. */
export function fitting({ wanted }: Pick<View, "wanted">): Fitting[] {
  return wanted.split(/, | or /).map((way): Fitting => {
    const words = way.split(" ");
    const last = words.at(-1)!;
    const suit = SUITS.find((s) => SUIT_NAMES[s] === `${last}s`);
    if (suit) return { suit };
    const rank = RANKS.find((r) => rankName(r) === last)!;
    const colour = words[1] === "red" || words[1] === "black" ? words[1] : undefined;
    return { rank: rankLabel(rank), colour };
  });
}

/** A jack that only its colour let in. The view has no word for it, because nothing happens to anybody. */
function madeFriends(view: View): boolean {
  const [before, jack] = view.recent.slice(-2);
  return !!jack && view.rules.some((r) => r.id === "jacks") && rankOf(jack) === "J" && suitOf(before) !== suitOf(jack) && !"J8".includes(rankOf(before));
}

/** The rule that is at work right now, for lighting up its sign. */
export function atWork(view: View): Rule["id"] | null {
  if (view.choice) return view.choice.rule.id;
  const { kind, effect } = view.last;
  if (view.phase !== "turn" || (kind !== "play" && kind !== "choice")) return null;
  if (!effect && !madeFriends(view)) return null;
  return view.rules.find((r) => r.rank === rankOf(view.top))?.id ?? null;
}

/** What the last card asks for or has just done, in a few words for the couch. */
export function sticker(view: View, name: (id: PlayerId) => string): { text: string; tone?: "coral" } | null {
  const { last, choice } = view;
  if (choice) return { text: asks(view, name) };
  if (view.phase !== "turn") return null;
  const target = last.target ? name(last.target) : "";
  switch (last.effect) {
    case "skip":
      return { text: `${target} is skipped!`, tone: "coral" };
    case "turn":
      return { text: "The other way round!" };
    case "again":
      return { text: `${name(last.who)} goes again!` };
    case "strict":
      return { text: "Nines are strict!" };
    case "draw":
      return drawn(view, target);
    case "give":
      return { text: `A present for ${target}!` };
    case "swap":
      return { text: "Hands swapped!" };
    case "keep":
      return { text: "No swap this time" };
    case "pass":
      return { text: "Every card moves along!" };
    case "tidy":
      return { text: `${target} is one card lighter` };
    default:
      return last.kind === "play" && madeFriends(view) ? { text: "Jacks make friends!" } : null;
  }
}

function drawn({ last, players }: View, target: string) {
  const got = (last.moved ?? []).filter((m) => m.from === "stock" && m.cards > 0).length;
  if (last.kind === "choice") return got ? ({ text: `${target} draws one!`, tone: "coral" } as const) : null;
  return got === players.length - 1 ? ({ text: "Everybody draws!", tone: "coral" } as const) : null;
}

/** The question that a card puts to somebody. */
function asks({ choice, players }: View, name: (id: PlayerId) => string): string {
  const { rule, by, waiting } = choice!;
  switch (rule.id) {
    case "fives":
      return "Who draws a card?";
    case "sixes": {
      // Always to the left, and seats run clockwise.
      const at = players.findIndex((p) => p.id === by);
      return `A present for ${name(players[(at + 1) % players.length].id)}`;
    }
    case "sevens":
      return "Swap hands with whom?";
    case "tens":
      return "Everybody passes one on";
    case "kings":
      return `${name(waiting[0] ?? by)} tidies up`;
  }
}
