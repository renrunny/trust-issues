/**
 * Scoring for every round type. Pure functions: answers in, score changes out.
 *
 * Design rules that the tests pin down:
 *  - Doing nothing never beats taking part (no answer scores zero).
 *  - You can never earn points from your own vote, pick or heart.
 *  - Every value scales with the round multiplier.
 */

import { DETECTOR, DOORS, HIDE, HOT, NOBODY, POINTS } from "./constants";
import type { Deltas, DilemmaKind, FaceOption, FibOption, GiftQ, PlayerId, PlayerStats, SortItem, StatAdds, TwistId } from "./types";

export interface Outcome {
  deltas: Deltas;
  stats: StatAdds;
}

export function emptyOutcome(participants: readonly PlayerId[]): Outcome {
  const deltas: Deltas = {};
  const stats: StatAdds = {};
  for (const p of participants) {
    deltas[p] = { total: 0, parts: [] };
    stats[p] = {};
  }
  return { deltas, stats };
}

function award(out: Outcome, pid: PlayerId, label: string, pts: number): void {
  const d = (out.deltas[pid] ??= { total: 0, parts: [] });
  d.total += pts;
  d.parts.push({ label, pts });
}

function bump(out: Outcome, pid: PlayerId, key: keyof PlayerStats, by = 1): void {
  const s = (out.stats[pid] ??= {});
  s[key] = (s[key] ?? 0) + by;
}

/* ------------------------------------------------------------------ */
/* Fib                                                                 */
/* ------------------------------------------------------------------ */

export interface FibInput {
  mult: number;
  participants: readonly PlayerId[];
  options: readonly FibOption[];
  picks: Readonly<Record<PlayerId, string>>;
  likes: Readonly<Record<PlayerId, string>>;
  /** The Rat's pick is a cover story: it never scores for anyone. */
  ratId: PlayerId | null;
  /** Players who took a ready-made lie. It fools people for less. */
  borrowed?: Readonly<Record<PlayerId, true>>;
}

export function scoreFib(input: FibInput): Outcome {
  const { mult, participants, options, picks, likes, ratId } = input;
  const out = emptyOutcome(participants);
  const byId = new Map(options.map((o) => [o.id, o]));

  for (const p of participants) {
    if (p === ratId) continue;
    const opt = byId.get(picks[p] ?? "");
    if (!opt) continue;
    // Defensive: a pick of your own lie is rejected upstream and never scores here.
    if (opt.authors.includes(p)) continue;
    if (opt.truth) {
      award(out, p, "Found the truth", POINTS.fibTruth * mult);
      bump(out, p, "truths");
    } else {
      bump(out, p, "fellFor");
      if (!opt.house) {
        for (const author of opt.authors) bump(out, author, "fooled");
      }
    }
  }

  for (const opt of options) {
    if (opt.truth || opt.house) continue;
    const fooled = participants.filter(
      (p) => p !== ratId && picks[p] === opt.id && !opt.authors.includes(p),
    ).length;
    const hearts = participants.filter(
      (p) => likes[p] === opt.id && !opt.authors.includes(p),
    ).length;
    for (const author of opt.authors) {
      if (!participants.includes(author)) continue;
      const share = input.borrowed?.[author] ? POINTS.borrowedShare : 1;
      if (fooled > 0) award(out, author, share < 1 ? `Fooled ${fooled} (borrowed)` : `Fooled ${fooled}`, POINTS.fibFool * share * mult * fooled);
      if (hearts > 0) {
        award(out, author, `${hearts} ♥`, POINTS.fibLike * mult * hearts);
        bump(out, author, "likes", hearts);
      }
    }
  }
  return out;
}

export interface RatResult {
  accusers: PlayerId[];
  caught: boolean;
}

