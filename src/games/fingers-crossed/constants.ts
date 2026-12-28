/** Every number that shapes the game, in one place. */

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 10;

/** Hands in the cast (see cast/cast.ts). */
export const HAND_COUNT = 12;

/** A promise kept pays both people. */
export const KEPT = 100;

export const SPEED = { bells: 3, read: 200, fooled: 200 } as const;

export const PRICE = {
  auctions: 2,
  max: 500,
  step: 10,
  /** What the performer earns when nobody else named a price. */
  alone: 500,
  spotted: 150,
  backedOut: -200,
} as const;

export const BUTTON = {
  /** Each player's share if nobody presses. */
  share: 300,
  thief: 1000,
  pressed: -300,
  /** What the well behaved get when two or more people pressed. */
  spared: 400,
  fuse: [45, 75],
  /** Seconds between the TV's reports on whether any thumb is down. */
  report: 14,
} as const;

export const IDENTITY = { right: 100, nailed: 100, spottedSelf: 200 } as const;

export const DIVE = {
  bet: 100,
  verdict: 200,
  made: 400,
  /** For each person who calls an honest miss a dive. */
  framed: 100,
  gotAway: 600,
  caught: -200,
  maxTurns: 6,
} as const;

export const CUT = {
  perPlayer: 500,
  /** What is left of the pot after a failed deal. */
  shrink: 0.75,
  step: 25,
  deals: 3,
} as const;

/** Seconds for each step the phones are asked something. */
export const TIMERS = {
  meet: 12,
  talk: 25,
  bell: 12,
  bid: 40,
  perform: 75,
  vow: 25,
  study: 15,
  impression: 20,
  match: 30,
  deal: 30,
  rule: 12,
  accuse: 15,
  offer: 60,
  vote: 20,
} as const;
