/**
 * Everything the phones say. After a round one sentence is the same on all
 * phones, and everybody gets one of their own, so that people have something to
 * read to each other. Every sentence has to be true of the racks above it.
 * Phones don't know whose finger it was, so no sentence may ever claim to.
 */

import type { PlayerId, TableView } from "@/hub/contract";
import { BOTTOM, timesOf, TOP, type Paid, type Tally } from "./engine";

/** Above the button, before each round: what is new, and nothing else. */
export const BEFORE: readonly (readonly string[])[] = [
  ["Phones flat and close together, in this order. Glasses behind them.", "One hand on your drink. The other one plays.", "Whoever pokes yours, you get the number on it. So: yours late, theirs early."],
  ["Two of yours at a time now. Still one hand.", "Poking theirs pays them. If nobody's coming for it, let it walk."],
  ["Last round. Every number is doubled.", "Still two at a time. Still one hand."],
];

export const SAY = {
  /** My phone is down and others aren't: my own character is out on it. */
  practice: "Just practice. Go on, poke it.",
  /** The clock ran out, and there weren't two. */
  lonely: "It takes two. Waiting for somebody to annoy.",
  /** Beside a finger that was too early. */
  hot: "Hot.",
  /** While all toasters are quiet, until the flags go up. */
  last: "Last ones. Everybody's, all at once.",
  lock: "Counting crumbs.",
  /** Somebody has stopped the round. */
  paused: "Paused.",
  /** For somebody who wasn't ready in time. */
  out: "You're in from the next round.",
  /** The same, when no other round is coming. */
  outLast: "The last round started without you. Enjoy the show.",
} as const;

/** Who hasn't put their phone down yet. "Waiting for Bo", "Waiting for 3 people". */
export function waitingFor({ seats }: Pick<TableView, "seats">, ready: readonly PlayerId[]): string {
  const missing = seats.filter((s) => !s.gone && !ready.includes(s.id));
  return !missing.length ? "" : missing.length === 1 ? `Waiting for ${missing[0].name}` : `Waiting for ${missing.length} people`;
}

/** What stays in the air where a runaway was: "4 for Bo", or "0 for Bo" if it walked. Never "you": everybody around it can read it. */
export const paidTo = (n: number, name: string): string => `${n} for ${name}`;

/** After Skip, or when there was nobody left to play with. */
export const CUT_LINE = "Cut short. What got poked still counts.";

