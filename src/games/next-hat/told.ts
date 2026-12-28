/**
 * Everything the phones say that has to be put together. Pure, for the screens
 * and the tests. Every sentence has to be true with one person, with all of
 * them, and with nobody. `name` gives the name as it is, never "You": these
 * lines are the same on every phone.
 */

import type { PlayerId } from "@/hub/contract";
import { HIT, LAST_WARNING, LULL, priceOf, shareOf, type Busy, type Claim, type Hit, type Miss, type Row, type Trouble } from "./engine";
import type { Thing } from "./things";

type Name = (id: PlayerId) => string;

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** "four", and "14" from thirteen on. */
export const word = (n: number): string => COUNT[n] ?? String(n);
export const upper = (text: string): string => text.replace(/^(\W*)(\w)/, (_, before: string, first: string) => before + first.toUpperCase());
const minutes = (seconds: number): number => Math.max(1, Math.round(seconds / 60));
const list = (all: readonly string[], and = "and"): string => (all.length <= 1 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} ${and} ${all[all.length - 1]}`);

/* ------------------------------------------------------------------ */
/* The question before the board goes up                               */
/* ------------------------------------------------------------------ */

export const LOOK_AROUND = "Look around. How busy is it?";
const BUSY: Record<string, readonly [string, string, string]> = {
  bar: ["Quiet", "Normal", "Packed"],
  restaurant: ["Quiet", "Normal", "Packed"],
  home: ["Just us", "A few more people", "Full house"],
};
export const busyWord = (place: string, busy: Busy): string => (BUSY[place] ?? BUSY.bar)[busy];

/* ------------------------------------------------------------------ */
/* While it runs                                                       */
/* ------------------------------------------------------------------ */

/** On the buttons. "Yep" and not "Saw it", because half of what is on the board is said, not seen. */
export const BUTTONS = {
  put: "Put a coaster here",
  /** Both are down: the one from there moves. */
  from: (tag: string) => `From the ${tag}`,
  happened: "It happened",
  yep: "Yep",
  nope: "Nope",
  back: "Never mind",
} as const;

/** Over a new board, for so many seconds: with handLine() it is all that anybody has to know. */
export const OPENING = 45;

/** The rule that everybody has to have heard by the end: across the board for so many seconds after the bell. Its second half stays (see newsLine). */
export const LAST_CALL = "Last call. Double pay, and the next one that pays ends it.";
export const CALLED = 6;

/** One line beside my coasters: what everybody should know right now. Null: nothing, and that is fine. */
export function newsLine(args: { t: number; last: number; ended: "hit" | "time" | "alone" | null; rows: readonly (Row & { tag: string })[]; hits: readonly Pick<Hit, "at" | "show">[] }): string | null {
  const { t, last, ended, rows, hits } = args;
  // Whether it was the last one is only said once everybody has seen it.
  if (ended && (ended !== "hit" || !hits.length || t >= hits[hits.length - 1].show + HIT.wipe)) return { hit: CLOSES, time: "That was last call. The tab is closed.", alone: "Everybody else has left. The tab is closed." }[ended];
  if (t >= last) return "The next one that pays ends it.";
  if (t >= last - LAST_WARNING) return "Last call in a minute. Pick your spots.";
  if (t < OPENING && !hits.length) return "The longer it takes, the more it pays.";
  const quiet = t - (hits.at(-1)?.at ?? 0);
  const up = rows.filter((r) => r.at <= t);
  if (quiet < LULL || !up.length) return null;
  const fat = up.reduce((a, b) => (priceOf(b, t, last) > priceOf(a, t, last) ? b : a));
  return `Nothing for ${word(Math.floor(quiet / 60))} minutes. The ${fat.tag} is at ${priceOf(fat, t, last)}.`;
}

/** A row of the board for somebody who has it read out: what it is, what it pays, and whose coasters lie on it. */
export function rowLine(text: string, price: number, on: readonly string[], spinning: readonly string[]): string {
  return [`${text}. Pays ${price}.`, ...(on.length ? [`On it: ${list(on)}.`] : []), ...(spinning.length ? [`Still spinning: ${list(spinning)}.`] : [])].join(" ");
}

/** What my hand is asked to do. `ours`: one of my coasters is on something that somebody at this table has to do. */
export function handLine(hand: number, spinning: number, ours: boolean): string {
  if (hand >= 2) return "Two coasters. Tap what will happen next.";
  if (hand === 1) return "One coaster in your hand. Tap a thing.";
  if (spinning === 2) return "Both still spinning. They count when they lie flat.";
  if (spinning === 1) return "One is still spinning. It counts when it lies flat.";
  return ours ? "Both are down. Now get somebody else to do it." : "Both are down. Now we wait.";
}

/** I have tapped a thing that I'm not on: what it would bring. `others`: the names of those who are. */
export function offerLine(price: number, others: readonly string[]): string {
  if (!others.length) return `Pays ${price} right now.`;
  const each = shareOf(price, others.length + 1);
  return `Pays ${price}. ${others.length === 1 ? `With ${others[0]} on it too` : `Shared by ${word(others.length + 1)}`}, ${each} each.`;
}

/** For somebody who came in later. `least` is what they get with their first coaster. */
export const lateLine = (least: number): string | null => (least > 0 ? `Put a coaster down and you start with ${least}, like whoever has least.` : null);

/** On everybody else's phone, over "Yep" and "Nope". */
export const askLine = (by: PlayerId, name: Name): string => `${name(by)} says it happened.`;
/** On the phone of whoever said it. */
export const WAITING = "Waiting for somebody else to say so.";

/** Why somebody whose coaster lies on it gets nothing. */
const spun = (early: readonly PlayerId[], name: Name): string =>
  early.length <= 2 ? `${list(early.map((id) => `${name(id)}'s`))} ${early.length === 1 ? "coaster was" : "coasters were"} still spinning.` : `${upper(word(early.length))} coasters were still spinning.`;
const noticed = (by: PlayerId, early: readonly PlayerId[], name: Name): string => `${early.length ? spun(early, name) : "Nobody was on it."} ${name(by)} gets 1 for noticing.`;

/** Under it: what is at stake. */
export function stakeLine(c: Pick<Claim, "price" | "on" | "early" | "by">, name: Name): string {
  if (!c.on.length) return noticed(c.by, c.early, name);
  if (c.on.length === 1) return `${c.price} for ${name(c.on[0])}.`;
  const each = shareOf(c.price, c.on.length);
  return c.on.length === 2 ? `${each} each for ${list(c.on.map(name))}.` : `${each} each for ${word(c.on.length)} people.`;
}

/** And what doesn't count: one rule for everything on the board, also for a siren. From three people on, somebody could do it for somebody else. */
export function ruleLine(c: Pick<Claim, "on" | "by">, thing: Pick<Thing, "kind"> & { joint?: boolean }, people: number, name: Name): string {
  if (thing.joint) return "Doesn't count if it was on purpose.";
  const who = c.on.length ? c.on : [c.by];
  return `Doesn't count if ${who.length <= 2 ? list(who.map(name), "or") : "one of them"} did it.${thing.kind === "us" && people > 2 ? " No favors." : ""}`;
}

