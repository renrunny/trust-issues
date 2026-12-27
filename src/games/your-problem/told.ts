/**
 * Every sentence the phones say. Each has to be true of the picture above it:
 * tests/games/your-problem.test.ts tries thousands of rounds. Nothing in here
 * is worked out again: it only puts words to what the rules have stored.
 */

import type { PlayerId, Seat } from "@/hub/contract";
import { names, present, type Scores } from "@/party/rules";
import { dread, falling, rightOf, SAVE, weightOf, type LastFall, type Outcome, type Piece, type Show } from "./engine";
import type { View } from "./rules";
import { theThing, thing } from "./things";

type Name = (id: PlayerId) => string;

const COUNT = ["Nothing", "One thing", "Two things", "Three things", "Four things", "Five things", "Six things", "Seven things", "Eight things"];
/** "Six things". */
export const things = (n: number): string => COUNT[n] ?? `${n} things`;
const points = (n: number): string => (n === 1 ? "1 point" : `${n} points`);
/** Something else to say every round, and the same on every phone. */
const vary = (lines: readonly string[], show: { round: number }): string => lines[show.round % lines.length];

/* ------------------------------------------------------------------ */
/* While the hook swings                                               */
/* ------------------------------------------------------------------ */

/** The one line above the hook. `held`: which thing hangs on it, if any. */
export function ask(view: View, me: PlayerId, held: Piece | null, name: Name): string {
  const { mine, times } = view;
  if (!mine) return "The others are still playing.";
  if (mine.drop) return waitingLine(view, me, name);
  if (view.phase !== "drop") return "Too slow. Here comes the waiter.";
  if (!held && view.away.includes(me)) return "Welcome back. Pick one, and the waiter lets go.";
  const tower = view.towers[me];
  if (held) {
    if (falling(tower.lean)) return `Tap when it hangs over the ${tower.lean > 0 ? "left" : "right"} side.`;
    return "Tap anywhere to let go.";
  }
  if (falling(tower.lean)) {
    // Nobody can take more than there is.
    const take = tower.from && view.row.includes(tower.from) ? Math.min(SAVE * times, view.scores[tower.from] ?? 0) : 0;
    return take ? `This is coming down. Save it, and take ${points(take)} from ${name(tower.from!)}.` : "This is coming down. Save it.";
  }
  if (view.round === view.rounds) return "Last stop. Everything counts double.";
  if (view.round === 1) return "Pick one. Heavy scores more and leans more.";
  return "Pick one.";
}

function waitingLine(view: View, me: PlayerId, name: Name): string {
  const slow = view.row.filter((id) => id !== me && !view.done.includes(id) && !view.away.includes(id));
  if (slow.length === 0 || view.phase !== "drop") return "Listen to it creak.";
  return slow.length <= 2 ? `Waiting for ${slow.map(name).join(" and ")}.` : `Waiting for ${slow.length} people.`;
}

/** Above the two things the right-hand neighbor will hold. The last round has none to show. */
export function nextUp(view: View, name: Name): string {
  const { mine } = view;
  if (!mine) return "";
  const who = name(mine.right);
  if (view.away.includes(mine.right)) return `${who} is away. The waiter takes it.`;
  return mine.theirs ? `${who} gets it next, with these two:` : `${who} gets it last, with empty hands.`;
}

/** For the thing on the hook, if one end of it is heavy. */
export const heavyEnd = (p: Piece): string | null => (p.heavy ? `${thing(p.id).name}: heavier on the ${p.heavy > 0 ? "right" : "left"}.` : null);

/* ------------------------------------------------------------------ */
/* When the creaking stops                                             */
/* ------------------------------------------------------------------ */

export interface Told {
  /** What became of the tower in front of me. */
  mine: string;
  /** What became of the one I sent, if that is news. */
  sent: string | null;
}

/** For SHOW.tell. `lost`: this phone did let go of something, but the news never got through, and the waiter stepped in. Only the phone knows that. */
export function told(view: Pick<View, "round">, show: Show, me: PlayerId, name: Name, lost = false): Told | null {
  const o = show.outcomes[me];
  if (!o) return null;
  const right = rightOf(show.row, me);
  const theirs = show.outcomes[right];
  return { mine: mineLine(view, o, theirs.how === "held" ? null : name(right), name, lost), sent: theirs.from === me ? sentLine(theirs, name(right)) : null };
}

