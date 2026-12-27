/**
 * What the phones say about a stretch. Every sentence has to be true of what
 * has happened, whoever it happened to: with one, with everybody, with nobody.
 * tests/games/long-dog.test.ts tries them on thousands of stretches.
 */

import type { PlayerId } from "@/hub/contract";
import { CATS, SAUSAGE, type What } from "./engine";

/** One stretch, told from its end. Worked out once, when it is over. */
export interface Tale {
  stretch: number;
  /** From the head to the tail. */
  legs: PlayerId[];
  /** Everybody's trips, the cat not included. */
  trips: { who: PlayerId; what: What }[];
  /** Who woke the cat. */
  woke: PlayerId | null;
  /** In the order in which they fell. `by`: who hopped it off, null if he ate it. `paid`: who had tripped so that it could get past. */
  sausages: { by: PlayerId | null; paid: PlayerId[] }[];
  /** Whose legs were asleep when he set off, and what that cost. */
  sleepers: PlayerId[];
  fee: number;
  /** Whose phone went quiet on the way, so that their legs sleepwalked from there, and what that cost. */
  dozed: PlayerId[];
  dozedFee: number;
  /** What was in the bag at the start, what was left, and what was in it after somebody kind had seen that. */
  before: number;
  left: number;
  after: number;
}

export interface Ending {
  /** "home", or he sat down on the way, or everybody was asleep and so was he. */
  how: "home" | "sat" | "asleep";
  /** How far he got, of YARDS. */
  yards: number;
  treats: number;
  sausages: { eaten: number; of: number };
  trips: number;
  /** How often the cat was woken. */
  cats: number;
  /** What emptied the bag, and under whose legs. Null if it was legs that had dozed off. */
  last: { who: PlayerId; what: What } | null;
}

type Name = (id: PlayerId) => string;

/** As they stand in a sentence: "Ana tripped over the hose". */
export const THE: Record<What, string> = {
  peanuts: "the peanuts",
  coasters: "the coasters",
  elbow: "somebody's elbow",
  tray: "the tray",
  lamp: "the lamp",
  puddle: "the puddle",
  newspaper: "the newspaper",
  hose: "the garden hose",
  umbrella: "the umbrella",
  awning: "the awning",
  raccoon: "the raccoon",
  frog: "the frog",
  possum: "the possum",
  owl: "the owl",
  bat: "the bat",
  cat: "the cat",
};
const HIGH: readonly What[] = ["tray", "lamp", "umbrella", "awning", "owl", "bat"];
/** While he walks, on everybody else's phone, when the news arrives. */
export const tripNews = (who: string, what: What): string => `${who} ${HIGH.includes(what) ? "walked into" : what === "cat" ? "woke" : "tripped over"} ${THE[what]}.`;
export const dropNews = (who: string): string => `${who} hopped the sausage off.`;

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const unique = (ids: readonly PlayerId[]): PlayerId[] => [...new Set(ids)];

/** The places on his way, and what is new there. The second line is the only rule anybody is told between two stretches. */
export const PLACES: readonly { name: string; rule: string }[] = [
  { name: "Along the bar", rule: "On the ground: tap, and he pulls his legs up. Overhead: hold, and he lies flat." },
  { name: "Down the street", rule: "A sausage slides along his back to his mouth. Hop while it is on your phone, and it falls." },
  { name: "The front yard", rule: "The lights are out. Only the head can see what it is. Do what the legs before yours do." },
];

/** About the cat. She always comes last, so this always comes first. */
export function catLine(tale: Pick<Tale, "stretch" | "woke">, name: Name): string {
  if (tale.woke === null) return ["The cat slept through all of that.", "Same cat, fast asleep.", "The cat is still asleep, on his doormat."][tale.stretch - 1];
  return `${name(tale.woke)} woke the cat.`;
}

