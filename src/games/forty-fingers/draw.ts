/** Picks tonight's questions, so that they fit the hands in the room. Server only: it knows the answers. */

import { shuffle, type Rng } from "@/game/rng";
import { FACTS, PARTS, THINGS, type Fact, type Flavor, type Part, type RoomThing } from "./content";
import { PLAN, QUESTIONS, range, suits, timesOf, type Kind, type Rule } from "./engine";

export interface Question {
  kind: Kind;
  text: string;
  /** For a sum: the small facts, without their answers. */
  lines: string[];
  /** What the small facts were worth. Shown with the truth. */
  worth: number[];
  /** For a room question: what the counter is told. */
  counting: string | null;
  away: boolean;
  /** The answer. Null until the room has counted. */
  truth: number | null;
  note: string | null;
  rule: Rule | null;
  times: number;
  /** Nobody can see when the gong comes. */
  secret: boolean;
}

/** What is left in the box, the least played first. Only ids, to keep the room small. */
export interface Deck {
  facts: string[];
  parts: string[];
  things: string[];
  /** Answers and flavors that have been on tonight. */
  answers: number[];
  flavors: Flavor[];
}

const FACT = new Map(FACTS.map((f) => [f.id, f]));
const PART = new Map(PARTS.map((p) => [p.id, p]));
const THING = new Map(THINGS.map((t) => [t.id, t]));

const KEEP = {
  /** For the people who are here now, */
  facts: 60,
  /** and for one more or one fewer, in case somebody comes or goes. */
  spare: 20,
  parts: 45,
};

const HOUSE_RULES = [...new Set(PLAN.filter((p) => p.kind === "fact").map((p) => p.rule))];
const allowed = (n: number, sizes: readonly number[], rule: Rule | null) => {
  const { low, high } = range(sizes, rule);
  return n >= low && n <= high && suits(n, sizes, rule);
};
const fits = (f: Fact, sizes: readonly number[]) => HOUSE_RULES.some((rule) => allowed(f.n, sizes, rule));

/**
 * Tonight's box. A fact that this room has too few or too many hands for is
 * never played, so it would always come first and clog the box up. That's why
 * only the ones that fit get in.
 */
export function deal(rng: Rng, seen: Readonly<Record<string, number>>, sizes: readonly number[], hard: boolean): Deck {
  const fresh = <T extends { id: string }>(all: readonly T[]) => shuffle(all, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
  const ids = (all: readonly { id: string }[], n: number) => all.slice(0, n).map((x) => x.id);
  const near = [-1, 1].map((d) => sizes.map((n) => Math.max(1, n + d)));
  const easy = <T extends { level: 1 | 2 }>(all: readonly T[]) => all.filter((x) => x.level === 1);

  const now = fresh(FACTS.filter((f) => fits(f, sizes)));
  const then = fresh(FACTS.filter((f) => f.level === 1 && !fits(f, sizes) && near.some((s) => fits(f, s))));
  // Two times out of three somebody has to leave the room.
  const away = rng() < 2 / 3;
  return {
    // The hard ones don't take room away from the easy ones: a game needs two of them at most.
    facts: [...ids(easy(now), KEEP.facts), ...ids(then, KEEP.spare), ...(hard ? ids(now.filter((f) => f.level === 2), 16) : [])],
    parts: ids(fresh(hard ? PARTS : easy(PARTS)), KEEP.parts),
    things: ids(fresh(THINGS.filter((t) => t.away === away)), 1),
    answers: [],
    flavors: [],
  };
}

/** The most that two small facts add up to. */
const TWO_PARTS = 24;

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Small facts that add up to exactly this, or null. The least played first. */
function addTo(goal: number, parts: readonly Part[], n: number, row: readonly Part[] = []): Part[] | null {
  if (n === 0) return goal === 0 ? [...row] : null;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.n > goal || row.some((o) => o.family === p.family)) continue;
    const found = addTo(goal - p.n, parts.slice(i + 1), n - 1, [...row, p]);
    if (found) return found;
  }
  return null;
}

/**
 * Takes question `q` (from 1) out of the box, for sides of these sizes, and
 * says which ids it used up. Changes the box.
 */
export function draw(deck: Deck, q: number, sizes: readonly number[], opts: { rules: boolean; hard: boolean }, rng: Rng): { question: Question; used: string[] } {
  const plan = PLAN[(q - 1) % QUESTIONS];
  // One person alone can't do any of this.
  const rule = opts.rules && Math.min(...sizes) > 1 ? plan.rule : null;
  const base = { rule, times: timesOf(q), secret: opts.rules && !!plan.secret, lines: [], worth: [], counting: null, away: false, note: null };

  if (plan.kind === "room") {
    const thing = THING.get(deck.things[0]) as RoomThing;
    return { question: { ...base, kind: "room", text: thing.text, counting: thing.rule, away: thing.away, truth: null }, used: [thing.id] };
  }

  const { low, high } = range(sizes, rule);
  // In any order, or whoever has played before knows the number before the question is up.
  const goals = shuffle(Array.from({ length: Math.max(0, high - low + 1) }, (_, i) => low + i).filter((n) => suits(n, sizes, rule)), rng);
  const fresh = (n: number) => !deck.answers.includes(n);
  goals.sort((a, b) => Number(fresh(b)) - Number(fresh(a)));

  const level = opts.hard && plan.hard ? 2 : 1;
  const box = deck.facts.map((id) => FACT.get(id) as Fact).filter((f) => goals.includes(f.n));
  const facts = box.some((f) => f.level === level) ? box.filter((f) => f.level === level) : box;
  const take = (f: Fact) => {
    deck.facts = deck.facts.filter((id) => id !== f.id);
    deck.answers.push(f.n);
    deck.flavors.push(f.flavor);
    return { question: { ...base, kind: "fact" as const, text: f.text, truth: f.n, note: f.note ?? null }, used: [f.id] };
  };
  const pick = (all: readonly Fact[]) => all.find((f) => fresh(f.n) && !deck.flavors.includes(f.flavor)) ?? all.find((f) => fresh(f.n)) ?? all[0];

  if (plan.kind === "fact" && new Set(facts.map((f) => f.n)).size >= 4) return take(pick(facts));

  // A sum: planned, or because only two or three answers have a fact, and then everybody would know them by the second game.
  const parts = deck.parts.map((id) => PART.get(id) as Part);
  const add = (row: readonly Part[]) => {
    const ids = row.map((p) => p.id);
    const truth = row.reduce((n, p) => n + p.n, 0);
    deck.parts = [...deck.parts.filter((id) => !ids.includes(id)), ...ids];
    deck.answers.push(truth);
    return { question: { ...base, kind: "sum" as const, text: upper(row.map((p) => p.text).join(" plus ")), lines: row.map((p) => p.text), worth: row.map((p) => p.n), truth }, used: ids };
  };
  // Two are quicker to add up than three. With five people they reach too few answers, so there it can be three.
  const short = goals.filter((n) => n <= TWO_PARTS);
  for (const goal of plan.kind === "sum" && short.length > 4 ? short : []) {
    const row = addTo(goal, parts, 2);
    if (row) return add(row);
  }
  for (const goal of goals) {
    const same = facts.filter((f) => f.n === goal);
    if (plan.kind === "fact" && same.length) return take(pick(same));
    const row = (goal > TWO_PARTS ? null : addTo(goal, parts, 2)) ?? addTo(goal, parts, 3);
    if (row) return add(row);
  }
  // Never happens, says a test that goes through every size and rule. But a game mustn't stop here.
  return add(parts.slice(0, 2));
}
