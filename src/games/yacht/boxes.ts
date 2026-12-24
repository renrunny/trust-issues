/**
 * The card everybody fills in: twelve boxes, what they are called and what five
 * dice are worth in each. No secrets in here, so the screens may import it too.
 */

/** In the order they stand on the card. */
export const BOXES = ["ones", "twos", "threes", "fours", "fives", "sixes", "fullHouse", "fourOfAKind", "littleStraight", "bigStraight", "choice", "yacht"] as const;

export type Box = (typeof BOXES)[number];

/** What somebody has written down so far. A box that isn't in here is still empty. */
export type Card = Partial<Record<Box, number>>;

export const DICE = 5;

export const BOX_NAMES: Record<Box, string> = {
  ones: "Ones",
  twos: "Twos",
  threes: "Threes",
  fours: "Fours",
  fives: "Fives",
  sixes: "Sixes",
  fullHouse: "Full house",
  fourOfAKind: "Four of a kind",
  littleStraight: "Little straight",
  bigStraight: "Big straight",
  choice: "Choice",
  yacht: "Yacht",
};

/** What goes in and what it pays, short enough to stand under the name. */
export const BOX_HINTS: Record<Box, string> = {
  ones: "Your ones, added up",
  twos: "Your twos, added up",
  threes: "Your threes, added up",
  fours: "Your fours, added up",
  fives: "Your fives, added up",
  sixes: "Your sixes, added up",
  fullHouse: "Three of one, two of another: all added up",
  fourOfAKind: "Four the same: those four added up",
  littleStraight: "1, 2, 3, 4, 5: worth 30",
  bigStraight: "2, 3, 4, 5, 6: worth 30",
  choice: "Anything goes: all five added up",
  yacht: "Five the same: worth 50",
};

/** Boxes that pay the same every time. The others pay the dice that count. */
const FIXED: Card = { littleStraight: 30, bigStraight: 30, yacht: 50 };

/** The number that goes in each of the first six boxes. */
const NUMBERS: Partial<Record<Box, number>> = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6 };

const ALL = [true, true, true, true, true];
const NONE = [false, false, false, false, false];

/** For each of the five dice, whether it counts in this box. None of them do if the dice don't fit it. */
export function counting(box: Box, dice: readonly number[]): boolean[] {
  const howMany = (face: number) => dice.filter((die) => die === face).length;
  const has = (...faces: number[]) => faces.every((face) => dice.includes(face));
  switch (box) {
    case "choice":
      return ALL;
    case "yacht":
      return howMany(dice[0]) === 5 ? ALL : NONE;
    case "littleStraight":
      return has(1, 2, 3, 4, 5) ? ALL : NONE;
    case "bigStraight":
      return has(2, 3, 4, 5, 6) ? ALL : NONE;
    case "fullHouse":
      // Three of one number and two of another, so five the same is not a full house.
      return new Set(dice).size === 2 && dice.every((die) => howMany(die) >= 2) ? ALL : NONE;
    case "fourOfAKind": {
      const face = dice.find((die) => howMany(die) >= 4);
      // Of five the same only the first four count.
      return dice.map((die, i) => die === face && dice.slice(0, i).filter((other) => other === face).length < 4);
    }
    default:
      return dice.map((die) => die === NUMBERS[box]);
  }
}

/** What five dice are worth in this box. */
export function points(box: Box, dice: readonly number[]): number {
  const counts = counting(box, dice);
  if (!counts.includes(true)) return 0;
  return FIXED[box] ?? dice.reduce((sum, die, i) => sum + (counts[i] ? die : 0), 0);
}

export function openBoxes(card: Card): Box[] {
  return BOXES.filter((box) => card[box] === undefined);
}

export function totalOf(card: Card): number {
  return Object.values(card).reduce((sum, n) => sum + n, 0);
}

/** Boxes that need an "a" in front of their name in a sentence. */
const COUNTABLE: readonly Box[] = ["fullHouse", "littleStraight", "bigStraight", "yacht"];

/** How a line says what went on the card: "28 for a full house", "12 for fours", "a zero in yacht". */
export function entryWords(box: Box, score: number): string {
  const name = BOX_NAMES[box].toLowerCase();
  if (score === 0) return `a zero in ${name}`;
  return `${score} for ${COUNTABLE.includes(box) ? "a " : ""}${name}`;
}
