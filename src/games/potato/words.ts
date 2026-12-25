/** The one line of text on the TV, for every moment. Made from public things only. */

import type { PlayerId, Seat } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { names as listed } from "@/party/rules";
import type { Contest } from "./content";
import { ROUNDS, type Outcome, type Side } from "./engine";

/** Read out before anybody runs. The second line is the only rule that isn't a joke. */
export const BRIEF_LINE = "These are the first four contests. Go and get things that could win.";
export const SAFETY_LINE = "Nothing sharp, hot, alive, breakable or somebody's favorite.";
/** In the swap, once everybody has seen what is coming. */
export const HAND_LINE = "Now hand it over.";
/** In the last contest, once everybody knows what it is. */
export const KEEP_LINE = "Keep one. Put the rest down.";

/** On the phones, where there is room for a kindness. */
export const DASH_HELP = "Can't run? Anything you can reach from the couch counts.";
export const DO_HELP = "Rather not kneel or hurry? Borrow somebody's hands and feet.";

const NUMBER = ["no", "one", "two", "three", "four", "five", "six"];
export const numberWord = (n: number): string => NUMBER[n] ?? String(n);

export interface Talk {
  seats: readonly Pick<Seat, "id" | "name">[];
  sides: readonly Side[];
  /** For picking one of several ways to say it; fixed for the contest. */
  mood: number;
}

/** Names that a line never breaks in the middle: "Grandma Jo" stays on one line. */
export const whole = <S extends { name: string }>(seats: readonly S[]): S[] => seats.map((s) => ({ ...s, name: s.name.replaceAll(" ", "\u00a0") }));

const members = (t: Talk, ids: readonly PlayerId[]) => t.sides.filter((s) => ids.includes(s.id)).flatMap((s) => s.who);
const sideNames = (t: Talk, ids: readonly PlayerId[]) => listed(members(t, ids), t.seats);
const pick = (t: Talk, ways: readonly string[]) => ways[t.mood % ways.length];

export function dashLine(t: Talk, things: number, away: readonly PlayerId[]): string {
  if (away.length === 0) return "Sit down. Put your things in front of you.";
  if (away.length === 1 && t.seats.length > 2) return `Everybody is back except ${listed(away, t.seats)}.`;
  return `Go and get ${numberWord(things)} things that fit in one hand. A bag of things is a bag.`;
}

export function thinkLine(round: number, swap: boolean): string {
  if (swap) return "This time you pick for somebody else. Check your phone.";
  if (round === ROUNDS) return "Last one, double points. Pick up everything you have left.";
  return round === 1 ? "Pick one of your objects. Hide it behind your back." : "Pick an object. Behind your back.";
}

/** Who decides, if it isn't everybody: "Cy decides." With one judge the whole room should be staring at Cy. */
const deciding = (t: Talk, judges: readonly PlayerId[]) => (judges.length === 1 ? `${listed(judges, t.seats)} decides.` : "The others decide.");

/** `judges`: the ones who weren't in it. Empty if everybody was. */
export function againLine(t: Talk, top: readonly PlayerId[], judges: readonly PlayerId[]): string {
  if (judges.length) return `One more time, just ${sideNames(t, top)}. ${deciding(t, judges)}`;
  return "One more time, all of you. Nobody votes for themselves.";
}

/** The question on the phones while they do it, and on the TV if hardly anybody has answered by the end. */
export function wonLine(t: Talk, judges: readonly PlayerId[], rematch: boolean, silly: boolean): string {
  if (rematch && judges.length) return `Who won? ${deciding(t, judges)}`;
  if (silly) return "Who wins this one? Not yourself.";
  return rematch ? "Who won? Not yourself this time." : "Who won?";
}

