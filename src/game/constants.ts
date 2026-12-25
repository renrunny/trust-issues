/**
 * Tunable numbers for Trust Issues. Everything a house-rules tinkerer would
 * want to change lives here: player limits, timers and point values.
 *
 * This file is safe to import from both the server and the browser.
 */

import type { Ages, SeasonId } from "./types";

export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 3;
/** The Rat twist needs enough suspects to be a real guess. */
export const MIN_PLAYERS_FOR_RAT = 4;

export const NAME_MAX = 14;
export const LIE_MAX = 40;
/** Wrong Memo answers stay short, so ten of them fit on the TV. */
export const MEMO_MAX = 40;
/** Straight Face needs room for a punchline. */
export const JOKE_MAX = 70;

/** Base point values. Every value is multiplied by the round multiplier (x1, x2, x3, ...). */
export const POINTS = {
  /** Fib: you picked the real answer. */
  fibTruth: 500,
  /** Fib: per player who picked your lie. */
  fibFool: 250,
  /** Fib: per heart your lie received. */
  fibLike: 50,
  /** Rat: fewer than half the room accused you. */
  ratEscape: 500,
  /** Rat: you accused the right player. */
  ratCatch: 200,
  /** Read the Room: your guess was the room's top answer. */
  readTop: 400,
  /** Read the Room: your guess was the runner-up. */
  readNear: 150,
  /** Read the Room (scale): [max distance from the room average, points]. */
  scaleBands: [
    [0.5, 400],
    [1, 300],
    [2, 150],
  ] as ReadonlyArray<readonly [number, number]>,
  /** Trust Fall: your own answer was right. */
  trustRight: 400,
  /** Trust Fall: the brain you bet on (maybe your own) was right. */
  trustPaid: 200,
  /** Trust Fall: per other player who bet on you, when you were right... */
  trustCarry: 50,
  /** ...counted for at most this many backers. */
  trustCarryMax: 4,
  /** Dilemma "The Pot". */
  pot: { everyoneShares: 300, snatch: 700, sucker: 100, collapse: -200, loyal: 400 },
  /** Dilemma "Lone Wolf": unique number x per, plus top for the highest unique number. */
  unique: { per: 100, top: 300 },
  /** Dilemma "Pickpocket". */
  rob: { steal: 300, caught: -150, alarm: 200, home: 100 },
  /** Fib: share of the "fooled" points a borrowed lie earns. */
  borrowedShare: 0.5,
  /** Wrong Memo: you named the person with the wrong question. */
  memoSpot: 400,
  /** Wrong Memo: the odd one out earns up to this much, by the share of the room they fooled. */
  memoBlend: 500,
  /** Straight Face: per vote your joke received. */
  faceVote: 150,
  /** Straight Face: your joke won the round. */
  faceWin: 200,
  /** Straight Face: you worked out who wrote the winner. */
  faceSpot: 200,
  /** Straight Face: the winner earns this for each person who guessed wrong, up to faceHideMax people. */
  faceHide: 50,
  faceHideMax: 5,
  /** Sort Yourself Out: per right answer, and lost again per wrong one (never below zero). */
  sortRight: 40,
  sortWrong: 40,
  /** Hide and Sneak: nobody found you... */
  hideSafe: 250,
  /** ...even though you had told them exactly where you were. */
  hideHonest: 250,
  /** Per person who searched where you said you were, when you weren't, up to hideDecoyMax people. */
  hideDecoy: 75,
  hideDecoyMax: 4,
  /** Per person found in the place you searched, up to hideFindMax people. */
  hideFind: 150,
  hideFindMax: 3,
  /** White Lie Elephant: what treasure is worth, and what junk costs, to whoever ends up with it. */
  giftGood: 300,
  giftJunk: 150,
  /** Per person who takes your junk, up to giftSoldMax people. */
  giftSold: 150,
  giftSoldMax: 4,
} as const;

