/**
 * What the phones say. Every sentence has to be true for everybody who can
 * read it: with one person, with all of them, with ties, with nobody at all.
 * tests/games/just-do.test.ts tries the corners.
 */

import type { PlayerId } from "@/hub/contract";
import { halfOf, WATCH_ALL, WRONG } from "./engine";
import type { Ask, News, Paper, Times, View } from "./rules";

export type NameOf = (id: PlayerId) => string;

export const peanuts = (n: number): string => `${n} ${n === 1 ? "peanut" : "peanuts"}`;
export const often = (n: number): string => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const list = (all: readonly string[], last = "and"): string => (all.length <= 1 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} ${last} ${all[all.length - 1]}`);

/** Two lines about something that has just happened, for one phone. `me` is whose phone it is. */
export interface Told {
  big: string;
  small: string;
}

export function tell(news: News, me: PlayerId | null, name: NameOf): Told {
  switch (news.type) {
    case "paid": {
      const pay = `${name(news.who)} gets ${peanuts(news.points)}.`;
      if (me === news.by) return { big: news.again ? "You did it again." : "You just did something.", small: pay };
      // The second time is the moment to give away the best trick in the game.
      if (me === news.who) return { big: `You get ${peanuts(news.points)}.`, small: news.nth === 2 ? "Next time, wait a little before you tap." : "Look innocent." };
      return { big: `${name(news.by)} ${news.again ? "did it again" : "did something"}.`, small: pay };
    }
    case "caught": {
      const big = news.habit.text;
      const knew = me === news.by ? "You knew." : `${name(news.by)} knew.`;
      // Somebody who was paid can have lost it all on guesses of their own.
      if (!news.took) return { big, small: `${knew} There was nothing left to take.` };
      if (me === news.by) return { big, small: `${knew} ${peanuts(news.took)} for you.` };
      if (me === news.who) return { big, small: `${knew} ${peanuts(news.took)} gone.` };
      return { big, small: `${name(news.by)} takes ${peanuts(news.took)} from ${name(news.who)}.` };
    }
    case "wrong":
      // Whoever was caught while they were asking can have nothing left to pay with.
      if (me === news.by) return { big: "That's not it.", small: news.points ? `${news.points} of your peanuts ${news.points === 1 ? "goes" : "go"} to ${name(news.who)}.` : "You had nothing to lose." };
      if (me === news.who) return news.points ? { big: `You get ${peanuts(news.points)}.`, small: `${name(news.by)} has no idea.` } : { big: `${name(news.by)} was wrong.`, small: "And has nothing to pay with." };
      return { big: `${name(news.by)} was wrong.`, small: news.points ? `${name(news.who)} gets ${peanuts(news.points)} for it.` : `${name(news.who)} gets nothing. There was nothing to get.` };
    case "swapped":
      return { big: news.habit.text, small: me === news.who ? "Nobody will miss it." : `${name(news.who)} gave up on that one.` };
    case "last":
      return { big: "Last call.", small: "Habits pay double until the bell." };
  }
}

/** While somebody is saying it to somebody's face. */
export function askLine(ask: Pick<Ask, "who" | "by">, me: PlayerId | null, name: NameOf): string {
  if (me === ask.who) return `Did ${name(ask.by)} get it?`;
  return me === ask.by ? `Say it to ${name(ask.who)}'s face. One thing, out loud.` : `${name(ask.by)} has a theory about ${name(ask.who)}.`;
}

/** What there is to win and to lose, before anybody says it out loud. */
export function stakes(view: Pick<View, "people">, me: PlayerId, who: PlayerId, name: NameOf): [right: string, wrong: string] {
  const win = halfOf(view.people[who]?.pile ?? 0);
  const lose = Math.min(WRONG, view.people[me]?.pile ?? 0);
  return [win ? `Right: ${win} for you.` : "Right: only the glory.", `Wrong: ${lose} for ${name(who)}.`];
}

/** Whom I am paid for, by name: with two that is the other one, and in a long row only whoever sits beside me. Null if it is everybody. */
const watched = (view: Pick<View, "row" | "mine">, name: NameOf): string[] | null => (view.mine && (view.row.length === 2 || view.row.length > WATCH_ALL) ? view.mine.watch.map(name) : null);

/** Above the three newspapers at the start. A line of two halves breaks where one would take a breath, hence the hard spaces. */
export function pickLine(view: Pick<View, "row" | "mine">, name: NameOf): string {
  const them = watched(view, name);
  return `Three habits. Take the\u00a0one ${them ? list(them) : "they"} ${them?.length === 1 ? "does" : "do"} all the time.`;
}

/**
 * What this phone has to be told while people talk: a question, or whatever it
 * needs to learn next. Null if there is nothing, and that is most of the time.
 */
