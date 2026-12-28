/**
 * The computer player. It sees what a person in its seat would see: its own
 * view, and nothing else.
 *
 * It plays the way a good grandparent does. Heavy tiles and doubles go first,
 * because they are what costs you and what gets stuck. It keeps as many
 * different numbers in its hand as it can. It leaves open what it can play on
 * itself and what the next player is known not to have. And it closes the line
 * for good only when its own hand is the light one.
 */

import type { PlayerId } from "@/hub/contract";
import { lay, openNumbers } from "./line";
import type { Fit, Move, View } from "./rules";
import { halves, has, isDouble, pipsIn, pipsOn, TILES, type Tile } from "./tiles";

// Everything is weighed in points, more or less. The numbers were settled by playing thousands of hands against
// simpler players. Blocking harder than this wins more often, but a computer that shuts a ten-year-old out at
// every turn is no fun to play with.
/** Getting rid of one dot. */
const DOT = 0.2;
/** The same once somebody may go out any moment. */
const DOT_IN_A_HURRY = 0.5;
/** Somebody with this few tiles may go out any moment. */
const NEARLY_OUT = 2;
/** Doubles fit one number instead of two, so they are the hardest to get rid of. */
const DOUBLE = 2;
/** Each tile left in the hand that fits the new ends. */
const FOLLOW_UP = 1;
/** Each different number left in the hand. */
const VARIETY = 0.5;
/** The next player can't play, for certain. */
const BLOCK = 4;
/** On top of that when the hand is lighter than the others are likely to be. */
const BLOCK_WHEN_AHEAD = 3;
/** Closing the line for good, for each dot the hand is lighter than the lightest rival's is likely to be. */
const CLOSE = 1.5;

/** What the player knows about everybody else, worked out once per move. */
interface Reading {
  /** Tiles it hasn't seen. They are in other hands or in the boneyard. */
  unseen: Tile[];
  /** What a rival's lightest hand probably weighs. */
  rival: number;
  /** Somebody is nearly out. */
  hurry: boolean;
}

function read(view: View, me: PlayerId, hand: readonly Tile[]): Reading {
  const seen = new Set([...hand, ...view.line.map((placed) => placed.tile)]);
  const unseen = TILES[view.highest].filter((tile) => !seen.has(tile));
  const fewest = Math.min(...Object.entries(view.players).filter(([id]) => id !== me).map(([, p]) => p.tiles));
  return { unseen, rival: (fewest * pipsIn(unseen)) / unseen.length, hurry: fewest <= NEARLY_OUT };
}

/** How likely the next player is to have nothing that fits these numbers. */
function blocked(view: View, open: readonly number[], unseen: readonly Tile[]): number {
  const { tiles, lacks } = view.players[view.next!];
  const possible = unseen.filter((tile) => !halves(tile).some((n) => lacks.includes(n)));
  const helpful = possible.filter((tile) => open.some((n) => has(tile, n))).length;
  return possible.length ? (1 - helpful / possible.length) ** tiles : 0;
}

/** How good it is to put `tile` there. Only the comparison matters. */
function worthOf(view: View, me: PlayerId, hand: readonly Tile[], tile: Tile, fit: Fit, reading: Reading): number {
  // "All fives" can win the match on the spot. Nothing beats that.
  if (view.target !== null && fit.scores && view.players[me].score + fit.scores >= view.target) return Infinity;
  const { unseen, rival, hurry } = reading;
  const rest = hand.filter((x) => x !== tile);
  const open = openNumbers(lay(view.line, tile, fit.end, me));
  const fits = (x: Tile) => open.some((n) => has(x, n));
  const lighter = rival - pipsIn(rest);

  let worth = fit.scores + pipsOn(tile) * (hurry ? DOT_IN_A_HURRY : DOT);
  if (isDouble(tile)) worth += DOUBLE;
  // With nothing left that fits, here or anywhere else, this ends the hand.
  if (rest.length && ![...rest, ...unseen].some(fits)) return worth + CLOSE * lighter;
  worth += FOLLOW_UP * rest.filter(fits).length;
  worth += VARIETY * new Set(rest.flatMap(halves)).size;
  worth += blocked(view, open, unseen) * (BLOCK + (lighter > 0 ? BLOCK_WHEN_AHEAD : 0));
  return worth;
}

/** What to do with a turn. Null if it isn't theirs. */
export function chooseMove(view: View, me: PlayerId): Move | null {
  if (!view.mine || view.turn !== me) return null;
  if (view.mine.draw) return { type: "draw" };
  const hand = view.mine.hand.map((x) => x.tile);
  const ways = view.mine.hand.flatMap((x) => (x.playable ? x.fits.map((fit) => ({ tile: x.tile, fit })) : []));
  if (!ways.length) return null;
  const reading = read(view, me, hand);
  const scored = ways.map((way) => ({ ...way, worth: worthOf(view, me, hand, way.tile, way.fit, reading) }));
  const { tile, fit } = scored.reduce((best, x) => (x.worth > best.worth ? x : best));
  return { type: "play", tile, end: fit.end };
}