/**
 * One More Door. Everyone starts with `start` in their bag; surviving door n
 * adds loot[n]. The alarm gets likelier with every person who stays:
 * risk = crowd[n] x (people who stay / people who began), never below solo[n].
 */
export const DOORS = {
  start: 100,
  loot: [100, 150, 200, 250, 300],
  /** Chance in percent if the whole room stays. */
  crowd: [15, 25, 35, 50, 65],
  /** Lowest chance in percent, for someone left in there alone. */
  solo: [5, 8, 12, 18, 25],
  /** How much likelier the alarm is in a "nervous vault" round. */
  jumpy: 1.5,
} as const;

/**
 * Hot Goods. A parcel pays its holder by the second, more the longer it has
 * been ticking, and goes off after a secret time. Pay per second is
 * players x (base + climb x seconds burned), so big rooms aren't poorer for it.
 */
export const HOT = {
  /** Shortest and longest fuse for each parcel, in seconds. */
  fuses: [
    [15, 30],
    [11, 32],
  ],
  /** The same for a round of short fuses. */
  short: [
    [6, 16],
    [5, 18],
    [4, 14],
  ],
  base: 3.5,
  climb: 0.25,
  /** Lost on top of everything the parcel had paid you. */
  blast: 150,
} as const;

/** Hide and Sneak: the places to hide, in the order they stand in the room. */
export const HIDE = {
  spots: [
    { id: "wardrobe", name: "The wardrobe", in: "in the wardrobe" },
    { id: "curtain", name: "The curtains", in: "behind the curtains" },
    { id: "clock", name: "The clock", in: "inside the clock" },
    { id: "bed", name: "The bed", in: "under the bed" },
    { id: "fridge", name: "The fridge", in: "in the fridge" },
    { id: "laundry", name: "The laundry", in: "in the laundry basket" },
  ],
  /** Places searched in small rooms and in big ones. */
  searches: { small: 2, big: 3, bigFrom: 4 },
} as const;

type HidingPlace = (typeof HIDE.spots)[number] | { id: "sofa"; name: "The sofa"; in: "behind the sofa" };

/** Nobody should give a six-year-old the idea of climbing into a fridge. */
const KIDS_PLACES: readonly HidingPlace[] = HIDE.spots.map((spot) => (spot.id === "fridge" ? { id: "sofa", name: "The sofa", in: "behind the sofa" } : spot));

/** The hiding places for these ages. Always as many, in the same order. */
export function hidingPlaces(ages: Ages): readonly HidingPlace[] {
  return ages === "kids" ? KIDS_PLACES : HIDE.spots;
}

/** White Lie Elephant: what you can say about your box. */
export const PITCH_MAX = 60;

/**
 * The Lie Detector. In small rooms everyone takes two turns in the chair, and
 * the second one counts double. The scores go dark for the last statements.
 */
export const DETECTOR = {
  /** Two turns each up to this many players. */
  twiceUpTo: 4,
  /**
   * What a call is worth before the multiplier, by multiplier. The longer the
   * show, the more there is to catch up on, and the more has to be at stake.
   */
  stakes: { 2: 50, 3: 80, 4: 150, 5: 200 } as Readonly<Record<number, number>>,
  /** With one turn each instead of two, every turn matters more. */
  onceOnly: 1.5,
  /** The chair takes the full price of a wrong call from this many people. In a bigger room it is shared out. */
  fullPayFor: 3,
  darkFor: 2,
  /** A statement longer than this can't be read across a room in time. */
  textMax: 170,
} as const;

/** Wrong Memo with the "clean" twist: accusing nobody at all. */
export const NOBODY = "nobody";

/** Reactions, in the order of their buttons on the phone. */
export const CHEERS = ["😂", "👏", "😱", "🙄", "🔥", "❤️"] as const;
/** Most reactions one phone can send in `perMs`. */
export const CHEER_LIMIT = { count: 3, perMs: 3000, keep: 12, showMs: 8000 } as const;

