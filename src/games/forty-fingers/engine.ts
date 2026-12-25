/**
 * Fingers, plates and seconds. Pure, and free of questions and answers, so
 * that the rules, the TV and the simulations can all use it.
 */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";

export const QUESTIONS = 8;
/** Everybody brings this many plates: more hands make bigger mistakes, so a bigger side needs a taller tower. */
export const PLATES_EACH = 3;
/** Every finger off breaks one plate, up to this many. */
export const MOST_BROKEN = 6;
/** What exactly right puts back. */
export const MENDED = 1;
/** The last question breaks and mends this many times as much. */
export const LAST_TIMES = 2;
/** With two teams: what the closer one takes from the other tower, and on the last question. */
export const TAKEN = { plates: 1, last: 5 } as const;
/** From this many people on there are two teams, back to back, each with a tower. */
export const TWO_TEAMS_FROM = 6;
/** Nobody has a fact for more fingers than this. */
const MOST_ASKED = 47;

/** The house rule of a question, if it has one. The hung sign says what it does (see signOf in ./lines). */
export type Rule =
  /** Somebody has to hold up none. If nobody does, the biggest hand counts for nothing. */
  | "zero"
  /** Up with your eyes shut, and only the rest of the candle to look. */
  | "eyes"
  /** An open left hand is worth ten, a left fist nothing. The right hand counts as usual. */
  | "tens";

export type Kind = "fact" | "sum" | "room";

export interface Plan {
  kind: Kind;
  rule: Rule | null;
  /** For a fact: with "Harder questions" on, this one may be hard. */
  hard?: true;
  /** Nobody can see how long the stare lasts. */
  secret?: true;
}

/** The eight questions of a game. One new thing at a time; the third brings the glue (see glueFor). */
export const PLAN: readonly Plan[] = [
  { kind: "fact", rule: null },
  { kind: "sum", rule: null },
  { kind: "fact", rule: null, hard: true },
  { kind: "fact", rule: "zero" },
  { kind: "room", rule: null },
  { kind: "fact", rule: "eyes", hard: true },
  { kind: "fact", rule: "tens" },
  { kind: "fact", rule: null, secret: true },
];

/** From this question on somebody on every side can't change, and only they know it. */
export const GLUE_FROM = 3;

/**
 * How many people on each side have glue on their hands. It is there because
 * one person who does all the changing beats everything else, and now nobody
 * knows whether that person can. Two people alone would know at once.
 */
export function glueFor(q: number, sizes: readonly number[]): number {
  if (q < GLUE_FROM || Math.min(...sizes) < 3) return 0;
  const [n] = sizes;
  if (sizes.length > 1 || n < 4) return 1;
  // Never so many that somebody whose hands are free knows that it's up to them.
  return n > 4 || q === QUESTIONS ? 2 : 1;
}

/**
 * Glue likes busy hands: how much likelier it is to find somebody who has
 * moved this often tonight. Only likelier. If it went round, or always found
 * the same person, the family could work out who is free.
 */
export const stickiness = (moves: number): number => 1 + 3 * moves;

export const timesOf = (q: number): number => (q >= QUESTIONS ? LAST_TIMES : 1);

const TWO_HANDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const TENS = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15];
/** What one person can hold up under a rule. For "tens" the first six are a left fist, the other six an open left hand. */
export const choices = (rule: Rule | null): readonly number[] => (rule === "tens" ? TENS : TWO_HANDS);

/** The most that `n` people can hold up under a rule. */
export const reach = (n: number, rule: Rule | null): number => (rule === "tens" ? 15 * n : 10 * (rule === "zero" ? Math.max(0, n - 1) : n));

/** Answers that make a good question for sides of these sizes: never out of reach, never so small that half the hands stay down. */
export function range(sizes: readonly number[], rule: Rule | null): { low: number; high: number } {
  const n = Math.max(1, Math.min(...sizes));
  // Always one left hand fewer than there are people, so that "everybody opens theirs" is a mistake.
  if (rule === "tens") return { low: 11, high: Math.min(MOST_ASKED, 10 * n - 1) };
  const up = rule === "zero" ? n - 1 : n;
  if (up <= 1) return rule === "zero" ? { low: 5, high: 9 } : { low: 4, high: 8 };
  return { low: Math.min((rule === "zero" ? 3 : 4) * up, 20), high: Math.min(MOST_ASKED, 10 * up - 3) };
}

