/**
 * Every line on the TV and on the phones, except for the calls (calls.ts).
 * Safe to import on any screen: nothing in here is a secret.
 *
 * Rules of the house: the bear is "he", people are never he or she. Nobody is
 * named for less than the clocks can prove (the engine sees to that). Gaps are
 * printed in tenths of a second. "Everybody" only when it was everybody.
 */

import type { PlayerId, Seat } from "@/hub/contract";
import { names } from "@/party/rules";
import { CALLER_BONUS, HEAVY_BONUS, STIRS, STRETCHES, ZONES, type Heave, type Kind, type Label, type Twist, type Type } from "./engine";

type Named = readonly Pick<Seat, "id" | "name">[];

/* ------------------------------------------------------------------ */
/* The beginning                                                       */
/* ------------------------------------------------------------------ */

const STORY = ["There is a bear in the living room.", "He is asleep.", "He sleeps through any noise. He hates wobbling.", "He lives in the woods."] as const;
/** For people who have carried him before tonight. */
const STORY_AGAIN = ["The bear is back in the living room.", "He is asleep. Mostly.", "Noise is still fine. Wobbling is not.", "He knows the way by now."] as const;

/** One line after the other, at GRAB.story. */
export const storyOf = (encore: boolean): readonly string[] => (encore ? STORY_AGAIN : STORY);

/* ------------------------------------------------------------------ */
/* Before a heave                                                      */
/* ------------------------------------------------------------------ */

interface Announcement {
  kind: Kind;
  caller: string;
  /** Who handed the call to them, if anybody did. */
  from: string | null;
  /** The stretch is being done over. */
  again: boolean;
  /** By the same caller as last time. */
  same: boolean;
  last: boolean;
  encore: boolean;
}

export function setLine(x: Announcement): string {
  if (x.kind === "silent") return x.again ? "Same stretch. Still no talking, still no nodding." : x.last ? "Last one. Everything counts double. No caller, no nodding." : "Nobody calls this one. No talking, no nodding, no counting.";
  const calls = x.from ? `${x.caller} calls it for ${x.from}.` : x.again && x.same ? `${x.caller} calls it again.` : `${x.caller} calls it.`;
  if (x.again) return `Same stretch. ${calls}`;
  if (x.kind !== "count") return calls;
  const counts = x.from ? `${x.caller} counts for ${x.from}.` : x.encore ? `${x.caller} counts.` : `${x.caller} counts to three.`;
  return x.encore ? `${counts} One small change.` : `${counts} Everybody lifts. No questions.`;
}

/** The big words on a phone before and during a heave. */
export function phoneLine(x: { kind: Kind; caller: string; mine: boolean }): string {
  if (x.kind === "silent") return "Hands and heads still. Just know.";
  if (x.mine) return "You call it.";
  if (x.kind === "blind") return `Do as it says. ${x.caller} calls it.`;
  return x.kind === "body" ? `Watch ${x.caller}.` : `Listen to ${x.caller}.`;
}

/** Whether a phone shows the call as well: the caller's always, the others' when it tells them what to do. */
export const showsCall = (x: { kind: Kind; mine: boolean; encore: boolean }): boolean => x.mine || x.kind === "blind" || (x.kind === "count" && x.encore);

/** What it says on the pad itself. The caller's must not sound as if tapping it were the call. */
export const PAD = { grab: "TAKE HOLD", mine: "This is your button.", dark: "Thumb off. Wait.", callerDark: "Not yet", live: "LIFT", callerLive: "CALL IT, THEN TAP", done: "Lifted. Keep still." } as const;
/** Under the pad, once somebody has a corner. */
export const GRAB_HINT = "When it lights up, one tap lifts. The first one counts.";
/** On the pad of whoever has it: the only place where the brass tag is explained. */
export const heavyLine = (times: number): string => `You have the heavy end. ${HEAVY_BONUS * times} extra if you lift well.`;
/** The caller's small second button. */
export const handLine = (to: string): string => `Hand it to ${to}`;

/** A tap that came too early and bounced off. `caller` is null in a silent heave. */
export function earlyLine(x: { caller: string | null; mine: boolean; lit: boolean }): string {
  if (x.mine) return "Your button comes last.";
  if (x.caller) return `Wait for ${x.caller}.`;
  // Not "tap again": whoever does so at once is turned away for drumming, and with nobody calling it's for them to feel when.
  return x.lit ? "That was only the light. You still get one tap." : "Not yet.";
}
export const DRUMMING = "One tap. Leave it alone first.";
/** A tap that was sent and turned away: the heave was over, or a clock was off. In a pause the hub says so itself. */
export const REFUSED = "That one didn't count.";
/** The same, once the phone knows that the heave was over. */
export const TOO_LATE = "Too late. A ranger had your corner.";

