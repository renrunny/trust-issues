/** Every sentence of the game that depends on what happened. Pure, so that the tests can read them all. */

import type { PlayerId } from "@/hub/contract";
import { related, twistOf, type BlobId, type Twist } from "./blobs";
import { FIRST, MATCH, NEARLY, PART, type Named } from "./engine";
import type { FinalDone, Reveal, View } from "./rules";

export type NameOf = (id: PlayerId) => string;

/** When the lamps go on: what this is about, and a little later who begins. From round 2 only who begins. */
export function dealLine(view: Pick<View, "round" | "opener">, later: boolean, nameOf: NameOf): string {
  const starts = view.opener ? `${nameOf(view.opener)} starts.` : null;
  if (view.round > 1) return [`Round ${view.round}.`, starts].filter(Boolean).join(" ");
  return later && starts ? starts : "One of your six is on everybody's phone. Describe, don't show.";
}

/**
 * During the hunt the TV keeps quiet, because people have to hear each other. `here` is everybody at the table, asleep or
 * not, and `dark` the names of those who haven't tapped and whose phone is asleep: only the others can wake it.
 */
export function huntLine(view: Pick<View, "round" | "settling" | "in">, here: readonly PlayerId[], dark: readonly string[] = []): string | null {
  if (view.settling && dark.length) return `${dark.length === 1 ? `${dark[0]}'s phone is` : `${dark.length} phones are`} asleep. Last chance to change.`;
  if (view.settling) return `${here.every((id) => view.in.includes(id)) ? "Everybody is in. " : ""}All sure? Last chance to change.`;
  return view.round <= 2 ? "Tap the one that's on every phone." : null;
}

/** What it was, once the TV has shown it. */
export function verdictLine(r: Pick<Reveal, "all" | "right" | "odd" | "known">, here: readonly PlayerId[], nameOf: NameOf): string {
  if (r.all) {
    if (r.known) return `You've met this one. ${r.known}.`;
    if (!here.every((id) => r.right.includes(id))) return "That's the one.";
    return `That's the one. ${here.length === 2 ? "Both" : "All"} of you.`;
  }
  if (!r.right.length) return "Nobody had it. It was there the whole time.";
  if (r.odd && r.right.includes(r.odd)) return `${nameOf(r.odd)} had it. Nobody listened to ${nameOf(r.odd)}.`;
  if (r.right.length === 1) return `Only ${nameOf(r.right[0])} had it.`;
  return "It was this one.";
}

/** On how many phones the wrong one was. */
export const onPhones = (on: number): string => `on ${on} ${on === 1 ? "phone" : "phones"}`;

/** What was wrong with the wrong one, if it is the one with the twist, and if it is the one without. */
const UNLIKE: Record<Twist, readonly [string, string]> = {
  hat: ["with a hat", "no hat"],
  mirror: ["mirrored", "mirrored"],
  asleep: ["asleep", "awake"],
  leg: ["extra leg", "a leg short"],
  upside: ["upside down", "right side up"],
  mustache: ["mustache", "no mustache"],
  spots: ["with spots", "no spots"],
};

/**
 * Somebody took a lookalike for the real one, and from the couch the two are
 * the same duck. This is what is different about theirs. Null if it is another
 * creature altogether, because everybody can see that.
 */
export function unlike(wrong: BlobId, answer: BlobId): string | null {
  if (wrong === answer || !related(wrong, answer)) return null;
  const own = twistOf(wrong);
  return own ? UNLIKE[own][0] : UNLIKE[twistOf(answer)!][1];
}

/** Why it isn't the quickest one who names it. Null if it is, or if there is another reason than turns. */
export function turnLine(r: Pick<Reveal, "right">, namer: PlayerId, cast: readonly Named[], here: readonly PlayerId[], nameOf: NameOf): string | null {
  const [first] = r.right;
  if (!first || first === namer || !here.includes(first) || !cast.some((c) => c.turn === first)) return null;
  return `${nameOf(first)} was first, but ${nameOf(first)} has had a turn.`;
}

/** Who thought of a name: "by Ana". */
export const byWhom = (c: Pick<Named, "by">, nameOf: NameOf): string => `by ${c.by ? nameOf(c.by) : "the museum"}`;

/** How often somebody shouted it in the final, or null if nobody did. */
export function shouted(blob: BlobId, done: readonly FinalDone[]): string | null {
  const n = done.filter((d) => d.found && d.blob === blob).length;
  return n === 0 ? null : n === 1 ? "shouted once" : n === 2 ? "shouted twice" : `shouted ${n} times`;
}

