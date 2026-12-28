/**
 * What the phones say. Every sentence has to be true whoever did what: with
 * one, with everybody, with ties, with nobody (tests/games/pie.test.ts tries
 * them all). Nobody is "he" or "she", because we only know a name.
 */

import type { PlayerId, Results, Seat } from "@/hub/contract";
import { names } from "@/party/rules";
import { flightsFrom, isLast, ROUNDS, stillLands, type Act, type Kind, type Landing } from "./engine";
import type { Can, Seen, Show, View } from "./rules";

type NameOf = (id: PlayerId) => string;

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen"];
const count = (n: number): string => COUNT[n] ?? String(n);
/** "once", "twice", "3 times". */
export const often = (n: number): string => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const list = (ids: readonly PlayerId[], name: NameOf): string => {
  const all = ids.map(name);
  return all.length < 2 ? (all[0] ?? "Nobody") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
};
/** Two are called by their names. More than that is a number, or it would never fit. */
const crowd = (ids: readonly PlayerId[], name: NameOf): string => (ids.length <= 2 ? list(ids, name) : `${count(ids.length)} people`);

/* ------------------------------------------------------------------ */
/* While everybody chooses                                              */
/* ------------------------------------------------------------------ */

export const roundLine = (round: number): string => (isLast(round) ? "Last round. Double." : `Round ${round} of ${ROUNDS}`);
export const HOLD = "Hold to look up";
/** On the same button, for a thumb that only tapped it. */
export const KEEP = "Keep your thumb on it";
export const ALL_IN = "Everybody's in.";
/** From the lock to the end of the show, also for whoever taps then. */
export const HANDS_OFF = "Hands off. Nobody move.";

/** Instead of the next one, for whoever comes back to their phone. Everybody can see the empty stool. */
export const WELCOME = "You were away. Pick anything and you're back.";

/** On my open screen: all I am ever told about my own head. */
export function comingLine(coming: number | null, round: number): string {
  if (coming === null) return "Lights out. There may be a pie coming. This phone won't say.";
  if (coming === 0) return round === 1 ? "Nothing is in the air yet." : "Nothing is in the air for you.";
  return coming === 1 ? "1 pie is in the air for you." : `${coming} pies are in the air for you.`;
}

/** Under the SNACK button. */
export const snackNote = (points: number): string => `${points} points`;

/** Under the DUCK button. `points` is what a good duck pays this round. */
export const duckNote = (can: Pick<Can, "duck">, points: number): string => (can.duck ? `${points} if a pie lands` : "Your knees need a round off");

/**
 * Under the THROW button. It is the same on every phone, whatever is in the
 * air: a button that said "you have nothing left to throw" would tell whoever
 * reads along that a cream pie lands right now. Which of my pies is still up
 * there is told by the pies themselves, once THROW is open.
 */
export function throwNote({ at }: Pick<Can, "at">, round: number): string {
  if (isLast(round)) return "Too late to throw";
  if (!at.length) return "Nobody to throw at";
  return stillLands("frozen", round) ? "Cream or frozen" : "Cream only";
}

/** Under the THROW button once I have. Never which, never at whom. */
export const THROWN = "Thrown";

/** Over the pies, once THROW is open, and over the faces when one is in the hand. */
export const throwAsk = (can: Pick<Can, "pies">, chosen: Kind | null): string => (chosen ? "At whom?" : Object.values(can.pies).includes("yes") ? "Which pie?" : "Nothing in your hands.");

/** Under each pie, once THROW is open. */
export function pieNote(kind: Kind, state: Can["pies"][Kind], round: number): string {
  if (state === "up") return "Still up there";
  if (state === "late") return "Wouldn't land in time";
  const flights = flightsFrom(kind, round).map(String);
  if (flights[0] === "1") return "Lands next round";
  return `Lands in ${flights.length > 1 ? `${flights.slice(0, -1).join(", ")} or ${flights[flights.length - 1]}` : flights[0]} rounds`;
}

/** On a pie over somebody's head. */
export const leftLabel = (left: number): string => (left === 0 ? "NOW" : String(left));

/** While a thumb is down: who is about to get it. `knees` can't do anything about it, and that is the best thing there is to see up there. */
export function lookLine(look: Readonly<Record<PlayerId, readonly Seen[]>>, knees: readonly PlayerId[], name: NameOf): string {
  const now = Object.keys(look).filter((id) => look[id].some((p) => p.left === 0));
  if (now.length === 1 && knees.includes(now[0])) return `${name(now[0])}. This round. Can't even duck. Act natural.`;
  if (now.length) return `${now.length <= 2 ? list(now, name) : `${count(now.length)} of them`}. This round. Act natural.`;
  return Object.values(look).some((pies) => pies.length) ? "Nothing lands on them this round." : "Nothing is over anybody else.";
}

/** While a thumb is down, and nowhere else: what I have thrown this round. */
export const thrownLook = (act: Act | null, name: NameOf): string | null => (act?.type === "throw" ? `You threw a ${act.pie} pie at ${name(act.at)}.` : null);

/** Why not, for whoever tried. Null if it is fine. */
export function whyNot(act: Act, me: PlayerId, can: Can, round: number): string | null {
  if (act.type === "snack") return null;
  if (act.type === "duck") return can.duck ? null : "You ducked last round. Your knees say no.";
  if (act.at === me) return "Not at yourself. That's called a snack.";
  if (can.pies[act.pie] === "late") return isLast(round) ? "Too late to throw. Nothing lands after this." : "Too late for a frozen one. It wouldn't land in time.";
  if (can.pies[act.pie] === "up") return `Your ${act.pie} pie is still up there.`;
  return can.at.includes(act.at) ? null : "Nobody's on that stool.";
}

