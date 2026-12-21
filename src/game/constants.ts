/**
 * Tunable numbers for Trust Issues. Everything a house-rules tinkerer would
 * want to change lives here: player limits, timers and point values.
 *
 * This file is safe to import from both the server and the browser.
 */

export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 3;
/** The Rat twist needs enough suspects to be a real guess. */
export const MIN_PLAYERS_FOR_RAT = 4;

export const NAME_MAX = 14;
export const LIE_MAX = 40;

/** Base point values. Every value is multiplied by the round multiplier (x1, x2, x3). */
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
} as const;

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
  dilemma: 40,
  /** Title card shown before a round type the room has already seen. */
  introAuto: 5,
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

export const AVATARS: ReadonlyArray<{ emoji: string; color: string; name: string }> = [
  { emoji: "🦊", color: "#fb923c", name: "fox" },
  { emoji: "🐙", color: "#f472b6", name: "octopus" },
  { emoji: "🦉", color: "#c4b5fd", name: "owl" },
  { emoji: "🐸", color: "#4ade80", name: "frog" },
  { emoji: "🦄", color: "#f9a8d4", name: "unicorn" },
  { emoji: "🐝", color: "#fde047", name: "bee" },
  { emoji: "🦖", color: "#5eead4", name: "dinosaur" },
  { emoji: "🐧", color: "#7dd3fc", name: "penguin" },
  { emoji: "🦁", color: "#fbbf24", name: "lion" },
  { emoji: "🐷", color: "#fda4af", name: "pig" },
  { emoji: "🐵", color: "#fdba74", name: "monkey" },
  { emoji: "🐼", color: "#e2e8f0", name: "panda" },
  { emoji: "🦈", color: "#93c5fd", name: "shark" },
  { emoji: "🦩", color: "#fecdd3", name: "flamingo" },
  { emoji: "🐲", color: "#86efac", name: "dragon" },
  { emoji: "👻", color: "#ddd6fe", name: "ghost" },
];

/** Letters used for room codes. No vowels, so codes never spell words; no look-alikes. */
export const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 4;
