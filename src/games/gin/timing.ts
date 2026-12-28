/** Gin: the answer to a knock, in seconds. The phones read off the clock how far it has got, so all of them see the same card fly. */

/** The other hand is down, and has been looked at. Then the first loose card goes over. */
export const FIRST_OFF = 0.9;
export const OFF_EVERY = 0.6;
/** The last card lies where it belongs, and what it comes to appears. */
export const verdictAt = (offs: number): number => FIRST_OFF + offs * OFF_EVERY + 0.3;
/** All of it. From seven seconds on the hub would put its button there. */
export const answerSeconds = (offs: number): number => Math.min(6.9, verdictAt(offs) + 2.4);