/** What became of the last claim that came to nothing. */
export function missLine(m: Pick<Miss, "why" | "by" | "nope">, name: Name): string {
  if (m.why === "back") return `${name(m.by)} takes it back.`;
  if (m.why === "ignored") return "Nobody else saw it, so it didn't happen.";
  return m.nope.length <= 2 ? `${list(m.nope.map(name))} ${m.nope.length === 1 ? "says" : "say"} nope.` : `${upper(word(m.nope.length))} people say nope.`;
}

/** Why a tap did nothing, for whoever tapped. */
export function troubleLine(why: Trouble, others: readonly string[]): string {
  switch (why) {
    case "gone":
      return "Too late, that one is off the board.";
    case "over":
      return "Nobody is asking any more. If it happened, tap it.";
    case "new":
      return "That one isn't even written yet.";
    case "claimed":
      return "Somebody says that just happened. Answer that first.";
    case "full":
      return others.length === 1 ? `${others[0]} has that one. Only one of you fits.` : "Everybody else is on it. Somebody has to stay off.";
    case "there":
      return "Your coaster is already there.";
    case "busy":
      return "One thing at a time. Your last one isn't settled yet.";
    case "hushed":
      return "They just said nope. Give it half a minute.";
    case "own":
      return "Somebody else has to say so too.";
  }
}

