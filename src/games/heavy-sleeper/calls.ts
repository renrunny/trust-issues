/**
 * Everything a caller can be asked to do instead of counting to three, and
 * the order in which it comes. Server only: the calls to come are a secret.
 * At most eight words each: they are read from the couch, in two seconds.
 *
 * What makes a good one: it leaves open exactly WHEN to lift, anybody can do
 * it sitting down with a phone in one hand, and the second try is funnier than
 * the first. The caller always keeps their eyes, because their own button
 * tells them when to start.
 */

import type { Rng } from "@/game/rng";
import { shuffle } from "@/game/rng";
import type { Kind, Twist } from "./engine";

/** The kinds somebody calls, except for the count at the start. */
export type Called = Exclude<Kind, "count" | "silent">;
export interface Call {
  id: string;
  say: string;
}

/** The very first heave of the evening: no rule, and no discussion. */
export const COUNT: Call = { id: "count", say: "One, two, three." };

/**
 * And the first heave of every later game: by now they have agreed on
 * something, so that is what changes. The verdicts for these are in words.ts.
 */
export const TWISTS: Readonly<Record<Twist, Call>> = {
  after: { id: "after", say: "Same count. This time lift AFTER three." },
  two: { id: "two", say: "Same count. This time lift on TWO." },
  four: { id: "four", say: "Count to three. Lift on the missing four." },
};

export const CALLS: Readonly<Record<Called, readonly Call[]>> = {
  /** One thing after another. Which of them is three? */
  list: [
    { id: "cheeses", say: "Cheeses instead of numbers." },
    { id: "pies", say: "Pies instead of numbers." },
    { id: "dogs", say: "Dog names instead of numbers." },
    { id: "movies", say: "Movie titles instead of numbers." },
    { id: "animals", say: "Animal noises instead of numbers." },
    { id: "relatives", say: "Relatives instead of numbers. First names only." },
    { id: "drawer", say: "Things from the junk drawer." },
    { id: "fridge", say: "Whatever is in the fridge right now." },
    { id: "excuses", say: "Excuses for being late." },
    { id: "microwave", say: "Things that don't belong in a microwave." },
    { id: "vegetables", say: "Vegetables, from best to worst." },
    { id: "colors", say: "Colors, getting darker." },
    { id: "days", say: "Days of the week, any order." },
    { id: "sevens", say: "Count by sevens." },
    { id: "down", say: "Count down from five." },
    { id: "backward", say: "The alphabet, backward, from F." },
    { id: "no-four", say: "Count to four. Don't say four." },
    { id: "odd", say: "Count to five. Skip the even ones." },
  ],
  /** One single thing, and that was it. */
  once: [
    { id: "word", say: "One word. Any word." },
    { id: "butter", say: "Say butter. Nothing else." },
    { id: "long-word", say: "One very long word." },
    { id: "own-name", say: "Say your own name, once." },
    { id: "question", say: "Ask one short question." },
    { id: "good-night", say: "Say good night to the bear." },
    { id: "sneeze", say: "One sneeze. Make it a good one." },
    { id: "cough", say: "One polite cough." },
    { id: "sigh", say: "One very long sigh." },
    { id: "yawn", say: "One big yawn." },
    { id: "slap", say: "Slap your knee once. No warning." },
    { id: "knock", say: "Knock on something, once." },
    { id: "whistle", say: "Whistle once. Trying counts." },
    { id: "goose", say: "Be a goose, once." },
    { id: "soda", say: "Pretend to open a can of soda." },
    { id: "microwave-done", say: "Be a microwave that just finished." },
  ],
  /** The good old count, but not in that voice. */
  voice: [
    { id: "whisper", say: "Count to three in a whisper." },
    { id: "opera", say: "Count to three as an opera." },
    { id: "lullaby", say: "Count to three as a lullaby." },
    { id: "robot", say: "Count to three like a robot." },
    { id: "cow", say: "Count to three as a cow." },
    { id: "ghost", say: "Count to three like a ghost story." },
    { id: "sports", say: "Count to three like a sports announcer." },
    { id: "pilot", say: "Count like a pilot on the intercom." },
    { id: "parent", say: "Count like a parent losing patience." },
    { id: "bad-news", say: "Count to three like it's bad news." },
    { id: "bad-line", say: "Count like a bad phone connection." },
    { id: "lips", say: "Count to three without moving your lips." },
    { id: "hum", say: "Hum to three. Mouth closed." },
    { id: "slower", say: "Count to three, slower and slower." },
    { id: "long-two", say: "Count to three with a very long two." },
    { id: "change", say: "Count to three. Change your mind once." },
  ],
  /** No sound at all. Everybody has to look. */
  body: [
    { id: "eyebrows", say: "Eyebrows only. No sound." },
    { id: "shoulders", say: "Shoulders only. No sound." },
    { id: "nose", say: "Nose only. No sound." },
    { id: "elbow", say: "One elbow. No sound." },
    { id: "nod", say: "Nod. That's all they get." },
    { id: "breath", say: "Breathe in. That's the signal." },
    { id: "wink", say: "One wink. Somebody has to see it." },
    { id: "blink", say: "Blink three times. No sound." },
    { id: "smile", say: "Stay serious. Then smile." },
    { id: "statue", say: "Be a statue. Then don't be." },
    { id: "up-down", say: "Look up. Look down. That's it." },
    { id: "fingers", say: "Count on your fingers. No sound." },
    { id: "mouth", say: "Mouth the word three. No sound." },
    { id: "conductor", say: "Conduct them like an orchestra. No sound." },
  ],
  /** Something for everybody to do first, so that nobody can see what is going on. */
  blind: [
    { id: "turn", say: "Everybody turns around. Count to three." },
    { id: "behind", say: "Everybody else: phone behind your back. Count." },
    { id: "on-head", say: "Everybody else: phone on your head. Count." },
    { id: "wrong-thumb", say: "Everybody uses the wrong thumb. Count." },
    { id: "ceiling", say: "Everybody else looks at the ceiling. Compliment somebody." },
    { id: "floor", say: "Everybody else looks at the floor. Cluck once." },
    { id: "eyes-stomp", say: "Everybody else closes their eyes. Stomp once." },
    { id: "eyes-knock", say: "Everybody else closes their eyes. Knock three times." },
    { id: "eyes-sniff", say: "Everybody else closes their eyes. Sniff three times." },
    { id: "eyes-snore", say: "Everybody else closes their eyes. Snore once." },
    { id: "backs-whisper", say: "Everybody turns around. The caller whispers one name." },
    { id: "backs-stomp", say: "Everybody turns around. The caller stomps three times." },
  ],
};