/**
 * Would sharing it out evenly be the whole answer? Then there is no stare:
 * everybody holds up the same number and that's that. So those answers are out.
 */
export function suits(n: number, sizes: readonly number[], rule: Rule | null): boolean {
  if (rule === "tens" && n % 10 === 0) return false;
  return !sizes.some((size) => {
    const up = rule === "zero" ? size - 1 : size;
    return up > 1 && n % up === 0 && choices(rule).includes(n / up);
  });
}

/* ------------------------------------------------------------------ */
/* Adding up                                                           */
/* ------------------------------------------------------------------ */

export interface Tower {
  plates: number;
  /** How many of them, counted from the top, are broken ones that have been put back together. */
  patched: number;
}

/** What we were told about one person, once the hands were down. */
export interface Told {
  /** Fingers at the gong. */
  n: number;
  /** Fingers when the hands went up. Missing if nobody said: then, as far as anybody knows, they never moved. */
  from?: number;
  /** The first number they gave for the gong, if it was another one. */
  was?: number;
}

export interface Change {
  who: PlayerId;
  from: number;
  to: number;
  /** All fingers on this side after that. */
  total: number;
}

/** Things the count has to mention after the changes, each on its own. */
export type Aside =
  /** These couldn't move, and didn't. */
  | { kind: "glued"; who: PlayerId[] }
  /** Couldn't move, did anyway, and counts with the `n` from before. */
  | { kind: "slipped"; who: PlayerId[]; n: number }
  /** Told the phone `was` first and `n` later. */
  | { kind: "said"; who: PlayerId[]; was: number; n: number }
  /** Nobody held up none, so the biggest hand (`n`) counts for nothing. `total` is what is left. */
  | { kind: "dropped"; who: PlayerId[]; n: number; total: number };

/** What happened, in the one way that is worth saying out loud. The first of these that is true. */
export type Story =
  /** Nobody ever found out the answer. */
  | { kind: "shrug" }
  /** Nobody on this side told a phone anything. */
  | { kind: "silent" }
  /** Exactly right: without anybody moving, because one person did, or because several did. */
  | { kind: "still" }
  | { kind: "solo"; who: PlayerId }
  | { kind: "exact"; n: number }
  /** It was exactly right when the hands went up. Then `n` people moved; `who` if it was only one. */
  | { kind: "had"; who: PlayerId | null; n: number }
  /** Two people moved, and either of them alone would have made it exactly right. */
  | { kind: "both"; who: [PlayerId, PlayerId] }
  /** Exactly right without this one person's change. */
  | { kind: "until"; who: PlayerId }
  /** One or two off, and nobody moved. `who` was the one who couldn't, if there was one. */
  | { kind: "stared"; who: PlayerId | null }
  /** Closer before they moved. `who` if it was only one. */
  | { kind: "worse"; who: PlayerId | null }
  | { kind: "off" };

export interface SideResult {
  /** Everybody on this side in the order in which the TV counts them: big hands first, people nobody told us about last. */
  order: PlayerId[];
  /** What went up. */
  first: Record<PlayerId, number>;
  /** What counts at the gong. For glued people that is what went up, whatever they did later. */
  held: Record<PlayerId, number>;
  /** All fingers when the hands went up. */
  start: number;
  /** Then these people moved. */
  changes: Change[];
  asides: Aside[];
  glued: PlayerId[];
  /** Nobody told us what they held up. Counts as no fingers. */
  unknown: PlayerId[];
  /** What this side showed, all in all. */
  total: number;
  /** What it should have shown: the answer, or all its fingers if the answer is more than that. */
  goal: number | null;
  /** Too many (above zero) or too few. Null when nobody ever found out the answer. */
  off: number | null;
  story: Story;
  /** Plates each change has saved, or cost (below zero). */
  worth: Record<PlayerId, number>;
  broke: number;
  mended: number;
  /** Plates taken from the other tower, or lost to it (below zero). */
  took: number;
  before: Tower;
  after: Tower;
}

export interface Round {
  truth: number | null;
  sides: SideResult[];
  /** With two teams: who was closer. Null for a tie, and for one family. */
  closer: 0 | 1 | null;
}