/* ------------------------------------------------------------------ */
/* The verdict about people                                            */
/* ------------------------------------------------------------------ */

/** On the first heave the question is what the game is all about, so the answers are always the same. */
const FIRST = {
  late: "{a} is an AFTER THREE.",
  early: "{a} is a TWO AND A HALF.",
  /** Whoever counts decides when three is. */
  callerEarly: "{a} lifts ON three. Nobody else does. Discuss.",
  split: "{a}: ON THREE. {b}: AFTER THREE. Discuss.",
  crowdSplit: "Some lift ON three, some lift AFTER. Discuss.",
  loose: "{n} people, {n} different threes.",
  close: "The same three, more or less.",
  perfect: "The same three. That is rare.",
} as const;

/** The first heave of a later game, when the rule they had all agreed on has just been changed. */
const TWISTED: Readonly<Record<Twist, Record<keyof typeof FIRST, string>>> = {
  after: {
    late: "{a} has a longer AFTER than the rest of you.",
    early: "{a} is still ON THREE.",
    callerEarly: "{a} is still ON THREE.",
    split: "Two kinds of AFTER THREE. Discuss.",
    crowdSplit: "Two kinds of AFTER THREE. Discuss.",
    loose: "{n} people, {n} different AFTERs.",
    close: "The same AFTER, more or less.",
    perfect: "So AFTER three does mean something.",
  },
  two: {
    late: "{a} is still ON THREE.",
    early: "{a} is a ONE AND A HALF.",
    callerEarly: "{a} lifts ON two. Nobody else does. Discuss.",
    split: "{a}: ON TWO. {b}: still ON THREE. Discuss.",
    crowdSplit: "Some lift on two, some are still on three. Discuss.",
    loose: "{n} people, {n} different twos.",
    close: "The same two, more or less.",
    perfect: "Nobody needed the three.",
  },
  four: {
    late: "{a} waited for somebody to say four.",
    early: "{a} is still ON THREE.",
    callerEarly: "{a} is still ON THREE.",
    split: "There were two missing fours. Discuss.",
    crowdSplit: "There were two missing fours. Discuss.",
    loose: "{n} people, {n} missing fours.",
    close: "The same four, more or less.",
    perfect: "The missing four has been found.",
  },
};

