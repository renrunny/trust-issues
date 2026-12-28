/**
 * All the numbers of the game, and everything that can be worked out without a
 * table: what a habit pays, whom you watch, which three habits you are
 * offered, what a right guess takes, and when things happen in the show at the
 * end. Pure, so that the rules, the screens, the tests and the simulations agree.
 *
 * Time is always "seconds of the game": 0 when the talking starts, pauses
 * taken out. See `clockAt` in rules.ts.
 */

import { shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import type { Habit, Often } from "./content";

/* ------------------------------------------------------------------ */
/* Numbers to tune                                                     */
/* ------------------------------------------------------------------ */

/** Peanuts for one time somebody does your habit. The offer says it, and so does every payment. */
export const PAYS: Readonly<Record<Often, number>> = { often: 1, sometimes: 2, seldom: 3 };
/**
 * After a payment your phone rests this long, whatever the habit. A frequent
 * one would flood the bar without it. People have ten seconds to tap, by their
 * own honest watch, so it is always longer than that: one nod, one payment.
 */
export const REST = 20;

/**
 * What a wrong guess costs, or all there is if that is less. It goes from the
 * pile of whoever guessed to the pile of whoever was suspected. Whoever has
 * nothing can't guess. That is all it takes to stop somebody from reading out
 * the dictionary: every guess has to be earned first.
 */
export const WRONG = 3;
/** A habit that hasn't paid for this long may be swapped. */
export const DRY = 240;

/** Up to this many people, everybody is paid for everybody. In a longer row for the people beside them. */
export const WATCH_ALL = 5;

export const PICK_SECONDS = 45;
export const MINUTES = [10, 15, 20] as const;
/** Last call: every habit pays double, and nobody knows when the bell will ring. */
const LAST_TIMES = 2;
/** It never rings before this second of last call, */
export const BELL_FROM = 120;
/** then the lobby tosses for it once every so many seconds, */
const BELL_EVERY = 10;
const BELL_CHANCE = 1 / 6;
/** and this is when it rings at the latest. */
export const BELL_LATEST = 240;
/** What last call is counted as when we say that a game takes 15 minutes. */
const LAST_ABOUT = 180;

/**
 * While people talk, the clock is cut into pieces of this length. So if all
 * phones have gone to sleep, the evening waits for them.
 */
export const PULSE = 20;
/** After the bell: taps that were on their way still count. */
export const LOCK_SECONDS = 1.5;
/** And a question that is still open gets this long. */
export const LAST_WORD = 15;

/* ------------------------------------------------------------------ */
/* Who, what and how much                                              */
/* ------------------------------------------------------------------ */

export const paysNow = (often: Often, last: boolean): number => PAYS[often] * (last ? LAST_TIMES : 1);

/** A number between 0 and 1 that depends on the words and on nothing else: the same on every phone, and for the computers' taps. */
export function toss(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Half the pile, and the odd peanut goes to whoever guessed. */
export const halfOf = (pile: number): number => Math.ceil(Math.max(0, pile) / 2);

/**
 * Whom you are paid for, from the left. `row` is everybody who is here, in the
 * order of the stools. Five or fewer: everybody else.
 *
 * In a longer row it is whoever sits beside you. Somebody at the end has only
 * one neighbor, so they are paired with the next one along as well. It always
 * goes both ways: whoever I am paid for is paid for me. So nobody ever sees the
 * person right beside them do it and finds no button for them, and at the ends
 * a phone goes off as often as in the middle.
 */
export function watchOf(row: readonly PlayerId[], me: PlayerId): PlayerId[] {
  const at = row.indexOf(me);
  if (at < 0) return [];
  if (row.length <= WATCH_ALL) return row.filter((id) => id !== me);
  const end = row.length - 1;
  const paired = (a: number, b: number) => b - a === 1 || (b - a === 2 && (a === 0 || b === end));
  return row.filter((_, i) => paired(Math.min(i, at), Math.max(i, at)) && i !== at);
}

const SHELVES: readonly Often[] = ["often", "sometimes", "seldom"];

/**
 * With two there is only one person to be paid for, and a rare habit would pay
 * twice in an evening. So they choose from two frequent ones and one that
 * happens now and then.
 */
const PAIR_SHELVES: readonly Often[] = ["often", "often", "sometimes"];
const shelvesFor = (people: number): readonly Often[] => (people <= 2 ? PAIR_SHELVES : SHELVES);

export type Deck = Record<Often, string[]>;

/** The habits in the order in which they will be offered: never seen first, then whatever was longest ago. */
export function drawDeck(habits: readonly Habit[], rng: Rng, seen: Readonly<Record<string, number>> = {}): Deck {
  const pile = shuffle(habits, rng).sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0));
  const of = (often: Often) => pile.filter((h) => h.often === often).map((h) => h.id);
  return { often: of("often"), sometimes: of("sometimes"), seldom: of("seldom") };
}

