/**
 * The double-six set: 28 tiles, every pair of numbers from blank to six once.
 * Five players and more need the double-nine set, which has 55.
 *
 * A tile is a two-character string with the higher number first, the way people
 * say it: "64" is the six-four, "55" the double five, "00" the double blank.
 */

export type Tile = string;

/** The highest number in a set. */
export type Highest = 6 | 9;
const NAMES = ["blank", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

const everyPair = (highest: Highest): readonly Tile[] => Array.from({ length: highest + 1 }, (_, a) => Array.from({ length: a + 1 }, (_, b) => `${a}${b}`)).flat();

/** Every tile there is, in either set. */
export const TILES: Record<Highest, readonly Tile[]> = { 6: everyPair(6), 9: everyPair(9) };
export const ALL_TILES = TILES[6];

/** The two numbers on it, the higher one first. */
export const halves = (tile: Tile): [number, number] => [Number(tile[0]), Number(tile[1])];

export const isDouble = (tile: Tile): boolean => tile[0] === tile[1];

/** All the dots on it. */
export const pipsOn = (tile: Tile): number => Number(tile[0]) + Number(tile[1]);

export const pipsIn = (tiles: readonly Tile[]): number => tiles.reduce((sum, tile) => sum + pipsOn(tile), 0);

export const has = (tile: Tile, n: number): boolean => halves(tile).includes(n);

/** The number that is left over when `n` lies against the line. */
export function otherHalf(tile: Tile, n: number): number {
  const [a, b] = halves(tile);
  return a === n ? b : a;
}

/** "six-four", "five-blank", "double three" */
export function tileName(tile: Tile): string {
  const [a, b] = halves(tile);
  return a === b ? `double ${NAMES[a]}` : `${NAMES[a]}-${NAMES[b]}`;
}

/** "Six-four" is one word: said like this it is never broken over two lines. */
export const unbroken = <T extends { text: string }>(news: readonly T[]): T[] => news.map((x) => ({ ...x, text: x.text.replace(/([a-z])-([a-z])/g, "$1\u2060-\u2060$2") }));

/** "a five or a two", or just "a five" when both ends show the same. */
export const anyOf = (numbers: readonly number[]): string => [...new Set(numbers)].map((n) => `${n === 8 ? "an" : "a"} ${NAMES[n]}`).join(" or ");

/** "no five and no two". With ones in it "no ones" or "no fives or ones", because "no one" is a person. */
export function noneOf(numbers: readonly number[]): string {
  const missing = [...new Set(numbers)].map((n) => NAMES[n]);
  if (!missing.includes("one")) return missing.map((name) => `no ${name}`).join(" and ");
  return `no ${missing.map((name) => (name === "six" ? "sixes" : `${name}s`)).join(" or ")}`;
}

/** Sorted for holding: the highest number first, and so on down. */
export const forHolding = (tiles: readonly Tile[]): Tile[] => [...tiles].sort((a, b) => Number(b) - Number(a));

/** The tile that starts a hand: the highest double, or the heaviest tile if nobody was dealt a double. */
export function starter(tiles: readonly Tile[]): Tile {
  const doubles = tiles.filter(isDouble);
  // Of two that weigh the same, the one with the higher number on it goes first.
  return forHolding(doubles.length ? doubles : tiles).reduce((best, tile) => (pipsOn(tile) > pipsOn(best) ? tile : best));
}
