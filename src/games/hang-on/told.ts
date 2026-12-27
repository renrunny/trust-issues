/** What the TV says about a ride. Every sentence has to be true of the picture above it: tests/games/hang-on.test.ts tries all 625 ways four people can grab. */

import type { PlayerId } from "@/hub/contract";
import { ems } from "@/hub/kit/text";
import { isBoat, loopOf, RAMP_BONUS, type Hold, type Ride, type Sign } from "./engine";

export interface Tale {
  holds: Readonly<Record<PlayerId, Hold>>;
  result: Ride & { order: readonly PlayerId[] };
  sign: Sign;
  /** Everyone who is still playing. */
  here: readonly PlayerId[];
  name: (id: PlayerId) => string;
}

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** The longest sentence that stays on one line of the TV, in ems. */
export const ONE_LINE = 32;

/** "Ana, Bo and Cy took the ramp.", or "Three people took the ramp." where their names would need a second line. */
function people(ids: readonly PlayerId[], name: Tale["name"], what: string): string {
  const all = ids.map(name);
  const list = all.length === 1 ? all[0] : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
  return all.length <= 3 && ems(`${list} ${what}`) <= ONE_LINE ? `${list} ${what}` : `${COUNT[all.length]} people ${what}`;
}

/** One arm, as it lands. */
export function armLine(id: PlayerId, on: Hold, name: Tale["name"]): string {
  return `${name(id)} grabs ${isBoat(on) ? "the boat" : name(on)}.`;
}

/** What went wrong for whoever is still standing in the lake, or null if nobody grabbed their way into trouble. */
export function leftLine({ holds, result, here, name }: Tale): string | null {
  for (const id of result.left) {
    const loop = loopOf(holds, id);
    if (loop.length === 2) return `${name(loop[0])} and ${name(loop[1])} were holding on to each other.`;
    if (loop.length > 2) return here.every((o) => loop.includes(o)) ? "Everybody was holding on in a circle." : people(loop, name, "were holding on in a circle.");
  }
  const id = result.left[0];
  if (id === undefined) return result.order.length ? null : "Nobody held on to anything. The captain is confused.";
  // Walk to the end of the chain: the joke is the last person, who has nobody.
  let last: PlayerId = id;
  while (holds[holds[last]] !== undefined) last = holds[last];
  const [who, whom] = [name(last), name(holds[last])];
  const twice = `${who} held on to ${whom}. ${whom} held on to nothing.`;
  return ems(twice) <= ONE_LINE ? twice : `${who} held on to ${whom}, who held on to nothing.`;
}

/** How it went for whoever rode. */
export function rideLine({ result, here, name }: Tale): string | null {
  const riding = Object.keys(result.depth);
  if (!riding.length) return "The boat left. It was lovely and quiet.";
  if (result.bonked.length) return people(result.bonked, name, "met the bridge.");
  if (result.flew.length) return people(result.flew, name, "took the ramp.");
  const all = here.every((id) => result.depth[id] !== undefined);
  const last = Math.max(...riding.map((id) => result.depth[id]));
  if (last === 1) {
    if (riding.length === 1) return `${name(riding[0])} got the boat. Nobody got ${name(riding[0])}.`;
    return all ? "Everybody had the same sensible idea." : people(riding, name, "had the same sensible idea.");
  }
  const tail = riding.filter((id) => result.depth[id] === last);
  if (tail.length === 1) return `${name(tail[0])} is at the very end of that.`;
  return all ? "Everybody made it." : people(tail, name, "are at the very end of that.");
}

/** What to do once the captain has counted. With one boat he says himself, in a bubble, how many hands he has. */
export function callLine(counted: Readonly<Record<"boat" | "boat2", number>>, boats: 1 | 2, sign: Sign): string {
  if (counted.boat + counted.boat2 === 0) return boats === 2 ? "Nobody is holding either boat." : "Somebody had better switch.";
  if (boats === 2) return `Red has ${counted.boat}, blue has ${counted.boat2}. Stay or switch?`;
  return `${sign === "bridge" ? "Low bridge ahead. " : sign === "ramp" ? "Ramp ahead. " : ""}Stay where you are, or switch?`;
}

/** "One pair of hands". */
export const hands = (n: number): string => `${COUNT[n]} ${n === 1 ? "pair" : "pairs"} of hands`;

/* On phones alone everybody also reads how it went for them. */

const PLACES = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

/** What this ride brought somebody, and the sum behind it. */
export function mineLine({ holds, result }: Pick<Tale, "holds" | "result">, id: PlayerId, times: number): { won: string; how: string } {
  const n = result.points[id] ?? 0;
  if (n > 0) {
    const [depth, on] = [result.depth[id], result.hangers[id]];
    const parts = [`${depth} for being ${PLACES[depth] ?? "way back"}`, on > 0 ? `${on} for ${on === 1 ? "the one" : `the ${COUNT[on].toLowerCase()}`} hanging on you` : "", result.flew.includes(id) ? `${RAMP_BONUS} for the ramp` : ""].filter(Boolean);
    return { won: `${n} for you`, how: `${parts.join(", ")}.${times > 1 ? " Then doubled." : ""}` };
  }
  return { won: "Nothing for you", how: result.bonked.includes(id) ? "That was a bridge." : holds[id] === undefined ? "You didn't grab anything, so you floated." : "You're still in the lake." };
}

/** Whom everybody is waiting for, or null. Worth reading, because it is somebody to look at. */
export function thinkingLine(ids: readonly PlayerId[], name: Tale["name"]): string | null {
  if (!ids.length) return null;
  if (ids.length === 1) return `Look at ${name(ids[0])}. Still thinking.`;
  const two = `${name(ids[0])} and ${name(ids[1])} are still thinking.`;
  return ids.length === 2 && ems(two) <= 21 ? two : `${COUNT[ids.length]} people are still thinking.`;
}
