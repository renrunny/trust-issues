/** What the screens say. Kept in one place so that the TV and the phones never disagree. */

import { by, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { cardName, isLeft, isRight, isTrump, power, printedSuit, SUIT_NAMES, suitIn, twin, type Card, type Suit } from "./cards";
import { leftOf, teamOf, type Call, type HandResult, type Play, type Seat } from "./engine";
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

/** The same on a phone, which belongs to one of the two sides. */
export function verdictFor(result: HandResult, seat: Seat, names: readonly string[]): { stamp: string; tone: "mint" | "gold" | "coral" } {
  const ours = teamOf(seat) === result.team;
  switch (result.kind) {
    case "made":
      return ours ? { stamp: "You made it!", tone: "mint" } : { stamp: "They made it", tone: "coral" };
    case "march":
      return ours ? { stamp: "All five!", tone: "gold" } : { stamp: "They took all five", tone: "coral" };
    case "loner":
      return result.maker === seat ? { stamp: "All five, alone!", tone: "gold" } : { stamp: `${names[result.maker]}, all alone!`, tone: ours ? "gold" : "coral" };
    case "euchre":
      return ours ? { stamp: "You euchred them!", tone: "gold" } : { stamp: "You got euchred!", tone: "coral" };
  }
}

/** The callers can't get to three any more: this trick was the one that did it. */
export const sealed = (view: Pick<View, "phase" | "maker" | "tricks" | "tookBy">): boolean =>
  view.phase === "trick" && view.maker !== null && view.tookBy[1 - teamOf(view.maker)] === 3 && teamOf(view.tricks.at(-1)!.winner) !== teamOf(view.maker);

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

/** Whoever is ahead in a trick, also one that is still being played. */
export function ahead(trick: readonly Play[], trump: Suit | null): Play | null {
  if (!trick.length) return null;
  const led = suitIn(trick[0].card, trump);
  return trick.reduce((best, p) => (power(p.card, trump, led) > power(best.card, trump, led) ? p : best));
}

/** "the right bower", or simply "the ten of hearts" */
export const calledCard = (card: Card, trump: Suit | null): string => (isRight(card, trump) ? "the right bower" : isLeft(card, trump) ? "the left bower" : `the ${cardName(card)}`);

/**
 * The hand so far, line by line, for phones without a TV: who said what, who
 * led, who trumped it, who took it. Read off what everybody can see, so it
 * needs no place in the game's state. Of a trick that has been swept up only
 * who took it is left, because whoever looks up after half a minute wants the
 * hand in a few lines, and not every card of it. A line keeps its number.
 */
export function newsOf(view: Pick<View, "hand" | "dealer" | "up" | "calls" | "farmer" | "trump" | "maker" | "alone" | "loneDefender" | "tricks" | "trick" | "phase" | "result" | "rules">, ids: readonly PlayerId[]): News[] {
  const who = (seat: Seat) => by(ids[seat]);
  const lines: string[] = [];
  const old = new Set<number>();
  if (view.phase === "cut") lines.push("The first black jack deals.");
  if (view.up) lines.push(`${who(view.dealer)} deals and turns up the ${cardName(view.up)}.`);
  // It is done on their first turn, so before they say anything.
  const swap = view.calls.findIndex((c) => c.seat === view.farmer);
  const swaps = () => lines.push(`${who(view.farmer!)} swaps three low cards for new ones.`);
  for (const [i, call] of view.calls.entries()) {
    if (i === swap) swaps();
    const dealer = call.seat === view.dealer;
    const alone = call.alone ? " and plays alone" : "";
    if (call.say === "pass") {
      if (!dealer) lines.push(`${who(call.seat)} passes.`);
      else if (call.round === 1) lines.push(`${who(call.seat)} turns it down. Any suit but ${suitName(printedSuit(view.up!))} now.`);
      else lines.push(`Nobody wants it. ${who(leftOf(view.dealer))} deals the next one.`);
    } else if (call.say === "order") {
      lines.push(dealer ? `${who(call.seat)} picks it up${alone}. ${suitTitle(call.suit!)} are trump.` : `${who(call.seat)} orders it up${alone}. ${suitTitle(call.suit!)} are trump.`);
    } else lines.push(`${who(call.seat)} calls ${suitName(call.suit!)}${alone}.`);
  }
  if (view.farmer !== null && swap < 0) swaps();
  if (view.loneDefender !== null) lines.push(`${who(view.loneDefender)} takes ${who(view.maker!)} on alone.`);
  const taken: [number, number] = [0, 0];
  const tell = (plays: readonly Play[]) => {
    plays.forEach((p, i) => {
      const before = ahead(plays.slice(0, i), view.trump);
      const best = ahead(plays.slice(0, i + 1), view.trump) === p;
      if (!before) lines.push(`${who(p.seat)} leads ${calledCard(p.card, view.trump)}.`);
      else if (best && isTrump(p.card, view.trump) && !isTrump(plays[0].card, view.trump)) lines.push(`${who(p.seat)} ${isTrump(before.card, view.trump) ? "trumps it higher" : "trumps it"} with ${calledCard(p.card, view.trump)}.`);
      else lines.push(`${who(p.seat)} ${best ? "beats that with" : "plays"} ${calledCard(p.card, view.trump)}.`);
    });
  };
  for (const [at, t] of view.tricks.entries()) {
    // While a finished trick lies there, its cards are still news.
    if (view.phase !== "trick" || at < view.tricks.length - 1) t.plays.forEach((_, i) => old.add(lines.length + i));
    tell(t.plays);
    const side = teamOf(t.winner);
    taken[side]++;
    const makers = view.maker !== null && teamOf(view.maker) === side;
    const so = makers ? (taken[side] === 3 ? " The callers have made it." : "") : taken[side] === 3 ? " The callers are euchred." : "";
    lines.push(`${who(t.winner)} takes the ${["first", "second", "third", "fourth", "last"][at]} trick with ${calledCard(t.plays.find((p) => p.seat === t.winner)!.card, view.trump)}.${so}`);
  }
  // While a finished trick lies there, it is in both places.
  if (view.phase === "play") tell(view.trick);
  if (view.result) lines.push(`${who(view.result.team as Seat)} and ${who((view.result.team + 2) as Seat)} get ${pointsWord(view.result.points)}.`);
  return lines.map((text, i) => ({ n: view.hand * 100 + i + 1, text })).filter((_, i) => !old.has(i)).slice(-8);
}