/** The best story about a sausage in this stretch, or null if there was none to have. */
export function sausageLine(tale: Pick<Tale, "stretch" | "sausages">, name: Name): string | null {
  const all = tale.sausages;
  const vain = all.find((s) => s.by !== null && s.paid.length > 0);
  if (vain) return `${vain.paid.length <= 2 ? vain.paid.map(name).join(" and ") : `${COUNT[vain.paid.length]} people`} tripped for the sausage. Then ${name(vain.by!)} hopped.`;
  const bought = all.filter((s) => s.by === null && s.paid.length > 0).sort((a, b) => b.paid.length - a.paid.length)[0];
  if (bought) return `${bought.paid.length <= 2 ? bought.paid.map(name).join(" and ") : `${COUNT[bought.paid.length]} people`} tripped so he could have a sausage.`;
  const lost = all.find((s) => s.by !== null);
  if (lost) return `${name(lost.by!)} hopped, and ${tale.stretch === 2 ? "a pigeon got" : "something in the dark ate"} the sausage.`;
  return all.length ? "He got a sausage, and nobody had to trip for it." : null;
}

/** About everybody's legs, kindly. It comes right after catLine(), so whoever woke the cat has had their trip already. */
export function tripLine(tale: Pick<Tale, "stretch" | "legs" | "trips" | "woke" | "sleepers" | "dozed">, name: Name): string {
  const { legs, trips, woke } = tale;
  const n = trips.length;
  if (n === 0) return woke === null ? "Not one trip. He didn't notice a thing." : "It was the only trip.";
  const more = woke === null ? "" : "more ";
  const who = unique(trips.map((t) => t.who));
  if (n === 1) return `One ${more}trip. It was ${name(who[0])} and ${THE[trips[0].what]}.`;
  if (who.length === 1) return `${n === 2 ? "Both" : `All ${n}`} ${woke === null ? "" : "other "}trips were ${name(who[0])}'s. The dog has forgiven worse.`;
  const clean = legs.filter((id) => !who.includes(id) && id !== woke);
  if (clean.length === 0) return `${n} ${more}trips, and everybody had a share. ${tale.stretch === 2 ? "He loves you all the same." : "That's only fair."}`;
  // It's no credit to somebody whose legs were asleep.
  if (clean.length === 1 && legs.length > 2 && ![...tale.sleepers, ...tale.dozed].includes(clean[0])) return `${n} ${more}trips, and not one of them was ${name(clean[0])}'s.`;
  const most = [...new Set(trips.map((t) => t.what))].map((what) => ({ what, n: trips.filter((t) => t.what === what).length })).sort((a, b) => b.n - a.n)[0];
  return most.n > n / 2 ? `${n} ${more}trips, ${most.n === n ? "all" : most.n} of them because of ${THE[most.what]}.` : `${n} ${more}trips. He's had ${tale.stretch === 2 ? "better walks. Not many." : "worse walks."}`;
}

/** Who filled the bag up again, or null if nobody had to. */
export function refillLine(tale: Pick<Tale, "stretch" | "left" | "after">): string | null {
  if (tale.after <= tale.left) return null;
  return `The ${tale.stretch === 1 ? "bartender" : "butcher"} felt bad for him and put ${tale.after - tale.left} ${tale.after - tale.left === 1 ? "treat" : "treats"} in the bag.`;
}

const asleep = (who: readonly PlayerId[], did: string, fee: number, name: Name): string | null => {
  if (!who.length) return null;
  const whose = who.length === 1 ? `${name(who[0])}'s legs` : who.length === 2 ? `The legs of ${name(who[0])} and ${name(who[1])}` : `${COUNT[who.length]} pairs of legs`;
  return `${whose} ${did}.${fee > 0 ? ` That took ${fee} ${fee === 1 ? "treat" : "treats"}.` : ""}`;
};
/** At the start of a stretch, for legs whose owner is somewhere else. */
export const sleepLine = (sleepers: readonly PlayerId[], fee: number, name: Name): string | null => asleep(sleepers, "are sleepwalking", fee, name);
/** Afterwards, for legs whose owner went away on the way. */
export const dozedLine = (tale: Pick<Tale, "dozed" | "dozedFee">, name: Name): string | null => asleep(tale.dozed, "dozed off on the way", tale.dozedFee, name);