/** The one line of the final. `tone` is coral when somebody in particular has to do something. */
export function finalLine(view: Pick<View, "closing" | "final">, nameOf: NameOf): { line: string; bad: boolean } | null {
  const f = view.final;
  if (!f) return null;
  if (view.closing) return { line: "Time.", bad: false };
  if (f.last) return f.last.why === "missing" ? { line: `Waiting for ${nameOf(f.last.id)}.`, bad: false } : { line: `${nameOf(f.last.id)} has something else.`, bad: true };
  if (f.clash) return { line: "Somebody has the wrong one.", bad: true };
  return f.caller ? { line: `${nameOf(f.caller)} calls. Double for ${nameOf(f.caller)}.`, bad: false } : null;
}

/** On my phone after the reveal: a title, and where my points came from. */
export function account(r: Reveal, me: PlayerId, picked: boolean): { title: string; note: string } {
  const place = r.frames.find((f) => f.id === me);
  if (!place) return { title: "You sat this one out", note: "You're in from the next round." };
  const n = r.points[me] ?? 0;
  if (!r.right.includes(me)) return picked ? { title: "It was another one", note: "You'll know it next time." } : { title: "You didn't tap one", note: "It was there the whole time." };
  const parts: string[] = [];
  let sum = 0;
  if (r.all) {
    sum = MATCH + r.left[me];
    parts.push(String(MATCH));
    if (r.left[me] > 0) parts.push(`${r.left[me]} for speed`);
    if (r.finder === me) {
      sum += FIRST;
      parts.push(`${FIRST} for ${r.known ? "being first" : "naming it"}`);
    }
  } else {
    const missed = r.frames.length - r.right.length;
    if (r.right.length < 2 || r.right.length < r.frames.length / 2) return { title: "You had it", note: "Not enough of the others did." };
    sum = missed === 1 ? NEARLY : PART;
    parts.push(`${sum}, ${missed === 1 ? "all but one" : missed === r.right.length ? "half the room" : "most of the room"} had it`);
  }
  if (sum > n) parts.push(`${sum - n} less for changing your mind`);
  return { title: r.all ? "That's the one" : "You had it", note: `${parts.join(", ")}.` };
}

export interface PhoneLines {
  title: string;
  /** Right below the title. */
  hint?: string;
  /** Below the six. */
  note?: string;
  /** Coral: my own one is the trouble. */
  bad?: boolean;
}

/** What my phone says while the six are on it. `mine` is what this phone knows before the server does. */
export function phoneLines(view: Pick<View, "phase" | "opener" | "quiet" | "closing" | "final"> & Partial<Pick<View, "settling">>, me: PlayerId, mine: { picked: boolean; stuck: boolean; hushed: boolean; /** It has not reached the server yet, so the server says nothing about it. */ sent?: boolean }, nameOf: NameOf): PhoneLines {
  const { phase, final: f } = view;
  const { picked, stuck, hushed, sent } = mine;
  if (phase === "deal") return { title: "Phones to your chest. Have a look at your six." };
  if (phase === "lock") return { title: "Hands off." };
  if (phase === "hunt" || !f) {
    if (picked) return { title: "This one. Now help the others.", note: "Not sure? Tap another one. Changing costs 10." };
    const opener = view.opener === me && !hushed;
    return {
      title: opener ? "You start. Say what you see." : "Tap the one that's on every phone.",
      hint: opener ? "Then tap the one that's on every phone." : undefined,
      note: !view.quiet.includes(me) ? undefined : view.settling ? "There's still time. Tap one and you're back in." : "The others aren't waiting for you this time. Tap one and you're back in.",
    };
  }
  if (view.closing) return { title: "Time." };
  const note = !picked ? undefined : stuck ? "Stuck with it. Ask somebody." : "Tap another one if you were wrong. It's free here.";
  if (sent) return { title: "This one. Now help the others.", note };
  if (f.last?.id === me) return f.last.why === "missing" ? { title: "Everybody is waiting for you.", note, bad: true } : { title: "It's you. Everybody else has the same one.", note, bad: true };
  if (f.last) return { title: `Help ${nameOf(f.last.id)}. Say what yours looks like.`, note };
  if (f.clash && picked) return { title: "Somebody is wrong. Is it you?", note, bad: true };
  if (!picked) return { title: f.caller === me ? "Your call. Shout one. Double for you." : "Which one is on every phone?", note };
  return { title: "This one. Now help the others.", note };
}