/** `giver`: in the swap, the side that picked the winner's object. */
export function resultLine(t: Talk, o: Outcome, c: Pick<Contest, "silly">, giver: PlayerId | null): string {
  const who = sideNames(t, o.top);
  const one = members(t, o.top).length === 1;
  const wins = one ? "wins" : "win";
  if (o.kind === "void") return "Fewer than two of you voted. The museum moves on.";
  if (o.kind === "tie") return `Too close to call. ${who} ${one ? "goes" : "go"} again.`;
  if (o.kind === "split") return "Tied, on points as well. They split the points and keep their objects.";
  if (o.asleep.length && o.asleep.length === members(t, o.top).length) return `${who} ${wins}, without one tap on the phone. Name it to claim the points.`;
  if (o.behind) return `It's a tie, so the museum sides with whoever is behind: ${who}.`;
  // The TV turns the whole room round to the favorite, so that is what the line is about.
  if (o.flop && o.favorite) {
    const fans = sideNames(t, [o.favorite]);
    return pick(t, [`The crowd was for ${fans}. The crowd was wrong.`, `So much for ${fans}. It goes to ${who}.`, `${fans} had the fans. ${who} had the right object.`]);
  }
  if (giver && giver !== o.top[0]) {
    const from = sideNames(t, [giver]);
    return pick(t, [`${who} ${wins} with something ${from} picked. That can't have been the plan.`, `${from} picked it. ${who} made it work.`, `It goes to ${who}, and it was ${from}'s idea.`]);
  }
  if (o.upset && o.right.length > 0) return pick(t, [`Nobody believed in ${who} except ${who}.`, ...(one ? [`${who} backed ${who}. ${who} was right.`, `One person was sure about ${who}. It was ${who}.`] : [])]);
  if (o.upset) return pick(t, [`Nobody saw that coming. Not even ${who}.`, `${who} ${wins}. Nobody had backed ${who}.`, one ? `Zero backers. One winner. It's ${who}.` : `Zero backers, and it still goes to ${who}.`]);
  if (c.silly) return pick(t, [`The room has taste. It goes to ${who}.`, `It goes to ${who}, and rightly so.`, `The room has spoken. It goes to ${who}.`]);
  return pick(t, [`It goes to ${who}.`, `${who}. No further questions.`, `It goes to ${who}, fair and square.`, `That one was all ${who}.`]);
}

/** Contests in which they go one after the other: whose parcel says 1. A pair is too long for the plate. */
export function turnLine(first: readonly string[], now: boolean): string {
  const line = `${first[0]} ${now ? "goes" : "went"} first`;
  return first.length > 1 || ems(line) > 15 ? "One at a time" : line;
}

/** Where a line of text may end, best places first. */
const CUTS = [/[.!?] /g, /, /g, / /g] as const;

/** Text for the TV, in one line of `room` ems or else in two. The first one ends with a sentence if both fit then, or at least with a comma. */
export function oneOrTwo(text: string, room: number): string[] {
  let lines = [text];
  const longest = () => Math.max(...lines.map(ems));
  for (const cut of CUTS) {
    if (longest() <= room) break;
    for (const { index, 0: end } of text.matchAll(cut)) {
      const two = [text.slice(0, index + end.length - 1), text.slice(index + end.length)];
      if (Math.max(...two.map(ems)) < longest()) lines = two;
    }
  }
  return lines;
}

/** Over half of them have voted. */
export const CALLING_LINE = "Last votes.";
/** All of them have. */
export const ALL_IN_LINE = "All votes are in.";

/** While the last taps are still on their way. */
export const LOCKED_LINE = { back: "Good. To the floor.", do: "That's it. Hands off.", judge: "Counting.", name: "Hammering." } as const;

export function nameLine(t: Talk, winner: PlayerId, owner: PlayerId): string {
  const who = sideNames(t, [winner]);
  const question = owner === winner ? `${who}, what is it?` : `${who}, what did ${sideNames(t, [owner])} give you?`;
  // Two pairs of long names are all that fits on one line.
  return ems(question) > 27 ? question : `The museum is taking it. ${question}`;
}

export const ownerLine = (t: Talk, side: PlayerId): string => `On loan from ${sideNames(t, [side])}`;

/** Something for the family to discuss afterwards: who kept voting for somebody who hadn't won. Null if everybody behaved. */
export function gossipLine(t: Talk, wrong: Readonly<Record<PlayerId, Readonly<Record<PlayerId, number>>>>): string | null {
  let worst: { by: PlayerId; on: PlayerId; n: number } | null = null;
  for (const [by, on] of Object.entries(wrong)) for (const [side, n] of Object.entries(on)) if (n >= 2 && n > (worst?.n ?? 0)) worst = { by, on: side, n };
  if (!worst) return null;
  const who = listed([worst.by], t.seats);
  const times = worst.n === 2 ? "twice" : `${numberWord(worst.n)} times`;
  if (members(t, [worst.on]).includes(worst.by)) return `${who} voted for ${who} ${times}. It didn't help.`;
  return `${who} voted for ${sideNames(t, [worst.on])} ${times}. ${worst.n === 2 ? "Both" : "All"} wrong.`;
}

/** The hub gives the last line one row beside its buttons. Anything wider than this is cut off, in ems. */
const HEADLINE_ROOM = 20;

/** The last line of the game: the museum gets a mention if there is room for one. */
export function headline(winners: readonly PlayerId[], best: number, pieces: number, seats: readonly Pick<Seat, "id" | "name">[]): string {
  const who = listed(winners, seats);
  if (winners.length > 1) return [`${who} share it with ${best}`, `${who} share it`].find((x) => ems(x) <= HEADLINE_ROOM) ?? `Shared, with ${best} each`;
  const short = `${who} wins with ${best}`;
  const full = `${short} and ${numberWord(pieces)} ${pieces === 1 ? "exhibit" : "exhibits"}`;
  return ems(full) <= HEADLINE_ROOM ? full : short;
}
