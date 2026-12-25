/**
 * What gets said, and when. Picks lines that fit what happens in a race that
 * has already been run, and never the same one twice until a topic is empty.
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { LINES, SPOT_WORDS, TRICK_WORDS, type Topic } from "./content/lines";
import { posAt, raceTimes, SHOW, type Course, type Plot, type Run, type RunnerId } from "./engine";

/* ------------------------------------------------------------------ */
/* The deck                                                            */
/* ------------------------------------------------------------------ */

/** For every topic the order in which its lines come up, as places in the list, and how many at the top nobody here has heard. */
export type Deck = Record<string, { pile: number[]; fresh: number }>;

const idOf = (topic: Topic, n: number) => `${topic}.${n}`;

/** Lines this family hasn't heard come first, then the ones they heard longest ago. */
export function shuffleDeck(seen: Readonly<Record<string, number>>, rng: Rng): Deck {
  const deck: Deck = {};
  for (const topic of Object.keys(LINES) as Topic[]) {
    const last = (n: number) => seen[idOf(topic, n)] ?? 0;
    const pile = shuffle(LINES[topic].map((_, n) => n), rng).sort((a, b) => last(a) - last(b));
    deck[topic] = { pile, fresh: pile.filter((n) => !last(n)).length };
  }
  return deck;
}

/** What goes in the braces. A line that needs something that isn't here is passed over. */
export type Words = Readonly<Record<string, string | undefined>>;

/** Nothing longer than this goes on the TV if there is a shorter way to say it. */
export const LONGEST = 78;
/** Letters somebody on the couch can read in a second, with half an eye on the race. */
const READS = 20;
/** How long a line may be if it is up for this many seconds. */
export const room = (seconds: number): number => Math.min(LONGEST, Math.floor(seconds * READS));

