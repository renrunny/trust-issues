/**
 * Something to say, for people on the couch who can't think of anything: a
 * question and a compliment, side by side. Which of the two is up to them. If
 * the phones ever told people what to say when, the talker could read the bets
 * off the compliments. Fits any subject. Safe on every screen.
 */

export const QUESTIONS: readonly string[] = [
  "And then what?",
  "Who taught you that?",
  "What about when it rains?",
  "Can you give us an example?",
  "How did you first find out?",
  "What would you tell a beginner?",
  "Is it different on weekends?",
  "What is the worst that can happen?",
  "Has it always been like this?",
  "What did your family say?",
  "Could a dog do it?",
  "How do they do it in Canada?",
  "Where does that leave the rest of us?",
  "What would you do differently next time?",
  "And where do spoons come in?",
  "Did you ever try it the other way?",
  "What happens if you do nothing?",
  "Could you take us back to the beginning?",
  "What about at night?",
  "What does it smell like?",
  "Who is against it?",
  "Why is nobody talking about this?",
  "Do you have a favorite?",
  "What did you mean by that last part?",
  "Is there a version for children?",
  "What was the turning point?",
  "And in winter?",
  "Where would you even keep it?",
  "How does that make you feel?",
  "What is the part people forget?",
  "What do the professionals do?",
  "Is that true everywhere?",
  "What happened to the old way?",
  "Would you do it again?",
  "How can you tell?",
  "Is there a movie about this?",
];

export const COMPLIMENTS: readonly string[] = [
  "Beautifully put. That says it all.",
  "I have nothing to add.",
  "What an ending.",
  "I have never heard it said so well.",
  "And on that note, bravo.",
  "Perfect. Just perfect.",
  "Somebody write that down.",
  "You have covered everything.",
  "Let the record show that was perfect.",
  "I could not improve on that.",
  "Clear, wise and complete.",
  "That last sentence was the one.",
  "I am fully convinced.",
  "They should put that on a plaque.",
  "You have a gift for endings.",
  "Wow. Just wow.",
  "That answers every question I had.",
  "I got goosebumps at the end there.",
  "What a way to wrap it up.",
  "I would not change one word.",
  "There it is. The whole truth.",
  "You make it sound so simple.",
  "I will think about that all week.",
  "That was worth coming for.",
  "Nobody could top that.",
  "I came for answers and I got them all.",
  "You said what we were all thinking.",
  "That deserves applause.",
  "The perfect last line.",
  "I feel like I was there.",
];

/** These only make sense once somebody has said a few things. */
const LATE: readonly string[] = ["What did you mean by that last part?", "What was the turning point?", "Could you take us back to the beginning?", "Would you do it again?"];
export const LATE_FROM = 15;

/**
 * The `n`th thing to say on one phone, from 0. `seed` is any number that
 * belongs to this phone and this turn, `t` is how long the talker has been
 * talking. Ask once for every tap on "Another" and keep the answer: the words
 * on the card must not change by themselves.
 */
export function cue(kind: "ask" | "praise", seed: number, n: number, t: number): string {
  const lines = kind === "ask" ? QUESTIONS : COMPLIMENTS;
  // Steps of 7 through 36 or 30 lines: no phone repeats itself within a talk.
  const at = (i: number) => lines[(Math.abs(Math.floor(seed)) + n * 7 + i) % lines.length];
  return t < LATE_FROM && LATE.includes(at(0)) ? at(1) : at(0);
}
