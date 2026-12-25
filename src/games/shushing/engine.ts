/**
 * What a stretch in the library is worth, how long it takes and when things
 * happen in its shows. Pure, so that the rules, both screens and the
 * simulations agree. How asleep she is lives in sleep.ts.
 */

import type { PlayerId } from "@/hub/contract";
import { clamp } from "@/party/rules";
import { curve, highest, wakesAt, without, type Corner, type Sleeper, type Span } from "./sleep";

/* ------------------------------------------------------------------ */
/* Nights and stretches                                                */
/* ------------------------------------------------------------------ */

const NIGHTS = 3;
export const STRETCHES = 6;
/** Two stretches make a night. */
export const nightOf = (stretch: number): number => Math.ceil(stretch / 2);
/** The last night counts double: lines, bonus and fines. */
export const timesOf = (stretch: number): number => (nightOf(stretch) === NIGHTS ? 2 : 1);

/** Up to this many people all have a line in every stretch. More take turns, half the room at a time. */
export const MOST_LINES = 6;

/** The very first stretch is short: everybody only has one little sentence, and she is out cold. */
const FIRST_SHORTER = 2;
/** Everything that has to be said, said once and well spaced, lifts her by this much on a normal evening. By how many lines there are. */
const BUDGET = [45, 45, 70, 84, 88, 85, 78];
/** With an audience, there are more people to laugh than to talk. */
const AUDIENCE = 0.8;
const SINK = 4.5;
const START = 25;

/** Seconds until closing time, for this many seconds of talking. */
export function stretchSeconds(talk: number, stretch: number): number {
  return Math.round(clamp(6.2 + 1.4 * talk, 11.5, 24) * 10) / 10 - (stretch === 1 ? FIRST_SHORTER : 0);
}

/**
 * A stretch begins with silence: no line may begin before this. It is the same
 * moment on every phone, so nobody is late because their phone was, and the
 * room gets the hush that makes the first voice funny.
 */
export const OPENS = 2;
/** The library stays open this much longer for whoever began in time and is still talking. */
export const GRACE = 2.5;

/**
 * How she takes to noise. 1 is a normal evening. She sleeps deeper after she
 * has been woken and lighter after a quiet stretch, so that a family of
 * gigglers and a family of monks both get a fair fight.
 */
export const NERVES = {
  first: 0.62,
  low: 0.5,
  high: 1.8,
  /** After she woke up: early in the stretch, or late. */
  wokeEarly: 0.7,
  wokeLate: 0.84,
  /** After a stretch in which she never got near it. */
  calm: 1.3,
  /** After any other stretch she slept through. */
  slept: 1.12,
  /** Whatever happens on the last night changes little for the last conversation: this much at least, and never lighter. */
  steady: 0.95,
} as const;

/** What is on her desk says how deep she sleeps tonight. Everybody can see it. */
export type Cup = "milk" | "tea" | "coffee";
export const cupOf = (nerves: number): Cup => (nerves < 0.9 ? "milk" : nerves < 1.2 ? "tea" : "coffee");

/** How she sleeps through a stretch with this many lines and seconds of talking in it, and this many people in the room. */
export function sleeper(lines: number, talk: number, people: number, nerves: number): Sleeper {
  const lift = (BUDGET[Math.min(lines, MOST_LINES)] / Math.max(1.5, talk)) * (people > lines ? AUDIENCE : 1) * nerves;
  return { start: START, lift: Math.round(lift * 100) / 100, sink: SINK };
}

/** The next stretch's nerves, from how this one went. */
export function nextNerves(now: number, how: Pick<Outcome, "woke" | "peak">, planned: number, stretch: number): number {
  const by = how.woke !== null ? (how.woke < planned * 0.6 ? NERVES.wokeEarly : NERVES.wokeLate) : how.peak < 70 ? NERVES.calm : NERVES.slept;
  const next = nightOf(stretch) === NIGHTS ? clamp(by, NERVES.steady, 1) : by;
  return Math.round(clamp(now * next, NERVES.low, NERVES.high) * 1000) / 1000;
}

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

/** How awake she looks, and what a line is worth that begins then: fast asleep, restless, or with one eyelid twitching. */
export const STAGES = [
  { from: 0, pays: 1 },
  { from: 35, pays: 2 },
  { from: 60, pays: 3 },
] as const;
export type Stage = 0 | 1 | 2;
export const stageOf = (level: number): Stage => (level >= STAGES[2].from ? 2 : level >= STAGES[1].from ? 1 : 0);
/** On top, for whoever breaks the silence, if nobody else tried it at the same moment. With 2, always going first won too often. */
export const FIRST = 1;
/** Beginning within this many seconds of each other is beginning together. */
const TOGETHER = 0.6;
/** Only on the first night, where all lines are loose. Later on, somebody has to ask first anyway. */
export const firstPays = (stretch: number): boolean => nightOf(stretch) === 1;
/** On top, for everybody who is awake, the audience too, when every line is out and she is still asleep. */
export const ALL_OUT = 1;
/** What it costs if most fingers point at you. As much as a good line is worth, so that it's worth arguing about. */
export const FINE = 2;

