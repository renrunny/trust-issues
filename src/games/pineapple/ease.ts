/** The curves of src/party/time.ts, and one more. */

export { bounce, easeBack, easeInOut, easeOut, lerp, ramp } from "@/party/time";

/** Slow, then faster and faster: whatever falls. */
export const easeIn = (k: number): number => k ** 2.6;