/** You need ears for these. The others you can see. */
const HEARD = (h: Habit) => h.kind === "say" || h.kind === "talk";

/**
 * Three habits to choose from: a frequent one, one that happens now and then
 * and a rare one, of three different kinds and at least one of them to be seen
 * and not heard. Takes them out of the deck; the ones that aren't chosen go to
 * the bottom with `putBack`. If the pile runs thin, the pickiest rule goes first.
 */
export function offerFrom(deck: Deck, habitOf: (id: string) => Habit, people: number): string[] {
  const got: Habit[] = [];
  for (const often of shelvesFor(people)) {
    const free = deck[often].map(habitOf);
    const rules: ((h: Habit) => boolean)[] = [(h) => people >= (h.from ?? 0), (h) => got.every((g) => g.kind !== h.kind), (h) => got.length < 2 || !HEARD(h) || got.some((g) => !HEARD(g))];
    let next: Habit | undefined;
    for (let strict = rules.length; strict >= 0 && !next; strict--) next = free.find((h) => rules.slice(0, strict).every((ok) => ok(h)));
    if (!next) continue;
    got.push(next);
    deck[often] = deck[often].filter((id) => id !== next.id);
  }
  return got.map((h) => h.id);
}

export function putBack(deck: Deck, habit: Habit): void {
  if (!deck[habit.often].includes(habit.id)) deck[habit.often].push(habit.id);
}

/** The second of the game at which last call begins. */
export const talkSeconds = (minutes: number): number => Math.max(PULSE, minutes * 60 - LAST_ABOUT);

/** Until the table looks up again. `since`: seconds of last call, or null before it. */
export function nextPulse(at: number, talk: number, since: number | null): number {
  if (since === null) return Math.max(1, Math.min(PULSE, talk - at));
  return since < BELL_FROM ? Math.max(1, Math.min(PULSE, BELL_FROM - since)) : BELL_EVERY;
}

/** Whether the bell rings now. */
export const bellRings = (since: number, rng: Rng): boolean => since >= BELL_LATEST - 0.5 || (since >= BELL_FROM - 0.5 && rng() < BELL_CHANCE);

/* ------------------------------------------------------------------ */
/* The show at the end                                                 */
/* ------------------------------------------------------------------ */

/** When things happen after the bell, in seconds of the show. The rules and the phones go by these. */
interface Timeline {
  /** "All this time?" is up. Everybody is still behind their newspaper. */
  title: number;
  /** One for each newspaper, lowest pile first: it starts to spin. */
  spin: number[];
  /** It lands: the headline can be read. */
  land: number[];
  /** Who did it, and how often. */
  counts: number[];
  end: number;
}

/** From the first turn of a newspaper until it lies flat. */
const SPIN_SECONDS = 0.7;

export function showTimes(papers: number): Timeline {
  const each = papers <= 2 ? 6.5 : papers <= 4 ? 5.2 : papers <= 6 ? 4.4 : 3.8;
  const pause = papers <= 4 ? 1.1 : 0.8;
  const spin = Array.from({ length: papers }, (_, i) => 1.8 + i * each);
  const land = spin.map((t) => t + SPIN_SECONDS);
  return { title: 0.2, spin, land, counts: land.map((t) => t + pause), end: Math.round((1.8 + papers * each) * 10) / 10 };
}

/** The late edition: everybody's habit on one page, to argue about. The hub doubles this and adds "Carry on". */
export const PAGE_SECONDS = 9;

/**
 * News while people talk, played by each phone from the moment it happened.
 * A payment shows as soon as a phone hears of it. A newspaper waits for a
 * breath, so that it spins on all phones at the same time. News needs up to 0.8
 * seconds to get there, and everybody should have half a second of the dark.
 */
export const NEWS = {
  /** A payment is on the screen this long, */
  paid: 2.6,
  /** and this long on the phone of whoever did it: there a newspaper comes up, and it takes its time. */
  yellow: 3.6,
  /** A newspaper (caught, swapped) starts to spin this long after it happened. The rest of its times count from there. */
  spinAfter: 1.3,
  /** It lies flat and can be read, */
  land: SPIN_SECONDS,
  /** below it stands who did it and how often, */
  counts: 1.7,
  /** half the pile changes hands, */
  nuts: 2.7,
  /** and it is gone again. */
  paper: 6.5,
  /** Nobody has to argue about one that was given up. */
  swapped: 5,
  /** A wrong guess. */
  wrong: 3.2,
  /** Last call. */
  last: 5,
} as const;
/** Older news than this is never played any more: the phone was asleep. */
export const STALE_NEWS = 9;
