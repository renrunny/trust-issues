/**
 * When the finale gives something away, in seconds after the beat appears.
 *
 * BEAT_TIMING (hooks.ts) has the drum rolls. These are the rest, in a file of
 * their own without any pictures in it, so that a phone that wants to stay
 * behind the TV can count along with the same numbers.
 */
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