/** Everything that decides a question. */
export interface Hands {
  sides: readonly (readonly PlayerId[])[];
  told: Readonly<Record<PlayerId, Told>>;
  glued: readonly PlayerId[];
  rule: Rule | null;
  truth: number | null;
  times: number;
  towers: readonly Tower[];
  /** Whose fault it has been tonight, once for every time. If there is a choice, it's somebody else's turn. */
  blamed?: readonly PlayerId[];
}

type Fingers = Readonly<Record<PlayerId, number>>;

/** All fingers added up under a rule, and whose hand the "zero" rule takes away. */
export function addUp(up: Fingers, rule: Rule | null): { total: number; dropped: PlayerId | null } {
  const ids = Object.keys(up);
  const sum = ids.reduce((n, id) => n + up[id], 0);
  if (rule !== "zero" || !ids.length || ids.some((id) => up[id] === 0)) return { total: sum, dropped: null };
  const dropped = ids.reduce((a, b) => (up[b] > up[a] ? b : a));
  return { total: sum - up[dropped], dropped };
}

const times = (all: readonly PlayerId[], id: PlayerId) => all.filter((x) => x === id).length;
/** Whoever has heard it least often tonight. The later one if that's a tie. */
const nextInLine = (ids: readonly PlayerId[], blamed: readonly PlayerId[]): PlayerId => ids.reduce((a, b) => (times(blamed, b) <= times(blamed, a) ? b : a));

function sideOf(ids: readonly PlayerId[], h: Hands, before: Tower): SideResult {
  const { told, rule, blamed = [] } = h;
  const known = ids.filter((id) => told[id] !== undefined);
  const unknown = ids.filter((id) => told[id] === undefined);
  const glued = ids.filter((id) => h.glued.includes(id));
  const first = Object.fromEntries(known.map((id) => [id, told[id].from ?? told[id].n]));
  const held = Object.fromEntries(known.map((id) => [id, glued.includes(id) ? first[id] : told[id].n]));
  const moved = known.filter((id) => held[id] !== first[id]);
  const start = known.reduce((n, id) => n + first[id], 0);
  const { total, dropped } = addUp(held, rule);
  const goal = h.truth === null ? null : Math.min(h.truth, reach(ids.length, rule));
  const off = goal === null ? null : total - goal;

  // The hands as they would have been if these people hadn't moved.
  const without = (who: readonly PlayerId[]) => ({ ...held, ...Object.fromEntries(who.map((id) => [id, first[id]])) });
  /** Exactly right as the TV adds it up: a hand that would have been taken away doesn't make it right. */
  const right = (up: Fingers) => goal !== null && addUp(up, rule).dropped === null && addUp(up, rule).total === goal;
  const far = (up: Fingers) => Math.abs(addUp(up, rule).total - (goal ?? 0));

  let story: Story = { kind: "off" };
  /** Goes last in the show, so that the total is right just before. */
  let last: PlayerId | null = null;
  const n = moved.length;
  if (off === null) story = { kind: "shrug" };
  else if (!known.length) story = { kind: "silent" };
  else if (off === 0) story = n === 0 ? { kind: "still" } : n === 1 ? { kind: "solo", who: moved[0] } : { kind: "exact", n };
  else {
    const guilty = moved.filter((id) => right(without([id])));
    if (n && right(first)) story = { kind: "had", who: n === 1 ? moved[0] : null, n };
    else if (n === 2 && guilty.length === 2) story = { kind: "both", who: [guilty[0], guilty[1]] };
    else if (guilty.length) story = { kind: "until", who: (last = nextInLine(guilty, blamed)) };
    else if (!n && Math.abs(off) <= 2) story = { kind: "stared", who: glued.length === 1 ? glued[0] : null };
    else if (n && far(first) < far(held)) story = { kind: "worse", who: n === 1 ? moved[0] : null };
  }

  const size = (id: PlayerId) => Math.abs(held[id] - first[id]);
  let sum = start;
  const changes = [...moved]
    .sort((a, b) => Number(a === last) - Number(b === last) || size(b) - size(a))
    .map((who) => ({ who, from: first[who], to: held[who], total: (sum += held[who] - first[who]) }));

  const slipped = known.filter((id) => glued.includes(id) && told[id].n !== first[id]);
  const stuck = glued.filter((id) => !slipped.includes(id));
  const asides: Aside[] = [
    ...(stuck.length ? [{ kind: "glued" as const, who: stuck }] : []),
    ...slipped.map((id) => ({ kind: "slipped" as const, who: [id], n: first[id] })),
    ...known.flatMap((id) => (told[id].was !== undefined && told[id].was !== told[id].n ? [{ kind: "said" as const, who: [id], was: told[id].was, n: told[id].n }] : [])),
    ...(dropped !== null ? [{ kind: "dropped" as const, who: [dropped], n: held[dropped], total }] : []),
  ];

  const plates = (d: number) => (d === 0 ? 0 : clamp(d, 1, MOST_BROKEN) * h.times);
  // Silence never pays: a side that reported nothing can't be exactly right, not even about zero.
  const exact = off === 0 && known.length > 0;
  const broke = off === null || exact ? 0 : Math.min(before.plates, plates(Math.max(1, Math.abs(off))));
  const mended = exact ? MENDED * h.times : 0;
  return {
    order: [...[...known].sort((a, b) => first[b] - first[a]), ...unknown],
    first,
    held,
    start,
    changes,
    asides,
    glued,
    unknown,
    total,
    goal,
    off,
    story,
    worth: off === null ? {} : Object.fromEntries(moved.map((id) => [id, plates(far(without([id]))) - plates(far(held))])),
    broke,
    mended,
    took: 0,
    before,
    after: { plates: before.plates - broke + mended, patched: Math.max(0, before.patched - broke) + mended },
  };
}