export interface Line {
  /** So that nobody reads the same thing twice in a game. */
  kind: string;
  text: string;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** The lowest and the highest number of a round. */
const lowOf = (t: Tally): number => BOTTOM * timesOf(t.round);
const topOf = (t: Tally): number => TOP * timesOf(t.round);
const word = (n: number): string => WORDS[n] ?? String(n);
const cap = (text: string): string => text[0].toUpperCase() + text.slice(1);

const away = (list: readonly Paid[]) => list.filter((p) => !p.paid);
const poked = (list: readonly Paid[]) => list.filter((p) => p.paid);
/** The first that fits and hasn't been said. A phone that went quiet is news every time. */
const pick = (lines: readonly (Line | false | undefined)[], said: readonly string[], fallback: Line): Line =>
  lines.find((l): l is Line => !!l && (l.kind === "lost" || !said.includes(l.kind))) ?? fallback;

/** For one player, about their own. `said`: the kinds this player has had before. */
export function yourLine(t: Tally, me: PlayerId, name: (id: PlayerId) => string, said: readonly string[] = []): Line {
  const mine = t.racks[me];
  const [low, top] = [lowOf(t), topOf(t)];
  const others = t.row.filter((id) => id !== me);
  const gone = away(mine);
  const got = poked(mine);
  const last = mine.filter((p) => p.last);
  const lost = gone.filter((p) => p.lost);
  const quiet = [...new Set(lost.map((p) => p.phone))];
  const phones = quiet.length > 1 ? `${cap(word(quiet.length))} phones` : `${quiet[0] === me ? "Your" : `${name(quiet[0])}'s`} phone`;
  const cheap = (phone: PlayerId) => mine.filter((p) => p.phone === phone && p.paid === low).length;
  const rough = [...others].sort((a, b) => cheap(b) - cheap(a))[0];
  const roughAll = rough ? got.filter((p) => p.phone === rough).length : 0;
  const slipped = gone.filter((p) => p.shown === top && !p.lost).length;
  const best = others.every((id) => t.won[id] < t.won[me]);
  const least = others.length > 1 && others.every((id) => t.won[id] > t.won[me]);
  const some = lost.length === 1 ? "one of yours" : `${word(lost.length)} of yours`;

  return pick(
    [
      lost.length > 0 && { kind: "lost", text: `${phones} went quiet, and ${some} went with ${quiet.length > 1 ? "them" : "it"}.` },
      !got.length && { kind: "none", text: `All ${word(mine.length)} of yours got away. They'll write.` },
      last.length === 2 && last.every((p) => !p.paid) && got.length > 0 && { kind: "last-gone", text: "Both of your last ones got away. One hand, two regrets." },
      slipped >= 2 && { kind: "slipped", text: `${cap(word(slipped))} of yours got to ${top} and then walked off. It doesn't get better than ${top}.` },
      cheap(me) >= 3 && { kind: "nose", text: `${cap(word(cheap(me)))} of yours went for ${low} on your own phone. Right under your nose.` },
      !!rough && cheap(rough) >= 3 && cheap(rough) * 2 > roughAll && { kind: "rough", text: `On ${name(rough)}'s phone, ${word(cheap(rough))} of yours went for ${low}. Quick fingers over there.` },
      last.length === 2 && last.every((p) => p.paid >= 4 * p.times) && { kind: "last-good", text: `Your last two paid ${last[0].paid} and ${last[1].paid}. With one hand, allegedly.` },
      best && { kind: "best", text: "You had the best round of all. Expect visitors." },
      !gone.length && { kind: "all", text: "Not one of yours got away. Not one." },
      gone.length >= 5 && got.length > 0 && { kind: "many", text: `${cap(word(gone.length))} of yours got away. One hand isn't much.` },
      least && { kind: "least", text: "Fewest points this round. See who's smiling." },
    ],
    said,
    { kind: "plain", text: `${got.length ? cap(word(got.length)) : "None"} of yours got poked, ${word(gone.length)} got away.` },
  );
}

/** Everybody with the most, before or after something. */
const first = (t: Tally, points: (id: PlayerId) => number): PlayerId[] => {
  const ids = Object.keys(t.after);
  const most = Math.max(...ids.map(points));
  return ids.filter((id) => points(id) === most);
};

/** The one for all phones. `final`: this was the last round. */
export function roundLine(t: Tally, name: (id: PlayerId) => string, final: boolean, said: readonly string[] = []): Line {
  const all = t.row.flatMap((id) => t.racks[id].map((p) => ({ ...p, owner: id })));
  const [low, top] = [lowOf(t), topOf(t)];
  const got = all.filter((p) => p.paid);
  const gone = all.length - got.length;
  const tops = got.filter((p) => p.paid === TOP * p.times);
  const cheap = got.filter((p) => p.paid === low).length;
  const lost = [...new Set(all.filter((p) => p.lost).map((p) => p.phone))];
  const visits = t.row.map((phone) => {
    const here = got.filter((p) => p.phone === phone && p.owner !== phone);
    return { phone, n: here.length, low: here.filter((p) => p.paid === low).length };
  });
  const rough = visits.filter((v) => v.n >= 5 && v.low >= v.n * 0.6).sort((a, b) => b.low / b.n - a.low / a.n)[0];

  const winners = first(t, (id) => t.after[id]);
  const ahead = first(t, (id) => t.before[id] + (t.racks[id] ?? []).reduce((sum, p) => sum + (p.last ? 0 : p.paid), 0));
  const second = Math.max(-1, ...Object.keys(t.after).filter((id) => !winners.includes(id)).map((id) => t.after[id]));
  const margin = t.after[winners[0]] - second;

  return pick(
    [
      final && got.length > 0 && winners.length === 1 && ahead.length === 1 && ahead[0] !== winners[0] && { kind: "turned", text: `${name(ahead[0])} was in front until the last ones. Then came ${name(winners[0])}.` },
      final && got.length > 0 && winners.length > 1 && { kind: "tie", text: "Three rounds, and it's a tie. Nobody touch anything." },
      final && got.length > 0 && winners.length === 1 && second >= 0 && margin <= 5 && { kind: "close", text: `All that poking, and it came down to ${margin === 1 ? "one point" : `${word(margin)} points`}.` },
      lost.length > 0 && { kind: "lost", text: `${lost.length === 1 ? `${name(lost[0])}'s phone went` : `${cap(word(lost.length))} phones went`} quiet. What was on ${lost.length === 1 ? "it" : "them"} after that paid nothing.` },
      !got.length && { kind: "none", text: `${all.length} popped up and nobody poked a thing. The toast won.` },
      !!rough && t.row.length > 2 && { kind: "rough", text: `Roughest spot: ${name(rough.phone)}'s phone. ${rough.low === rough.n ? `All ${rough.n}` : `${rough.low} of ${rough.n}`} visitors went for ${low}.` },
      got.length >= 8 && cheap >= got.length * 0.55 && { kind: "early", text: `Most pokes landed at ${low}. Nobody here trusts anybody.` },
      got.length >= 8 && !tops.length && { kind: "no-top", text: `Not one ${top} in the whole round. Somebody always blinked.` },
      tops.length === 1 && { kind: "one-top", text: `Only one ${tops[0].paid} in the whole round, and it was ${name(tops[0].owner)}'s.` },
      gone > 0 && gone >= all.length * 0.25 && { kind: "slippery", text: `${gone} of ${all.length} got away. Slippery crowd.` },
    ],
    said,
    { kind: "plain", text: gone ? `${all.length} popped up, ${gone} got away.` : `${all.length} popped up and not one got away.` },
  );
}