/** `right`: who gets it now, or null if they are away and the waiter does. */
function mineLine(view: Pick<View, "round">, o: Outcome, right: string | null, name: Name, lost: boolean): string {
  const from = o.from ? name(o.from) : null;
  if (o.how === "held") return "The waiter is looking after your towers.";
  if (o.fell) {
    const paid = from ? `${from} gets ${o.paid}.` : "Nobody gets a thing for it.";
    if (o.how === "waiter") return `${lost ? "Your tap got lost" : "You never let go"}, and down it came. ${paid}`;
    if (!o.wasFalling) return from ? `You did that yourself. ${from} gets ${o.paid} all the same.` : `You did that all by yourself. ${paid}`;
    return `${things(o.layers.length)} came down on you. ${paid}`;
  }
  if (o.how === "waiter") return `${lost ? "Your tap got lost on the way." : "You never let go."} The waiter put down ${theThing(o.piece.id)}.`;
  if (o.saved) return !from ? "Saved. Somebody should clap." : o.took ? `Saved. You take ${points(o.took)} from ${from}.` : `Saved. ${from} has no points to take.`;
  if (o.how === "miss") return `Missed the tray. That was ${theThing(o.piece.id)}.`;
  const bad = dread(o);
  if (bad >= 2 && !right) return "It stands. Lucky that the waiter gets it now.";
  if (bad === 3) return vary([`It stands. Barely. Good luck, ${right}.`, `Still up. ${right}, don't breathe.`, `It stands by an inch. Here you go, ${right}.`], view);
  if (bad === 2) return vary([`It stands. Now it's ${right}'s problem.`, `It stands. ${right} won't be pleased.`, `Good enough. The rest is up to ${right}.`], view);
  if (bad === 1) return vary(["It stands.", "It stands, more or less.", "Still up."], view);
  return vary(["It stands. Very tidy.", "Straight as a post.", "It stands. The waiter nods."], view);
}

function sentLine(o: Outcome, right: string): string | null {
  if (o.fell) return `${o.wasFalling ? `Your tower fell on ${right}.` : `${right} knocked your tower over.`} ${o.paid} for you.`;
  if (o.saved) return o.took ? `${right} saved your tower. That costs you ${o.took}.` : `${right} saved your tower.`;
  return null;
}

/** For FINALE.tellFall, after the last slide. */
export function toldLast(show: Show, me: PlayerId, name: Name): Told | null {
  const here: LastFall | undefined = show.finale?.[me];
  if (!here) return null;
  const right = rightOf(show.row, me);
  const there = show.finale![right];
  return {
    mine: here.held ? "The waiter caught yours." : !here.fell ? "Last stop, and yours still stands." : `${things(here.layers.length)} came down on you. ${here.from ? `${name(here.from)} gets ${here.paid}.` : "Nobody gets a thing for it."}`,
    sent: there.fell && there.from === me ? `Your tower fell on ${name(right)}. ${there.paid} for you.` : null,
  };
}

/* ------------------------------------------------------------------ */
/* Who won                                                             */
/* ------------------------------------------------------------------ */

/** "Ana wins with 31. Dee fetches the peanuts." Null if nobody has a point. */
export function headline(scores: Readonly<Scores>, seats: readonly Seat[]): string | null {
  const score = (id: PlayerId) => scores[id] ?? 0;
  const ids = seats.map((s) => s.id);
  const best = Math.max(0, ...ids.map(score));
  if (best === 0) return null;
  const top = ids.filter((id) => score(id) === best);
  if (top.length === ids.length) return `Everybody has ${best}. Everybody fetches the peanuts.`;
  const won = top.length === 1 ? `${names(top, seats)} wins with ${best}.` : `${names(top, seats)} share it with ${best}.`;
  // Nobody sends somebody for peanuts who has already gone home.
  const here = present(seats).filter((id) => !top.includes(id));
  const least = Math.min(...here.map(score));
  const last = here.filter((id) => score(id) === least);
  if (last.length === 0 || last.length > 2) return won;
  return `${won} ${names(last, seats)} ${last.length === 1 ? "fetches" : "fetch"} the peanuts.`;
}

/** What a button says under the name: "scores 4", or what it is worth now. */
export const worth = (p: Piece, times: number): string => points(weightOf(p) * times);