/** Adds the Rat vote results to an existing Fib outcome. A Rat who never wrote a lie had nothing to hide behind, and isn't paid. */
export function scoreRat(
  out: Outcome,
  input: { mult: number; participants: readonly PlayerId[]; ratId: PlayerId; wrote: boolean; votes: Readonly<Record<PlayerId, PlayerId>> },
): RatResult {
  const { mult, participants, ratId, wrote, votes } = input;
  const voters = participants.filter((p) => p !== ratId && votes[p] !== undefined);
  const accusers = voters.filter((p) => votes[p] === ratId);
  // Caught means at least half of the votes cast named the Rat.
  const caught = accusers.length > 0 && accusers.length * 2 >= voters.length;
  for (const a of accusers) {
    award(out, a, "Caught the Rat", POINTS.ratCatch * mult);
    bump(out, a, "ratCatches");
  }
  if (!caught && participants.includes(ratId) && !wrote) {
    award(out, ratId, "Escaped, but wrote no lie", 0);
  } else if (!caught && participants.includes(ratId)) {
    award(out, ratId, "Escaped as the Rat", POINTS.ratEscape * mult);
    bump(out, ratId, "ratEscapes");
  }
  return { accusers, caught };
}

/* ------------------------------------------------------------------ */
/* Read the Room                                                       */
/* ------------------------------------------------------------------ */

export interface ChoiceReadResult extends Outcome {
  /** Voters for each option, counting everyone (for the TV tally). */
  counts: PlayerId[][];
  /** Option indexes with the most votes overall. */
  top: number[];
  result: Record<PlayerId, "top" | "near" | "miss">;
}

/**
 * Poll and "who here" rounds. Each player's guess is checked against everyone
 * ELSE's honest answers, so your own answer can never help your own guess and
 * there is no reason to answer dishonestly.
 */
export function scoreChoiceRead(input: {
  mult: number;
  participants: readonly PlayerId[];
  optionCount: number;
  answers: Readonly<Record<PlayerId, { own: number; guess: number }>>;
}): ChoiceReadResult {
  const { mult, participants, optionCount, answers } = input;
  const out = emptyOutcome(participants);
  const counts: PlayerId[][] = Array.from({ length: optionCount }, () => []);
  const result: Record<PlayerId, "top" | "near" | "miss"> = {};
  const answered = participants.filter((p) => answers[p] !== undefined);
  for (const p of answered) counts[answers[p].own]?.push(p);

  const overallMax = Math.max(0, ...counts.map((c) => c.length));
  const top = overallMax > 0 ? counts.flatMap((c, i) => (c.length === overallMax ? [i] : [])) : [];

  for (const p of answered) {
    const others = answered.filter((o) => o !== p);
    const tally = Array.from({ length: optionCount }, () => 0);
    for (const o of others) tally[answers[o].own]++;
    const max = Math.max(0, ...tally);
    let verdict: "top" | "near" | "miss" = "miss";
    if (max > 0) {
      const guess = answers[p].guess;
      const lower = tally.filter((c) => c > 0 && c < max);
      const second = lower.length ? Math.max(...lower) : 0;
      // With three or more other voters and no two agreeing, there is no real
      // "top answer", so any matched vote counts as a near miss instead.
      const noConsensus = max === 1 && others.length >= 3;
      if (tally[guess] === max) verdict = noConsensus ? "near" : "top";
      else if (second > 0 && tally[guess] === second) verdict = "near";
    }
    result[p] = verdict;
    if (verdict === "top") {
      award(out, p, "Read the room", POINTS.readTop * mult);
      bump(out, p, "reads");
    } else if (verdict === "near") {
      award(out, p, "Close read", POINTS.readNear * mult);
    }
  }
  return { ...out, counts, top, result };
}

export interface ScaleReadResult extends Outcome {
  /** Average of every rating, for the TV. */
  avg: number;
  /** How far each guess was from the average of everyone else's ratings. */
  off: Record<PlayerId, number>;
}

