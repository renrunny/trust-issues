/** Every word the TV and the phones say, apart from the questions. Pure, and safe on any screen. */

import type { PlayerId } from "@/hub/contract";
import { GLUE_FROM, MOST_BROKEN, TAKEN, type Aside, type Kind, type Remark, type Rule, type SideResult } from "./engine";

const UPTO = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** 36 is "thirty-six". Above 99 it stays a number. */
export function words(n: number): string {
  if (n < 20) return UPTO[n] ?? String(n);
  if (n > 99) return n === 100 ? "a hundred" : String(n);
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${UPTO[n % 10]}` : "");
}
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plates = (n: number) => `${words(n)} ${n === 1 ? "plate" : "plates"}`;
const often = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${words(n)} times`);

type NameOf = (id: PlayerId) => string;
const list = (ids: readonly PlayerId[], name: NameOf) => ids.map(name).join(" and ");

/** The two sides, from six people on. */
export const TEAMS = ["Salt", "Pepper"] as const;

/** The name over the door: it goes with the hands in the room. */
export const title = (fingers: number): string => (fingers === 100 ? "ONE HUNDRED FINGERS" : `${words(fingers).toUpperCase()} FINGERS`);

/** The first picture, one line at a time. See INTRO in ./engine for when. */
export function introLines(people: number, teams: boolean): { hands: string; number: string; over: string; plates: string } {
  return {
    hands: teams ? "Two teams, back to back. Same question for both." : `${upper(words(people))} of you, ${words(people * 10)} fingers. Sit so that you can see every hand.`,
    number: "Every answer is a number. Show it together, all fingers added up.",
    over: "One too many. Somebody has to move, and nobody may say who.",
    plates: "Every finger off breaks a plate.",
  };
}

/* ------------------------------------------------------------------ */
/* Before the hands go up                                              */
/* ------------------------------------------------------------------ */

export interface Sign {
  title: string;
  line: string;
}

/** The sign that swings in before the question. One at a time. Null for a plain question. */
export function signOf(x: { kind: Kind; rule: Rule | null; glue: number; times: number; secret: boolean }, q: number, teams: boolean): Sign | null {
  if (x.times > 1) {
    const glue = x.glue ? `${teams ? "One on each team is" : x.glue === 2 ? "Two of you are" : "One of you is"} glued. ` : "";
    const last = teams ? `Plates count double, and the closer team takes ${words(TAKEN.last)}.` : "Plates count double.";
    return { title: "Last one", line: `${glue}${x.secret ? "Nobody knows when the gong comes. " : ""}${last}` };
  }
  if (x.kind === "room") return { title: "Biggest hand runs", line: "Nobody knows this one. Guess together. Then the biggest hand gets up and counts." };
  switch (x.rule) {
    case "zero":
      return { title: teams ? "One on each team holds up none" : "One of you holds up none", line: "If nobody does, the biggest hand counts for nothing." };
    case "eyes":
      return { title: "Eyes shut", line: "Hands up without looking. Open them when the bell rings." };
    case "tens":
      return { title: "Left hand is ten", line: "Open counts ten, a fist counts nothing. Right hand as usual." };
  }
  if (x.glue && q === GLUE_FROM) return { title: teams ? "One on each team is glued" : x.glue === 2 ? "Two of you are glued" : "Somebody is glued", line: "They can't change. Only their phone tells them, and they can't tell you." };
  return null;
}

export const TV = {
  /** Under the first three questions. The first time the long one. After that everybody does it by themselves. */
  hands: ["Hands behind your backs. Not a word.", "Hands behind your backs."],
  /** While the first sign with glue hangs there. */
  phones: "Look at your phone. Keep a straight face. Put it down.",
  up: "Hands up",
  stare: "One change each",
  /** In the first stare of the evening, for as long as it takes to read. */
  first: "Count the fingers. Each of you may change once.",
  shut: "Eyes shut",
  look: "Look",
  gong: "Freeze",
  gongTeams: "Freeze. Turn around and look at theirs.",
  report: "Hands down. Tell your phone what you held up.",
  /** A TV that was reloaded is silent until somebody touches it, and nobody would hear the gong. */
  silent: "This TV has no sound yet. Click anywhere.",
  /** Switched off on purpose. That works, except with your eyes shut. */
  muted: "The sound is off, so there is no bell. Press M.",
  shrug: "Nobody counted. The plates pretend it never happened.",
  /** Under our total, while somebody is counting the real thing. */
  said: "We said",
  flamingo: "Whoever saw the flamingo had their eyes open.",
} as const;

