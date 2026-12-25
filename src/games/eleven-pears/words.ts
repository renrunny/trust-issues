/** Every sentence the game puts together, for the TV and for phones. Pure. */

import type { PlayerId, Seat } from "@/hub/contract";
import { names as listNames } from "@/party/rules";
import { AMOUNTS, DISHES, TOO_FEW, TOO_MANY } from "./content";
import { ORDERS, planOf, type Beat, type Food, type Match, type Mode, type Plate } from "./engine";

type Named = readonly Pick<Seat, "id" | "name">[];

/** Said on the TV before the first course, one after the other. */
export const INTRO: readonly string[] = [
  "Your phone will show you an order for one person at this table.",
  "On the fourth beat, everybody says theirs. All at once.",
  "Somebody is ordering from you, too. Bring them what you heard.",
];

export interface Card {
  title: string;
  /** Why, and how to say it. */
  line: string;
  /** The same in a few letters, for a sign on the wall. */
  sign: string;
}

/** The card that opens a course. */
export function courseCard(mode: Mode, quiet: boolean): Card {
  switch (mode) {
    case "whisper":
      return { title: "Appetizers", line: "Somebody is asleep upstairs. Whisper your order: all air, no voice.", sign: "Whisper" };
    case "shout":
      return quiet
        ? { title: "Main course", line: "The kitchen is loud. Shout your order, in a whisper.", sign: "Shout quietly" }
        : { title: "Main course", line: "The kitchen is loud. Shout your order.", sign: "Shout" };
    case "opera":
      return quiet
        ? { title: "Live music", line: "The owner loves opera. Sing your order, in a whisper.", sign: "Sing quietly" }
        : { title: "Live music", line: "The owner loves opera. Sing your order.", sign: "Sing" };
    case "lips":
      return { title: "Dessert", line: "The owner has a headache. Lips only, and take turns. Double points, then triple.", sign: "Lips only" };
  }
}

/** What stands above a name on the phone of whoever has to order. */
export function verb(mode: Mode, quiet: boolean): string {
  if (mode === "whisper") return "Whisper to";
  if (mode === "lips") return "Lips only, to";
  const how = mode === "shout" ? "Shout" : "Sing";
  return quiet ? `${how} in a whisper to` : `${how} to`;
}

/** What stands above the name of whoever orders from me. */
export const earVerb = (mode: Mode): string => (mode === "lips" ? "Read the lips of" : "Listen to");

/** The job of somebody who has nothing to say and nothing to hear in a second helping. */
export const fanJob = (mode: Mode): string => (mode === "lips" ? "Freeze. Not a muscle." : "You are the kitchen fan. Hum.");

/** "seven bears" */
export const phrase = (f: Food): string => `${AMOUNTS[f.number].word} ${DISHES[f.dish].word}`;

/** The kitchen's remark on a wrong plate. `turn` goes round, so that no remark about numbers comes twice in a game. */
export function kitchenNote(p: Plate, turn: number): string {
  if (!p.served) return "";
  if (p.served.dish !== p.ordered.dish) return DISHES[p.served.dish].note;
  const more = Number(AMOUNTS[p.served.number].sign) > Number(AMOUNTS[p.ordered.number].sign);
  const lines = more ? TOO_MANY : TOO_FEW;
  return lines[turn % lines.length];
}

export const LINES = {
  first: "Read it, then hide it. Lean if you like, but stay in your seat.",
  read: "Read your order, then hide it. Keep a straight face.",
  special: "House special. Everybody ordered almost the same thing.",
  halves: "The kitchen can't hear a thing. This time, take turns.",
  lips: "Read your order, then hide it. Your phone says when it's your turn.",
  last: "Last order. One go only. Triple points.",
  pick: "Not a word now. What did they order?",
  lock: "Lids on.",
  over: "The kitchen is closed.",
} as const;

/** While people read an order for the first time. */
export function readLine(n: number, turns: number): string {
  const { mode, special } = planOf(n);
  if (n >= ORDERS) return LINES.last;
  if (mode === "lips") return LINES.lips;
  if (special) return LINES.special;
  if (turns > 1) return LINES.halves;
  return n <= 2 ? LINES.first : LINES.read;
}

/** Why an order has to be repeated. It is never the fault of whoever asked. "Gran's slip", "5 slips" and "every slip" all have to fit. */
export const EXCUSES: readonly ((slip: string) => string)[] = [
  (slip) => `The kitchen lost ${slip}.`,
  (slip) => `A goat ate ${slip}.`,
  (slip) => `The chef dropped ${slip} in the soup.`,
  (slip) => `The fan blew ${slip} out the window.`,
  (slip) => `Somebody wrapped a sandwich in ${slip}.`,
  (slip) => `The dishwasher got ${slip}.`,
  (slip) => `The chef lit the stove with ${slip}.`,
];

/** A line of the TV has two rows, and this is what goes into them. */
const LONGEST = 105;

/**
 * Before a second helping: whose fault it was (the kitchen's), and what
 * everybody does now. `speakers` say their order again. They are more than the
 * ones whose waiter `asked` if somebody tapped nothing at all, so they are
 * named, or else sent to their phones: nobody who has to speak may be told to hum.
 */
