import { clipName } from "@/audio/clip";
import type { Content } from "../types";
import { BODY, WORDS } from "./challenges";
import { DARES } from "./dares";
import { QUESTIONS } from "./questions";
import { SITUATIONS } from "./situations";

/** A card is known by its words, so rewording one makes it new again. */
const id = (kind: string, text: string) => `${kind}:${clipName(text)}`;

type RawChallenge = (typeof WORDS)[number];
const challenge = (deck: "words" | "body") => (c: RawChallenge) => ({
  id: id(deck, c.text),
  text: c.text,
  deck,
  seconds: c.seconds ?? 20,
  ...(c.n === undefined ? {} : { target: c.n }),
});

export const CONTENT: Content = {
  questions: QUESTIONS.map(([text, nosy]) => ({ id: id("q", text), text, nosy })),
  dares: DARES.map((d) => ({ id: id("dare", d.text), ...d })),
  situations: SITUATIONS.map((text) => ({ id: id("as", text), text })),
  challenges: [...WORDS.map(challenge("words")), ...BODY.map(challenge("body"))],
};