/** Under the questions after that. Everybody has got used to "Put me down", and whoever doesn't look moves in good faith. The last sign has said already who is glued. */
export function gluedAgain(glue: number, teams: boolean, last: boolean): string {
  const who = teams ? "One on each team is" : glue === 2 ? "Two of you are" : "Somebody is";
  return `${last ? "" : `${who} glued again. `}Check your phone, then put it down.`;
}

/** On the TV, while phones ask about somebody. */
export function nobodyTold(names: readonly string[], everybody: number): string {
  if (names.length > 1 && names.length >= everybody) return "Nobody has told us a thing. The phones are still asking.";
  return `Nobody told us about ${names.length > 2 ? `${words(names.length)} of you` : names.join(" and ")}. Anybody can answer.`;
}

/* ------------------------------------------------------------------ */
/* The count                                                           */
/* ------------------------------------------------------------------ */

export const COUNT = {
  start: (n: number): string => `Hands up: ${n}.`,
  /** Then one by one, each with the new total. */
  moved: (name: string, total: number): string => `${name} moved. ${total}.`,
  nobody: "Then nobody moved.",
} as const;

export function asideLine(a: Aside, name: NameOf): string {
  const who = list(a.who, name);
  switch (a.kind) {
    case "glued":
      return `${who} ${a.who.length === 1 ? "was" : "were"} glued.`;
    case "slipped":
      return `${who} was glued and moved anyway. The ${a.n} counts.`;
    case "said":
      return `${who} said ${a.was}. Now ${who} says ${a.n}.`;
    case "dropped":
      return `Nobody held up none. ${who}'s ${a.n} ${a.n === 1 ? "counts" : "count"} for nothing.`;
  }
}

/** Couldn't move, and did anyway. Everybody has just heard their names, so no line after that may say that nobody else did. */
export const slippedOf = (side: Pick<SideResult, "asides">): PlayerId[] => side.asides.flatMap((a) => (a.kind === "slipped" ? a.who : []));

/** What happened, when the answer has landed. The loudest line of the question. */
export function verdict(side: Pick<SideResult, "off" | "story" | "goal" | "asides">, truth: number | null, q: number, name: NameOf): string {
  const { off, story, goal } = side;
  const slipped = slippedOf(side);
  const tried = slipped.length ? list(slipped, name) : null;
  const beyond = truth !== null && goal !== null && goal < truth;
  const some = <T,>(all: readonly T[]) => all[q % all.length];
  if (beyond && off === 0) return "That's more than you have fingers. All of them was the right answer.";
  if (beyond && story.kind !== "silent") return "That's more than you have fingers. All hands up would have done it.";
  switch (story.kind) {
    case "shrug":
      return TV.shrug;
    case "silent":
      return "Nobody said a number. The plates assume the worst.";
    case "still":
      return tried ? `Exactly, without ${tried}'s help.` : some(["Exactly. And nobody moved a finger.", "Exactly, first time. Who are you people?"]);
    case "solo":
      return tried ? `Exactly. Thank ${name(story.who)}, not ${tried}.` : some([`${name(story.who)} moved. Nobody else did. Exactly.`, `One of you moved, and one was enough. Exactly. Thank ${name(story.who)}.`]);
    case "exact":
      return some([`Exactly. It only took ${words(story.n)} of you.`, "Exactly. Nobody touch anything."]);
    case "had":
      return story.who ? `You had it. Then ${name(story.who)} fixed it.` : `You had it. Then ${words(story.n)} of you fixed it.`;
    case "both":
      return `${name(story.who[0])} fixed it. So did ${name(story.who[1])}.`;
    case "until":
      return `Exactly right, until ${name(story.who)} helped.`;
    case "stared":
      return tried ? `Everybody saw it. Only ${tried} tried.` : `Everybody saw it. Nobody moved.${story.who ? ` ${name(story.who)} couldn't.` : ""}`;
    case "worse":
      return story.who ? `It was closer before ${name(story.who)} helped.` : "It was closer before the help arrived.";
    case "close":
      return `${Math.abs(off ?? 0) === 1 ? "One" : "Two"} ${(off ?? 0) > 0 ? "too many" : "short"}. Not bad for a guess.`;
    case "off": {
      const n = Math.abs(off ?? 0);
      if (n === 1) return (off ?? 0) > 0 ? some(["One too many. One.", "One too many. We all saw who."]) : some(["One short. One.", "One short. It was right there."]);
      return `${upper(words(n))} ${(off ?? 0) > 0 ? "too many" : "short"}.`;
    }
  }
}

