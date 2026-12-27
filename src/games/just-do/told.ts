/**
 * What the phones say. Every sentence has to be true for everybody who can
 * read it: with one person, with all of them, with ties, with nobody at all.
 * tests/games/just-do.test.ts tries the corners.
 */

import type { PlayerId } from "@/hub/contract";
import type { Ask, News, Paper, Times, View } from "./rules";

export type NameOf = (id: PlayerId) => string;

export const peanuts = (n: number): string => `${n} ${n === 1 ? "peanut" : "peanuts"}`;
export const often = (n: number): string => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const list = (all: readonly string[]): string => (all.length <= 1 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`);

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
      if (me === news.who) return { big: `You get ${peanuts(news.points)}.`, small: "Look innocent." };
      return { big: `${name(news.by)} ${news.again ? "did it again" : "did something"}.`, small: pay };
    }
    case "caught": {
      const took = `${name(news.by)} takes ${peanuts(news.took)}`;
      if (me === news.by) return { big: news.habit.text, small: `You knew. ${peanuts(news.took)} for you.` };
      if (me === news.who) return { big: news.habit.text, small: `${name(news.by)} knew. ${peanuts(news.took)} gone.` };
      return { big: news.habit.text, small: `${took} from ${name(news.who)}.` };
    }
    case "wrong":
      // Whoever has nothing can't pay. That is the one time a wrong guess is free.
      if (me === news.by) return { big: "That's not it.", small: news.points ? `${news.points} of your peanuts ${news.points === 1 ? "goes" : "go"} to ${name(news.who)}.` : "You had nothing to lose." };
      if (me === news.who) return news.points ? { big: `You get ${peanuts(news.points)}.`, small: `${name(news.by)} has no idea.` } : { big: `${name(news.by)} was wrong.`, small: "And has nothing to pay with." };
      return { big: `${name(news.by)} was wrong.`, small: news.points ? `${name(news.who)} gets ${peanuts(news.points)} for it.` : `${name(news.who)} gets nothing. There was nothing to get.` };
    case "silent":
      if (me === news.by) return { big: `No answer from ${name(news.who)}.`, small: "It doesn't count. Try again later." };
      if (me === news.who) return { big: "You didn't answer.", small: `${name(news.by)} may ask you again.` };
      return { big: `${name(news.who)} didn't answer.`, small: "It doesn't count." };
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

/** The last word of the evening: whoever did the most for other people's piles. Null if nobody did anything. */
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
  if (top.length === 2) return `Most useful people tonight: ${name(top[0])} and ${name(top[1])}. ${peanuts(most)} each, all for other people.`;
  return `${top.length} people were equally useful. ${peanuts(most)} each, all for other people.`;
}

/** How late it is, without promising anything about the bell. `at` is the second of the game. */
export function lateLine(view: Pick<View, "last" | "talk">, at: number): string {
  if (view.last) return "Last call. Double until the bell.";
  const minutes = Math.round((view.talk - at) / 60);
  return minutes > 1 ? `Last call in about ${minutes} minutes` : minutes === 1 ? "Last call in about a minute" : "Last call any second";
}

/** Why somebody can't be guessed right now, for under their face. Null if they can. The rules say the same in more words. */
export function guessNote(view: View, me: PlayerId, who: PlayerId, at: number, name: NameOf): string | null {
  const them = view.people[who];
  if (!them || who === me || !view.row.includes(who)) return "not here";
  if (!them.habit) return "is choosing a new one";
  if (!them.paid) return "hasn't been paid yet";
  const left = Math.ceil((view.mine?.locks[who] ?? 0) - at);
  if (left > 0) return `again in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const ask = view.asks.find((a) => a.until > at && (a.who === who || a.by === me));
  return ask ? (ask.by === me ? "one guess at a time" : `${name(ask.by)} is asking`) : null;
}

/** For the hub's list of the evening. */
export function headline(piles: Readonly<Record<PlayerId, number>>, name: NameOf): string {
  const best = Math.max(0, ...Object.values(piles));
  if (best <= 0) return "Nobody got a single peanut. Exemplary behavior.";
  const top = Object.keys(piles).filter((id) => piles[id] === best);
  return top.length === 1 ? `${name(top[0])} wins with ${peanuts(best)}` : `${list(top.map(name))} share it with ${peanuts(best)} each`;
}
