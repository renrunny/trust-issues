/** Letters, clues and fire. Pure and free of secrets, so that the phone's keyboard, the TV, the rules and the simulations agree. */

import type { PlayerId } from "@/hub/contract";
import { NOISES, PLAIN_WORDS } from "./words";

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** Most common in English first. Breaks ties in the fire, and feeds it when people used too few letters. */
const COMMON = "ETAOINSHRDLUCMWFGYPBVKJXQZ";

export const MIN_CLUE = 3;
export const MAX_CLUE = 6;
/** Letters lost after each round. */
export const BURN = 5;
export const ROUNDS = 5;
/** Rounds from here on use the walls of noises and shapes. */
export const LATE_FROM = 3;

/** Only the letters of a thing: "HAIR DRYER" is HAIRDRYER. */
export const letters = (thing: string): string => thing.replace(/[^A-Z]/g, "");

/** The one key that is locked on your own phone: the letter your thing starts with. */
export const lockedKey = (thing: string): string => letters(thing).slice(0, 1);

/* ------------------------------------------------------------------ */
/* Is it a clue, or is it the word?                                    */
/* ------------------------------------------------------------------ */

/** Without the length of a noise: BZZZZZ and BZZ are both BZ. */
export const short = (s: string): string => s.replace(/(.)\1+/g, "$1");

/** Which letters of `b` you hit if you read `a` along it: the longest run in the same order, as positions in `b`. */
export function shared(a: string, b: string): number[] {
  // best[i][j]: how many of a[i..] can be found in b[j..].
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const hits: number[] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) {
      hits.push(j++);
      i++;
    } else if (best[i + 1][j] > best[i][j + 1]) i++;
    else j++;
  }
  return hits;
}

/** The letters that sound alike written alike, each with its place in the word, doubles taken out. */
function sounds(word: string): { said: string; at: number[] } {
  let said = "";
  const at: number[] = [];
  for (let i = 0; i < word.length; i++) {
    const ph = word.startsWith("PH", i);
    const c = ph ? "F" : (ALIKE[word[i]] ?? word[i]);
    if (c !== said.at(-1)) {
      said += c;
      at.push(i);
    }
    if (ph) i++;
  }
  return { said, at };
}
const ALIKE: Record<string, string> = { C: "K", Q: "K", Z: "S", Y: "I" };

/** Letters that people use as padding. */
const JUNK = "XQZJ";

/** The letters of `word` that a clue gives away, as positions; empty if it is a fair clue. */
function leaks(clue: string, word: string): number[] {
  const said = short(clue);
  if (NOISES.has(said) && !word.includes(clue)) return [];

  // Three letters in the word's own order (two, if it only has three): DNTS for a DENTIST.
  const most = word.length <= 3 ? 2 : 3;
  const read = shared(said, word);
  // An everyday word shares some letters with a long thing by accident: OVEN for a MICROWAVE. HORN is a piece of the UNICORN.
  const piece = [...said].some((_, i) => i > 1 && word.includes(said.slice(i - 2, i + 1)));
  if (PLAIN_WORDS.has(clue) && !piece && read.length < word.length / 2) return [];
  if (read.length >= most) return read;

  // The same by ear, if it also starts like the word: KOW for a COW, but TIKTOK is fine for a CLOCK.
  const mine = sounds(clue);
  const its = sounds(word);
  if (mine.said[0] === its.said[0]) {
    const heard = shared(mine.said, its.said);
    if (heard.length >= most) return heard.map((i) => its.at[i]);
  }

  // A chip off the word: two or more of its letters and next to nothing else.
  const used = [...new Set(clue)];
  const own = used.filter((c) => word.includes(c));
  const rest = used.filter((c) => !word.includes(c));
  if (own.length < 2) return [];
  const pair = [...said].findIndex((c, i) => i > 0 && word.includes(said[i - 1] + c));
  const start = own.length === 2 && pair > 0 ? word.indexOf(said.slice(pair - 1, pair + 1)) : -1;
  const spots = start < 0 ? own.map((c) => word.indexOf(c)) : [start, start + 1];
  if (!rest.length) return spots;
  if (PLAIN_WORDS.has(clue)) return [];
  const padded = rest.every((c) => JUNK.includes(c)) || (rest.length === 1 && clue.split(rest[0]).length > 3);
  return padded || (rest.length === 1 && (own.length > 2 || pair > 0)) ? spots : [];
}

/**
 * Where a clue comes too close to the word, as positions in the thing's name
 * for the phone to light up. Empty if it doesn't.
 *
 * Too close is: three letters of the word in the right order, by the letter or
 * by ear. Or a clue made of a few of its letters and little else, which is no
 * clue but a code: shuffled, backwards, ENENEN or OSXXXX. Real noises are always
 * fine: a TIGER may say GRRRRR. So are everyday words, unless they are a piece
 * of the thing or half of it.
 */