/** Most questions about yourself a phone asks before one show. */
export const SECRETS_MAX = 3;

/**
 * When the room is only waiting for one more person, the clock is cut to this
 * many seconds. When it is only waiting for phones that have gone to sleep, to `away`.
 */
export const LAST_CALL = {
  write: 28,
  tap: 18,
  away: 8,
  /** The Lie Detector: an oath is heard for this long, even if everybody had made the call before it. */
  oath: 5,
} as const;

/**
 * Which show a screen can draw. A TV tab that was open before an update still
 * runs the old code, and would crash on a game it has never heard of, so it is
 * asked to reload before it may start. Raise it whenever a game, a beat or a
 * running order is added that older screens can't draw.
 */
export const SHOW_EDITION = 2;

/** How many things to sort in one round of Sort Yourself Out. */
export const SORT_COUNT = 16;
/** Phones report progress every this many answers, which is what moves the race on the TV. */
export const SORT_LAP = 4;

/** Most rounds of one game in a row. */
export const STREAK_MAX = 5;
/** Most rounds of any one game, and of all games together, in a show the host puts together. */
export const PICK_MAX = 20;
export const ROUNDS_MAX = 60;

/** Seconds for each timed step at normal pace. Relaxed pace multiplies these by 1.5. */
export const TIMERS = {
  prophecy: 25,
  write: 60,
  pick: 40,
  ratVote: 25,
  read: 35,
  scale: 40,
  trust: 15,
  answer: 20,
  /** Four answers to read is a lot for somebody who only just learned how. */
  answerKids: 30,
  dilemma: 40,
  memoWrite: 45,
  /** Long enough for some arguing out loud. */
  memoVote: 45,
  jokeWrite: 60,
  jokeVote: 30,
  faceGuess: 20,
  door: 14,
  sort: 32,
  hide: 35,
  seek: 40,
  pitch: 50,
  take: 40,
  /** One statement in The Lie Detector, bluffing out loud included. */
  call: 25,
  /** Title card shown before a round type the room has already seen. */
  introAuto: 7,
  /** Title card for another round of the game that was just played. */
  introAgain: 5,
  /** Title card with the how-to on it, when the show moves on by itself. */
  introFirst: 17,
  /** Standings between acts, when the show moves on by itself. */
  board: 9,
} as const;

export const RELAXED_FACTOR = 1.5;

/** Seconds added by the host's "more time" button. */
export const EXTEND_SECONDS = 15;

/** A player counts as connected if their phone checked in within this window. */
export const PRESENCE_MS = 12_000;
/** A seat can be reclaimed by name once its phone has been silent this long. */
export const RECLAIM_MS = 20_000;

/** Rooms are deleted this long after their last activity. */
export const ROOM_TTL_SECONDS = 4 * 60 * 60;

/** How many characters there are to be (drawn in components/cast/members.tsx). */
export const AVATAR_COUNT = 32;

/** Letters used for room codes. No vowels, so codes never spell words; no look-alikes. */
export const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 4;

/** Times of year with questions of their own, as month-day, both ends included. */
export const SEASONS: Record<SeasonId, { name: string; from: string; to: string }> = {
  christmas: { name: "Christmas", from: "12-01", to: "12-28" },
  "new-year": { name: "New Year", from: "12-29", to: "01-02" },
  halloween: { name: "Halloween", from: "10-15", to: "11-01" },
};

/** The season it is at this moment, if it is one. */
export function seasonAt(now: number): SeasonId | null {
  const day = new Date(now).toISOString().slice(5, 10);
  const on = (from: string, to: string) => (from <= to ? day >= from && day <= to : day >= from || day <= to);
  return (Object.keys(SEASONS) as SeasonId[]).find((id) => on(SEASONS[id].from, SEASONS[id].to)) ?? null;
}
