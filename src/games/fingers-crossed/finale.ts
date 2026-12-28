/** The end of the night: standings, and Miss Direction reading everybody's palm. */

import { seededRng, shuffle } from "@/game/rng";
import { activePlayers } from "./stage";
import type { Beat, GameState, Palm, Place, Player, PlayerId } from "./types";

export function standings(s: GameState): Place[] {
  // Level on points: whoever kept more promises is ahead.
  const key = (p: Player) => p.score * 1000 + p.stats.kept - p.stats.broken;
  const sorted = activePlayers(s).sort((a, b) => key(b) - key(a) || s.players.indexOf(a) - s.players.indexOf(b));
  const rows: Place[] = [];
  sorted.forEach((p, i) => {
    const level = i > 0 && key(sorted[i - 1]) === key(p);
    rows.push({ id: p.id, score: p.score, place: level ? rows[i - 1].place : i + 1 });
  });
  return rows;
}

/** Rank by score alone, for the running scoreboard. */
export function ranks(s: GameState): Record<PlayerId, number> {
  const players = activePlayers(s);
  return Object.fromEntries(players.map((p) => [p.id, 1 + players.filter((q) => q.score > p.score).length]));
}

const n = (count: number, one: string, many = `${one}s`) => `${count === 1 ? "one" : count === 2 ? "two" : count === 3 ? "three" : count} ${count === 1 ? one : many}`;

function heart(s: GameState, p: Player): string {
  const made = s.vows.filter((v) => v.from === p.id && v.kept !== null);
  const kept = made.filter((v) => v.kept).length;
  if (!made.length) return "Never promised anybody anything. Very wise. Slightly chilling.";
  if (kept === made.length) return made.length === 1 ? "Made one promise and kept it." : `Made ${n(made.length, "promise")} and kept every single one.`;
  const victims = new Map<PlayerId, number>();
  for (const v of made) if (!v.kept) victims.set(v.to, (victims.get(v.to) ?? 0) + 1);
  const [victim] = [...victims].sort((a, b) => b[1] - a[1])[0];
  const name = s.players.find((x) => x.id === victim)?.name ?? "somebody";
  if (kept === 0) return made.length === 1 ? `Made one promise, to ${name}, and broke it.` : `Made ${n(made.length, "promise")}. Kept none of them. Ask ${name}.`;
  return `Kept ${n(kept, "promise")} out of ${made.length}. Ask ${name} about the rest.`;
}

function head(p: Player): string {
  const { heard, believed, fooled } = p.stats;
  if (heard === 0) return fooled ? `Fooled ${n(fooled, "person", "people")} face to face.` : "Was told nothing but the truth. Believed about half of it.";
  if (believed === 0) return `Heard ${n(heard, "lie")} and believed none of them.`;
  if (believed === heard) return heard === 1 ? "Heard one lie. Believed it completely." : `Heard ${n(heard, "lie")}. Believed every word.`;
  return `Believed ${n(believed, "lie")} out of ${heard}.`;
}

function life(p: Player): string {
  if (!p.lowest) return "Has no price. Or didn't dare to say it.";
  if (p.lowest.price === 0) return "Would do it for nothing. Did not even ask.";
  return `Can be bought for ${p.lowest.price} points.`;
}

interface Title {
  title: string;
  score: (p: Player) => number;
}

const TITLES: Title[] = [
  { title: "Butter Wouldn't Melt", score: (p) => p.stats.fooled * 2 },
  { title: "Your Word Is Your Bond", score: (p) => (p.stats.broken ? 0 : p.stats.kept * 2) },
  { title: "Serial Promiser", score: (p) => p.stats.broken * 2.5 },
  { title: "Most Often Let Down", score: (p) => p.stats.jilted * 2 },
  { title: "Would Buy a Bridge", score: (p) => p.stats.believed * 2 },
  { title: "Human Lie Detector", score: (p) => p.stats.read * 1.6 },
  { title: "Will Do Anything", score: (p) => p.stats.dares * 3 },
  { title: "Thumb of Doom", score: (p) => p.stats.presses * 3 },
  { title: "Uncanny", score: (p) => p.stats.nailed * 1.5 },
  { title: "Knows You Too Well", score: (p) => p.stats.impressions * 1.2 },
  { title: "Takes a Beautiful Fall", score: (p) => p.stats.gotAway * 4 },
  { title: "Honestly That Bad", score: (p) => p.stats.framed * 2 },
  { title: "The Dealmaker", score: (p) => p.stats.deals * 4 },
  { title: "Never Forgets", score: (p) => (p.stats.revenge > 0 ? 4 + p.stats.revenge / 200 : 0) },
  { title: "Read the Terms, Said No", score: (p) => p.stats.backedOut * 3 },
];
const SPARE = ["Suspiciously Normal", "Said Very Little", "Up to Something", "Clean Hands, Allegedly", "Not Telling"];

