/**
 * What the phones say about a stretch. Every sentence has to be true of what
 * has happened, whoever it happened to: with one, with everybody, with nobody.
 * tests/games/long-dog.test.ts tries them on thousands of stretches.
 */

import type { PlayerId } from "@/hub/contract";
import { CAT, doneAt, GO, lightAt, meets, momentOf, mouthAt, SNIFF, STRETCHES, type Event, type Plan, type What } from "./engine";

/** One stretch, told from its end. Worked out once, when it is over. */
export interface Tale {
  stretch: number;
  /** From the head to the tail. */
  legs: PlayerId[];
  /** Everybody's trips, except over the cat and for a sausage. */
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
  /** If he sat down: how far from his door. Always in the yard. */
  feet: number;
  treats: number;
  sausages: { eaten: number; of: number };
  /** What emptied the bag, and under whose legs. Null if it was legs that had dozed off, or if somebody pressed Skip. */
  last: { who: PlayerId; what: What } | null;
  skipped: boolean;
}

type Name = (id: PlayerId) => string;

/** As they stand in a sentence: "Ana tripped over the hose". */
const THE: Record<What, string> = {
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
const dropNews = (who: string): string => `${who} hopped. No sausage.`;
const EAT_NEWS = "He got the sausage.";

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const unique = (ids: readonly PlayerId[]): PlayerId[] => [...new Set(ids)];

/** The places on his way. */
export const PLACES: readonly string[] = ["Along the bar", "Down the street", "The front yard"];

/** The one thing that is new in a stretch, before he gets up for it. Everything else says itself when it comes: TAGS and walkLine(). */
export function ruleLine(stretch: number, legs: readonly PlayerId[], me: PlayerId, name: Name): string {
  if (stretch === 1) return "Something at your feet? Tap, and he hops.";
  if (stretch === 2) return "There are sausages out here. Tap while one is on your phone, and it falls off.";
  const at = legs.indexOf(me);
  if (at > 0) return `The lights are out. Only ${name(legs[0])} can see what's coming. Do what ${name(legs[at - 1])}'s legs do.`;
  return `The lights are out, and only you can see what's coming.${legs.length < 2 ? "" : ` Tell ${legs.length === 2 ? name(legs[1]) : "the others"}.`}`;
}
/** On the thing itself, when it is new: see lessons(). */
export const TAGS = { tap: "Tap", hold: "Hold", trip: "Trip?" } as const;

/** About the cat. She always comes last, so this always comes first. */
export function catLine(tale: Pick<Tale, "stretch" | "woke">, name: Name): string {
  if (tale.woke === null) return ["The cat slept through all of that.", "Same cat, fast asleep.", "The cat is still asleep, on his doormat."][tale.stretch - 1];
  return `${name(tale.woke)} woke the cat.`;
}

/** The best story about a sausage in the street, or null if there was none to have. */
export function sausageLine(tale: Pick<Tale, "sausages">, name: Name): string | null {
  const all = tale.sausages;
  const who = (paid: readonly PlayerId[]) => (paid.length <= 2 ? paid.map(name).join(" and ") : `${COUNT[paid.length]} people`);
  const vain = all.find((s) => s.by !== null && s.paid.length > 0);
  if (vain) return `${who(vain.paid)} tripped for the sausage. Then ${name(vain.by!)} hopped.`;
  const bought = all.filter((s) => s.by === null && s.paid.length > 0).sort((a, b) => b.paid.length - a.paid.length)[0];
  if (bought) return `${who(bought.paid)} tripped for a sausage. He didn't even chew.`;
  const lost = all.find((s) => s.by !== null);
  if (lost) return `${name(lost.by!)} hopped, and a pigeon got the sausage.`;
  return all.length ? "He got a sausage, and nobody had to trip for it." : null;
}

/** About everybody's legs, kindly. It comes right after catLine(), so whoever woke the cat has had their trip already. Trips for a sausage don't count: sausageLine() tells them. */
export function tripLine(tale: Pick<Tale, "stretch" | "legs" | "trips" | "woke" | "sausages" | "sleepers" | "dozed">, name: Name): string {
  const { legs, trips, woke } = tale;
  const n = trips.length;
  const kind = tale.sausages.some((x) => x.paid.length > 0);
  if (n === 0) {
    if (kind) return `Nobody ${woke === null ? "" : "else "}tripped by accident.`;
    return woke === null ? "Not one trip. He didn't notice a thing." : "It was the only trip.";
  }
  const count = `${n === 1 ? "One" : n} ${woke === null ? "" : "more "}${n === 1 ? "trip" : "trips"}${kind ? " by accident" : ""}`;
  const who = unique(trips.map((t) => t.who));
  if (n === 1) return `${count}. It was ${name(who[0])} and ${THE[trips[0].what]}.`;
  if (who.length === 1) return `${count}, ${n === 2 ? "both" : "all"} of them ${name(who[0])}'s. The dog has forgiven worse.`;
  const clean = legs.filter((id) => !who.includes(id) && id !== woke);
  if (clean.length === 0) return `${count}, and everybody had a share. ${tale.stretch === 2 ? "He loves you all the same." : "That's only fair."}`;
  // It's no credit to somebody whose legs were asleep.
  if (clean.length === 1 && legs.length > 2 && ![...tale.sleepers, ...tale.dozed].includes(clean[0])) return `${count}, and not one of them was ${name(clean[0])}'s.`;
  const most = [...new Set(trips.map((t) => t.what))].map((what) => ({ what, n: trips.filter((t) => t.what === what).length })).sort((a, b) => b.n - a.n)[0];
  return most.n > n / 2 ? `${count}, ${most.n < n ? most.n : n === 2 ? "both" : "all"} of them because of ${THE[most.what]}.` : `${count}. He's had ${tale.stretch === 2 ? "better walks. Not many." : "worse walks."}`;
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
const dozedLine = (tale: Pick<Tale, "dozed" | "dozedFee">, name: Name): string | null => asleep(tale.dozed, "dozed off on the way", tale.dozedFee, name);

/** What is said while he rests, one line at a time: REST_SHOW says when. */
export const restLines = (tale: Tale, name: Name): string[] => [catLine(tale, name), tripLine(tale, name), sausageLine(tale, name), dozedLine(tale, name), refillLine(tale)].filter((x) => x !== null);

/* What the phones say before he sets off and on the way. One line at a time: walkLine() says which. */

/** On his legs, which are the button: before the first stretch, between two, and while they sleepwalk (instead of walkLine()). */
export const PADS = { lay: "Tap his legs when your phone is in place.", rest: "Tap his legs when you're ready.", wake: "Tap to wake your legs." } as const;
/** Where to lay my phone. `row` is from the left end of the bar to the right. */
export function layLine(row: readonly PlayerId[], me: PlayerId, name: Name): string {
  const at = row.indexOf(me);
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
  if (legs.length === 1) return "All of these legs are yours.";
  if (at === 0) return "You're the head. You see everything first.";
  return `${at === legs.length - 1 ? "You're the tail. " : ""}Do what ${name(legs[at - 1])}'s legs do, one step later.`;
}
/** The first time something overhead is on its way to these legs. */
export const HOLD_LINE = "When it's overhead, hold until it's gone by.";
/** He has smelled a sausage. `price` is who has something at their feet at that moment, and is awake. */
export function sausageCall(price: readonly PlayerId[], me: PlayerId | null, name: Name): string {
  if (!price.length) return "A sausage. Nobody tap.";
  const others = price.filter((id) => id !== me);
  const mine = others.length < price.length;
  const [first, second] = [...(mine ? ["you"] : []), ...others.map(name)];
  if (price.length === 1) return `A sausage, if ${first} ${mine ? "trip" : "trips"} for it.`;
  if (price.length === 2) return `A sausage, if ${first} and ${second} trip for it.`;
  return `A sausage, if ${mine ? `you and ${COUNT[others.length].toLowerCase()} others` : `${COUNT[price.length].toLowerCase()} people`} trip for it.`;
}
/** Nothing but the cat is left. */
export const catCall = (stretch: number): string => [`A cat, asleep. Waking her costs ${CAT} treats.`, `Same cat. Still costs ${CAT}.`, `She's on his doormat. Still costs ${CAT}.`][stretch - 1];
/** Whose legs she comes to next. Null: nobody is left who could wake her. */
export const lookLine = (next: PlayerId | null, name: Name): string => (next === null ? "She's still asleep." : `Look at ${name(next)}.`);

/**
 * The one line on my phone at second `t` of the walk, or null for none. What I
 * have to know now comes before what has happened to somebody else.
 *
 * `events`: View.events, and my own from judge() without waiting for the
 * server. `gone`: whose legs are still there but not their phone. `news`: what
 * has just turned up about somebody else, for NEWS_SHOW.
 */
export function walkLine(v: { plan: Plan; legs: readonly PlayerId[]; gone?: readonly PlayerId[]; sleepers: readonly PlayerId[]; fee: number; events: readonly Event[] }, me: PlayerId, t: number, news: Event | null, name: Name): string | null {
  const { plan, legs } = v;
  const place = legs.indexOf(me);
  if (place < 0) return plan.stretch < STRETCHES ? "Watch. You get your legs at the next stop." : "Watch. He's nearly home.";
  if (t < GO) return (t >= GO / 2 ? sleepLine(v.sleepers, v.fee, name) : null) ?? placeLine(legs, me, name);

  const who = (id: PlayerId) => (id === me ? "You" : name(id));
  const woke = v.events.find((e) => e.type === "trip" && plan.things[e.k].kind === "cat");
  if (woke?.type === "trip") return tripNews(who(woke.who), "cat");

  const smelled = plan.sausages.findIndex((s, i) => t >= s.at - SNIFF && t < mouthAt(plan, s) && !v.events.some((e) => e.type === "drop" && e.sausage === i));
  if (smelled >= 0) return sausageCall(plan.sausages[smelled].price.map((p) => legs[p]).filter((id) => !v.sleepers.includes(id)), me, name);

  if (t >= lightAt(plan, place)) {
    if (t < doneAt(plan, place)) return catCall(plan.stretch);
    const here = legs.filter((id) => !v.gone?.includes(id));
    const next = here.find((id) => legs.indexOf(id) > place && t < doneAt(plan, legs.indexOf(id)));
    // The last of them knows at once how it went, and nobody else does until the walk is over. If his last legs are nobody's any more she passes them too, and by then we would have heard.
    const last = here[here.length - 1];
    const known = last === me || (last !== legs[legs.length - 1] && t > doneAt(plan, legs.indexOf(last)) + 1);
    return lookLine(next ?? (known ? null : last), name);
  }

  const high = plan.stretch === 1 ? plan.things.find((x) => x.kind === "high" && meets(plan, x, place)) : undefined;
  if (high && t < momentOf(plan, high, place) && t >= momentOf(plan, high, place) - SNIFF) return HOLD_LINE;

  if (!news) return null;
  return news.type === "eat" ? EAT_NEWS : news.type === "drop" ? dropNews(who(news.who)) : tripNews(who(news.who), plan.things[news.k].what);
}
/** So long somebody else's news stays up, in seconds. */
export const NEWS_SHOW = 1.6;

/** The last line, and the record to beat: how close, or how much was left. */
export function headline(e: Ending): string {
  if (e.how === "asleep") return "Everybody dozed off, and so did he.";
  if (e.how === "sat") return `He sat down ${e.feet} ${e.feet === 1 ? "foot" : "feet"} from his own door.`;
  const { eaten } = e.sausages;
  const bag = e.treats === 1 ? "1 treat left" : `${e.treats} treats left`;
  if (eaten === 0) return `Home, with ${bag}. No sausage, and he knows it.`;
  return `Home, with ${bag} and ${eaten === 1 ? "a sausage" : `${eaten} sausages`} in him.`;
}

/** All the way in, and on the couch. catLine() comes right below it. */
export const HOME_LINE = "He's home.";

/** While he sits there. It is the thing's fault and nobody else's. */
export function satLine(e: Ending): string {
  if (e.how === "asleep") return "Nobody tapped, so he lay down.";
  if (e.skipped) return "That's far enough for tonight.";
  if (!e.last) return "Too many of his legs had dozed off.";
  return `T${THE[e.last.what].slice(1)} was one too many.`;
}