export function clash(clue: string, thing: string): number[] {
  const spots = [...thing].flatMap((c, i) => (ALPHABET.includes(c) ? [i] : []));
  return leaks(clue, letters(thing))
    .map((i) => spots[i])
    .sort((a, b) => a - b);
}

type Trouble = "short" | "long" | "burnt" | "locked" | "close";

/** What is wrong with a clue, or null if it can be handed in. `alive` are the letters that haven't burned. */
export function trouble(clue: string, thing: string, alive: string): Trouble | null {
  if (clue.length < MIN_CLUE) return "short";
  if (clue.length > MAX_CLUE) return "long";
  if (clue.includes(lockedKey(thing))) return "locked";
  if ([...clue].some((c) => !alive.includes(c))) return "burnt";
  return clash(clue, thing).length ? "close" : null;
}

/** What the phone says about it. */
export const TROUBLE: Record<Trouble, string> = {
  short: "At least 3 letters.",
  long: "Six letters at most.",
  burnt: "That letter is gone.",
  locked: "Locked. Your thing starts with it. Tell nobody.",
  close: "Too close to the word.",
};

/* ------------------------------------------------------------------ */
/* The fire                                                            */
/* ------------------------------------------------------------------ */

export interface Written {
  by: PlayerId;
  text: string;
}

/** One letter in the fire. */
export interface Ash {
  letter: string;
  /** How often it was used this round. 0: nobody touched it, the fire was still hungry. */
  uses: number;
  /** Who used it and how often, the worst first. Empty if nobody did. */
  who: { by: PlayerId; n: number }[];
}

/** Whoever used it most: more than one if they tie, nobody if the fire was only hungry. */
export const culprits = (ash: Ash): PlayerId[] => ash.who.filter((w) => w.n === ash.who[0].n).map((w) => w.by);

/** How often each letter was used, most used first. Equal ones: the more common in English first. */
export function tally(clues: readonly Written[]): { letter: string; uses: number }[] {
  const n: Record<string, number> = {};
  for (const { text } of clues) for (const c of text) n[c] = (n[c] ?? 0) + 1;
  return Object.entries(n)
    .map(([letter, uses]) => ({ letter, uses }))
    .sort((a, b) => b.uses - a.uses || COMMON.indexOf(a.letter) - COMMON.indexOf(b.letter));
}

/**
 * The letters that burn, in the order they catch fire: the most used comes
 * last. Except that nobody shouts "Not the Q!", so an E that somebody used
 * always goes last and gets the blame, however often the others were used.
 */
export function burn(clues: readonly Written[], alive: string, take = BURN): Ash[] {
  const used = tally(clues).filter((t) => alive.includes(t.letter));
  const rest = [...COMMON].filter((c) => alive.includes(c) && !used.some((t) => t.letter === c)).map((letter) => ({ letter, uses: 0 }));
  const ash = [...used, ...rest]
    .slice(0, take)
    .map(({ letter, uses }) => ({
      letter,
      uses,
      who: clues
        .map((c) => ({ by: c.by, n: [...c.text].filter((x) => x === letter).length }))
        .filter((w) => w.n > 0)
        .sort((x, y) => y.n - x.n),
    }))
    .reverse();
  const e = ash.findIndex((a) => a.letter === "E" && a.uses > 0);
  if (e >= 0) ash.push(...ash.splice(e, 1));
  return ash;
}

/** The letters that would burn if the round ended with these clues. Their numbers are coral while the count is still going on. */
export const inDanger = (clues: readonly Written[], alive: string): string[] =>
  burn(clues, alive)
    .filter((a) => a.uses > 0)
    .map((a) => a.letter);

export const without = (alive: string, gone: readonly string[]): string => [...alive].filter((c) => !gone.includes(c)).join("");

type Votes = Readonly<Record<PlayerId, string>>;
const votesFor = (votes: Votes, letter: string): number => Object.values(votes).filter((v) => v === letter).length;

/** The letter with the most votes. Ties, and no votes at all, go to the one that burned first. */
export const saved = (votes: Votes, burnt: string): string => [...burnt].reduce((best, c) => (votesFor(votes, c) > votesFor(votes, best) ? c : best), burnt[0] ?? "");

/** Whether another letter has as many votes as the one that is back. */
export const tied = (votes: Votes, back: string): boolean => Object.values(votes).some((c) => c !== back && votesFor(votes, c) === votesFor(votes, back));