/**
 * The TV shows her about a second late and a thumb needs a moment too, so a
 * line is worth the most it was worth at any time in the last 1.6 seconds.
 */
const LOOKING = 1.6;

/** Somebody holding the button while they say their line. */
export interface Hold {
  from: number;
  to: number;
}

/** Why a line has to be said again. */
export type Again = "unheard" | "together";
/** A try that didn't count. Its noise did. */
export interface Try extends Hold {
  why: Again;
}

export interface Said extends Hold {
  id: PlayerId;
  /** How awake she was when it began. Always 0 for a late one. */
  stage: Stage;
  /** Let somebody go ahead who came after them. Pays nothing by itself, but it still takes everybody's line to get the bonus. */
  late: boolean;
  /** Broke the silence, alone, on a night on which that pays. */
  first: boolean;
}

export interface Outcome {
  /** When she woke up, or null. */
  woke: number | null;
  /** The nearest she came to it, 0 to 100. */
  peak: number;
  closing: number;
  /** Lines that were said, in order. Worth nothing if she woke. */
  said: Said[];
  /** Everybody who had a line got it out, and she slept. */
  all: boolean;
  /** Two began at once, so nobody was first. */
  clash: boolean;
  /** Sounds nobody has signed for, in order. The TV puts a question mark on them. */
  mystery: Span[];
  /** Speakers and audience. */
  points: Record<PlayerId, number>;
}

/** Settles a stretch. `holds` has only the lines that count, `speakers` everybody who had one to say. */
export function settle(a: {
  stretch: number;
  sound: readonly Span[];
  her: Sleeper;
  closing: number;
  holds: Readonly<Record<PlayerId, Hold>>;
  speakers: readonly PlayerId[];
  /** Tries that didn't count. */
  tries?: readonly (Try & { who?: PlayerId })[];
  /**
   * `speakers` is an order. Whoever lets somebody behind them go first gets
   * nothing for their line, or holding everybody up would pay. And a second
   * try pays what the first one would have.
   */
  turns?: boolean;
  /** Awake, but without a line this time. */
  audience?: readonly PlayerId[];
}): Outcome {
  const { tries = [], audience = [] } = a;
  const corners: Corner[] = curve(a.sound, a.her, a.closing);
  const woke = wakesAt(a.sound, a.her, a.closing);
  const order = a.speakers.filter((id) => a.holds[id]).sort((x, y) => a.holds[x].from - a.holds[y].from);
  // Whoever only talks into the end of the first line doesn't make it any less the first.
  const clash = firstPays(a.stretch) && order.length > 0 && tries.some((x) => x.why === "together" && Math.abs(x.from - a.holds[order[0]].from) < TOGETHER);
  const began = (id: PlayerId) => Math.min(a.holds[id]?.from ?? Infinity, ...tries.filter((x) => x.who === id).map((x) => x.from));
  const said = order.map((id, i): Said => {
    const { from, to } = a.holds[id];
    const start = a.turns ? began(id) : from;
    const late = !!a.turns && a.speakers.slice(a.speakers.indexOf(id) + 1).some((x) => began(x) < start);
    return { id, from, to, late, stage: late ? 0 : stageOf(highest(corners, Math.max(0, start - LOOKING), start)), first: i === 0 && firstPays(a.stretch) && !clash };
  });
  const all = woke === null && said.length > 0 && said.length === a.speakers.length;
  const times = timesOf(a.stretch);
  const points: Record<PlayerId, number> = Object.fromEntries([...a.speakers, ...audience].map((id) => [id, all ? ALL_OUT * times : 0]));
  if (woke === null) for (const x of said) points[x.id] += ((x.late ? 0 : STAGES[x.stage].pays) + (x.first ? FIRST : 0)) * times;
  const known = [...said, ...tries].map((x): Span => [x.from - 0.4, x.to + 0.4]);
  return {
    woke,
    peak: Math.max(...corners.map(([, level]) => level)),
    closing: a.closing,
    said,
    all,
    clash,
    mystery: without(a.sound, known).filter(([from, to]) => to - from >= 0.3 && from < (woke ?? a.closing)),
    points,
  };
}

