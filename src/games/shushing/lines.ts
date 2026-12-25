/** Finds the words for a line, and puts the names in. */

import { ASIDES } from "./content/asides";
import { EXCHANGES } from "./content/exchanges";
import { SCENES } from "./content/scenes";
import { SOLOS } from "./content/solos";

/** One sentence by itself, a remark that fits after anything, a question and its answer, or four in a row. */
export type Kind = "solo" | "aside" | "pair" | "scene";

const BOOKS: Record<Kind, Readonly<Record<string, string | readonly string[]>>> = { solo: SOLOS, aside: ASIDES, pair: EXCHANGES, scene: SCENES };

/** "pair:foot" is a piece, "pair:foot:1" the second line in it. */
export const piecesOf = (kind: Kind): string[] => Object.keys(BOOKS[kind]).map((id) => `${kind}:${id}`);

export function wording(piece: string): readonly string[] {
  const [kind, id] = piece.split(":");
  const found = BOOKS[kind as Kind]?.[id];
  return typeof found === "string" ? [found] : (found ?? []);
}

/** The words of one line, as written: {name} and {thing} still in it. */
export const template = (key: string): string => wording(key.split(":").slice(0, 2).join(":"))[Number(key.split(":")[2] ?? 0)] ?? "";

/** Whether a piece talks about somebody else at the table. */
export const mentions = (piece: string): boolean => wording(piece).some((w) => /\{(name|thing)\}/.test(w));

/** What each of the thirty-two characters is called in a sentence. Same order as the cast. */
export const THINGS = [
  "pickle",
  "ghost",
  "toast",
  "cactus",
  "teapot",
  "moon",
  "egg",
  "cloud",
  "avocado",
  "traffic cone",
  "sock",
  "mushroom",
  "candle",
  "pigeon",
  "donut",
  "cheese",
  "herring",
  "cat",
  "coffee mug",
  "squid",
  "shark",
  "duck",
  "cobra",
  "apple",
  "banana",
  "onion",
  "potato",
  "alarm clock",
  "fortune cookie",
  "popsicle",
  "dice",
  "book",
] as const;

/** Puts somebody into a line. */
export function fill(text: string, who: { name: string; avatar: number } | null): string {
  const thing = who ? THINGS[((who.avatar % THINGS.length) + THINGS.length) % THINGS.length] : "pickle";
  return text.replaceAll("{name}", who?.name ?? "somebody").replaceAll("{thing}", thing);
}