/** Works out a question, once, when the last number is in. */
export function settle(h: Hands): Round {
  const sides = h.sides.map((ids, i) => sideOf(ids, h, h.towers[i]));
  let closer: Round["closer"] = null;
  if (sides.length === 2 && h.truth !== null) {
    // Whoever says nothing is never the closer one.
    const [a, b] = sides.map((s) => (s.story.kind === "silent" ? Infinity : Math.abs(s.off ?? Infinity)));
    if (a !== b) {
      closer = a < b ? 0 : 1;
      const [to, from] = [sides[closer], sides[1 - closer]];
      const n = Math.min(from.after.plates, h.times > 1 ? TAKEN.last : TAKEN.plates);
      if (n > 0) {
        to.took = n;
        from.took = -n;
        to.after.plates += n;
        from.after = { plates: from.after.plates - n, patched: Math.max(0, from.after.patched - n) };
      }
    }
  }
  return { truth: h.truth, sides, closer };
}

/** Whose fault it was, for the next time there is a choice. */
export const blameOf = (round: Round): PlayerId[] =>
  round.sides.flatMap(({ story }) => (story.kind === "both" ? story.who : (story.kind === "until" || story.kind === "had" || story.kind === "worse") && story.who ? [story.who] : []));

/* ------------------------------------------------------------------ */
/* Time. The TV plays by the same numbers as the rules' clocks.        */
/* ------------------------------------------------------------------ */

/** The first picture of the night: hands go up, a number appears, a plate falls. */
export const INTRO = { title: 0.2, hands: 1, number: 3.6, plates: 5.8, end: 8 } as const;

export interface AskTimes {
  /** The sign swings in, and the phones say whose hands are glued. Null without a sign. */
  sign: number | null;
  /** The question appears. */
  question: number;
  /** Three, two, one. */
  end: number;
}

/** Reading time. Not a steady clock: a relaxed table gets more of it, so take these from the start of the step. */
export function askTimes(q: number, sign: boolean): AskTimes {
  if (!sign) return { sign: null, question: 0, end: q === 1 ? 7 : 6 };
  // The first glue takes a moment longer: everybody has to look at their phone.
  const question = q === GLUE_FROM ? 4 : 3;
  return { sign: 0, question, end: question + 5 };
}

/** Seconds of silence. Always the same: it is the best part, and being good at it shouldn't make it shorter. */
export const CANDLE = 12;
/** Under "eyes": this long with your eyes shut. */
const BLIND = 4;
/** The last gong comes when it likes, but in here. */
export const SECRET = { least: 8, most: 14 } as const;
/** From the gong to the phones. Two teams have to turn around first and look at each other's hands. */
export const FREEZE = { one: 1.6, teams: 4 } as const;

export interface StareTimes {
  /** Three drum hits, one second apart. */
  drums: [number, number, number];
  /** HANDS UP. Everybody at once. The violin starts. */
  up: number;
  /** Only under "eyes": a small bell, and everybody may look. */
  look: number | null;
  /** The candle goes out, the gong sounds, and nobody moves. Null when the gong is a secret. */
  gong: number | null;
  /** Then the phones ask. With a secret gong: from here on it can come at any moment. */
  end: number;
}