const POOLS = {
  late: [
    "{a} was waiting for a second opinion.",
    "{a} lifted on the echo.",
    "{a} took the scenic route.",
    "{a} was still thinking about it.",
    "{a} would like that repeated.",
    "{a} lifts in a different time zone.",
    "{a} joined a heave already in progress.",
  ],
  lateAgain: ["{a} is an AFTER THREE. It's official now.", "{a}. After everybody. Again.", "{a} is late with great consistency.", "At this point it's a lifestyle, {a}."],
  lateCaller: ["{a} called it, then forgot to lift.", "{a} gave the signal and watched.", "{a} missed their own signal."],
  lateSilent: ["{a} didn't get the silent message.", "{a} was watching the wrong thumb.", "Nobody told {a}. That was the idea."],
  early: [
    "{a} couldn't wait.",
    "{a} lifted on a rumor.",
    "{a} heard something nobody said.",
    "{a} left without the rest of you.",
    "{a} lifted first and asked later.",
    "{a} has somewhere to be.",
  ],
  earlyAgain: ["{a} is a TWO AND A HALF. It's official now.", "{a} is early again. Nobody is surprised.", "Once again, {a} went on ahead."],
  earlyCaller: ["{a} called it and left.", "{a} lifted first and told you after.", "{a} beat their own signal."],
  earlySilent: ["{a} cracked first.", "{a} couldn't take the silence.", "{a} had a feeling. Nobody else did."],
  split: ["Two heaves for the price of one.", "{a} went. {b} waved.", "Two teams. One bear.", "This is not a relay.", "First one half of the bear, then the other."],
  crowdSplit: ["Two heaves for the price of one.", "Two teams. One bear.", "This is not a relay.", "First one half of the bear, then the other."],
  loose: ["That was {n} separate heaves.", "One after the other. Very polite.", "Like the wave at a ball game.", "There was a plan. Several, in fact.", "He went up one paw at a time."],
  close: ["Almost. Bears notice almost.", "Nearly one heave.", "A small wobble. Everybody act natural.", "Good lift. Slightly crooked bear.", "Close. He felt the difference."],
  perfect: ["As one.", "{n} thumbs, one heave.", "Not a whisker moved.", "You could do this for a living.", "Remember exactly what you just did.", "Nobody move. That was perfect."],
  perfectCaller: ["{c} knows how to call a bear.", "Whatever {c} did there, do it again.", "One sign from {c}, and up he went."],
  perfectSilent: ["Nobody said a word. How did you do that?", "One heave, no words. A little creepy.", "Total silence. Total agreement."],
  record: ["Your tightest one yet."],
  stray: ["{a} went much too early. The rangers took over.", "{a} finished before anybody else began.", "{a} lifted during the introduction."],
  alone: ["{a} lifted. Nobody else did.", "{a} tried to carry him alone.", "One person is not enough for a bear."],
  few: ["Not enough hands for a bear.", "Some of you lifted. Some of you watched."],
  nobody: ["Nobody lifted. The rangers did this one.", "The rangers have got this. Apparently.", "Everybody was being careful. Too careful."],
  /** Once he is awake for good he has opinions. */
  nods: ["He nodded. Barely.", "He has nothing to add.", "He gave that a nine."],
  shakes: ["He is shaking his head.", "He gave that a four.", "He could have walked by now.", "He would like to speak to a ranger."],
  prefers: ["He prefers the rangers.", "He gave the rangers a ten."],
} as const satisfies Record<string, readonly string[]>;
export type Pool = keyof typeof POOLS;

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const inWords = (n: number): string => NUMBERS[n] ?? String(n);
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface About {
  kind: Kind;
  /** The rule that the first count changed, or null. */
  twist: Twist | null;
  caller: PlayerId | null;
  seats: Named;
  /** Whose turn it is in a list of equally good lines. Count it up whenever one has been read out, and nothing is said twice. */
  turn: (pool: Pool) => number;
}

/** Where the line about this heave comes from. Null for the first heave of a game, which has lines of its own. */
export function poolOf(h: Heave, x: Pick<About, "kind" | "caller" | "turn">): Pool | null {
  const { kind, who, then, before } = h.verdict;
  if (x.kind === "count" && kind in FIRST) return null;
  const mine = who.length === 1 && who[0] === x.caller;
  const silent = x.kind === "silent";
  switch (kind) {
    case "late":
      return before > 0 ? "lateAgain" : mine ? "lateCaller" : silent ? "lateSilent" : "late";
    case "early":
      return before > 0 ? "earlyAgain" : mine ? "earlyCaller" : silent ? "earlySilent" : "early";
    case "split":
      return who.length > 2 || then.length > 2 ? "crowdSplit" : "split";
    case "perfect":
      if (silent) return "perfectSilent";
      if (h.record) return "record";
      // Everybody first, the caller second, and so on in turn.
      return h.bonus && x.turn("perfect") > x.turn("perfectCaller") ? "perfectCaller" : "perfect";
    default:
      return kind;
  }
}

/** The one line about what these people just did. */
export function verdictLine(h: Heave, x: About): string {
  const { kind, who, then } = h.verdict;
  const n = h.strip.length;
  const fill = (line: string): string =>
    capital(
      line
        .replaceAll("{a}", names(who, x.seats))
        .replaceAll("{b}", names(then, x.seats))
        .replaceAll("{c}", x.caller ? names([x.caller], x.seats) : "Somebody")
        .replaceAll("{n}", inWords(n)),
    );
  const pool = poolOf(h, x);
  if (pool) return fill(POOLS[pool][x.turn(pool) % POOLS[pool].length]);
  const lines = x.twist ? TWISTED[x.twist] : FIRST;
  if (kind === "early" && who[0] === x.caller) return fill(lines.callerEarly);
  if (kind === "split" && (who.length > 2 || then.length > 2)) return lines.crowdSplit;
  return fill(lines[kind as keyof typeof FIRST]);
}

/** "0.4 s". Under a tenth there is nothing to argue about. */
export function gapText(gap: number | null): string {
  if (gap === null) return "";
  return gap < 0.1 ? "under 0.1 s" : `${gap.toFixed(1)} s`;
}