/** The small number next to the big ones, "3 too many", when the words are about somebody. */
export const offTag = (off: number): string => `${Math.abs(off)} ${off > 0 ? "too many" : "short"}`;

/** And what that did to the tower. */
export function platesLine(side: Pick<SideResult, "off" | "broke" | "mended" | "before">, times: number): string {
  if (side.off === null) return "";
  if (side.mended) return side.before.plates === 0 ? `${upper(plates(side.mended))}, back from the dead.` : `${upper(plates(side.mended))} back on. The glue shows.`;
  if (side.before.plates === 0) return "Nothing left to break.";
  if (side.before.plates === side.broke) return side.broke === 1 ? "That was the last plate." : `${upper(plates(side.broke))} gone. Those were the last ones.`;
  if (Math.abs(side.off) > MOST_BROKEN && side.broke === MOST_BROKEN * times) return `${upper(plates(side.broke))} gone. We stopped counting there.`;
  return `${upper(plates(side.broke))} gone.`;
}

/** The same after the last question, once everybody has seen that the tower holds. */
export const standsLine = (side: Parameters<typeof platesLine>[0], times: number): string => `${platesLine(side, times)}${side.mended ? "" : " It still stands."}`;

/** With two teams: who was closer. */
export const closerLine = (closer: 0 | 1 | null, took: number): string =>
  closer === null ? "Just as close. Nobody takes anything." : `${TEAMS[closer]} was closer${took ? ` and takes ${took === 1 ? "a plate" : plates(took)}` : ""}.`;

/* ------------------------------------------------------------------ */
/* Counting the real thing                                             */
/* ------------------------------------------------------------------ */

export const RUN = {
  /** Nobody runs unless somebody is named. */
  go: (name: string): string => `Biggest hand runs. That's ${name}.`,
  /** The runner takes too long, or there is nobody to send. */
  late: "Last call. Whoever knows the number, type it in.",
  says: (name: string, n: number): string => `${name} says ${n}. Anybody disagree?`,
  again: (name: string, doubter: string): string => (name === doubter ? `${name} isn't sure, and counts again.` : `${doubter} doesn't believe it. ${name} counts again.`),
  /** Above the answer, when it was counted a second time. */
  twice: (name: string, n: number): string => `${name} counted twice. ${n}.`,
} as const;

/* ------------------------------------------------------------------ */
/* Phones                                                              */
/* ------------------------------------------------------------------ */