/** Whom most fingers point at, or null if nobody stands out. */
export function accused(votes: Readonly<Record<PlayerId, PlayerId>>): PlayerId | null {
  const count: Record<PlayerId, number> = {};
  for (const who of Object.values(votes)) count[who] = (count[who] ?? 0) + 1;
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]);
  return top.length && top[0][1] > (top[1]?.[1] ?? 0) ? top[0][0] : null;
}

/** The last fine of the game isn't thrown away: these get it, whoever has least. */
export function neediest(scores: Readonly<Record<PlayerId, number>>, among: readonly PlayerId[]): PlayerId[] {
  const least = Math.min(...among.map((id) => scores[id] ?? 0));
  return among.filter((id) => (scores[id] ?? 0) === least);
}

/* ------------------------------------------------------------------ */
/* Saying a line                                                       */
/* ------------------------------------------------------------------ */

const tidy = (n: number): number => Math.round(n * 100) / 100;

/** About how long it takes to say this with some dignity. */
export const speaking = (text: string): number => tidy(0.45 + text.split(/\s+/).length * 0.27);

/**
 * The phone on the table has to hear this much of a line, or it was a whisper
 * or one loud word and a mumble. A button that was down for less was only tapped.
 */
export const enough = (text: string): number => tidy(Math.max(0.3, speaking(text) * 0.4));

/** Nobody needs longer than this. A button that is still down lets go by itself. */
export const longest = (text: string): number => tidy(clamp(speaking(text) * 2 + 0.5, 2.5, 6));

/** Two lines may overlap by this much. Any more and only the first one counts. */
export const OVERLAP = 0.5;

/**
 * In a conversation everybody waits for the one before them, but not for
 * ever, or one person could keep the others quiet. From this moment on a
 * button works anyway: just enough time for this line and all that follow.
 */
export const anyway = (lastCall: number, texts: readonly string[]): number => tidy(Math.max(OPENS, lastCall - 1 - texts.reduce((sum, text) => sum + speaking(text) + 1, 0)));

/** On a phone: "Closing time." from here on, soon enough to say it all. */
export const hurryAt = (text: string, lastCall: number): number => lastCall - speaking(text) - 2.5;

/* ------------------------------------------------------------------ */
/* When things happen, in seconds. The TV plays by the same numbers.   */
/* ------------------------------------------------------------------ */

/** Live, the TV shows the room this much late, so that everything has arrived by the time it is drawn. */
export const BEHIND = 1;
/** After closing time, for whatever is still on its way. */
export const LAG = 1.2;
/** Every line is out: she only has to sleep on for this long. */
export const HUSH_AFTER = 5;
/** After any line, she has to sleep on for at least this long, even if it is past closing time. */
export const HUSH_LEAST = 2.5;

/** Before the first night: three seconds of quiet, then everybody together says "Good night, Mrs. Pellet." */
export const PRACTICE = { hush: 0, say: 3, stop: 6, end: 8 } as const;

/** She slept through: the points for each line, then the bonus. */
export function calmTimes(lines: number, all: boolean): { gains: number[]; bonus: number | null; end: number } {
  if (lines === 0) return { gains: [], bonus: null, end: 4 };
  const gap = Math.min(0.55, 2.4 / lines);
  const gains = Array.from({ length: lines }, (_, i) => 1.3 + i * gap);
  const after = gains[gains.length - 1] + 0.7;
  return { gains, bonus: all ? after : null, end: after + (all ? 2 : 1.2) };
}

/** She woke up: one eye, the head comes round, nobody breathes, and the lines fall down. Then a second to shout at each other in. */
export const AWAKE_SHOW = { eye: 0, turn: 0.9, stare: 1.8, void: 3.3, end: 5.6 } as const;

/**
 * In which order the arms shoot out. Whoever points at somebody else comes
 * first and those who point at the one who pays come last, so that nobody
 * knows before the last finger.
 */
export function armOrder(votes: Readonly<Record<PlayerId, PlayerId>>, who: PlayerId | null): PlayerId[] {
  const all = Object.keys(votes);
  return [...all.filter((id) => votes[id] !== who), ...all.filter((id) => votes[id] === who)];
}

/** Everybody's arm shoots out, the last one after a moment, then she writes the fine, and the last one of the game she hands to somebody. */
export function fineTimes(votes: number, handed = false): { arms: number[]; verdict: number; gift: number | null; end: number } {
  const gap = Math.min(0.4, 2 / Math.max(1, votes));
  const arms = Array.from({ length: votes }, (_, i) => 0.4 + i * gap + (votes > 1 && i === votes - 1 ? 0.5 : 0));
  const verdict = (arms[arms.length - 1] ?? 0) + 0.7;
  const gift = handed ? verdict + 1.6 : null;
  return { arms, verdict, gift, end: (gift ?? verdict) + 2.2 };
}
