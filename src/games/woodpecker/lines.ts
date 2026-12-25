/**
 * What the TV and the phones say. Written here so that it can be read and
 * tested in one place. Pure, and it knows no songs, so any screen may import it.
 */

import { INSTRUMENTS, type VoiceId } from "./instruments";

const hears = (n: number) => (n === 1 ? "hears" : "hear");
/** "goose", "cat at 5 a.m": in the middle of a sentence, and without a full stop of its own. */
const inWords = (voice: VoiceId) => INSTRUMENTS[voice].name.toLowerCase().replace(/\.$/, "");

/* ------------------------------------------------------------------ */
/* On the TV                                                           */
/* ------------------------------------------------------------------ */

export const VOICE_LINE = "Pick an instrument for somebody else. Turn your phone up.";
export const SONG_LINE = "Everybody picks a song. Keep it to yourself.";

export const curtainLine = (name: string, first: boolean): string => (first ? `${name} knocks first.` : `${name} knocks.`);
/** The first curtain only: the whole game in three breaths. */
export const HOW = "A famous song, one knock per syllable. No humming. No shouting it out.";

/**
 * While the performer taps. The TV has nothing to play yet: the sound is in
 * the room. `tapped`: they knocked it themselves in the first pass.
 */
export function liveLine(name: string, pass: 1 | 2, quiet: boolean, tapped = true): string {
  if (pass === 1) return quiet ? `${name}'s phone is shy. The TV plays it in a second.` : `Listen to ${name}'s phone.`;
  if (!tapped) return `Now ${name}. This time it has notes.`;
  return quiet ? "Same again. The TV has the notes." : "Same again. Now it has notes.";
}
/** Still nothing after SECONDS.nudge. Takes the place of the line above until the first tap. */
export const nudgeLine = (name: string): string => `${name}, that's you. Tap your phone.`;

/**
 * From the first note on: what it is, and a moment later who is to blame. Two
 * jokes, so they are two sentences. `by` is null when nobody picked it.
 * `stand`: the woodpecker plays it.
 */
export const thanksLine = (name: string, voice: VoiceId, by: string | null, stand = false): [what: string, who: string] => [`${stand ? "The woodpecker" : name} is on ${inWords(voice)}.`, by ? `Thank ${by}.` : "Nobody asked for it."];

/** While the TV plays the knocks, and in the last round. `stand`: nobody tapped, so the woodpecker does it. */
export const playLine = (name: string | null, pass: 1 | 2, stand: boolean): string => (stand && pass === 1 && name ? `${name} is saving it for later. The woodpecker steps in.` : pass === 1 ? "Which song was that?" : "And now?");
/** In the tail of either pass. */
export const AGAIN_LINE = "Once more, for whoever is still thinking.";

/** The performer's prediction. With one listener the question was yes or no. */
export function saidLine(name: string, said: number | null, of: number, stand: boolean): string {
  if (stand) return "The woodpecker isn't taking questions.";
  if (said === null) return of === 1 ? `${name} won't say.` : `${name} won't say how many.`;
  return `${name} said ${of === 1 ? (said ? "yes" : "no") : said}.`;
}

/** Under the count, and over the lead of the notes in the last round: "0 of 3 hear it." `solo`: there was somebody who could have hummed. */
export function heardLine(right: number, of: number, solo: boolean): string {
  if (of === 0) return "Nobody is listening.";
  if (of === 1) return right ? "Heard." : "Not heard.";
  if (right < of) return `${right} of ${of} ${hears(right)} it.`;
  return `${of === 2 ? "Both" : `All ${of}`} hear it.${solo ? " Did somebody hum?" : ""}`;
}

export const LAST_LINE = "Last round. All the phones knock. Everybody guesses.";
/** A pill beside the line, from the last round's curtain on. */
export const timesLine = (times: number): string | null => (times === 1 ? null : times === 2 ? "Double points" : times === 3 ? "Triple points" : `Double again: times ${times}`);

export interface Outcome {
  /** Null in the last round. */
  performer: string | null;
  said: number | null;
  /** How many heard it in the knocks, and how many more once there were notes. */
  knocks: number;
  notes: number;
  of: number;
  /** 0 to 100, or null when the performer didn't knock. */
  inTime: number | null;
  /** The title of a song on the board with exactly the same rhythm... */
  twin: string | null;
  /** ...and whether anybody took it for that one, which counts. */
  took: boolean;
}

/** A person's knocking is given a number from here on. Below it, it was jazz. */
export const GRADED = 60;

/**
 * The bottom line of a turn, and a smaller one that lands with the points. The
 * second is the referee: was it the knocking, or was it the family?
 */
