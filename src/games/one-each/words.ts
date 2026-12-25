/** Every sentence the game puts together, for the TV and for phones. Pure. */

import type { PlayerId, Seat } from "@/hub/contract";
import { names as listNames } from "@/party/rules";
import type { Verb } from "./content/types";
import { FULL, GIVEN, MINE, NOISE, type Beat, type Dealt, type Kind } from "./engine";

type Named = readonly Pick<Seat, "id" | "name">[];

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const numberWord = (n: number): string => NUMBERS[n] ?? String(n);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A label in the middle of a sentence: "went for a fly", "left the Thing to Bo". */
const inside = (label: string) => label.replace(/^(A|An|The) /, (article) => article.toLowerCase());

/** The one line on the TV while no show is running. */
export const LINES = {
  warmup: "Warm-up. On the fourth beat, shout your own name.",
  warmupDone: "All different, so a chair each. That is the whole game.",
  quiet: "No talking. No pointing. Looks are fine.",
  report: "The whole room heard you. Tap what you shouted.",
  reportOpen: "Who else said yours? Tap a face.",
  settling: "Last chance to own up.",
  lock: "Now, let's see who sits down.",
} as const;

/** The fixed words on a phone. */
export const PHONE = {
  warmup: "On the fourth beat, shout your own name.",
  quiet: "Eyes up",
  look: "Eyes on the TV",
  slipped: "Tap another one if your thumb slipped.",
  helping: "Their phone is quiet. You heard them.",
  /** Under an answer that somebody else tapped for me. */
  helped: (by: string) => `${by} tapped this for you. Change it if it's wrong.`,
  full: "Every chair taken.",
  /** The small button during the show, and the question behind it. */
  doubt: "That is not what I heard",
  doubtWho: "Who shouted something else?",
  neverMind: "Never mind",
  doubted: "Noted. The room decides in a second.",
  sending: "One moment.",
  tooLate: "Too late for this one.",
  /** While the room decides, for the two people who can't. */
  accused: "The room is deciding.",
  doubter: "Somebody has to back you up now.",
} as const;

/** What the title card asks for, under the title. */
export function ruleLine(kind: Kind, chairs: number, size: number): string {
  if (kind === "people") return "One name each, not your own. No doubles.";
  if (kind === "open" || chairs < 2) return "One each. No doubles.";
  if (size === chairs) return `${chairs === 2 ? "Both" : `All ${numberWord(chairs)}`}. No doubles.`;
  return `Any ${numberWord(chairs)} of the ${numberWord(size)}. No doubles.`;
}

/** One name for free, so that everybody can play every set. It is also the one everybody will want. */
export function givenLine(name: string, times: number): string {
  return `You could say ${inside(name)}. That one pays ${GIVEN * times}.`;
}

export interface Choice {
  /** Goes back in the move. */
  say: string;
  label: string;
  /** Whose face to draw, if it is a person. */
  face?: PlayerId;
}

/** The question on a phone: about its owner, or about somebody who hasn't said. */
export function question(kind: Kind, about: string | null): string {
  if (kind === "open") return about ? `Who else said what ${about} said?` : "Who else said yours?";
  if (kind === "people") return about ? `Whose name did ${about} shout?` : "Whose name did you shout?";
  return about ? `What did ${about} shout?` : "What did you shout?";
}

/** The buttons under it. `here` is everybody who could have said the same thing. */
export function choices(d: Dealt, seat: PlayerId, about: string | null, here: readonly PlayerId[], seats: Named): Choice[] {
  const noise: Choice = { say: NOISE, label: about ? "Just a noise" : "I just made a noise" };
  const face = (id: PlayerId, say: string): Choice => ({ say, label: listNames([id], seats), face: id });
  if (d.kind === "open") return [{ say: MINE, label: "Nobody" }, ...here.filter((id) => id !== seat).map((id) => face(id, id)), noise];
  const all = d.names.map((n, i) => (d.kind === "people" ? face(n, String(i)) : { say: String(i), label: n }));
  return [...all.filter((c) => !("face" in c) || c.face !== seat), noise];
}