/* ------------------------------------------------------------------ */
/* When it has happened                                                */
/* ------------------------------------------------------------------ */

/** Who gets what. Comes after the pieces have landed. */
export function hitLine(h: Pick<Hit, "on" | "early" | "each" | "by">, name: Name): string {
  if (!h.on.length) return noticed(h.by, h.early, name);
  const one = h.each === 1 ? `${name(h.on[0])} gets 1. It adds up.` : `${name(h.on[0])} gets ${h.each >= 5 ? "all " : ""}${h.each}.`;
  const some = h.on.length <= 3 ? `${list(h.on.map(name))} get ${h.each} each.` : `${upper(word(h.on.length))} people get ${h.each} each.`;
  return `${h.on.length === 1 ? one : some}${h.early.length ? ` ${spun(h.early, name)}` : ""}`;
}

/** How long it took. Null: nothing worth saying, or nobody who had waited for it. */
export function waitLine(h: Pick<Hit, "age" | "on">): string | null {
  if (!h.on.length) return null;
  if (h.age < 60) return "That didn't take long.";
  return h.age >= 300 ? `That took ${word(minutes(h.age))} minutes.` : null;
}

const CLOSES = "That closes the tab.";

/* ------------------------------------------------------------------ */
/* The tab                                                             */
/* ------------------------------------------------------------------ */

export interface TabLine {
  n: number;
  /** "Hat". */
  what: string;
  /** Whole minutes into the evening, from 1. */
  minute: number;
  price: number;
  /** Who got it, in seat order: the coasters on it, or the one who noticed. */
  who: PlayerId[];
  each: number;
  /** Nobody was on it. */
  noticed: boolean;
}

export interface Tab {
  lines: TabLine[];
  /** So many more happened than there is room for. */
  more: number;
  notes: string[];
}

/** So many lines fit on a small phone. */
export const TAB_LINES = 7;

/** The evening as a receipt: the hits that paid most, in the order in which they happened, and up to three remarks. */
export function tabOf(args: {
  hits: readonly (Hit & { tag: string })[];
  rows: readonly (Row & { tag: string })[];
  nopes: Readonly<Record<PlayerId, number>>;
  /** Bar time when it was over. */
  t: number;
  last: number;
  name: Name;
}): Tab {
  const { hits, rows, nopes, t, last, name } = args;
  const paid = (h: Hit) => (h.on.length ? h.price : 0);
  const kept = [...hits].sort((a, b) => Number(b.closes) - Number(a.closes) || paid(b) - paid(a) || b.n - a.n).slice(0, TAB_LINES);
  const lines = kept
    .sort((a, b) => a.n - b.n)
    .map((h) => ({ n: h.n, what: upper(h.tag), minute: Math.floor(h.at / 60) + 1, price: h.on.length ? h.price : h.each, who: h.on.length ? h.on : [h.by], each: h.each, noticed: !h.on.length }));

  const notes: string[] = [];
  const slow = hits.filter((h) => h.on.length).reduce<(Hit & { tag: string }) | null>((a, h) => (!a || h.age > a.age ? h : a), null);
  if (slow && slow.age >= 300) notes.push(`Longest wait: the ${slow.tag}, ${word(minutes(slow.age))} minutes.`);
  const left = rows.filter((r) => t - r.at >= 180);
  const old = left.reduce<(Row & { tag: string }) | null>((a, r) => (!a || priceOf(r, t, last) > priceOf(a, t, last) ? r : a), null);
  if (old) notes.push(`Still waiting: the ${old.tag}. It was at ${priceOf(old, t, last)}.`);
  const most = Math.max(0, ...Object.values(nopes));
  const who = Object.keys(nopes).filter((id) => nopes[id] === most);
  if (most >= 2 && who.length === 1) notes.push(`${name(who[0])} said nope ${most === 2 ? "twice" : `${word(most)} times`}. Noted.`);
  return { lines, more: hits.length - lines.length, notes };
}

/** Over an empty tab. */
export const NOTHING = "Nothing on the tab. It happens.";