export const PHONE = {
  ask: { title: "Put me down", line: "You'll need both hands." },
  /** The team stands on every question. If somebody leaves, the last one on the bigger side goes over, and nobody else would tell them. */
  askTeams: { title: "Put me down", line: "Stand back to back with the other team.", team: (team: string): string => `You're ${team}.` },
  /** On every question with glue, everybody gets one of these two, so that nobody stands out by reading. */
  free: { title: "Your hands are free", line: "You may change once. Tell nobody. Put me down." },
  glued: { title: "You got glue on your hands", line: "What goes up stays up. Tell nobody. Put me down." },
  stare: { title: "Shh", line: "Look at their hands, not at me." },
  paused: "Paused",
  /** First tap. */
  gong: { title: "How many at the gong?", line: "Everybody saw it. Be honest." },
  /** Second tap: one big button, and the numbers under it. */
  change: { title: "Did you change?", no: (n: number): string => (n === 0 ? "No, none all along" : `No, ${n} all along`), yes: "Yes. When the hands went up I had" },
  /** Above the two rows of buttons when the left hand is worth ten. */
  rows: ["Left fist", "Left hand open"],
  reported: { title: "Got it", line: "Wrong number? Tap the right one. The TV will mention it." },
  /** Somebody else has answered for this phone. The buttons are still there. */
  toldFor: { title: "Somebody answered for you", line: (n: number): string => `They said ${n || "none"}. If that's wrong, tap the right one.` },
  waitFor: "Waiting for the others.",
  count: { title: "Eyes on the TV", mine: (n: number, from: number): string => (n === from ? `You had ${n || "none"}.` : `You had ${from || "none"}, then ${n || "none"}.`) },
  run: { title: "Take me with you", line: "Or hand me to somebody faster. How many?", send: "That many" },
  point: { title: "Point", line: "Point harder." },
  late: { title: "Nobody has counted", line: "Do you know how many?", send: "That many" },
  doubt: { button: "Never. Count again.", self: "Let me count again.", mine: "That's what you said. Look them in the eye." },
  again: { title: "Count again", line: "This one stands.", send: "That many" },
  /** Arrived in the middle of a question. */
  arrived: { title: "You're in from the next question on", line: "Watch their faces." },
  /** For anybody who would rather not hold up fingers: the phone shows a big number instead. */
  card: { offer: "Use my phone as my fingers", line: "Hold me up. You may change this once.", glued: "Hold me up. This one is glued.", back: "Use my own fingers", confirm: (n: number, from: number): string => (n === from ? `${n} all along` : `${n}, and ${from} before`) },
} as const;

/** "How many did Grandma hold up?" */
export const askFor = (name: string): string => `How many did ${name} hold up?`;

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Something true about somebody. */
export function remarkLine(r: Remark, name: NameOf): string {
  const who = list(r.who, name);
  switch (r.kind) {
    case "helped":
      return `${who} helped ${often(r.n)}. It ${r.worked === 0 ? "never worked" : `worked ${often(r.worked)}`}.`;
    case "still":
      return `${who} never moved. Not once in ${words(r.of)}.`;
    case "saved":
      return `${who} moved in question ${r.q}. That saved ${plates(r.n)}.`;
    case "glued":
      return `${who} was glued ${often(r.n)}, and suffered in silence.`;
    case "pair":
      return `${who} held up the same number ${often(r.n)}. Nobody told them to.`;
  }
}

/** In front of eight small tags on the last picture: how far off each answer was. A check mark is exactly right. */
export const offBy = (team: string | null): string => (team ? `${team}, off by` : "Off by");

/** The last line, for the hub. It has room for about forty letters on a small TV, so teams go by their names on the table. */
export function endLine(towers: readonly number[], winner: { team: string; by: "plates" | "last" | "evening" } | null): string {
  if (towers.length > 1) {
    const [high, low] = [Math.max(...towers), Math.min(...towers)];
    if (winner?.by === "plates") return `${winner.team} wins, ${high} ${high === 1 ? "plate" : "plates"} to ${low}`;
    if (winner) return `${winner.team} wins, closer ${winner.by === "last" ? "on the last question" : "all evening"}`;
    return high === 0 ? "No plates left, on either side" : `A tie, ${high} ${high === 1 ? "plate" : "plates"} each`;
  }
  const n = towers[0];
  // The hub hands out crowns for this too.
  if (n === 0) return "No plates left. Crowns out of pity";
  return `The tower stands: ${n} ${n === 1 ? "plate" : "plates"}`;
}
export const nobodySaid = (): string => "Nobody said a number. The plates sulk";