/** The silent part, in seconds on the playhead of the "stare" step. */
export function stareTimes(o: { rule: Rule | null; secret: boolean; teams: boolean }): StareTimes {
  const up = 3;
  const base = { drums: [0, 1, 2] as [number, number, number], up, look: o.rule === "eyes" ? up + BLIND : null };
  if (o.secret) return { ...base, gong: null, end: up + SECRET.least };
  return { ...base, gong: up + CANDLE, end: up + CANDLE + (o.teams ? FREEZE.teams : FREEZE.one) };
}

const COUNT = {
  start: 0.4,
  /** Between two people. A crowd goes faster. */
  gap: (n: number) => Math.min(0.5, 2.4 / Math.max(1, n)),
  /** From the last hand to "Hands up: 24". */
  opening: 0.5,
  /** From there to the first person who moved. */
  act: 0.9,
  /** Each of them gets a moment, and so does nobody. */
  move: (n: number) => Math.min(1, 3.2 / Math.max(1, n)),
  /** How long each kind of aside takes to say. */
  aside: { glued: 1.2, slipped: 2.4, said: 1.8, dropped: 2 } satisfies Record<Aside["kind"], number>,
  /** The total stands alone for a moment. */
  hold: 0.8,
  /** After the total, when the room still has to count the real thing. */
  room: 1.2,
};
const TRUTH = {
  /** From the truth to the words. */
  words: 0.7,
  /** From the words to the first plate: long enough to read who it was. */
  plates: 0.9,
  gap: (n: number) => Math.min(0.34, 2 / Math.max(1, n)),
  /** Between the two towers. */
  between: 0.4,
  /** Between two plates that change towers. */
  take: 0.45,
  tail: 2,
  /** After the last question the tower gets a good look. */
  lastTail: 4,
};

export interface TruthTimes {
  truth: number;
  words: number;
  /** For each side, when each plate falls or comes back. */
  plates: number[][];
  /** With two teams: when each plate changes towers. */
  take: number[];
  end: number;
}

export interface CountTimes {
  /** When each person's first hand is counted. Two sides are counted side by side. */
  people: number[];
  /** "Hands up: 24." */
  opening: number;
  /** When each person who moved is named. At least one, for "Nobody moved". */
  changes: number[];
  /** When each aside is said. */
  asides: number[];
  /** The total stands. */
  total: number;
  /** The answer lands. Null for a question the room has to count first. */
  truth: TruthTimes | null;
  end: number;
}

/** The answer, the words, the plates. `from` is when it starts on the playhead. */
export function truthTimes(round: Round, last: boolean, from = 0.6): TruthTimes {
  const words = from + TRUTH.words;
  let t = words + TRUTH.plates;
  const plates = round.sides.map((s) => {
    const n = s.broke + s.mended;
    const at = Array.from({ length: n }, (_, i) => t + i * TRUTH.gap(n));
    if (n) t = at[n - 1] + TRUTH.between;
    return at;
  });
  const taken = Math.max(0, ...round.sides.map((s) => s.took));
  const take = Array.from({ length: taken }, (_, i) => t + 0.3 + i * TRUTH.take);
  return { truth: from, words, plates, take, end: (taken ? take[taken - 1] + 0.7 : t) + (last ? TRUTH.lastTail : TRUTH.tail) };
}

export function countTimes(round: Round, room: boolean, last: boolean): CountTimes {
  const most = (n: (s: SideResult) => number) => Math.max(1, ...round.sides.map(n));
  const n = most((s) => s.order.length);
  const people = Array.from({ length: n }, (_, i) => COUNT.start + i * COUNT.gap(n));
  const opening = people[n - 1] + COUNT.opening;
  const m = most((s) => s.changes.length);
  const changes = Array.from({ length: m }, (_, i) => opening + COUNT.act + i * COUNT.move(m));
  let t = changes[m - 1] + COUNT.move(m);
  const asides = Array.from({ length: Math.max(0, ...round.sides.map((s) => s.asides.length)) }, (_, i) => {
    const at = t;
    t += Math.max(...round.sides.map((s) => (s.asides[i] ? COUNT.aside[s.asides[i].kind] : 0)));
    return at;
  });
  if (room) return { people, opening, changes, asides, total: t, truth: null, end: t + COUNT.room };
  const truth = truthTimes(round, last, t + COUNT.hold);
  return { people, opening, changes, asides, total: t, truth, end: truth.end };
}