/** On somebody's own phone, about their own hand. */
export function mineText(h: Heave, me: PlayerId): string {
  if (h.awake) return "He woke up. That stretch again.";
  if (h.strays.includes(me)) return "Much too early. A ranger took over.";
  const at = h.strip.find((s) => s.id === me)?.at;
  if (at === undefined) return "A ranger had your corner.";
  if (h.tier === "few") return h.strip.length === 1 ? "You lifted. Nobody else did." : "Not enough hands at once.";
  if (h.tier === "perfect") return "That was one heave.";
  if (Math.abs(at) <= ZONES.gold.within) return "Right in the middle.";
  if (Math.abs(at) < 0.15) return "Just off the middle.";
  // The TV prints the gap from first to last, so say what this one is measured from.
  return `${Math.abs(at).toFixed(1)} s ${at > 0 ? "behind" : "ahead of"} the middle.`;
}

/** On the same phone, under the points: what was in them besides the lift. Empty if nothing was. */
export function extraText(h: Pick<Heave, "points" | "bonus">, me: PlayerId, x: { heavy: readonly PlayerId[]; times: number }): string {
  const call = h.bonus === me ? CALLER_BONUS * x.times : 0;
  const heavy = x.heavy.includes(me) ? HEAVY_BONUS * x.times : 0;
  if (!h.points[me] || !(call + heavy)) return "";
  return `${call + heavy} of them for ${call ? "your call" : ""}${call && heavy ? " and " : ""}${heavy ? "the heavy end" : ""}.`;
}

/* ------------------------------------------------------------------ */
/* What the bear thinks of it                                          */
/* ------------------------------------------------------------------ */

/** Where his opinion comes from, once he is awake for good. Null while he can still sleep. */
export function bearPoolOf(h: Heave): Pool | null {
  return !h.watched ? null : h.tier === "nobody" ? "prefers" : h.tier === "perfect" ? "nods" : "shakes";
}

/** `wakes`: how often he has woken up, this time included. Empty while he sleeps on: then the snoring says it all. */
export function bearLine(h: Heave, x: { wakes: number; stretch: number; seats: Named; turn: About["turn"] }): string {
  const pool = bearPoolOf(h);
  if (pool) return POOLS[pool][x.turn(pool) % POOLS[pool].length];
  if (h.awake) {
    if (x.wakes >= 2) return "Awake again. Same stretch, and now he watches.";
    return x.stretch >= STRETCHES ? "Awake, with the woods in sight. That stretch again." : "He is awake. He is offended. That stretch again.";
  }
  if (h.to <= h.from) return "";
  const near = h.near ? names([h.near], x.seats) : "a ranger";
  return { asleep: "", ear: "An ear went up.", grunt: "He said something.", eye: "One eye is open. Nobody move.", paw: `He has put a paw on ${near}.`, hug: `He is hugging ${near}. Let him.` }[STIRS[h.to]];
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** The sign around their neck. */
export const SIGN: Readonly<Record<Type, string>> = {
  metronome: "THE METRONOME",
  on: "ON THREE",
  after: "AFTER THREE",
  before: "TWO AND A HALF",
  whenever: "WHENEVER",
  cured: "NO LONGER AFTER THREE",
  elsewhere: "MOSTLY ELSEWHERE",
  voice: "THE VOICE",
  backbone: "THE BACKBONE",
  pillow: "THE PILLOW",
};

const ON = ["Reliable. A little smug about it.", "Three means three.", "Hired. Can start Monday.", "Would carry a second bear."];

/** `i`: which sign this is, so that two people on three don't get the same words. */
export function signNote(l: Label, i: number): string {
  const by = `${Math.max(0.1, Math.abs(l.by)).toFixed(1)} s`;
  return {
    metronome: "Steadiest hands tonight. 1 point.",
    on: ON[i % ON.length],
    after: `${by} behind, as a rule.`,
    before: `${by} ahead, as a rule.`,
    whenever: "Early, late, it's all lifting.",
    cured: "Fully recovered.",
    elsewhere: "The rangers say hello.",
    voice: "You call, bears float.",
    backbone: "Had the heavy end. Never mentioned it.",
    pillow: "The bear picked you.",
  }[l.type];
}

/** How the bear remembers this night. It has to fit the pose he is lying there in. */
export function endLine(x: { wakes: number; stir: number; helped: boolean }): string {
  if (!x.helped) return "The rangers carried him.";
  if (x.wakes > 0) return x.wakes === 1 ? "He noticed once." : "He saw everything.";
  return x.stir <= 1 ? "He never noticed." : x.stir <= 3 ? "He suspects something." : "He is pretending to be asleep.";
}
