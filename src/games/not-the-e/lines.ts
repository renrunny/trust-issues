/**
 * What the screens say whenever a sentence has to be true in more than one
 * case: with nobody, with one, with everybody, and with whatever letters are
 * left. Safe for the client.
 */

import type { PlayerId, Seat } from "@/hub/contract";
import { names, present } from "@/party/rules";
import { BURN, LATE_FROM, ROUNDS, tied, type Ash } from "./engine";

type People = readonly Seat[];
const NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

const NOISES = ["BZZZ", "GRRR", "MMMM", "PFFF", "SHHH", "VRRR", "ZZZZ", "HUUU", "KLKL"];
/** What a row of the same letter looks like. None of these is a thing on a wall. */
const SHAPES: readonly [string, string][] = [
  ["V", "teeth"],
  ["W", "waves"],
  ["X", "stitches"],
  ["M", "hills"],
  ["J", "hooks"],
  ["Y", "branches"],
  ["Q", "tadpoles"],
  ["I", "stripes"],
  ["O", "bubbles"],
  ["U", "cups"],
];

/** The TV's line while everybody writes. The examples only use letters that are still there. */
export function writeLine(round: number, rounds: number, alive: string): string {
  if (round === 1) return "Look at your phone. Write a clue for your thing.";
  if (round < LATE_FROM) return "Write a clue with what's left.";
  if (round === rounds) return "Seven letters. Everything counts triple.";
  if (round === LATE_FROM) {
    const noise = NOISES.find((n) => [...n].every((c) => alive.includes(c)));
    return `Words are over. Make a noise.${noise ? ` ${noise} counts.` : ""}`;
  }
  const shape = SHAPES.find(([c]) => alive.includes(c));
  return `No noise for it? Draw it.${shape ? ` ${shape[0].repeat(4)} is ${shape[1]}.` : ""}`;
}

/** The small print under the empty slots on the phone, until the first key. `locked` is the one key that is. Null when there is nothing to say. */
export function writeHint(round: number, locked: string): string | null {
  if (round === 1) return `${locked} is locked. Your thing starts with it.`;
  if (round < LATE_FROM) return null;
  return round === LATE_FROM ? "What does it sound like?" : "What does it look like?";
}

/** On the phone once the clue is sent. The writer finds out first what they have done to the E. */
export function sentLine(clue: string): string {
  const e = [...clue].filter((c) => c === "E").length;
  if (!e) return "Don't say it out loud.";
  return `You used ${e === 1 ? "the\u00a0E" : `${NUMBERS[e].toLowerCase()}\u00a0E's`}. Say nothing.`;
}

/* ------------------------------------------------------------------ */
/* Guessing                                                            */
/* ------------------------------------------------------------------ */

export const guessLine = (round: number): string => (round === 1 ? "Which one is it? Tap first, then shout." : "Which one is it?");

/** `right` out of `asked` people who could have guessed it. */
export function answerLine(thing: string, right: number, asked: number): string {
  if (!asked) return `It was ${thing}.`;
  if (!right) return `${asked === 1 ? "No" : "Nobody"}. ${thing}, of course.`;
  if (right < asked) return `It was ${thing}.`;
  return asked === 1 ? `Yes. ${thing}.` : "Everybody got it.";
}

/** The same for whoever wrote the clue, on their own phone. */
export function gotLine(thing: string, right: number, asked: number): string {
  if (!asked) return `It was ${thing}.`;
  if (asked === 1) return right ? "They got it." : "They didn't get it.";
  return right ? `${right} of ${asked} got it.` : "Nobody got it.";
}

/** Said once, when the letters of the first clue have been counted and everybody has just seen it happen. */
export const COUNT_LINE = `Every letter counts. The ${BURN} most used burn.`;

/* ------------------------------------------------------------------ */
/* Who did it                                                          */
/* ------------------------------------------------------------------ */

/** "Dad", "Dad and Mom", "Dad, Mom and Ana", "Five of you", "You all". Null for nobody. In the order in which they sit, which is how they stand on the TV. */
export function culpritNames(ids: readonly PlayerId[], seats: People): string | null {
  if (!ids.length) return null;
  if (ids.length > 2 && present(seats).every((id) => ids.includes(id))) return "You all";
  return ids.length <= 3 ? names(bySeat(ids, seats), seats) : `${NUMBERS[ids.length]} of you`;
}

/** From left to right. */
export function bySeat(ids: readonly PlayerId[], seats: readonly Pick<Seat, "id">[]): PlayerId[] {
  const at = (id: PlayerId) => seats.findIndex((s) => s.id === id);
  return [...ids].sort((a, b) => at(a) - at(b));
}

/** The biggest line of the game, about the last letter in the fire. `who` are its culprits. */
export function blameLine(ash: Ash, who: readonly PlayerId[], seats: People): string {
  const killers = culpritNames(who, seats);
  return killers ? `${killers} killed the ${ash.letter}.` : "Nobody wrote a thing. The fire helped itself.";
}

/** Under it, small, if there is still an E. After the last fire it is safe for good. */
export const reliefLine = (alive: string, round: number): string | null => (alive.includes("E") ? `The E made it.${round < ROUNDS - 1 ? " For now." : ""}` : null);

/** Everybody can count the votes, so a tie needs to be explained. */
export function backLine({ letter, votes }: { letter: string; votes: Readonly<Record<PlayerId, string>> }, blame: Readonly<Record<string, PlayerId[]>>, seats: People): string {
  if (tied(votes, letter)) return `It's a tie. The ${letter} burned first, so it's back.`;
  const who = blame[letter] ?? [];
  return `The ${letter} is back.${letter === "E" && who.length === 1 ? ` ${names(who, seats)} has been forgiven.` : ""}`;
}

/** The last line of the game: what became of the E. */
export function verdict(alive: string, blame: Readonly<Record<string, PlayerId[]>>, seats: People): string {
  if (!blame.E) return "The E made it.";
  const killers = culpritNames(blame.E, seats);
  if (alive.includes("E")) return killers ? `The E came back. ${killers} did it anyway.` : "The E burned, and came back. Nobody saw anything.";
  return killers ? `${killers} killed the E.` : "The E burned by itself.";
}