/** What the TV says while it waits for somebody's phone. `here` is how many people there are. */
export function fillLine(missing: readonly PlayerId[], here: number, seats: Named): string {
  if (missing.length >= here) return "Nobody has tapped yet. What did you shout?";
  if (missing.length === 1) return `What did ${listNames(missing, seats)} shout?`;
  return missing.length > 3 ? `Who heard the other ${numberWord(missing.length)}?` : `Who heard ${listNames(missing, seats)}?`;
}

/** "a, b or c", for things nobody said. */
const anyOf = (all: string[]): string => (all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} or ${all[all.length - 1]}`);

/** What beatLine needs to know about the set around the beat. */
export interface Telling {
  kind: Kind;
  verb: Verb;
  /** The beat's names as people read them. */
  labels: string[];
  chairs: number;
  /** Names in the set. */
  size: number;
  times: number;
  /** People who never said what they shouted. Then nobody can say what wasn't. */
  silent: number;
  /** Who tapped this for them, when somebody else did. It keeps the helpers honest. */
  helper?: string;
  /** Which set this is. Picks between two ways to say the same thing. */
  turn: number;
  seats: Named;
}

/** What the TV says while a beat of the show plays. */
export function beatLine(b: Beat, { kind, verb, chairs, size, times, silent, helper, turn, seats, ...set }: Telling): string {
  const who = listNames(b.who, seats);
  const labels = set.labels.map(inside);
  const it = labels[0];
  const n = b.who.length;
  switch (b.kind) {
    case "sit":
      if (kind === "open" && helper) return `${who} was the only one, says ${helper}.`;
      if (kind === "open") return silent ? `${who} heard nobody else say it.` : `${who} was the only one.`;
      if (helper) return `${who} ${verb} ${it}, says ${helper}.`;
      if (b.gold && silent) return `${who} gets ${it}.`;
      if (b.gold) return turn % 2 ? `Nobody else dared. ${who} gets ${it}.` : `Everybody left ${it} to ${who}.`;
      return b.rare ? `${who} remembered ${it}.` : `${who} ${verb} ${it}.`;
    case "noise":
      if (n > 1) return `${who} just made noises.`;
      return [`${who} just made a noise.`, `${who} shouted something. We may never know.`, `${who} was a little late.`][turn % 3];
    case "crash": {
      if (kind === "open") {
        if (b.denies) {
          const no = listNames([b.denies], seats);
          return `${listNames(b.who.filter((id) => id !== b.denies), seats)} heard ${no} say it too. ${no} is not owning up.`;
        }
        if (n === chairs && n > 2) return "Every one of you said the same thing.";
        return n > 4 ? `${capital(numberWord(n))} people said the same thing.` : `${who} said the same thing.`;
      }
      const did = b.gold ? "went for" : verb;
      if (kind === "people" && n === chairs - 1 && n > 2) return `Everybody else ${did} ${it}.`;
      if (n === chairs && n > 2) return `All ${numberWord(n)} of you ${did} ${it}.`;
      if (n > 4) return `${capital(numberWord(n))} people ${did} ${it}.`;
      return `${who} ${n === 2 ? "both" : "all"} ${did} ${it}.`;
    }
    case "empty":
      if (!labels.length) return b.chairs.length === 1 ? "One chair left over." : `${capital(numberWord(b.chairs.length))} chairs left over.`;
      if (silent >= chairs) return "Nobody tapped a thing. We may never know.";
      if (silent) return `Nobody tapped ${anyOf(labels)}.`;
      if (b.gold) return `Nobody said ${it}. It was right there on the TV.`;
      return `Nobody ${verb} ${anyOf(labels)}.`;
    case "full":
      // Somebody may have left in the middle, and then one of the names is still free.
      if (kind === "people" && verb !== "said" && size === chairs) return `Everybody got ${verb} exactly once. ${FULL * times} more each.`;
      return `Every chair is taken. ${FULL * times} more for everybody.`;
  }
}

/* ------------------------------------------------------------------ */
/* "That is not what I heard"                                          */
/* ------------------------------------------------------------------ */

/** One shout that somebody doubts: `who` has a chair for `label` (null in an open set), and `by` heard it differently. */
export interface Case {
  kind: Kind;
  who: string;
  by: string;
  label: string | null;
  /** Whose thumb it was, if it wasn't their own. */
  helper: string | null;
}

/** Until everybody has, it also asks for the votes. */
export function caseLine({ who, by, label, helper }: Case, open: boolean): string {
  const vote = open ? " Vote." : "";
  if (label === null) return `${helper ?? who} says nobody else said ${helper ? `what ${who} said` : "it"}. ${by} has doubts.${vote}`;
  return `${helper ? `${helper} tapped ${inside(label)} for ${who}` : `${who} tapped ${inside(label)}`}. ${by} heard something else.${vote}`;
}

export function caseQuestion({ kind, who }: Case): string {
  return kind === "open" ? `Does ${who}'s answer count?` : question(kind, who);
}