/* ------------------------------------------------------------------ */
/* When it lands                                                        */
/* ------------------------------------------------------------------ */

const CREAM = [
  (by: string, at: string) => `${at} is wearing ${by}'s cream pie.`,
  (by: string, at: string) => `${by} got ${at}. Cream, all over.`,
  (by: string, at: string) => `A cream pie for ${at}, from ${by}. No card.`,
];
const FROZEN = [
  (by: string, at: string) => `${by}'s frozen pie found ${at}.`,
  (by: string, at: string) => `A frozen pie for ${at}, from ${by}. It took its time.`,
  (by: string, at: string) => `${at} has met ${by}'s frozen pie.`,
];

function hitLine(l: Landing, round: number, name: NameOf): string {
  const at = name(l.at);
  const by = [...new Set(l.pies.map((p) => p.by))];
  if (l.before === "nothing") return `${at} ducked one round too early.`;
  if (l.pies.length > 2) return `${count(l.pies.length)} pies got ${at} at the same time.`;
  if (l.pies.length === 2) return by.length > 1 ? `${list(by, name)} got ${at} at the same time.` : `Both of ${name(by[0])}'s pies found ${at} at once.`;
  if (l.before === "pie") return `${at} ducked the last one. This was the next one.`;
  if (l.flinches >= 2) return `${at} has ducked at nothing ${often(l.flinches)}. This was not nothing.`;
  const lines = l.pies[0].kind === "cream" ? CREAM : FROZEN;
  return lines[round % lines.length](name(by[0]), at);
}

function missLine(l: Landing, name: NameOf): string {
  const by = [...new Set(l.pies.map((p) => p.by))];
  if (l.pies.length > 1) return `${name(l.at)} ducked ${count(l.pies.length).toLowerCase()} pies at once.`;
  return l.pies[0].kind === "cream" ? `${name(l.at)} ducked. ${name(by[0])}'s pie got the wall.` : `${name(l.at)} ducked. ${name(by[0])}'s frozen pie dented the wall.`;
}

function flinchLine(flinched: Show["flinched"], everybody: number, name: NameOf): string {
  if (flinched.length === 1) return `${name(flinched[0].id)} ducked. Nothing came.${flinched[0].times > 1 ? ` That's ${often(flinched[0].times)} now.` : ""}`;
  return `${flinched.length === everybody ? "Everybody" : crowd(flinched.map((f) => f.id), name)} ducked. Nothing came.`;
}

function quietLine({ did }: Pick<Show, "did">, round: number, name: NameOf): string {
  const ids = Object.keys(did);
  const threw = ids.filter((id) => did[id] === "throw");
  const ate = ids.filter((id) => did[id] === "snack");
  if (threw.length === 1 && ids.length === 2) return `${name(threw[0])} threw a pie. It can only be for one person.`;
  if (threw.length === 2 && ids.length === 2) return "Two pies went up. One each way.";
  if (threw.length) return `${threw.length === 1 ? `${name(threw[0])} threw a pie` : `${count(threw.length)} pies went up`}. ${round % 2 ? "Somebody should worry." : "Nobody make a face."}`;
  if (ate.length === ids.length) return round % 2 ? "Everybody had a snack. How civilized." : "Everybody had a snack. Nobody had an incident.";
  return ate.length ? "A quiet round. The snacks are good." : "Nobody did a thing. The pies are getting warm.";
}

/** The line under the show, and a smaller one for the second best thing that happened. */
export function showLines(show: Show, round: number, name: NameOf): { main: string; aside: string | null } {
  const everybody = Object.keys(show.did).length;
  const hits = show.landings.filter((l) => l.how === "hit");
  const misses = show.landings.filter((l) => l.how === "ducked");
  const stools = show.landings.filter((l) => l.how === "stool");
  const flinch = show.flinched.length ? flinchLine(show.flinched, everybody, name) : null;
  const dodged = misses.length ? `${crowd(misses.map((l) => l.at), name)} ducked just in time.` : null;
  const early = hits.filter((l) => l.before === "nothing");
  if (hits.length > 1) {
    const main = hits.length === everybody ? "Everybody got pied at once." : `${crowd(hits.map((l) => l.at), name)} got pied at once.`;
    return { main, aside: early.length ? `${crowd(early.map((l) => l.at), name)} ducked one round too early.` : (flinch ?? dodged) };
  }
  if (hits.length) return { main: hitLine(hits[0], round, name), aside: flinch ?? dodged };
  if (misses.length) {
    const all = misses.length === everybody;
    return { main: misses.length === 1 ? missLine(misses[0], name) : all ? "Everybody ducked in time. The wall didn't." : dodged!, aside: flinch };
  }
  if (stools.length) return { main: `Nobody home. The stool took ${stools.length === 1 && stools[0].pies.length === 1 ? "it" : "them"}.`, aside: flinch };
  return { main: flinch ?? quietLine(show, round, name), aside: null };
}

/* ------------------------------------------------------------------ */
/* The end                                                              */
/* ------------------------------------------------------------------ */

/** "Ana wins with 28. Tom ducked at nothing 4 times." The hub's own ending says it, and tonight's history keeps it. */
export function headline(end: Results, flinches: Readonly<View["flinches"]>, seats: readonly Pick<Seat, "id" | "name">[]): string {
  const most = Math.max(0, ...Object.values(flinches));
  const who = seats.filter((s) => flinches[s.id] === most);
  if (end.together || most < 2 || who.length !== 1) return end.headline;
  const won = end.places.filter((p) => p.place === 1);
  if (won.length === 1 && won[0].id === who[0].id) return `${end.headline}, after ducking at nothing ${often(most)}`;
  return `${end.headline}. ${names([who[0].id], seats)} ducked at nothing ${often(most)}.`;
}