export function outcomeLines(o: Outcome): { line: string; note: string | null } {
  const { performer, said, knocks, notes, of, inTime, twin, took } = o;
  const word = (n: number) => (of === 1 ? (n ? "yes" : "no") : `${n}`);
  const line =
    knocks + notes === 0
      ? of === 1
        ? "Not even with the notes."
        : "Nobody. Not even with the notes."
      : performer && said !== null
        ? `${performer} said ${word(said)}. It was ${word(knocks)}.${said === knocks ? " Suspicious." : ""}`
        : of === 1
          ? knocks
            ? "From the knocks alone."
            : "Once it had notes."
          : knocks === of
            ? "Everybody, from the knocks alone."
            : `${knocks} from the knocks, ${notes} from the notes.`;
  const note = twin
    ? `Exactly the same knocks as ${twin}.${took ? " That counts." : ""}`
    : performer === null || inTime === null
      ? null
      : inTime < GRADED
        ? "There was some jazz in there."
        : `The knocking was ${inTime}% right.${knocks < of / 2 && inTime >= 80 ? " It wasn't the knocking." : ""}`;
  return { line, note };
}

/** The two awards of the last picture. Without a name it goes to the woodpecker. */
export const bestLine = (name: string | null, inTime: number): string => (name ? `Best knocker: ${name}, ${inTime}% right.` : "Best knocker: the woodpecker.");
/** `also`: the same person has just won the other one. */
export const leastLine = (name: string, heard: number, of: number, also: boolean): string => `Least understood: ${also ? "also " : ""}${name}. ${heard} of ${of}.`;

/* ------------------------------------------------------------------ */
/* On the phones                                                       */
/* ------------------------------------------------------------------ */

export const PHONE = {
  /* Pick an instrument for somebody. */
  voice: (name: string) => `What does ${name} play?`,
  voiceHint: (name: string) => `${name} finds out at the first note.`,
  /** You tapped one that was gone. You keep what is lit. With a comma behind it, "5 a.m." needs its full stop. */
  voiceTaken: (name: string, got: VoiceId) => `Taken. ${name} is on ${INSTRUMENTS[got].name.toLowerCase()}, unless you pick again.`,
  taken: "Taken",
  quiet: "Nothing coming out?",
  quietOn: "The TV plays for your phone.",
  change: "You can still change your mind.",
  /* Pick a song. */
  song: "Which one will they hear?",
  songPicked: "Not a word.",
  /* The performer. */
  on: "You're on.",
  onHint: "One tap per syllable. No humming.",
  worth: (knocks: number, performer: number) => `Heard in the knocks: ${knocks} for them, ${performer} for you.`,
  lips: "Lips shut.",
  /** On the pad. What was tapped before a pause doesn't count: nobody can stop in the middle of a song and still be in time. */
  paused: "Paused.",
  pausedAgain: "Paused. Then you start over.",
  pausedDone: "Paused. Your taps are safe.",
  done: "Done. Look innocent.",
  ask: "How many of them got that?",
  askOne: (name: string) => `Did ${name} get that?`,
  said: (n: number, of: number) => (of === 1 ? `You said ${n ? "yes" : "no"}. Look sure.` : `You said ${n}. Look sure.`),
  stood: "The woodpecker has it from here.",
  again: "Same thing again. This time it has notes.",
  shown: "The bird showed you how. Your turn, now with notes.",
  sung: "That's what you were doing.",
  /* The listeners. */
  listen: "Listen.",
  which: "Which song is that?",
  which2: "Which song is it now?",
  guessed: "Not a word. You can still change it.",
  heard: "You heard it. Not a word.",
  have: "You have it. Watch their faces.",
  /** A title has a line to itself, on a screen that keeps the break. */
  wasnt: (title: string) => `It wasn't\n${title}.`,
  late: "Out of time.",
  /** Your present for the performer has just been unwrapped. */
  gave: (name: string, voice: VoiceId) => `${name} is on ${inWords(voice)}. That was you.`,
  /* The end of a turn. */
  fromKnocks: "From the knocks alone.",
  fromNotes: "Once it had notes.",
  fromTwin: (title: string) => `Same knocks as ${title}. That counts.`,
  was: (title: string) => `It was\n${title}.`,
  /** `stand`: the woodpecker did the knocking. */
  performed: (knocks: number, notes: number, stand: boolean) => (knocks ? (stand ? "They heard the woodpecker." : `${knocks} heard you in the knocks.`) : notes ? "It needed the notes." : "They'll never know what they missed."),
  /* The last round. */
  last: "Your phone plays by itself now. Hold it up. You only guess.",
  /** Reloaded and not touched since: phones only make noise for somebody who has touched them. */
  wake: "Tap once so your phone can play.",
  partPhone: "Your phone plays part of this.",
  /** The quiet button once more, where there is little room. */
  quietShort: "Silent?",
  partTv: "The TV has your part.",
  partNone: "The others have this one.",
  watching: "Eyes on the TV",
} as const;