export function talkLine(view: View, me: PlayerId, at: number, name: NameOf): string | null {
  const ask = view.asks.find((a) => a.who === me) ?? view.asks.find((a) => a.by === me) ?? view.asks.at(-1);
  if (ask) return askLine(ask, me, name);
  if (view.phase === "lock") return "The bell has rung.";
  if (view.mine?.offer) return "Take one of these. Keep it to yourself.";
  if (view.last || !view.mine) return null;
  if (at >= view.mine.swapFrom) return "Nobody does yours? Hold it, then swap it.";
  if (view.people[me].paid) return null;
  const them = watched(view, name);
  return them ? `When ${list(them, "or")} does\u00a0it, tap.` : "When somebody\u00a0does\u00a0it, tap who it was.";
}

/** Who did it, and how often. `owner` is told apart from the others only by not being in the list. */
export function timesLine(times: Times, here: readonly PlayerId[], owner: PlayerId, name: NameOf): string {
  const did = times.filter(([, n]) => n > 0);
  if (!did.length) return "Nobody did it. Not once.";
  if (did.length === 1) return did[0][1] === 1 ? `${name(did[0][0])} did it. Once.` : `${name(did[0][0])} did it ${often(did[0][1])}.`;
  const others = here.filter((id) => id !== owner);
  const same = did.every(([, n]) => n === did[0][1]);
  if (same && did.length === 2) return `${name(did[0][0])} and ${name(did[1][0])} did it ${often(did[0][1])} each.`;
  if (did.length > 3) {
    const total = did.reduce((sum, [, n]) => sum + n, 0);
    return `${others.every((id) => did.some(([d]) => d === id)) ? "Everybody" : `${did.length} people`} did it. ${total} times in all.`;
  }
  return `${list(did.map(([id, n]) => `${name(id)} ${often(n)}`))}.`;
}

/** Under a headline at the end. A habit that was only just chosen isn't laughed at for not having paid. */
export const FRESH = 60;
export function paperLine(paper: Paper, here: readonly PlayerId[], name: NameOf): string {
  if (!paper.times.length && paper.age < FRESH) return "It never got its chance.";
  return timesLine(paper.times, here, paper.who, name);
}

/** The last word of the evening: whoever did the most for other people's piles. Null if nobody stands out. */
export function usefulLine(made: Readonly<Record<PlayerId, number>>, name: NameOf): string | null {
  const most = Math.max(0, ...Object.values(made));
  if (most <= 0) return null;
  const top = Object.keys(made).filter((id) => made[id] === most);
  if (Object.keys(made).length === 2) {
    const [a, b] = Object.keys(made);
    if (top.length === 2) return `You were equally useful to each other. ${peanuts(most)} each.`;
    return `Most useful person tonight: ${name(top[0])}. ${peanuts(most)}, all for ${name(top[0] === a ? b : a)}.`;
  }
  if (top.length === 1) return `Most useful person tonight: ${name(top[0])}. ${peanuts(most)}, all for other people.`;
  return top.length === 2 ? `Most useful people tonight: ${name(top[0])} and ${name(top[1])}. ${peanuts(most)} each, all for other people.` : null;
}

/** How late it is, without promising anything about the bell. `at` is the second of the game. */
export function lateLine(view: Pick<View, "last" | "talk">, at: number): string {
  if (view.last) return "Last call. Double until the bell.";
  const minutes = Math.round((view.talk - at) / 60);
  return minutes > 1 ? `Last call in about ${minutes} minutes` : minutes === 1 ? "Last call in about a minute" : "Last call any second";
}

/** Why I can't guess somebody right now, for under their face. Null if I can. The rules say the same in more words. */
export function guessNote(view: Pick<View, "row" | "people" | "asks">, me: PlayerId, who: PlayerId, name: NameOf): string | null {
  const them = view.people[who];
  if (!them || who === me || !view.row.includes(who)) return "not here";
  if (!them.paid) return "hasn't been paid yet";
  if (!view.people[me]?.pile) return "costs peanuts, and you have none";
  const ask = view.asks.find((a) => a.who === who);
  return ask ? (ask.by === me ? "is thinking about it" : `${name(ask.by)} is asking`) : null;
}

/** The button for saying it to somebody's face. Null as long as there is nobody it would work on: then it isn't there. */
export function knowButton(view: Pick<View, "row" | "people" | "asks">, me: PlayerId, name: NameOf): string | null {
  const others = view.row.filter((id) => id !== me);
  if (!others.some((id) => guessNote(view, me, id, name) === null)) return null;
  return others.length === 1 ? `I know ${name(others[0])}'s` : "I know somebody's";
}

/** On the last page, for whoever has no newspaper: never took one, or was caught so late that there was no time for another. */
export const NO_PAPER = "No habit to speak of.";

/** For the hub's list of the evening. */
export function headline(piles: Readonly<Record<PlayerId, number>>, name: NameOf): string {
  const best = Math.max(0, ...Object.values(piles));
  if (best <= 0) return "Nobody got a single peanut. Exemplary behavior.";
  const top = Object.keys(piles).filter((id) => piles[id] === best);
  return top.length === 1 ? `${name(top[0])} wins with ${peanuts(best)}` : `${list(top.map(name))} share it with ${peanuts(best)} each`;
}
