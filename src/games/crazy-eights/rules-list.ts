/**
 * Crazy Eights: the house rules a match can grow, in words. What each one does to the table is in
 * effects.ts, except for the nines and the jacks: they only change what fits, which is in state.ts.
 */

import { rankOf, type Card, type Rank } from "@/cards/cards";
import { shuffle, type Rng } from "@/game/rng";

export type RuleId = "twos" | "threes" | "fours" | "fives" | "sixes" | "sevens" | "nines" | "tens" | "jacks" | "queens" | "kings" | "aces";

export interface HouseRule {
  id: RuleId;
  /** The cards it is about: every one of this rank. */
  rank: Rank;
  /** Short enough for a list on the TV: "Sevens swap hands". */
  name: string;
  /** What happens, in one plain sentence. */
  text: string;
}

export const HOUSE_RULES: readonly HouseRule[] = [
  { id: "twos", rank: "2", name: "Twos bite", text: "A two makes the next player take two cards, unless they answer with a two of their own." },
  { id: "threes", rank: "3", name: "Threes for everybody", text: "After a three, everybody else draws a card." },
  { id: "fours", rank: "4", name: "Fours go again", text: "Whoever plays a four has another turn straight away." },
  { id: "fives", rank: "5", name: "Fives point a finger", text: "Whoever plays a five chooses somebody, and that player draws a card." },
  { id: "sixes", rank: "6", name: "Sixes are a present", text: "Whoever plays a six gives a card from their hand to the player on their left." },
  { id: "sevens", rank: "7", name: "Sevens swap hands", text: "Whoever plays a seven may swap hands with anybody." },
  { id: "nines", rank: "9", name: "Nines are strict", text: "On a nine you have to follow suit or play an eight, and another nine won't do." },
  { id: "tens", rank: "T", name: "Tens move along", text: "After a ten, everybody passes a card to the next player, all at the same time." },
  { id: "jacks", rank: "J", name: "Jacks make friends", text: "A red jack goes on any red card, and a black jack on any black one." },
  { id: "queens", rank: "Q", name: "Queens skip", text: "A queen skips the next player." },
  { id: "kings", rank: "K", name: "Kings tidy up", text: "After a king, whoever holds the most cards puts one under the pile, unless it's a tie." },
  { id: "aces", rank: "A", name: "Aces turn the table", text: "An ace makes the game go the other way round." },
];

/** The usual ones, for people who don't want any surprises. */
export const CLASSIC: readonly RuleId[] = ["twos", "queens", "aces"];

/** How many rules the winner of a hand can choose from. */
export const ON_OFFER = 3;

/**
 * Whether a rule is any good with this many players. With two, a queen or an ace would only be another
 * four, and a five another three. With more than four, threes bring so many cards to the table that a
 * hand takes half as long again, or even twice as long.
 */
function worthOffering(id: RuleId, players: number): boolean {
  if (id === "threes") return players <= 4;
  return players > 2 || !["fives", "queens", "aces"].includes(id);
}

/** One rule, worded for this many players. */
export function houseRule(id: RuleId, players: number): HouseRule {
  const rule = HOUSE_RULES.find((r) => r.id === id)!;
  return id === "aces" && players === 2 ? { ...rule, text: "With only two players, an ace skips the other one." } : rule;
}

/** The rule about this card, in force or not. Eights have none, because they are always wild. */
export function ruleAbout(card: Card): RuleId | undefined {
  return HOUSE_RULES.find((r) => r.rank === rankOf(card))?.id;
}

/** Three rules that aren't in force yet, by chance. */
export function drawOffer(inForce: readonly RuleId[], players: number, rng: Rng): RuleId[] {
  const free = HOUSE_RULES.map((r) => r.id).filter((id) => !inForce.includes(id) && worthOffering(id, players));
  return shuffle(free, rng).slice(0, ON_OFFER);
}