export function scoreScaleRead(input: {
  mult: number;
  participants: readonly PlayerId[];
  answers: Readonly<Record<PlayerId, { own: number; guess: number }>>;
}): ScaleReadResult {
  const { mult, participants, answers } = input;
  const out = emptyOutcome(participants);
  const off: Record<PlayerId, number> = {};
  const answered = participants.filter((p) => answers[p] !== undefined);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const avg = answered.length ? Math.round(mean(answered.map((p) => answers[p].own)) * 10) / 10 : 0;

  for (const p of answered) {
    const others = answered.filter((o) => o !== p).map((o) => answers[o].own);
    if (!others.length) continue;
    const distance = Math.abs(answers[p].guess - mean(others));
    off[p] = Math.round(distance * 10) / 10;
    const band = POINTS.scaleBands.find(([limit]) => distance <= limit + 1e-9);
    if (!band) continue;
    const [limit, pts] = band;
    const label = limit <= 0.5 ? "Nailed the room" : limit <= 1 ? "Close read" : "In the area";
    award(out, p, label, pts * mult);
    if (limit <= 1) bump(out, p, "reads");
  }
  return { ...out, avg, off };
}

/* ------------------------------------------------------------------ */
/* Trust Fall                                                          */
/* ------------------------------------------------------------------ */

