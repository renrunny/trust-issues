/** Where everybody sits, in scene units (1216 x 528). Pure arithmetic. */

import type { PlayerId } from "@/hub/contract";

const WIDE = 1216;
/** The front row's feet. The boards end a little lower, and paper tags hang from their edge. */
export const FLOOR = 486;
/** The top of the riser at the back, for six people and more. */
export const RISER = 398;
/** The middle of a paper tag on the edge of the stage, and on the front of the riser. */
export const EDGE = 511;
export const RISER_EDGE = 428;
/** Up to this many people sit in one row. */
export const ONE_ROW = 5;
/** From this many on, the end has whoever won in front and everybody else on the riser. */
export const PODIUM = 5;

export interface Spot {
  x: number;
  y: number;
  /** Size of the person and their thing: 1 at a table of four. */
  k: number;
  /** Room for a tag. */
  room: number;
  back: boolean;
  /** Without their thing, because there is no room for it. */
  bare?: boolean;
}

/**
 * Everybody is above their own name in the hub's row of players, so nobody
 * needs a name on the stage. When the hub puts the names in two rows, for
 * nine and ten people and for fewer with long names, the upper row is on the
 * riser and the lower one on the boards. In one row six and more take turns.
 */
export function seating(n: number, twoRows = n > 8): Spot[] {
  const middle = WIDE / 2;
  if (twoRows) {
    // The columns of the hub's grid are at most 19 rem wide, with half a rem between them.
    const top = Math.ceil(n / 2);
    const gap = Math.min(312, (WIDE + 8) / top);
    const wide = top < 5;
    return Array.from({ length: n }, (_, i) => {
      const back = i < top;
      // People stand on the left of their things, so all of it sits a little to the left.
      const x = middle - 12 + ((back ? i : i - top) - (top - 1) / 2) * gap + (back ? -gap : gap) / 4;
      return { x, y: back ? RISER : FLOOR, k: back ? (wide ? 0.62 : 0.57) : wide ? 0.8 : 0.66, room: back ? gap * 0.62 : gap - 12, back };
    });
  }
  if (n <= ONE_ROW) {
    const gap = n === 2 ? 340 : n === 3 ? 300 : n === 4 ? 280 : 244;
    return Array.from({ length: n }, (_, i) => ({ x: middle + (i - (n - 1) / 2) * gap, y: FLOOR, k: n === 5 ? 0.95 : 1, room: gap - 12, back: false }));
  }
  const gap = (WIDE + 8) / n;
  return Array.from({ length: n }, (_, i) => ({ x: middle + (i - (n - 1) / 2) * gap, y: i % 2 ? RISER : FLOOR, k: i % 2 ? 0.6 : 0.72, room: gap * 1.4, back: i % 2 === 1 }));
}

/** The picture goes on for a little more than this on both sides of the stage, whatever the shape of the TV. */
const MARGIN = 30;
/** From the middle of somebody's head to beyond their gloves, when both are in the air. In station units. */
const CHEER = 78;
/** The widest number anybody can earn, outline included, in ems. */
const WIDEST = 1.95;

/**
 * Where somebody's points go: beside their head, and growing away from it, so
 * that nobody has a 27 across the face. `crown` is the top of their head in
 * station units, `cheers` is with both arms up, `size` is that of the type in
 * rem. Whoever sits too close to the edge of the TV gets them on the other side.
 */
export function beside(spot: Spot, crown: { x: number }, cheers: boolean, size: number): { x: number; side: "l" | "r" } {
  const at = (way: -1 | 1, reach: number) => spot.x + (crown.x + way * reach) * spot.k;
  const side = at(-1, CHEER) - WIDEST * size * 16 < -MARGIN ? "r" : "l";
  return { x: at(side === "l" ? -1 : 1, cheers ? CHEER : 56), side };
}

/**
 * The end: whoever won sits in the middle, larger than life, and the others on
 * both sides of them, best first. Where they stand shoulder to shoulder their
 * things stay behind the curtain.
 */
export function finale(ids: readonly PlayerId[], scores: Readonly<Record<PlayerId, number>>): { spots: Record<PlayerId, Spot>; winners: PlayerId[] } {
  const line = [...ids].sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
  const best = scores[line[0]] ?? 0;
  const first = line.filter((id) => (scores[id] ?? 0) === best);
  const winners = best > 0 && first.length <= 2 ? first : [];
  if (!winners.length) {
    const spots = seating(ids.length);
    return { winners: best > 0 ? first : [], spots: Object.fromEntries(ids.map((id, i) => [id, spots[i]])) };
  }
  const spots: Record<PlayerId, Spot> = {};
  const half = winners.length === 1 ? 172 : 290;
  winners.forEach((id, i) => (spots[id] = { x: WIDE / 2 + (i - (winners.length - 1) / 2) * 290, y: FLOOR, k: winners.length === 1 ? 1.36 : 1.15, room: winners.length === 1 ? 330 : 280, back: false }));
  const rest = line.slice(winners.length);
  const back = ids.length >= PODIUM;
  const gap = Math.min(224, (WIDE / 2 - half + 10) / Math.max(1, Math.ceil(rest.length / 2)));
  const bare = gap < 130;
  for (const side of [-1, 1]) {
    const here = rest.filter((_, i) => (i % 2 ? 1 : -1) === side);
    // Nobody next to them: then they stand in the middle of that side, and their name can have all of it.
    const lone = here.length === 1 && rest.length > 1;
    const room = here.length === 1 ? 264 : gap - 4;
    here.forEach((id, i) => (spots[id] = { x: WIDE / 2 + side * (lone ? (half + WIDE / 2 + 10) / 2 : half + (i + 0.5) * gap), y: back ? RISER : FLOOR, k: back ? (bare ? 0.56 : 0.62) : Math.min(0.82, gap / 240), room, back, bare }));
  }
  return { spots, winners };
}