const keysOf = (line: string) => [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

/** Fills in the braces. `first` has words that go in only the first time: "Gran's Lefty is down. Lefty is not amused." */
export function fill(line: string, words: Words, first: Words = {}): string {
  const said = new Set<string>();
  return line.replace(/\{(\w+)\}/g, (_, key: string) => {
    const word = said.has(key) ? words[key] : (first[key] ?? words[key]);
    said.add(key);
    return word ?? "";
  });
}

interface Wish {
  /** At most this many letters, if that can be done. */
  most?: number;
  /** Racers with their owners in front. Used if the line has no person in it yet, and if there is room. */
  owned?: Words;
}

/**
 * Takes a line that fits from a topic, and puts it at the bottom. The next one
 * that can be read in time, or else the shortest. Nothing is said twice while
 * there is something new to say. `used` collects ids for markSeen().
 */
export function draw(deck: Deck, topic: Topic, words: Words, used: string[], { most = LONGEST, owned = {} }: Wish = {}): string | null {
  const { pile, fresh } = deck[topic];
  const line = (n: number): string => LINES[topic][n];
  const able = (from: readonly number[]) => from.filter((n) => keysOf(line(n)).every((key) => words[key] !== undefined));
  const news = able(pile.slice(0, fresh));
  const old = able(pile);
  // Once everything has been heard, it has to be something from longer ago.
  const near = news.length ? news : old.slice(0, Math.ceil(old.length / 2));
  if (!near.length) return null;
  const personal = (n: number) => keysOf(line(n)).some((key) => key !== "a" && key !== "b");
  const say = (first: Words) => near.map((n) => ({ n, text: fill(line(n), words, personal(n) ? {} : first) }));
  const pick = (first: Words) => say(first).find((x) => x.text.length <= most);
  const { n, text } = pick(owned) ?? pick({ a: owned.a }) ?? pick({}) ?? say({}).reduce((a, b) => (b.text.length < a.text.length ? b : a));
  if (news.length) deck[topic].fresh--;
  pile.splice(pile.indexOf(n), 1);
  pile.push(n);
  used.push(idOf(topic, n));
  return text;
}

/* ------------------------------------------------------------------ */
/* Over the race                                                       */
/* ------------------------------------------------------------------ */

export interface Said {
  /** Seconds into the race step. */
  at: number;
  text: string;
}

export interface Cast {
  name: (id: RunnerId) => string;
  /** The people who picked this racer: "Ana and Bo". Undefined if nobody did. */
  fans: (id: RunnerId) => string | undefined;
  /** The same, but only if it is exactly one person. */
  fan: (id: RunnerId) => string | undefined;
  /** "Gran's Lefty"; just "Lefty" if nobody picked it, or too many did. */
  owned: (id: RunnerId) => string;
}

/** Where the commentator says whose racer it is: nobody remembers ten new names, everybody remembers "Gran's". */
const PERSONAL: readonly Topic[] = ["early", "banana", "nap", "wrong", "slip", "pass", "melt", "rocket", "last", "neck", "stretch", "photo", "called", "win", "comeback", "blast"];

interface Cue {
  at: number;
  topic: Topic;
  a?: RunnerId;
  b?: RunnerId;
  /** Higher wins when two want the same moment. */
  weight: number;
}

/** A line stays up for at least this long. Mishaps may cut in a little sooner. */
const HOLD = 2.8;
const HOLD_SHORT = 2.2;
/** A trip is over, and only then talked about, this many beats after it began. */
export const TOLD = 1;
/** After this much silence the commentator starts talking about the hedge. */
const SILENCE = 3.4;

export function commentate(run: Run, course: Course, cast: Cast, deck: Deck, rng: Rng, used: string[]): Said[] {
  const times = raceTimes(run);
  const ids = Object.keys(run.pos);
  const at = (id: RunnerId, beat: number) => posAt(run.pos[id], beat);
  const ranking = (beat: number) => [...ids].sort((p, q) => at(q, beat) - at(p, beat));
  const lying = (id: RunnerId, beat: number) => run.falls.some((f) => f.runner === id && beat >= f.at && beat < f.until + 0.5);
  const cues: Cue[] = [];
  const say = (beat: number, topic: Topic, weight: number, a?: RunnerId, b?: RunnerId) => cues.push({ at: times.at(beat), topic, weight, a, b });
  const last = Math.floor(run.first);

  cues.push({ at: SHOW.bell, topic: "start", weight: 20 });
  say(1.9, "early", 6, ranking(2)[0]);
  for (const f of run.falls) {
    // Not before it has happened: a somersault takes most of a beat.
    say(f.at + (f.kind === "slip" ? 0.35 : TOLD), f.kind, f.kind === "slip" ? 8 : 15, f.runner);
    say(f.until + 0.3, f.kind === "wrong" ? "back" : "up", 3, f.runner);
  }
  // Not before everybody has seen it go off.
  if (run.rocket) say(run.rocket.at + 1.5, "rocket", 14, run.rocket.runner);
  run.leads.forEach((l, i) => {
    const old = run.leads[i - 1]?.runner;
    if (old && l.at > 2.5 && !lying(old, l.at)) say(l.at, "pass", 5, l.runner, old);
  });
  // The leaders reach the mud, the hill and the last stretch.
  const reaches = (spot: number) => Array.from({ length: last + 1 }, (_, b) => b).find((b) => ids.some((id) => at(id, b) >= spot));
  const wet = course.mud && reaches(course.mud[0] + 2);
  if (wet) say(wet, "mud", 7);
  const steep = course.hill && reaches(course.hill[0]);
  if (steep) say(steep, "hill", 7);
  const home = reaches(84);
  if (home) say(home, "stretch", 7, ranking(home)[0]);

  for (let b = 5; b < last - 1; b++) {
    const [p, q] = ranking(b);
    const gap = at(p, b) - at(q, b);
    if (gap < 1.1 && at(p, b - 1.5) - at(q, b - 1.5) < 1.8 && !lying(p, b) && !lying(q, b)) say(b, "neck", 4 + rng(), p, q);
    if (b > 6 && gap < 2) {
      const [before, second] = ranking(b - 4);
      if (at(before, b - 4) - at(second, b - 4) > 7 && !lying(before, b) && !lying(before, b - 2)) say(b, "melt", 6, before);
    }
    if (b > 7 && !cast.fans(p)) say(b, "unpicked", 5, p);
    const tail = ranking(b).filter((id) => cast.fans(id)).at(-1)!;
    if (tail && b > 7 && b < 15 && !lying(tail, b) && tail !== p) say(b, "last", 1.5 + rng(), tail);
  }

  // The end. After a photo finish the name comes later, and nobody gives it away.
  const [winner, runnerUp] = run.order;
  if (run.photo) {
    const pair = shuffle([winner, runnerUp], rng);
    cues.push({ at: times.second + 0.15, topic: "photo", weight: 20, a: pair[0], b: pair[1] });
  }
  const fell = run.falls.some((f) => f.runner === winner && (f.kind === "banana" || f.kind === "nap"));
  const plain: Topic = run.photo ? "called" : fell ? "comeback" : "win";
  const ending: Topic = !cast.fans(winner) ? "upset" : run.rocket?.runner === winner && rng() < 0.7 ? "blast" : plain;
  cues.push({ at: times.called + 0.1, topic: ending, weight: 20, a: winner, b: runnerUp });

  // The important ones first; the others get what room is left. No topic twice for the same racer.
  const kept: Cue[] = [];
  const free = (t: number, hold: number) => kept.every((k) => Math.abs(k.at - t) >= hold);
  for (const cue of cues.sort((p, q) => q.weight - p.weight || p.at - q.at)) {
    const often = kept.filter((k) => k.topic === cue.topic).length;
    if (cue.weight < 8 && (often >= 2 || kept.some((k) => k.topic === cue.topic && k.a === cue.a))) continue;
    if (cue.weight >= 20 || free(cue.at, cue.weight >= 14 ? HOLD_SHORT : HOLD)) kept.push(cue);
  }
  kept.sort((p, q) => p.at - q.at);
  for (let i = 0; i + 1 < kept.length; i++) {
    if (kept[i + 1].at - kept[i].at >= SILENCE + HOLD) kept.splice(i + 1, 0, { at: kept[i].at + SILENCE - 0.4, topic: "color", weight: 0 });
  }

  const out: Said[] = [];
  kept.forEach(({ at: t, topic, a, b }, i) => {
    const words = { a: a && cast.name(a), b: b && cast.name(b), who: a && cast.fans(a), one: a && cast.fan(a) };
    const owned = PERSONAL.includes(topic) ? { a: a && cast.owned(a), b: b && cast.owned(b) } : {};
    const text = draw(deck, topic, words, used, { most: room((kept[i + 1]?.at ?? times.end) - t), owned });
    if (text) out.push({ at: Math.round(t * 100) / 100, text });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Over the replay                                                     */
/* ------------------------------------------------------------------ */

/** Who tripped whose racer, earlier tonight. */
export interface Grudge {
  by: PlayerId;
  /** Everybody who had picked that racer. */
  hit: PlayerId[];
}

export interface Case {
  plot: Plot;
  owners: PlayerId[];
  favorite: boolean;
  won: boolean;
  /** The culprit's own racer won. */
  gained: boolean;
  /** The one person who is ahead on points, if they own the victim. */
  leader: PlayerId | null;
  grudges: readonly Grudge[];
  /** What the owners said while the race was on. */
  blames: readonly Blame[];
  /** The owner to whom the one culprit's phone had just handed a promise. */
  promised: PlayerId | null;
}

/** An owner's guess, made while the race was still on. It is worth nothing but the embarrassment. */
export interface Blame {
  by: PlayerId;
  who: PlayerId;
}

/** Which topic suits this crime best. */
export function topicOf(c: Case, rng: Rng): Topic {
  const { culprits } = c.plot;
  if (culprits.length > 1) return "pair";
  if (!c.owners.length) return "stray";
  const [by] = culprits;
  if (c.blames.length && rng() < 0.85) return c.blames.some((b) => b.who !== by) ? "wronged" : "nailed";
  if (c.promised) return "broke";
  const options: Topic[] = [];
  if (c.grudges.some((g) => g.by === by && g.hit.some((id) => c.owners.includes(id)))) options.push("again");
  if (c.grudges.some((g) => c.owners.includes(g.by) && g.hit.includes(by))) options.push("revenge");
  if (c.won) options.push("useless");
  if (c.gained) options.push("profit");
  // The most personal reason that is true, most of the time.
  if (options.length && rng() < 0.8) return options[0];
  const plain: Topic[] = ["caught"];
  if (c.leader) plain.push("leader");
  if (c.favorite) plain.push("favorite");
  return plain[Math.floor(rng() * plain.length)];
}

/** What goes under a name in the replay. `most` is how many letters there is time for. */
export function accuse(c: Case, words: { a: string; people: (ids: readonly PlayerId[]) => string }, hideout: keyof typeof SPOT_WORDS, deck: Deck, rng: Rng, used: string[], most: number): { topic: Topic; line: string } {
  const { culprits, trick } = c.plot;
  const topic = topicOf(c, rng);
  // Old scores are between two people, even if the racer had more fans than that.
  const old = c.owners.filter((id) => c.grudges.some((g) => (topic === "again" ? g.by === culprits[0] && g.hit.includes(id) : g.by === id && g.hit.includes(culprits[0]))));
  const owners = topic === "again" || topic === "revenge" ? old : topic === "broke" && c.promised ? [c.promised] : c.owners;
  const wrong = c.blames.find((b) => !culprits.includes(b.who));
  const blamer = wrong ?? c.blames[0];
  const all: Words = {
    a: words.a,
    who: words.people(culprits),
    one: culprits.length === 1 ? words.people(culprits) : undefined,
    owner: owners.length ? words.people(owners) : undefined,
    owner1: owners.length === 1 ? words.people(owners) : undefined,
    blamer: blamer && words.people([blamer.by]),
    wrong: wrong && words.people([wrong.who]),
    trick: TRICK_WORDS[trick],
    spot: SPOT_WORDS[hideout],
  };
  return { topic, line: draw(deck, topic, all, used, { most }) ?? draw(deck, "caught", all, used, { most }) ?? `${words.people(culprits)}.` };
}
