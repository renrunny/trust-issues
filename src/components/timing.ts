/**
 * When things happen in a reveal, in seconds after the beat appears.
 *
 * One file for the whole show, without any pictures in it: the scenes on the
 * TV, the sound cues, Polly and the phones all count along with the same
 * numbers. Change one here and everything that belongs to it moves too. How
 * long a beat stays up is in src/game/pacing.ts.
 */

/** The TV: when each staged reveal lands. */
export const BEAT_TIMING = {
  liePickers: 0.7,
  lieStamp: 1.5,
  lieAuthor: 2.1,
  truthStamp: 0.9,
  trustAnswer: 0.9,
  /** Everybody lets go: from here on you see who gets caught. */
  trustFall: 2.5,
  /** What the room said, and who has to answer for it. */
  readVerdict: 2.3,
  /** Who saw it coming. */
  readPoints: 1.9,
  /** Every card turns over at once. */
  dilemmaFlip: 1.5,
  /** What they led to. */
  dilemmaFallout: 1.3,
  /** The wrong ones are knocked out, and then somebody has won. */
  sortMark: 1.7,
  sortVerdict: 2.5,
  doomStamp: 1.0,
  ratName: 1.2,
  ratStamp: 2.0,
  memoName: 1.5,
  memoStamp: 2.4,
  faceName: 1.4,
  faceStamp: 2.3,
  doorRoll: 0.8,
  doorResult: 2.5,
  drumRoll: 1.05,
  verdicts: 2.6,
  boomStamp: 0.35,
  boomBill: 1.1,
  hideOpen: 1.5,
  giftFirst: 1.1,
  /** Boxes open one after another. */
  giftEach: 0.9,
  /** What they were all sold gets its stamp. */
  giftStamp: 2.3,
  /** The needle settles, and the statement turns out to be one thing or the other. */
  verdict: 2.2,
  /** If it was a lie: what was really the case. The room laughs at that first. */
  verdictTruth: 3,
  /** Everybody who made a call comes and stands by it. */
  verdictSides: 3.7,
  /** The points go where they belong. */
  verdictPay: 4.5,
} as const;

/** The TV: the rest of the finale. BEAT_TIMING has the drum rolls. */
export const FINALE_TIMING = {
  /** The line of the night lands, together with the laugh. */
  quoteLine: 2.4,
  /** The plate turns over, and the author comes on. */
  quoteAuthor: 4.1,
  /** The first pair of "what you did to each other", and each one after it. */
  bondFirst: 0.5,
  bondEach: 2.1,
  /** Last place lands. */
  placeFirst: 1.15,
} as const;

/** When row `i` of `n` lands in the "places" beat. The rows are best first, and they are read out from the bottom up. */
export function placeAt(i: number, n: number): number {
  return FINALE_TIMING.placeFirst + (n - 1 - i) * Math.min(0.7, 3 / n);
}

/**
 * The phones: from when the reveals may be on them, where that has no name of
 * its own above. Each one is a little after the moment the scene on the TV gives it away. On
 * the late side on purpose: a phone that is behind is fine, one that is ahead
 * is a spoiler.
 */
export const HOLD = {
  /** What everybody made in the round is up. */
  gains: 0.6,
  /** The totals have counted up, and everybody stands where they belong. */
  scores: 2.4,
  tally: BEAT_TIMING.readVerdict + 0.1,
  guesses: BEAT_TIMING.readPoints + 0.1,
  scale: BEAT_TIMING.readVerdict + 0.1,
  /** Everybody has let go, and was caught or wasn't. See fallenAt() for a room with more than one pair of arms. */
  fall: BEAT_TIMING.trustFall + 0.5,
  choices: BEAT_TIMING.dilemmaFlip + 0.4,
  outcome: BEAT_TIMING.dilemmaFallout + 0.4,
  /** In Lone Wolf the numbers light up one by one first. */
  outcomeLone: BEAT_TIMING.dilemmaFallout + 1,
  votes: 2.2,
  sorted: BEAT_TIMING.sortVerdict + 0.1,
  left: 0.7,
  leftEach: 0.35,
  hideSafe: 1.2,
  hideSafeEach: 0.35,
  giftBest: BEAT_TIMING.giftStamp + 0.6,
  /** A statement in The Lie Detector has been paid out. */
  paid: BEAT_TIMING.verdictPay + 0.2,
  quote: FINALE_TIMING.quoteAuthor + 0.3,
  bondFirst: FINALE_TIMING.bondFirst + 0.9,
  bondEach: FINALE_TIMING.bondEach,
  prophecy: 2,
  /** The champion's points have counted up. */
  champion: BEAT_TIMING.drumRoll + 1.65,
} as const;

/** From one pair of arms to the next in Trust Fall, when there are `groups` of them. */
export const fallPace = (groups: number): number => Math.min(0.5, 2 / groups);

/** When the last of `groups` pairs of arms has caught somebody, or hasn't. */
export const fallenAt = (groups: number): number => HOLD.fall + Math.max(0, groups - 1) * fallPace(groups);