/** What is said while he rests, one line at a time: REST_SHOW says when. */
export const restLines = (tale: Tale, name: Name): string[] => [catLine(tale, name), tripLine(tale, name), sausageLine(tale, name), dozedLine(tale, name), refillLine(tale)].filter((x) => x !== null);

/* What the phones say before he sets off and on the way. One line at a time. */

/** Where to lay my phone. `row` is from the left end of the bar to the right. */
export function layLine(row: readonly PlayerId[], me: PlayerId, name: Name): string {
  const at = row.indexOf(me);
  if (at < 0) return "You get your legs at the next stop.";
  if (row.length === 1) return "The whole dog is yours.";
  if (at === 0) return `Far left, beside ${name(row[1])}.`;
  if (at === row.length - 1) return `Far right, beside ${name(row[at - 1])}.`;
  return `Between ${name(row[at - 1])} and ${name(row[at + 1])}.`;
}
/** Whom we are waiting for, once I am ready. */
export function stillLine(who: readonly PlayerId[], name: Name): string | null {
  if (!who.length) return null;
  if (who.length > 2) return `${COUNT[who.length]} of us aren't ready yet.`;
  return `${who.map(name).join(" and ")} ${who.length === 1 ? "isn't" : "aren't"} ready yet.`;
}
/** While he still stands. `legs` is from the head to the tail. */
export function placeLine(legs: readonly PlayerId[], me: PlayerId, name: Name): string {
  const at = legs.indexOf(me);
  if (at < 0) return "Watch. You get your legs at the next stop.";
  if (legs.length === 1) return "All of these legs are yours.";
  if (at === 0) return "You're the head. You see everything first.";
  return `${at === legs.length - 1 ? "You're the tail. " : ""}Do what ${name(legs[at - 1])}'s legs do, one step later.`;
}
/** He has smelled a sausage. `price` is who has something under their legs at that moment. */
export function sausageCall(price: readonly PlayerId[], me: PlayerId | null, name: Name): string {
  const worth = `A sausage, worth ${SAUSAGE}.`;
  const others = price.filter((id) => id !== me);
  const mine = others.length < price.length;
  const [first, second] = [...(mine ? ["you"] : []), ...others.map(name)];
  if (price.length === 1) return `${worth} It costs ${first} a trip.`;
  if (price.length === 2) return `${worth} It costs ${first} and ${second} a trip each.`;
  return `${worth} It costs ${mine ? `you and ${COUNT[others.length].toLowerCase()} others` : `${COUNT[price.length].toLowerCase()} people`} a trip each.`;
}
/** The cat is on her way: what she costs, and then whom to look at. `next` is whose legs she comes to next, null when she has gone by everybody. */
export const catCall = (stretch: number): string => `The cat. Waking her costs ${CATS[stretch - 1]}.`;
export const lookLine = (next: PlayerId | null, name: Name): string => (next === null ? "She's still asleep." : `Look at ${name(next)}.`);

const yards = (n: number): string => (n === 1 ? "1 yard" : `${n} yards`);

/** The last line, and the record to beat: how far, or how much was left. */
export function headline(e: Ending, of: number): string {
  if (e.how === "asleep") return "Everybody dozed off, and so did he.";
  if (e.how === "sat") return `He sat down ${yards(Math.max(1, of - e.yards))} from home.`;
  const { eaten } = e.sausages;
  const bag = e.treats === 1 ? "1 treat left" : `${e.treats} treats left`;
  if (eaten === 0) return `Home, with ${bag}. No sausage, and he knows it.`;
  return `Home, with ${bag} and ${eaten === 1 ? "a sausage" : `${eaten} sausages`} in him.`;
}

/** While he sits there. It is the thing's fault and nobody else's. */
export function satLine(e: Ending): string {
  if (e.how === "asleep") return "Nobody tapped, so he lay down.";
  if (!e.last) return "Too many of his legs had dozed off.";
  const the = THE[e.last.what];
  return `${the[0].toUpperCase()}${the.slice(1)} ${the.endsWith("s") && !the.includes("'") ? "were" : "was"} one too many.`;
}