export function againLine(who: { asked: readonly PlayerId[]; speakers: readonly PlayerId[]; fans: number; people: number }, mode: Mode, turn: number, seats: Named): string {
  const { asked, speakers, fans, people } = who;
  const some = asked.length < 2 ? "a slip" : `${asked.length} slips`;
  // No name may end up in front of a period: somebody is called "J. R."
  const theirs = `${asked.map((id) => `${listNames([id], seats)}'s`).join(" and ")} ${asked.length === 1 ? "slip" : "slips"}`;
  const again = speakers.length === people ? "Once more, everybody." : speakers.length > 2 ? "Once more, if your phone says so." : speakers.length ? `${listNames(speakers, seats)}, once more.` : "";
  const line = (slip: string) => {
    // "Everybody else" is only right if everybody with something to do is in the sentence.
    const named = slip === theirs && asked.length === speakers.length;
    const others = !fans || !again ? "" : mode === "lips" ? "Everybody else, freeze." : named ? "Everybody else, hum." : `Kitchen ${fans === 1 ? "fan" : "fans"}, hum.`;
    return [EXCUSES[turn % EXCUSES.length](slip), again, others].filter(Boolean).join(" ");
  };
  if (asked.length === people) return line("every slip");
  const full = line(asked.length === 1 || asked.length === 2 ? theirs : some);
  return full.length <= LONGEST ? full : line(some);
}

/** "Gran ordered seven bears." Said before the lid goes up. */
const orderedLine = (p: Plate, seats: Named): string => `${listNames([p.guest], seats)} ordered ${phrase(p.ordered)}.`;
/** "Dad brought eleven pears." Said with the lid, never before. */
export const broughtLine = (p: Plate, seats: Named): string => `${listNames([p.waiter], seats)} brought ${p.served ? phrase(p.served) : "nothing"}.`;

/** The line on the TV while a beat of the show plays. A wrong plate has a second one, broughtLine(), for when its lid is up. */
export function beatLine(b: Beat, plates: readonly Plate[], seats: Named): string {
  const mine = b.plates.map((i) => plates[i]);
  const waiters = listNames(mine.map((p) => p.waiter), seats);
  switch (b.kind) {
    case "full":
      return "Every plate is right. The chef has to sit down for a minute.";
    case "right":
      if (mine.length === 1) return `${waiters} brought exactly what ${listNames([mine[0].guest], seats)} ordered.`;
      return mine.length > 4 ? "These plates are exactly right." : `${waiters} brought exactly what was ordered.`;
    case "empty":
      if (mine.length === plates.length) return "Nobody brought anything. The kitchen has gone home.";
      return mine.length > 3 ? "Several plates came out empty." : `${waiters} brought nothing.`;
    case "small":
      return mine.length === 1 ? "This plate came out a little different." : "These plates came out a little different.";
    case "wrong":
      return orderedLine(mine[0], seats);
  }
}

/** The headline on a phone about the plate its owner brought. */
const VERDICT: Record<Match, string> = {
  both: "Perfect plate",
  number: "Right number, wrong dish",
  dish: "Right dish, wrong number",
  none: "A different meal entirely",
};

/** `took`: they tapped something in this order, even if it was only "hear it again". */
export const wonTitle = (brought: Plate, took: boolean): string => (brought.served ? VERDICT[brought.match] : took ? "The kitchen closed on you" : "You never brought anything");

/** Both halves of what happened to me: what I brought, and what I got. */
export function wonLines(brought: Plate, got: Plate, took: boolean, seats: Named): string[] {
  const guest = listNames([brought.guest], seats);
  const waiter = listNames([got.waiter], seats);
  const first = !brought.served
    ? `${guest} wanted ${phrase(brought.ordered)}.`
    : brought.match === "both"
      ? `${guest} wanted ${phrase(brought.ordered)}, and got them.`
      : `${guest} wanted ${phrase(brought.ordered)}. You brought ${phrase(brought.served)}.`;
  const second = !got.served ? `${waiter} never brought yours.` : got.match === "both" ? `${waiter} understood you perfectly.` : `${waiter} brought you ${phrase(got.served)}.`;
  return took || got.points === 0 ? [first, second] : [first, second, "No plate from you, no points for you."];
}

/** How often one person understood another tonight. Key "guest>waiter". */
export type Talk = Record<string, { times: number; right: number }>;

/**
 * What the slate says in the last picture: two people who always understood each
 * other, or else the best pair of ears tonight, or else two people between whom
 * nothing ever arrived, or else the count. Null if nothing was served. Every one
 * of them is about a pair and never about one person who didn't get it.
 */
export function slateLine(talk: Talk, night: { plates: number; right: number }, seats: Named): string | null {
  const ways = Object.entries(talk).map(([key, t]) => {
    const [guest, waiter] = key.split(">");
    return { guest, waiter, ...t };
  });
  const most = <T extends { times: number }>(list: T[]): T | undefined => list.filter((p) => p.times >= 2).sort((a, b) => b.times - a.times)[0];

  const pairs = ways.map((p) => {
    const back = talk[`${p.waiter}>${p.guest}`];
    return { ids: [p.guest, p.waiter], both: !!back, times: p.times + (back?.times ?? 0), right: p.right + (back?.right ?? 0) };
  });

  const close = most(pairs.filter((p) => p.both && p.right === p.times));
  if (close) return `${listNames(close.ids, seats)} understood each other every time.`;
  const ears = most(ways.filter((p) => p.right === p.times));
  if (ears) return `${listNames([ears.waiter], seats)} understood every word ${listNames([ears.guest], seats)} said.`;
  const lost = most(pairs.filter((p) => p.right === 0));
  if (lost) return `Between ${listNames(lost.ids, seats)}, not one plate arrived in one piece.`;

  const { plates, right } = night;
  if (!plates) return null;
  if (plates === 1) return `The only plate tonight was ${right ? "right" : "wrong"}.`;
  if (!right) return `Not one of ${plates} plates was right.`;
  return right === 1 ? `1 plate out of ${plates} was right.` : `${right} of ${plates} plates were right.`;
}