const KINDS = Object.keys(CALLS) as Called[];
const FIRST_TIME: readonly Kind[] = ["count", "list", "once", "silent", "voice", "body", "blind", "silent"];

/**
 * The kind of every stretch. The count and the two silent ones have their
 * places; from the second game of the evening on, nobody knows where the
 * eyebrows are. Closing your eyes never comes in the first half.
 */
export function kindsFor(rng: Rng, encore: boolean): Kind[] {
  if (!encore) return [...FIRST_TIME];
  const [a, b, ...rest] = shuffle(KINDS.filter((k) => k !== "blind"), rng);
  const [c, d, e] = shuffle([...rest, "blind" as const], rng);
  return ["count", a, b, "silent", c, d, e, "silent"];
}

export function callOf(kind: Kind, id: string): Call {
  if (kind === "count") return TWISTS[id as Twist] ?? COUNT;
  return (kind === "silent" ? undefined : CALLS[kind].find((c) => c.id === id)) ?? COUNT;
}

/** The change of rule for the first heave of a later game: the one they haven't met for longest. */
export function drawTwist(rng: Rng, seen: Readonly<Record<string, number>>): Twist {
  return shuffle(Object.keys(TWISTS) as Twist[], rng).sort((a, b) => (seen[a] ?? 0) - (seen[b] ?? 0))[0];
}

/** For every kind the first one, and one more for each time he can wake up. Longest unseen first. */
export function drawCalls(rng: Rng, seen: Readonly<Record<string, number>>, each: number): Record<Called, string[]> {
  const deck = {} as Record<Called, string[]>;
  for (const kind of KINDS) {
    deck[kind] = shuffle(CALLS[kind], rng)
      .sort((a, b) => (seen[a.id] ?? 0) - (seen[b.id] ?? 0))
      .slice(0, each)
      .map((c) => c.id);
  }
  return deck;
}