/* ------------------------------------------------------------------ */
/* What the evening looked like                                        */
/* ------------------------------------------------------------------ */

/** One person in one question, as far as we were told. */
export interface Entry {
  n: number;
  moved: boolean;
  glued: boolean;
  /** Plates their change saved, or cost (below zero). Zero if they didn't move, or nobody found out. */
  saved: number;
}

/** Something true about somebody. Worth nothing, and everybody knows it. */
export type Remark =
  /** Moved `n` times. It made things better `worked` times. */
  | { kind: "helped"; who: PlayerId[]; n: number; worked: number }
  /** Never moved in `of` questions, and it wasn't the glue. */
  | { kind: "still"; who: PlayerId[]; of: number }
  /** One change in question `q` that saved `n` plates. */
  | { kind: "saved"; who: PlayerId[]; q: number; n: number }
  /** Had glue on their hands `n` times. */
  | { kind: "glued"; who: PlayerId[]; n: number }
  /** These two had the same number `n` times. */
  | { kind: "pair"; who: PlayerId[]; n: number };

/** What this question adds to everybody's evening. */
export function entries(round: Round): Record<PlayerId, Entry | null> {
  return Object.fromEntries(
    round.sides.flatMap((s) =>
      s.order.map((id) => [id, s.unknown.includes(id) ? null : { n: s.held[id], moved: s.changes.some((c) => c.who === id), glued: s.glued.includes(id), saved: s.worth[id] ?? 0 }]),
    ),
  );
}

/** Up to three remarks for the end, about different people where possible. `log` goes question by question, null for "nobody told us". */
export function remarks(log: Readonly<Record<PlayerId, readonly (Entry | null)[]>>): Remark[] {
  const told = Object.entries(log)
    .map(([id, row]) => ({ id, row, known: row.filter((e) => e !== null) }))
    .filter((p) => p.known.length >= QUESTIONS / 2);
  const best = <T,>(all: T[], score: (x: T) => number): T | null => all.reduce<T | null>((a, b) => (a === null || score(b) > score(a) ? b : a), null);
  const count = (p: (typeof told)[number], what: (e: Entry) => boolean) => p.known.filter(what).length;

  const helped = told
    .map((p) => ({ kind: "helped" as const, who: [p.id], n: count(p, (e) => e.moved), worked: count(p, (e) => e.moved && e.saved > 0) }))
    .filter((r) => r.n >= 3 && r.worked * 2 <= r.n);
  const still = told.map((p) => ({ kind: "still" as const, who: [p.id], of: p.known.length, free: count(p, (e) => !e.glued) })).filter((r) => r.free >= 4 && !count(told.find((p) => p.id === r.who[0])!, (e) => e.moved));
  const saved = told.flatMap((p) => p.row.map((e, i) => ({ kind: "saved" as const, who: [p.id], q: i + 1, n: e?.saved ?? 0 }))).filter((r) => r.n >= 3);
  const glued = told.map((p) => ({ kind: "glued" as const, who: [p.id], n: count(p, (e) => e.glued) })).filter((r) => r.n >= 3);
  const pairs = told.flatMap((a, i) => told.slice(i + 1).map((b) => ({ kind: "pair" as const, who: [a.id, b.id], n: a.row.filter((e, q) => e !== null && e.n > 0 && e.n === b.row[q]?.n).length }))).filter((r) => r.n >= 3);

  const quiet = best(still, (r) => r.free);
  const all: (Remark | null)[] = [
    best(helped, (r) => r.n * 2 - r.worked),
    quiet && { kind: "still", who: quiet.who, of: quiet.of },
    best(saved, (r) => r.n),
    best(pairs, (r) => r.n),
    best(glued, (r) => r.n),
  ];
  const good = all.filter((r) => r !== null);
  const met: PlayerId[] = [];
  const fresh = good.filter((r) => (r.who.some((id) => met.includes(id)) ? false : (met.push(...r.who), true)));
  return [...fresh, ...good.filter((r) => !fresh.includes(r))].slice(0, 3);
}
