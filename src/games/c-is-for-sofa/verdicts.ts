/**
 * What the TV says about a reading: whose photo it was, who saw what, and a
 * question for the argument. Every wording has to be true whenever it is used,
 * which is what `fits` is for, and none comes back in the same game while there
 * is another one left. Pure, and without secrets of its own.
 */

import { pickOne, type Rng } from "@/game/rng";
import type { PlayerId, Seat } from "@/hub/contract";
import { names } from "@/party/rules";
import { arguable, type Photo, type Verdict } from "./engine";
import { aLetter, LINES } from "./lines";

type Named = readonly Pick<Seat, "id" | "name">[];

export interface Case {
  word: string;
  /** What everybody typed. */
  words: Readonly<Record<PlayerId, string>>;
  /** How many could have typed something. */
  asked: number;
  verdict: Verdict;
  /** The photo it is about. */
  photo: Photo | null;
  /** Everybody whose photos these are. Nobody for the TV's own. */
  makers: readonly PlayerId[];
  /** The round in which people are the letters. */
  bodies: boolean;
  /** There are so many teams that the argument gets half the time. */
  quick: boolean;
}

/** The case in words, for the sentences below. */
interface Told {
  word: string;
  /** "a C" and "C"; "an S" and "S", or null if they saw nothing. */
  right: string;
  letter: string;
  wrong: string | null;
  as: string | null;
  /** Who hung it, at the start of a sentence and inside one. */
  Owner: string;
  owner: string;
  /** "Mom's C". */
  whose: string;
  Whose: string;
  /** Who fell for it: "Ana and Bo", and from four people on "Four people". */
  crowd: string;
  crowdSize: number;
  /** The same inside a sentence: "four people". */
  crowdIn: string;
  /** "says" or "say". */
  says: string;
  typed: number;
  /** Everybody who could type something did. */
  all: boolean;
  typers: string;
  makers: number;
  /** The word that everybody who was wrong typed, if it was the same one. */
  instead: string | null;
  /** The different letters that were read, largest group first. */
  seen: string[];
  /** A photo of real people, who are in the room and can do it again. */
  live: boolean;
  quick: boolean;
}

interface Wording {
  /** Before all the others, the first time there is something like this to say. */
  opens?: true;
  fits?: (t: Told) => boolean;
  say: (t: Told) => string;
}

const COUNT = ["Four", "Five", "Six", "Seven", "Eight", "Nine"];

const VERDICTS: Readonly<Record<Verdict["kind"], readonly Wording[]>> = {
  same: [
    { say: (t) => (!t.all ? `${t.crowd} read ${t.whose} as ${t.wrong}.` : t.typed === 2 ? `${t.crowd} both read ${t.whose} as ${t.wrong}.` : `Everyone read ${t.whose} as ${t.wrong}.`) },
    { fits: (t) => t.instead !== null, say: (t) => `${t.crowd} read ${t.instead}. ${t.Owner} meant ${t.word}.` },
    { fits: (t) => t.all && t.makers > 0, say: (t) => (t.makers === 1 ? `Only ${t.owner} thinks that is ${t.right}.` : `Only the photographers think ${t.whose} is ${t.right}.`) },
    { fits: (t) => t.all, say: (t) => `${t.Owner} says ${t.letter}. The room says ${t.as}.` },
    { say: (t) => `${t.Whose} convinced nobody.` },
  ],
  some: [
    { say: (t) => `${t.crowd} read ${t.whose} as ${t.wrong}.` },
    { fits: (t) => t.instead !== null, say: (t) => `${t.crowd} read ${t.instead}. ${t.Owner} meant ${t.word}.` },
    { say: (t) => `${t.Owner} hung ${t.right}. ${t.crowd} saw ${t.wrong}.` },
    { fits: (t) => t.crowdSize <= 2, say: (t) => `That was ${t.right}, ${t.crowd}. Take it up with ${t.owner}.` },
    { fits: (t) => t.crowdSize === 1 && t.typed > 1, say: (t) => `Exactly one person saw ${t.wrong}. Hello, ${t.crowd}.` },
    { say: (t) => `${t.as}, ${t.says} ${t.crowdIn}. ${t.letter}, says ${t.owner}.` },
  ],
  split: [
    { say: (t) => `Nobody could read ${t.whose}.` },
    { say: (t) => `${t.Whose} could have been anything. And was.` },
    { fits: (t) => t.seen.length >= 2, say: (t) => `One picture, ${["two", "three", "four", "five"][t.seen.length - 2] ?? "many"} opinions, no ${t.letter}.` },
    { fits: (t) => t.seen.length >= 2, say: (t) => `${cap(aLetter(t.seen[0]))}? ${cap(aLetter(t.seen[1]))}? ${t.Owner} would like a word.` },
  ],
  lost: [
    { say: (t) => `${t.crowd} had no idea about ${t.whose}.` },
    { say: (t) => `${t.Whose} left ${t.crowdIn} speechless.` },
    { say: (t) => `${t.crowd} looked at ${t.whose} and saw nothing.` },
  ],
  empty: [
    { say: (t) => `There was no photo for the ${t.letter}. That didn't help.` },
    { say: (t) => `An empty nail can be any letter. This one was ${t.right}.` },
    { say: (t) => `The ${t.letter} never made it to the wall.` },
  ],
  silent: [
    { say: (t) => `${t.word}. Nobody even tried.` },
    { say: (t) => `${t.word}, in case anybody was wondering.` },
    { say: (t) => `${t.word}. Not one letter was typed.` },
  ],
  clean: [
    // It explains the red dots on the plates.
    { opens: true, fits: (t) => t.all, say: (t) => `${t.word}. Sold.` },
    { fits: (t) => t.all && t.typed > 1, say: (t) => `${t.word}. Everybody could read that.` },
    { fits: (t) => t.all && t.typed === 1, say: (t) => `${t.word}. Every letter right.` },
    { fits: (t) => t.all, say: (t) => `${t.word}. No questions.` },
    { fits: (t) => t.all && t.makers > 0, say: (t) => `${t.word}. The ${t.makers === 1 ? "photographer" : "photographers"} may breathe.` },
    { fits: (t) => t.all, say: (t) => `${t.word}. Not one argument. Suspicious.` },
    { fits: (t) => t.all, say: (t) => `${t.word}. That one goes in a museum.` },
    { fits: (t) => t.all, say: (t) => `${t.word}. As clear as it gets.` },
    { fits: (t) => !t.all && t.typed > 1, say: (t) => `${t.word}. Everybody who typed got it.` },
    { fits: (t) => !t.all, say: (t) => `${t.word}. ${t.typers} got it. The rest typed nothing.` },
  ],
};