/** One title each, given to whoever deserves it most. */
export function titles(s: GameState): Record<PlayerId, string> {
  const rng = seededRng(s.salt);
  const players = activePlayers(s);
  // Shuffled first, so that near ties don't give the same titles every night.
  const claims = shuffle(TITLES, rng)
    .flatMap((t) => players.map((p) => ({ title: t.title, id: p.id, score: t.score(p) })))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
  const out: Record<PlayerId, string> = {};
  const used = new Set<string>();
  for (const c of claims) {
    if (out[c.id] || used.has(c.title)) continue;
    out[c.id] = c.title;
    used.add(c.title);
  }
  const spare = shuffle(SPARE, rng);
  for (const p of players) out[p.id] ??= spare.pop() ?? "Present";
  return out;
}

const FORTUNES: { when: (p: Player) => boolean; lines: string[] }[] = [
  { when: (p) => p.stats.broken >= 2, lines: ["You will be asked to pinky swear. You will be asked to use both hands.", "Someone will soon want that in writing."] },
  { when: (p) => p.stats.believed >= 2, lines: ["A stranger will offer you a very good deal on a boat. Walk away.", "You will win a prize you never entered for. Do not click it."] },
  { when: (p) => p.stats.fooled >= 2, lines: ["You have a very honest face. Please use it responsibly.", "One day you will tell the truth, and nobody will be able to tell."] },
  { when: (p) => p.stats.dares >= 1, lines: ["There will be video. There is always video.", "Your dignity will return within three to five working days."] },
  { when: (p) => p.stats.revenge > 0, lines: ["You will remember tonight in detail. So will they.", "Somebody owes you an apology, and you have already spent it."] },
  { when: (p) => p.stats.kept >= 2 && p.stats.broken === 0, lines: ["You will be trusted with somebody's house keys. And their plants. And their cat.", "Good things come to those who keep their word. Slowly. By post."] },
];
const ANY_FORTUNE = [
  "You will leave the room, forget why, and return with a snack.",
  "A small lie about traffic lies ahead of you.",
  "You will say you're five minutes away. You will be putting on a shoe.",
  "Someone in this room is about to blame you for the dishes.",
  "You will be thanked for something you did not do. Say nothing.",
  "Tomorrow you will win an argument in the shower.",
  "An old friend will call. You will watch it ring.",
  "You will read the terms and conditions. Just kidding.",
];

export function palms(s: GameState): Palm[] {
  const rng = seededRng(s.salt + 7919);
  const title = titles(s);
  const spare = shuffle(ANY_FORTUNE, rng);
  const told = new Set<string>();
  return standings(s).map((row) => {
    const p = s.players.find((x) => x.id === row.id)!;
    const fitting = shuffle(FORTUNES.filter((f) => f.when(p)).flatMap((f) => f.lines), rng).find((line) => !told.has(line));
    const fortune = fitting ?? spare.pop() ?? ANY_FORTUNE[0];
    told.add(fortune);
    return { ...row, title: title[p.id], heart: heart(s, p), head: head(p), life: life(p), fortune };
  });
}

/** Palms from last place up. The winner's comes with the winner. */
export function finaleBeats(s: GameState): Beat[] {
  const all = palms(s);
  const rows = standings(s);
  return [...all.filter((p) => p.place > 1).reverse().map((palm): Beat => ({ t: "palm", palm })), { t: "winner", rows, palms: all }];
}
