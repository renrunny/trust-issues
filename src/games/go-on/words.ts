/** The one line of text on the TV, for every moment. Made from public things only. */

import type { PlayerId, Seat } from "@/hub/contract";
import { names as listed } from "@/party/rules";
import { CLOSE, NEAR, type Bet, type Outcome } from "./engine";

/** The rule for the couch. It hangs over the stage as a sign for as long as somebody talks. */
export const RULE = {
  ask: "Questions keep them going.",
  praise: "Compliments make them finish.",
  /** In the second half of the evening (`view.later`) there is one line more. */
  later: "Some people need it the other way around.",
  only: "No numbers. Nobody says stop.",
} as const;

export const LOCKED_LINE = { pick: "The couch has chosen.", nobody: "Nobody chose, so the hat did.", bet: "No more bets." } as const;
/** The talker's phone has gone quiet in the middle of a talk. */
export const LOST_LINE = "We lost the line. Couch, is it over?";

type Seats = readonly Pick<Seat, "id" | "name">[];

const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const number = (n: number): string => NUMBER[n] ?? `${n}`;
export const secondsOf = (n: number): string => (n === 1 ? "1 second" : `${n} seconds`);
/** Two by name. More than that don't fit on a line. */
const some = (ids: readonly PlayerId[], seats: Seats) => (ids.length <= 2 ? listed(ids, seats) : `${number(ids.length)[0].toUpperCase()}${number(ids.length).slice(1)} of you`);

export interface Turn {
  seats: Seats;
  talker: PlayerId;
  /** Nobody has talked at all yet. */
  first: boolean;
  round: number;
  /** Nobody has talked in this round yet. */
  opens: boolean;
  /** This is the last talk of the game. */
  last: boolean;
  /** Would rather watch one first, and has just said so. */
  handed: PlayerId | null;
  /** Let off just now, because the evening is running long. */
  excused: readonly PlayerId[];
  /** Whose bet on the last talker was a good one. */
  best: readonly PlayerId[];
}

export function pickLine(t: Turn): string {
  const who = listed([t.talker], t.seats);
  const off = t.excused.length;
  if (t.handed) return `${listed([t.handed], t.seats)} would rather watch one first. ${who}, you're up.`;
  if (t.last && off) return `No time for ${off === 1 ? listed(t.excused, t.seats) : `${number(off)} of you`}. ${who} gets the last word, and it counts double.`;
  if (t.last) return `The last word goes to ${who}, and it counts double.`;
  if (off) return `We're running long, so ${some(t.excused, t.seats)} ${off > 1 ? "are" : "is"} let off. ${who} is next.`;
  if (t.first) return `${who} goes first. The couch is choosing a subject.`;
  if (t.round > 1 && t.opens) return `Round two starts with ${who}. The couch is choosing a subject.`;
  if (t.best.includes(t.talker)) return `Good bet, ${who}. Now it's your turn to talk.`;
  return `${who} is next. The couch is choosing a subject.`;
}

export const betLine = (seats: Seats, talker: PlayerId): string => `How long will ${listed([talker], seats)} talk?`;

export const stageLine = (seats: Seats, talker: PlayerId, again: boolean): string =>
  again ? `Don't tap, ${listed([talker], seats)}. Press, and keep holding while you talk.` : `Stand beside the TV and face the couch, ${listed([talker], seats)}.`;

/** They have their back to the TV, and may be talking already. The couch can tell them. */
export const idleLine = (seats: Seats, talker: PlayerId): string => `The clock starts when ${listed([talker], seats)} presses the button and holds it.`;

export function breakLine(again: number, all: number): string {
  const time = again < all ? `There's time for ${number(again)} more. ` : "Everybody talks once more. ";
  return `${time}The last word goes to whoever is behind, and it counts double.`;
}

/** What the talk did to the bets. `turn` picks one of several true ways to say it. */
export function verdictLine(o: Outcome, seats: Seats, turn: number): string {
  const who = listed([o.talker], seats);
  const n = secondsOf(o.seconds);
  const name = (ids: readonly PlayerId[]) => some(ids, seats);
  const say = (ways: string[]) => ways[turn % ways.length];
  if (o.end === "silent") return `${who} had nothing to say. Nobody scores.`;
  if (o.end === "couch") return `The couch called it at ${n}. ${o.bets.length ? `Every bet pays ${who}.` : "Nobody had a bet on it."}`;
  if (o.end === "line") return `We lost the line at ${n}. Open bets don't count.`;
  if (o.end === "skip") return `Cut short at ${n}. Open bets don't count.`;
  // The bets that missed still pay, so it wasn't always for nothing.
  if (o.end === "hook") return say([`The hook came at ${o.seconds}. No points for the time.`, `The hook got ${who} at ${o.seconds}. ${o.fooled ? "There go the points for the time." : "All that time, for nothing."}`]);
  if (!o.bets.length) return `${n}, and nobody had a bet on it.`;

  const ways: string[] = [];
  const miss = o.bets.filter((b) => b.how === "miss");
  const good = o.bets.filter((b) => b.how !== "miss");
  const worst = (list: Bet[]) => list.reduce((a, b) => (Math.abs(b.off) > Math.abs(a.off) ? b : a));
  const short = miss.filter((b) => b.off > 0);
  const long = miss.filter((b) => b.off < 0);
  if (!good.length) {
    const all = o.best.length === o.bets.length;
    if (o.seconds <= 5) ways.push(`${n}. That was the whole speech.`);
    else if (o.bets.length === 1) ways.push(`${n}. ${name(o.best)} was not even close.`);
    else if (all) ways.push(`${n}. ${name(o.best)} were equally wrong about ${who}.`);
    else ways.push(`${n}. Nobody was close. ${name(o.best)} ${o.best.length > 1 ? "were" : "was"} the least wrong.`, `${n}. Nobody knows ${who}. ${name(o.best)} came closest.`);
  } else if (!miss.length && good.length > 1) {
    ways.push(`${n}. ${who} is an open book.`, `${n}. You know ${who} far too well.`);
  } else {
    // The flag beside this line says how close it was.
    const off = Math.min(...good.map((b) => Math.abs(b.off)));
    if (off === 0) ways.push(`Exactly ${n}. ${name(o.best)} knew.`);
    else if (off <= CLOSE) ways.push(`${n}. ${name(o.best)} saw it coming.`, `${n}. ${name(o.best)} had it about right.`);
    else ways.push(`${n}. ${name(o.best)} got close enough.`, `${n}. ${name(o.best)} got away with it.`);
  }
  // Whoever tried hardest to change the ending gets found out, if there was time to try anything.
  if (o.seconds < 12) return say(ways);
  if (short.length && Math.abs(worst(short).off) > NEAR + 5) ways.push(`${name([worst(short).id])} bet ${worst(short).bet}, which explains the compliments.`);
  if (long.length && Math.abs(worst(long).off) > NEAR + 5) ways.push(`${name([worst(long).id])} bet ${worst(long).bet}, which explains the questions.`);
  return say(ways);
}
