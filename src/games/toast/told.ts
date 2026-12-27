/**
 * What the phones say about a round. One sentence is the same on all phones,
 * and everybody gets one of their own, so that people have something to read
 * to each other. Every sentence has to be true of the racks above it. Phones
 * don't know whose finger it was, so no sentence may ever claim to.
 */

import type { PlayerId } from "@/hub/contract";
import { BOTTOM, LAST_EACH, timesOf, TOP, type Paid, type Tally } from "./engine";

export interface Line {
  /** So that nobody reads the same thing twice in a game. */
  kind: string;
  text: string;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];
/** The lowest and the highest number of a round. The very last ones of the game have their own, and are left out where a sentence names one of these. */
const lowOf = (t: Tally): number => BOTTOM * timesOf(t.round);
const topOf = (t: Tally): number => TOP * timesOf(t.round);
const word = (n: number): string => WORDS[n] ?? String(n);
const cap = (text: string): string => text[0].toUpperCase() + text.slice(1);

const away = (list: readonly Paid[]) => list.filter((p) => !p.paid);
const poked = (list: readonly Paid[]) => list.filter((p) => p.paid);
const pick = (lines: readonly (Line | false | undefined)[], said: readonly string[], fallback: Line): Line =>
  lines.find((l): l is Line => !!l && !said.includes(l.kind)) ?? fallback;

/** For one player, about their own. `said`: the kinds this player has had before. */
export function yourLine(t: Tally, me: PlayerId, name: (id: PlayerId) => string, said: readonly string[] = []): Line {
  const mine = t.racks[me];
  const [low, top] = [lowOf(t), topOf(t)];
  const others = t.row.filter((id) => id !== me);
  const gone = away(mine);
  const got = poked(mine);
  const last = mine.filter((p) => p.last);
  const lost = gone.filter((p) => p.lost);
  const lostOn = lost.length ? lost[0].phone : null;
  const cheap = (phone: PlayerId) => mine.filter((p) => p.phone === phone && p.paid === low).length;
  const rough = [...others].sort((a, b) => cheap(b) - cheap(a))[0];
  const roughAll = rough ? got.filter((p) => p.phone === rough).length : 0;
  const slipped = gone.filter((p) => p.shown === top && !p.lost).length;
  const best = others.every((id) => t.won[id] < t.won[me]);
  const least = others.length > 1 && others.every((id) => t.won[id] > t.won[me]);
  const some = lost.length === 1 ? "one of yours" : `${word(lost.length)} of yours`;

  return pick(
    [
      !!lostOn && lost.every((p) => p.phone === lostOn) && { kind: "lost", text: `${lostOn === me ? "Your" : `${name(lostOn)}'s`} phone went quiet, and ${some} went with it.` },
      !got.length && { kind: "none", text: `All ${word(mine.length)} of yours got away. They'll write.` },
      last.length === LAST_EACH && last.every((p) => !p.paid) && got.length > 0 && { kind: "last-gone", text: "Both of your last ones got away. One hand, two regrets." },
      slipped >= 2 && { kind: "slipped", text: `${cap(word(slipped))} of yours got all the way to ${top} and then hopped off. That hurts.` },
      cheap(me) >= 3 && { kind: "nose", text: `${cap(word(cheap(me)))} of yours went for ${low} on your own phone. Right under your nose.` },
      !!rough && cheap(rough) >= 3 && cheap(rough) * 2 > roughAll && { kind: "rough", text: `On ${name(rough)}'s phone, ${word(cheap(rough))} of yours went for ${low}. Somebody there has quick fingers.` },
      last.length === LAST_EACH && last.every((p) => p.paid >= 4 * p.times) && { kind: "last-good", text: `Your last two paid ${last[0].paid} and ${last[1].paid}. Steady hand.` },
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
      lost.length === 1 && { kind: "lost", text: `${name(lost[0])}'s phone was never heard from. What popped up there paid nothing.` },
      !got.length && !lost.length && { kind: "none", text: `${all.length} popped up and nobody poked a thing. The toast won.` },
      !!rough && t.row.length > 2 && { kind: "rough", text: `Roughest spot on the counter: ${name(rough.phone)}'s phone. ${rough.low === rough.n ? `All ${rough.n}` : `${rough.low} of ${rough.n}`} visitors went for ${low}.` },
      got.length >= 8 && cheap >= got.length * 0.55 && { kind: "early", text: `Most pokes landed at ${low}. Nobody here trusts anybody.` },
      got.length >= 8 && !tops.length && { kind: "no-top", text: `Not one ${top} in the whole round. Somebody always blinked.` },
      tops.length === 1 && { kind: "one-top", text: `Only one ${tops[0].paid} in the whole round, and it was ${name(tops[0].owner)}'s.` },
      gone > 0 && gone >= all.length * 0.25 && { kind: "slippery", text: `${gone} of ${all.length} got away. Slippery crowd.` },
    ],
    said,
    { kind: "plain", text: gone ? `${all.length} popped up, ${gone} got away.` : `${all.length} popped up and not one got away.` },
  );
}
