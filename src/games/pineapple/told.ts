/**
 * Every sentence that is put together from what happened. Each has to be true
 * with one, with two, with everybody and with nobody: tests/games/pineapple.test.ts
 * plays through them. Wherever a name does something the verb is in the past
 * tense, so that `name` may give "you" on somebody's own phone; the two lines
 * about people who are thinking or away leave me out. No sentence needs to know
 * whether a candidate is one thing or many. Safe to import on a phone.
 */

import type { PlayerId } from "@/hub/contract";
import { stubbornAt, STUBBORN_ROUNDS, tipsAt, type Coaster, type Decision, type Fate } from "./engine";

export type Name = (id: PlayerId) => string;

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const count = (n: number): string => COUNT[n] ?? String(n);
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const plural = (n: number, one: string): string => `${count(n)} ${one}${n === 1 ? "" : "s"}`;
/** Some candidates bring their own full stop: "E.T.", "Jeopardy!". */
const stop = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);
const list = (words: readonly string[]): string => (words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
/** "Ana and Bo", or "four of you" where the names would fill the phone. */
const people = (ids: readonly PlayerId[], name: Name): string => (ids.length <= 3 ? list(ids.map(name)) : `${count(ids.length)} of you`);

/** The official sentence. */
export const rulingLine = (title: string, winner: string): string => stop(`${title} is ${winner}`);

/* While something is asked. */

/** Under the question, as long as coasters go down: how many are too many. */
export function tipRule(here: number): string {
  const n = tipsAt(here);
  if (n === here) return `${here === 2 ? "Both" : `All ${count(here)}`} of you under the same one, and it tips over.`;
  return `${cap(plural(n, "coaster"))} under the same one, and it tips over.`;
}

/** Whom everybody is waiting for, for somebody who has answered. Null when that is nobody, or a crowd. Never with me among them. */
export function thinkingLine(ids: readonly PlayerId[], name: Name): string | null {
  if (!ids.length || ids.length > 3) return null;
  return `${cap(people(ids, name))} ${ids.length === 1 ? "is" : "are"} still thinking.`;
}

/** Something that everybody keeps voting against. Null if there is nothing like it. `old` are the votes that each card has survived, `rounds` in how many rounds. */
export function stubborn(old: readonly number[], rounds: readonly number[], up: readonly number[], here: number): { card: number; votes: number } | null {
  const found = up.filter((i) => rounds[i] >= STUBBORN_ROUNDS && old[i] >= stubbornAt(here)).sort((a, b) => old[b] - old[a]);
  return found.length ? { card: found[0], votes: old[found[0]] } : null;
}
export const stubbornLine = (name: string, votes: number): string => `${cap(plural(votes, "vote"))} so far against ${stop(name)} Still here.`;

/** For whoever is left, while the bar waits for the others. Whoever is away gets the button instead, so never with me among them. */
export const holdLine = (away: readonly PlayerId[], name: Name): string => `${cap(people(away, name))} ${away.length === 1 ? "is" : "are"} away. Nobody rules alone.`;

/* After a vote. */

/** From `hush`: only what everybody can see by then. Null if one had the most. */
export function hushLine(f: Pick<Fate, "how" | "tied" | "out">): string | null {
  if (f.how === "most") return null;
  if (f.how === "nobody") return "Nobody voted. The towel takes one.";
  if (f.how === "pair") return "A tie takes two.";
  return `${f.tied.length === 2 ? "A tie." : `${cap(count(f.tied.length))} of them tied.`} The towel takes ${count(f.out.length)}.`;
}
/** From `fall`. */
export const fallLine = (out: readonly string[]): string => stop(`That's it for ${list(out)}`);
/** From `under`: how many coasters lay under what is gone. */
export function underLine(coasters: number, cards: number, here: number): string {
  if (coasters === 0) return cards === 1 ? "Nobody was under it." : "Nobody was under either.";
  const where = cards === 1 ? "under it" : "under them";
  if (coasters === here && here > 1) return `Every single coaster was ${where}.`;
  return `${cap(plural(coasters, "coaster"))} ${where}.${here > 2 && coasters === 1 ? " Whose?" : ""}`;
}
/** From `tip`. */
export function tipLine(name: string, coasters: number, here: number): string {
  if (coasters >= here) return `${here === 2 ? "You were both" : "Everybody was"} under ${stop(name)} It tips over.`;
  return `${cap(plural(coasters, "coaster"))} under ${stop(name)} It tips over.`;
}

/* The end of a topic. */

/** From `hush`, or from `judge` when it was a tie: why this one. */
export function judgeLine(d: Pick<Decision, "why" | "first" | "lift" | "winner">, here: number, name: Name): string {
  const [wins, all] = [d.lift.filter((x) => x.card === d.winner).length, d.lift.length];
  if (d.why === "empty") return "Nobody is under either one. A coin decides.";
  if (d.why === "coin") return `${cap(count(wins))} each. A coin decides.`;
  if (d.why === "first") return `${cap(count(wins))} each. ${cap(people(d.first, name))} got there first.`;
  if (wins === here) return here === 2 ? "Both of you. No contest." : "Everybody. No contest.";
  return `${cap(count(wins))} to ${wins === all ? "nothing" : count(all - wins)}.`;
}

export interface Tale {
  /** The name of each card, by its place. */
  cards: readonly string[];
  winner: number;
  /** Everybody's coasters in this topic, in the order in which they put them down. The last one is where they were at the end. */
  paths: Readonly<Record<PlayerId, readonly Coaster[]>>;
  /** Were under the winner when the last call began, and not when it ended. */
  walked: readonly PlayerId[];
  /** Votes the winner has survived. */
  against: number;
  /** What tipped over, in this order. */
  tipped: readonly number[];
  gained: Readonly<Record<PlayerId, number>>;
  here: readonly PlayerId[];
}

/** What there is to say about who was on what: the two best lines, the best one first. Sometimes there is none. */
export function storyLines(t: Tale, name: Name): string[] {
  const won = t.cards[t.winner];
  const played = t.here.filter((id) => t.paths[id]?.length);
  // Under it before anything had gone. Whoever came late can't have believed in it from the start.
  const began = played.filter((id) => t.paths[id][0].card === t.winner && t.paths[id][0].pays === t.cards.length);
  const loyal = began.filter((id) => t.paths[id].length === 1);
  const most = Math.max(0, ...played.map((id) => t.paths[id].length));
  const restless = played.filter((id) => t.paths[id].length === most);
  const lines: string[] = [];
  if (played.length && t.here.every((id) => !t.gained[id])) lines.push("Nobody gets a point for that.");
  if (t.walked.length) lines.push(`${cap(people(t.walked, name))} left ${won} at last call. Bad timing.`);
  if (played.length > 1 && began.length === 1 && loyal.length === 1) lines.push(`Only ${name(loyal[0])} believed in ${won} from the start.`);
  if (played.length > 1 && !began.length) lines.push(stop(`Nobody started out under ${won}`));
  if (most >= 4 && restless.length === 1) lines.push(`${cap(name(restless[0]))} went through ${count(most)} coasters.`);
  if (t.against >= stubbornAt(t.here.length)) lines.push(`${won} took ${count(t.against)} votes and stayed.`);
  if (t.tipped.length) lines.push(`${t.cards[t.tipped[0]]} had too many friends.`);
  return lines.slice(0, 2);
}

/** On the certificate, under the winner. */
export function sealLine(against: number): string {
  if (against === 0) return "Nobody ever voted against it.";
  return `${cap(plural(against, "vote"))} against it. It stayed.`;
}