export function caseChoices({ label }: Case): { heard: boolean; label: string }[] {
  return label === null
    ? [
        { heard: true, label: "It counts" },
        { heard: false, label: "It does not" },
      ]
    : [
        { heard: true, label },
        { heard: false, label: "Something else, or late" },
      ];
}

export function verdictLine({ who, by, label }: Case, kept: boolean, backed: boolean): string {
  if (!kept) return `${label === null ? "The room says no" : "The room heard otherwise"}. Nothing for ${who}.`;
  if (!backed) return `Nobody backs ${by} up. ${who} keeps the chair.`;
  return `${label === null ? "The room says it counts" : `The room heard ${inside(label)} too`}. ${who} keeps the chair.`;
}

/* ------------------------------------------------------------------ */
/* The encore, and how it went for me                                  */
/* ------------------------------------------------------------------ */

/** How a set went, remembered for the encore. */
export interface Past {
  id: string;
  /** The biggest crash. */
  crash: { who: PlayerId[]; name: string } | null;
  /** People in crashes, all of them together. */
  crashed: number;
  /** People who only made a noise. */
  noises: number;
  /** The best empty chair. */
  missing: string | null;
  /** Which chairs stayed empty, from the left. */
  empty: number[];
  /** Everybody said what they shouted. If not, nobody knows what wasn't. */
  told: boolean;
  /** Somebody said something from the set. */
  named: boolean;
  full: boolean;
}

export function recapLine(p: Past, seats: Named): string {
  const said = p.told ? "said" : "tapped";
  if (p.full) return "Last time you got every chair. Do it again.";
  if (!p.named) return `Last time nobody ${said} a single one.`;
  if (!p.crash) return p.missing ? `Last time nobody ${said} ${inside(p.missing)}.` : "Last time was not your best.";
  const { who, name } = p.crash;
  const crash = `Last time ${who.length > 3 ? `${numberWord(who.length)} of you` : `${listNames(who, seats)} ${who.length === 2 ? "both" : "all"}`} said ${inside(name)}.`;
  return p.missing ? `${crash} Nobody ${said} ${inside(p.missing)}.` : crash;
}

/** How a set went for one person. */
export type Fate = "given" | "forgotten" | "alone" | "double" | "noise" | "silent" | "overruled";

export const FATES: Record<Fate, string> = {
  given: "Everybody wanted that one. You got it.",
  forgotten: "You remembered the one nobody remembers.",
  alone: "Nobody else said it.",
  double: "Somebody else said it too.",
  noise: "A noise is worth nothing. Sorry.",
  silent: "You never told us what you shouted.",
  overruled: "The room heard something else.",
};