export function scoreTrust(input: {
  mult: number;
  participants: readonly PlayerId[];
  trusts: Readonly<Record<PlayerId, PlayerId>>;
  answers: Readonly<Record<PlayerId, number>>;
  correct: number;
  nameOf: (id: PlayerId) => string;
  /** A round in which nobody can bet on their own brain. Without a bet you just answer. */
  noSelf?: boolean;
}): Outcome {
  const { mult, participants, trusts, answers, correct, nameOf, noSelf } = input;
  const out = emptyOutcome(participants);
  const right = (p: PlayerId) => answers[p] === correct;

  for (const p of participants) {
    if (right(p)) {
      award(out, p, "Right answer", POINTS.trustRight * mult);
      bump(out, p, "trivia");
    }
    // No pick means you bet on yourself.
    const bet = participants.includes(trusts[p]) ? trusts[p] : p;
    if (bet === p) {
      if (noSelf) continue;
      bump(out, p, "selfTrust");
      if (right(p)) award(out, p, "Backed yourself", POINTS.trustPaid * mult);
    } else {
      bump(out, bet, "trustedBy");
      if (right(bet)) award(out, p, `Backed ${nameOf(bet)}`, POINTS.trustPaid * mult);
    }
  }

  for (const t of participants) {
    if (!right(t)) continue;
    const backers = participants.filter((p) => p !== t && trusts[p] === t).length;
    if (backers > 0) {
      const counted = Math.min(backers, POINTS.trustCarryMax);
      award(out, t, `${COUNT[backers] ?? backers} bet on you`, POINTS.trustCarry * mult * counted);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Dilemmas                                                            */
/* ------------------------------------------------------------------ */

export interface DilemmaResult extends Outcome {
  headline: string;
  lines: string[];
  winners: PlayerId[];
  losers: PlayerId[];
}

/** How many snatchers "The Pot" tolerates before it collapses. */
export function potLimit(playerCount: number): number {
  return Math.max(1, Math.floor(playerCount / 3));
}

/** Highest number on offer in "Lone Wolf". */
export function uniqueMax(playerCount: number): number {
  return Math.min(7, Math.max(4, playerCount));
}

/** How a sentence that starts with a number starts. */
const COUNT: Readonly<Record<number, string>> = { 1: "One", 2: "Two", 3: "Three", 4: "Four", 5: "Five", 6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten" };

function listNames(ids: readonly PlayerId[], nameOf: (id: PlayerId) => string): string {
  const names = ids.map(nameOf);
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function scoreDilemma(input: {
  mult: number;
  sub: DilemmaKind;
  param: number;
  participants: readonly PlayerId[];
  choices: Readonly<Record<PlayerId, string>>;
  nameOf: (id: PlayerId) => string;
}): DilemmaResult {
  const { mult, sub, param, participants, choices, nameOf } = input;
  const out = emptyOutcome(participants);
  const chose = participants.filter((p) => choices[p] !== undefined);
  let headline = "";
  const lines: string[] = [];
  const winners: PlayerId[] = [];
  const losers: PlayerId[] = [];

  if (sub === "pot") {
    const P = POINTS.pot;
    const snatchers = chose.filter((p) => choices[p] === "snatch");
    const sharers = chose.filter((p) => choices[p] === "share");
    for (const p of snatchers) bump(out, p, "betrayals");
    if (snatchers.length === 0) {
      for (const p of sharers) award(out, p, "Shared the pot", P.everyoneShares * mult);
      winners.push(...sharers);
      const all = sharers.length === participants.length;
      headline = all ? "Everybody shared." : sharers.length ? "Nobody snatched." : "Nobody touched the pot.";
      lines.push(all ? "Wholesome. Suspiciously wholesome." : sharers.length ? "And not everybody was awake." : "The money just sat there.");
    } else if (snatchers.length <= param) {
      for (const p of snatchers) award(out, p, "Snatched the pot", P.snatch * mult);
      for (const p of sharers) award(out, p, "Left with crumbs", P.sucker * mult);
      winners.push(...snatchers);
      losers.push(...sharers);
      headline = `${listNames(snatchers, nameOf)} snatched the pot!`;
      lines.push(sharers.length ? "The trusting souls get crumbs." : "Nobody was there to stop it.");
    } else {
      for (const p of snatchers) award(out, p, "Greed collapse", P.collapse * mult);
      for (const p of sharers) award(out, p, "Stayed loyal", P.loyal * mult);
      winners.push(...sharers);
      losers.push(...snatchers);
      headline = "Too many snatchers. The pot collapses!";
      lines.push(`${listNames(snatchers, nameOf)} ${snatchers.length === 2 ? "both" : "all"} grabbed at once, and pay for it.`);
    }
  } else if (sub === "unique") {
    const P = POINTS.unique;
    const byNumber = new Map<number, PlayerId[]>();
    for (const p of chose) {
      const n = Number(choices[p]);
      if (!Number.isInteger(n) || n < 1 || n > param) continue;
      byNumber.set(n, [...(byNumber.get(n) ?? []), p]);
    }
    const lone = [...byNumber.entries()].filter(([, ps]) => ps.length === 1).sort((a, b) => b[0] - a[0]);
    const crashed = [...byNumber.entries()].filter(([, ps]) => ps.length > 1).sort((a, b) => b[0] - a[0]);
    lone.forEach(([n, [p]], i) => {
      award(out, p, `Lone ${n}`, P.per * n * mult);
      if (i === 0) {
        award(out, p, "Top lone wolf", P.top * mult);
        winners.push(p);
      }
    });
    for (const [n, ps] of crashed) {
      losers.push(...ps);
      lines.push(`${listNames(ps, nameOf)} crashed on ${n}.`);
    }
    if (lone.length) {
      headline = `${nameOf(lone[0][1][0])} is the lone wolf with ${lone[0][0]}!`;
    } else {
      headline = chose.length ? "Every number crashed. Nobody scores." : "Not one number between you. Nobody scores.";
    }
  } else {
    const P = POINTS.rob;
    const robbersOf = new Map<PlayerId, PlayerId[]>();
    for (const p of chose) {
      const c = choices[p];
      if (c === "home") {
        award(out, p, "Stayed home", P.home * mult);
      } else if (participants.includes(c) && c !== p) {
        bump(out, p, "betrayals");
        robbersOf.set(c, [...(robbersOf.get(c) ?? []), p]);
      }
    }
    let clean = 0;
    let alarms = 0;
    for (const victim of participants) {
      const robbers = robbersOf.get(victim);
      if (!robbers) continue;
      if (robbers.length === 1) {
        clean++;
        award(out, robbers[0], `Robbed ${nameOf(victim)}`, P.steal * mult);
        award(out, victim, `Robbed by ${nameOf(robbers[0])}`, -P.steal * mult);
        winners.push(robbers[0]);
        losers.push(victim);
        lines.push(`${nameOf(robbers[0])} picked ${nameOf(victim)}'s pocket.`);
      } else {
        alarms++;
        for (const r of robbers) award(out, r, `Caught robbing ${nameOf(victim)}`, P.caught * mult);
        losers.push(...robbers);
        if (choices[victim] !== undefined) {
          award(out, victim, "Alarm payout", P.alarm * mult);
          winners.push(victim);
        }
        lines.push(`ALARM at ${nameOf(victim)}'s place: ${listNames(robbers, nameOf)} got caught.`);
      }
    }
    if (clean === 0 && alarms === 0) headline = "Nobody robbed anybody. Who are you people?";
    else if (alarms === 0) headline = clean === 1 ? "One clean getaway." : `${COUNT[clean] ?? clean} clean getaways.`;
    else if (clean === 0) headline = alarms === 1 ? "The alarm went off!" : "Alarms everywhere!";
    else headline = `${COUNT[clean] ?? clean} clean ${clean === 1 ? "getaway" : "getaways"}, ${(COUNT[alarms] ?? String(alarms)).toLowerCase()} ${alarms === 1 ? "alarm" : "alarms"}.`;
  }

  return { ...out, headline, lines, winners: [...new Set(winners)], losers: [...new Set(losers)] };
}

/* ------------------------------------------------------------------ */
/* Wrong Memo                                                          */
/* ------------------------------------------------------------------ */

export interface MemoResult extends Outcome {
  spotted: PlayerId[];
  fooled: PlayerId[];
}

/**
 * The odd one out is paid by the share of voters they fooled, so the role is
 * worth the same in a room of three and a room of ten. Someone who never
 * answered their question has nothing to blend in with and earns nothing.
 */
export function scoreMemo(input: {
  mult: number;
  participants: readonly PlayerId[];
  oddId: PlayerId | null;
  /** There never was an odd one out, and saying so is the right answer. */
  clean?: boolean;
  answered: (id: PlayerId) => boolean;
  votes: Readonly<Record<PlayerId, PlayerId>>;
}): MemoResult {
  const { mult, participants, oddId, answered, votes } = input;
  const out = emptyOutcome(participants);
  if (input.clean) {
    const voters = participants.filter((p) => votes[p] !== undefined);
    const spotted = voters.filter((p) => votes[p] === NOBODY);
    for (const p of spotted) {
      award(out, p, "Saw a clean slate", POINTS.memoSpot * mult);
      bump(out, p, "spotted");
    }
    return { ...out, spotted, fooled: voters.filter((p) => votes[p] !== NOBODY) };
  }
  if (oddId === null || !participants.includes(oddId)) return { ...out, spotted: [], fooled: [] };
  const voters = participants.filter((p) => p !== oddId && votes[p] !== undefined);
  const spotted = voters.filter((p) => votes[p] === oddId);
  const fooled = voters.filter((p) => votes[p] !== oddId);
  for (const p of spotted) {
    award(out, p, "Found the odd one out", POINTS.memoSpot * mult);
    bump(out, p, "spotted");
  }
  if (fooled.length > 0 && answered(oddId)) {
    const pts = Math.round((POINTS.memoBlend * fooled.length) / voters.length / 10) * 10;
    award(out, oddId, `Fooled ${fooled.length} of ${voters.length}`, pts * mult);
    bump(out, oddId, "blended", fooled.length);
  }
  return { ...out, spotted, fooled };
}

/* ------------------------------------------------------------------ */
/* Straight Face                                                       */
/* ------------------------------------------------------------------ */

/** Votes per joke, ignoring any vote for your own. */
export function faceTally(
  options: readonly FaceOption[],
  participants: readonly PlayerId[],
  votes: Readonly<Record<PlayerId, string>>,
): Record<string, PlayerId[]> {
  const tally: Record<string, PlayerId[]> = {};
  for (const o of options) tally[o.id] = participants.filter((p) => votes[p] === o.id && !o.authors.includes(p));
  return tally;
}

/**
 * Straight Face. You are only paid for your own joke if you voted for somebody
 * else's (when there was one to vote for), so sitting on your hands to starve
 * a rival costs you more than it costs them.
 */
export function scoreFace(input: {
  mult: number;
  participants: readonly PlayerId[];
  options: readonly FaceOption[];
  votes: Readonly<Record<PlayerId, string>>;
  topId: string | null;
  guesses: Readonly<Record<PlayerId, PlayerId>>;
}): Outcome & { right: PlayerId[] } {
  const { mult, participants, options, votes, topId, guesses } = input;
  const out = emptyOutcome(participants);
  const tally = faceTally(options, participants, votes);
  const most = Math.max(0, ...Object.values(tally).map((v) => v.length));

  for (const o of options) {
    const n = tally[o.id].length;
    for (const author of o.authors) {
      if (!participants.includes(author)) continue;
      const couldVote = options.some((x) => !x.authors.includes(author));
      const paid = votes[author] !== undefined || !couldVote;
      if (n > 0) bump(out, author, "laughs", n);
      if (n > 0 && paid) award(out, author, n === 1 ? "1 laugh" : `${n} laughs`, POINTS.faceVote * mult * n);
      if (n > 0 && n === most && paid) award(out, author, "Funniest in the room", POINTS.faceWin * mult);
      if (n > 0 && !paid) award(out, author, "Didn't vote, didn't get paid", 0);
    }
  }

  const top = options.find((o) => o.id === topId);
  if (!top) return { ...out, right: [] };
  const guessers = participants.filter((p) => !top.authors.includes(p) && guesses[p] !== undefined);
  const right = guessers.filter((p) => top.authors.includes(guesses[p]));
  const wrong = guessers.length - right.length;
  for (const p of right) award(out, p, "Knew who wrote it", POINTS.faceSpot * mult);
  if (wrong > 0) {
    for (const author of top.authors) {
      if (participants.includes(author)) award(out, author, "Kept a straight face", POINTS.faceHide * mult * Math.min(wrong, POINTS.faceHideMax));
    }
  }
  return { ...out, right };
}

/* ------------------------------------------------------------------ */
/* One More Door                                                       */
/* ------------------------------------------------------------------ */

/** Chance of the alarm at a door, in whole percent, if `stay` people of an original `crew` go for it. */
export function doorRisk(door: number, stay: number, crew: number, twist?: TwistId): number {
  if (stay <= 0) return 0;
  const jumpy = twist === "vault" ? DOORS.jumpy : 1;
  return Math.min(95, Math.round(jumpy * Math.max(DOORS.solo[door], (DOORS.crowd[door] * stay) / Math.max(1, crew))));
}

/** Turns what people carried out into points. Those caught by the alarm carry nothing. */
export function scoreDoors(input: {
  mult: number;
  participants: readonly PlayerId[];
  bags: Readonly<Record<PlayerId, number>>;
  caught: readonly PlayerId[];
}): Outcome {
  const { mult, participants, bags, caught } = input;
  const out = emptyOutcome(participants);
  for (const p of participants) {
    if (caught.includes(p)) {
      award(out, p, "Caught by the alarm", 0);
      bump(out, p, "alarms");
    } else if (bags[p] > 0) {
      award(out, p, "Got away with it", bags[p] * mult);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Sort Yourself Out                                                   */
/* ------------------------------------------------------------------ */

/** Wrong answers cost as much as right ones earn, so mashing one button gets you nowhere. */
export function scoreSort(input: {
  mult: number;
  participants: readonly PlayerId[];
  items: readonly SortItem[];
  answers: Readonly<Record<PlayerId, readonly number[]>>;
}): Outcome & { right: Record<PlayerId, number>; wrong: Record<PlayerId, number> } {
  const { mult, participants, items, answers } = input;
  const out = emptyOutcome(participants);
  const right: Record<PlayerId, number> = {};
  const wrong: Record<PlayerId, number> = {};
  for (const p of participants) {
    const mine = answers[p] ?? [];
    right[p] = mine.filter((side, i) => items[i]?.side === side).length;
    wrong[p] = mine.length - right[p];
    if (mine.length === 0) continue;
    const pts = Math.max(0, right[p] * POINTS.sortRight - wrong[p] * POINTS.sortWrong);
    award(out, p, wrong[p] ? `${right[p]} right, ${wrong[p]} wrong` : `${right[p]} right, none wrong`, pts * mult);
    bump(out, p, "sorted", right[p]);
  }
  return { ...out, right, wrong };
}

/* ------------------------------------------------------------------ */
/* Hot Goods                                                           */
/* ------------------------------------------------------------------ */

/** What holding the parcel pays while its fuse burns from one moment to another (both in milliseconds). */
export function hotPay(crew: number, from: number, to: number): number {
  const total = (ms: number) => {
    const t = Math.max(0, ms) / 1000;
    return HOT.base * t + (HOT.climb * t * t) / 2;
  };
  return Math.max(0, crew * (total(to) - total(from)));
}

export function scoreHot(input: {
  mult: number;
  participants: readonly PlayerId[];
  /** Everything made from parcels that did not go off in that player's hands. */
  banked: Readonly<Record<PlayerId, number>>;
  /** One entry for every parcel that went off. */
  victims: readonly PlayerId[];
}): Outcome {
  const { mult, participants, banked, victims } = input;
  const out = emptyOutcome(participants);
  for (const p of participants) {
    const made = Math.round((banked[p] ?? 0) / 10) * 10;
    const booms = victims.filter((v) => v === p).length;
    if (made > 0) award(out, p, "Paid to hold it", made * mult);
    if (booms > 0) {
      award(out, p, `It went off in your hands${["", ". Twice", ". Three times"][Math.min(booms, 3) - 1]}`, -HOT.blast * booms * mult);
      bump(out, p, "booms", booms);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Hide and Sneak                                                      */
/* ------------------------------------------------------------------ */

export function hideSearches(playerCount: number): number {
  return playerCount >= HIDE.searches.bigFrom ? HIDE.searches.big : HIDE.searches.small;
}

/** Whether a found player had been hiding, stayed hidden, or never hid at all is worked out here and nowhere else. */
export function scoreHide(input: {
  mult: number;
  participants: readonly PlayerId[];
  hides: Readonly<Record<PlayerId, number>>;
  says: Readonly<Record<PlayerId, number>>;
  seeks: Readonly<Record<PlayerId, number>>;
  searched: readonly number[];
}): Outcome & { safe: PlayerId[]; honest: PlayerId[]; decoys: Record<PlayerId, PlayerId[]> } {
  const { mult, participants, hides, says, seeks, searched } = input;
  const out = emptyOutcome(participants);
  const hidden = participants.filter((p) => hides[p] !== undefined);
  const safe = hidden.filter((p) => !searched.includes(hides[p]));
  const honest = safe.filter((p) => says[p] === hides[p]);
  const decoys: Record<PlayerId, PlayerId[]> = {};

  for (const p of safe) {
    award(out, p, "Never found", POINTS.hideSafe * mult);
    if (honest.includes(p)) award(out, p, "You told them where you were", POINTS.hideHonest * mult);
    bump(out, p, "hidden");
  }
  for (const p of hidden) {
    if (says[p] === hides[p]) continue;
    const sent = participants.filter((q) => q !== p && seeks[q] === says[p]);
    if (!sent.length) continue;
    decoys[p] = sent;
    award(out, p, sent.length === 1 ? "Sent someone the wrong way" : `Sent ${sent.length} the wrong way`, POINTS.hideDecoy * Math.min(sent.length, POINTS.hideDecoyMax) * mult);
    bump(out, p, "fooled", sent.length);
  }
  for (const p of participants) {
    const spot = seeks[p];
    if (spot === undefined || !searched.includes(spot)) continue;
    const found = hidden.filter((q) => q !== p && hides[q] === spot).length;
    if (found > 0) award(out, p, found === 1 ? "Found someone" : `Found ${found} people`, POINTS.hideFind * Math.min(found, POINTS.hideFindMax) * mult);
  }
  return { ...out, safe, honest, decoys };
}

/* ------------------------------------------------------------------ */
/* White Lie Elephant                                                  */
/* ------------------------------------------------------------------ */

/**
 * Whoever ends up with a box gets what is in it. A box nobody takes stays with
 * its owner, and every person who takes your junk pays you for the privilege.
 * Your own box only earns for you if you took somebody else's, so a phone lying
 * face down on the table is never paid.
 */
export function scoreGift(input: {
  mult: number;
  participants: readonly PlayerId[];
  gifts: Readonly<Record<PlayerId, Pick<GiftQ, "good">>>;
  takes: Readonly<Record<PlayerId, PlayerId>>;
}): Outcome & { takers: Record<PlayerId, PlayerId[]> } {
  const { mult, participants, gifts, takes } = input;
  const out = emptyOutcome(participants);
  const takers: Record<PlayerId, PlayerId[]> = {};
  for (const owner of participants) takers[owner] = participants.filter((p) => p !== owner && takes[p] === owner);

  for (const p of participants) {
    const from = takes[p];
    const took = from !== undefined && from !== p && gifts[from] !== undefined;
    if (took) {
      if (gifts[from].good) award(out, p, "Took home treasure", POINTS.giftGood * mult);
      else award(out, p, "Took home junk", -POINTS.giftJunk * mult);
    }
    const sold = takers[p].length;
    if (gifts[p].good) {
      if (sold === 0) award(out, p, took ? "Kept your treasure" : "Took nothing, kept nothing", took ? POINTS.giftGood * mult : 0);
    } else if (sold === 0) {
      award(out, p, "Stuck with your junk", -POINTS.giftJunk * mult);
    } else if (!took) {
      award(out, p, "Took nothing, didn't get paid", 0);
    } else {
      award(out, p, sold === 1 ? "Got rid of your junk" : `${sold} people took your junk`, POINTS.giftSold * Math.min(sold, POINTS.giftSoldMax) * mult);
      bump(out, p, "conned", sold);
      bump(out, p, "fooled", sold);
    }
  }
  return { ...out, takers };
}

/* ------------------------------------------------------------------ */
/* The Lie Detector                                                    */
/* ------------------------------------------------------------------ */

/**
 * One statement. Every call is worth the same: to whoever made it if they are
 * right, and to the person in the chair if they are wrong. Someone who sat
 * there and swore to nothing has fooled nobody, and isn't paid.
 */
export function judge(input: {
  /** Everyone still in the room. */
  participants: readonly PlayerId[];
  chair: PlayerId;
  truth: boolean;
  swore: boolean | null;
  calls: Readonly<Record<PlayerId, boolean>>;
  /** What a call is worth. */
  pts: number;
}): { right: PlayerId[]; wrong: PlayerId[]; earned: Record<PlayerId, number> } {
  const { participants, chair, truth, swore, calls, pts } = input;
  const callers = participants.filter((p) => p !== chair && calls[p] !== undefined);
  const right = callers.filter((p) => calls[p] === truth);
  const wrong = callers.filter((p) => calls[p] !== truth);
  const earned: Record<PlayerId, number> = {};
  for (const p of right) earned[p] = pts;
  if (swore !== null && participants.includes(chair) && wrong.length) {
    // In a crowd there are more people to fool, so each of them is worth a little less.
    const audience = participants.filter((p) => p !== chair).length;
    earned[chair] = Math.round((pts * wrong.length * Math.min(1, DETECTOR.fullPayFor / audience)) / 10) * 10;
  }
  return { right, wrong, earned };
}

/** The whole interrogation, added up. */
export function scoreDetector(input: {
  mult: number;
  participants: readonly PlayerId[];
  /** Before the multiplier. */
  banked: Readonly<Record<PlayerId, number>>;
  hits: Readonly<Record<PlayerId, number>>;
  fooled: Readonly<Record<PlayerId, number>>;
}): Outcome {
  const { mult, participants, banked, hits, fooled } = input;
  const out = emptyOutcome(participants);
  for (const p of participants) {
    const [h, f] = [hits[p] ?? 0, fooled[p] ?? 0];
    if (banked[p]) award(out, p, [h ? `Called ${h} right` : "", f ? `fooled ${f} from the chair` : ""].filter(Boolean).join(", "), banked[p] * mult);
    if (h) bump(out, p, "calls", h);
    if (f) bump(out, p, "fooled", f);
  }
  return out;
}

/** Doubles what the underdogs made this round. Nothing doubled is still nothing. */
export function payUnderdogs(out: Pick<Outcome, "deltas">, underdogs: readonly PlayerId[]): void {
  for (const p of underdogs) {
    const d = out.deltas[p];
    if (!d || d.total <= 0) continue;
    d.parts.push({ label: "Underdog bonus", pts: d.total });
    d.total *= 2;
  }
}