/** A little later, under the photo: hands the room something to shout. */
const ASKS: readonly Wording[] = [
  { fits: (t) => !t.live, say: () => "What would you call that?" },
  // The TV counts for them, and that takes a while.
  { fits: (t) => !t.live && !t.quick, say: () => LINES.onThree },
  { fits: (t) => !t.live, say: (t) => `Hands up. Who says ${t.letter}?` },
  { fits: (t) => t.live, say: () => "Do it again, so we can all see." },
  { fits: (t) => t.live, say: (t) => `Can anybody here do a better ${t.letter}?` },
  { fits: (t) => t.live, say: () => "Which letter is that, honestly?" },
  { fits: (t) => !t.live && t.quick, say: () => "Everybody at once: what is it?" },
];

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function tell(c: Case, seats: Named): Told {
  const { word, verdict: v } = c;
  const letter = word[v.slot];
  const typers = Object.keys(c.words);
  const wrongWords = [...new Set(typers.filter((id) => c.words[id] !== word).map((id) => c.words[id]))];
  const by = c.photo?.by ?? null;
  const owner = by === null ? "the TV" : names([by], seats);
  const crowdOf = (ids: readonly PlayerId[]) => (ids.length > 3 ? `${COUNT[ids.length - 4] ?? ids.length} people` : names(ids, seats));
  const tally = new Map<string, number>();
  for (const id of typers) if (/[A-Z]/.test(c.words[id][v.slot] ?? "")) tally.set(c.words[id][v.slot], (tally.get(c.words[id][v.slot]) ?? 0) + 1);
  return {
    word,
    letter,
    right: aLetter(letter),
    as: v.as,
    wrong: v.as && aLetter(v.as),
    owner,
    Owner: by === null ? "The TV" : owner,
    whose: `${owner}'s ${letter}`,
    Whose: `${by === null ? "The TV" : owner}'s ${letter}`,
    crowd: crowdOf(v.who),
    crowdSize: v.who.length,
    crowdIn: v.who.length > 3 ? crowdOf(v.who).toLowerCase() : crowdOf(v.who),
    says: v.who.length === 1 ? "says" : "say",
    typed: typers.length,
    all: typers.length === c.asked,
    typers: crowdOf(typers),
    makers: c.makers.length,
    instead: wrongWords.length === 1 && !wrongWords[0].includes(".") ? wrongWords[0] : null,
    seen: [...tally].sort((a, b) => b[1] - a[1]).map(([l]) => l),
    live: c.bodies && !!c.photo?.clip,
    quick: c.quick,
  };
}

/** What was chosen, by number: the names are filled in when it is shown. */
export interface Choice {
  line: string;
  ask: string | null;
}

/** Picks the words for a reading. `used` is everything this game has said so far, oldest first, and gets longer. */
export function choose(c: Case, seats: Named, used: string[], rng: Rng): Choice {
  const t = tell(c, seats);
  const pick = (list: readonly Wording[], kind: string): string => {
    const ids = list.flatMap((w, i) => (!w.fits || w.fits(t) ? [`${kind}-${i}`] : []));
    const fresh = ids.filter((id) => !used.includes(id));
    const opener = fresh.find((id) => nth(list, id).opens);
    // All used up: the one we have heard longest ago.
    const id = opener ? opener : fresh.length ? pickOne(fresh, rng) : ids.reduce((a, b) => (used.lastIndexOf(b) < used.lastIndexOf(a) ? b : a));
    used.push(id);
    return id;
  };
  return { line: pick(VERDICTS[c.verdict.kind], c.verdict.kind), ask: arguable(c.verdict.kind) ? pick(ASKS, "ask") : null };
}

const nth = (list: readonly Wording[], id: string) => list[Number(id.split("-")[1])] ?? list[0];

/** The chosen words with everybody's names in them, ready to print. */
export function speak(c: Case, choice: Choice, seats: Named): { line: string; ask: string | null } {
  const t = tell(c, seats);
  return { line: nth(VERDICTS[c.verdict.kind], choice.line).say(t), ask: choice.ask && nth(ASKS, choice.ask).say(t) };
}

/** Every sentence that could be said about a reading. For the tests. */
export const allLines = (c: Case, seats: Named): string[] => {
  const t = tell(c, seats);
  return [...VERDICTS[c.verdict.kind], ...(arguable(c.verdict.kind) ? ASKS : [])].filter((w) => !w.fits || w.fits(t)).map((w) => w.say(t));
};

/** Under the most argued-about photo, at the end of the evening. */
export function starLine(c: Case, seats: Named): string {
  const t = tell(c, seats);
  const still = t.as === null ? `${t.crowd} ${t.crowdSize === 1 ? "is" : "are"} still looking.` : `${t.crowd} still ${t.says} ${t.as}.`;
  return `Photo of the evening: ${t.whose}. ${still}`;
}
