/**
 * How far apart did they lift, who was it, and what does the bear make of it?
 * Also when everything happens. Pure, and free of secrets, so that the rules,
 * both screens and the simulations agree.
 */

import type { PlayerId } from "@/hub/contract";
import type { Scores } from "@/party/rules";

/* ------------------------------------------------------------------ */
/* The way to the woods                                                */
/* ------------------------------------------------------------------ */

/** How a heave is called. "silent" has no caller at all. */
export type Kind = "count" | "list" | "once" | "voice" | "body" | "blind" | "silent";
/** What the first count changes in every game after the first one of the evening. */
export type Twist = "after" | "two" | "four";

/** One heave for every stretch, from the living room to the woods. Which kind it is: kindsFor() in calls.ts. */
export const PLACES = ["Off the rug", "Past the TV", "Out the front door", "Down the creaky steps", "Along the driveway", "Past the neighbor's window", "Across the dark field", "Into the woods"] as const;
export const STRETCHES = PLACES.length;

/** On the last stretch everything counts double: the points, and every wobble. */
export const timesOf = (stretch: number): 1 | 2 => (stretch >= STRETCHES ? 2 : 1);

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

/**
 * How many seconds between the first and the last hand are perfect, close and
 * loose. Phones agree on the time to within 0.05 to 0.08 s, so perfect can't
 * be tighter than this. A crowd gets a little more room.
 */
export function windowsFor(people: number): { perfect: number; close: number; loose: number } {
  const more = Math.max(0, people - 4) * 0.03;
  return { perfect: 0.25 + more, close: 0.45 + more, loose: 0.9 + more };
}

/**
 * Points for how near somebody was to the middle of the pack, in seconds either
 * way: the two zones on the replay strip. Only for heaves that weren't perfect.
 * A perfect one pays gold to everybody in it.
 */
export const ZONES = { gold: { within: 0.1, points: 3 }, near: { within: 0.3, points: 1 } } as const;
const pointsFor = (at: number): number => (Math.abs(at) <= ZONES.gold.within ? ZONES.gold.points : Math.abs(at) <= ZONES.near.within ? ZONES.near.points : 0);

/** For whoever called a perfect one. */
export const CALLER_BONUS = 2;
/** For a heavy corner that scored. */
export const HEAVY_BONUS = 1;
/**
 * For the steadiest pair of hands of the whole game, with the last sign. One
 * point breaks a tie. With two, something nobody could see coming would take
 * the crown from a clear winner in every fifth game.
 */
export const METRONOME_BONUS = 1;

/** Nobody is called early or late for less than this. The clocks aren't better than that. */
export const NAME_FROM = 0.12;

/** Nor is a heave the tightest one yet for less than this. */
const RECORD_BY = 0.05;

/** A heave is over this long after the first hand of the pack. Anybody further away wasn't part of it. */
export const PACK_SECONDS = 1.6;

/* ------------------------------------------------------------------ */
/* The bear                                                            */
/* ------------------------------------------------------------------ */

/** What he does as he comes closer to waking up. 0 is fast asleep; after the hug he is awake. */
export const STIRS = ["asleep", "ear", "grunt", "eye", "paw", "hug"] as const;

/** How much closer to waking a heave brings him. Nothing ever calms him down again: the best you can do is not to make it worse. */
const STIR_BY: Record<Tier, number> = { nobody: 0, perfect: 0, close: 1, loose: 2, bad: 3, few: 2 };
/** From fast asleep even the worst heave only gets him as far as the hug, so no stretch has to be done three times. */
const stirBy = (tier: Tier, stretch: number): number => Math.min(STIRS.length - 1, STIR_BY[tier] * timesOf(stretch));

/** Where he begins. Later in the evening he sleeps with one ear up. */
export const stirAtStart = (encore: boolean): number => (encore ? 1 : 0);

/** The second time he wakes up he stays awake: from then on he watches with his arms crossed, and can't be woken. */
export const WAKES = 2;

export interface Sleep {
  /** 0 to 5, an index into STIRS. */
  stir: number;
  /** How often he has woken up. */
  wakes: number;
}
export const watching = (s: Sleep): boolean => s.wakes >= WAKES;

/* ------------------------------------------------------------------ */
/* One heave                                                           */
/* ------------------------------------------------------------------ */

export type Tier = "perfect" | "close" | "loose" | "bad" | "few" | "nobody";

/** Who to talk about. The words are in words.ts. */
export interface Verdict {
  kind: "nobody" | "alone" | "few" | "perfect" | "close" | "late" | "early" | "split" | "loose" | "stray";
  /** Whoever was late, early or alone, or the first half of a split. */
  who: PlayerId[];
  /** The second half of a split. */
  then: PlayerId[];
  /** They were late (or early) this many times before in this game. */
  before: number;
}

export interface Heave {
  tier: Tier;
  /** Seconds between the first and the last hand on the strip. Null if fewer than two lifted. */
  gap: number | null;
  /** In the order they lifted. `at` is seconds from the middle: minus is early. */
  strip: { id: PlayerId; at: number }[];
  /** Lifted more than PACK_SECONDS before everybody else. A ranger took that corner over. */
  strays: PlayerId[];
  /** Never lifted. A ranger had that corner. */
  missing: PlayerId[];
  /** What everybody gets for it, extras and doubling included. */
  points: Scores;
  /** The caller of a perfect one, who gets the bonus. */
  bonus: PlayerId | null;
  /** Clearly the tightest heave of this game so far, and not the first good one. */
  record: boolean;
  /** What the bear did: from one place in STIRS to another. */
  from: number;
  to: number;
  /** He woke up: nobody scores, and this stretch starts again. */
  awake: boolean;
  /** He was awake for good already: `from` and `to` mean nothing, he only has opinions. */
  watched: boolean;
  /** Whose shoulder the paw lands on. */
  near: PlayerId | null;
  verdict: Verdict;
}

export interface HeaveInput {
  /** When each of them lifted, in seconds of this heave. Only people who did. */
  lifts: Readonly<Record<PlayerId, number>>;
  /** Everyone at the table who hasn't left. */
  here: readonly PlayerId[];
  /** How many of them are really playing. */
  playing: number;
  caller: PlayerId | null;
  heavy: readonly PlayerId[];
  stretch: number;
  sleep: Sleep;
  /** The tightest gap of the game so far, or null. */
  best: number | null;
  /** How often each has been named late or early already. */
  named: Readonly<Record<PlayerId, { late: number; early: number }>>;
}

/** The middle one, or halfway between the middle two. */
const middleOf = (sorted: readonly number[]): number => {
  const n = sorted.length;
  return n === 0 ? 0 : n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
};
/** Milliseconds are plenty, and keep the state small. */
const ms = (n: number): number => Math.round(n * 1000) / 1000;
const byTime = (lifts: Readonly<Record<PlayerId, number>>) => (a: PlayerId, b: PlayerId) => lifts[a] - lifts[b] || (a < b ? -1 : 1);

/**
 * The people who lifted together: the largest group within PACK_SECONDS, and
 * of two equal groups the later one. It takes more than half of everybody who
 * is playing and hasn't already gone off too early. Null if there is none.
 */
export function packOf(lifts: Readonly<Record<PlayerId, number>>, playing: number): PlayerId[] | null {
  const ids = Object.keys(lifts).sort(byTime(lifts));
  let best: PlayerId[] = [];
  for (const first of ids) {
    const pack = ids.filter((id) => lifts[id] >= lifts[first] && lifts[id] <= lifts[first] + PACK_SECONDS);
    if (pack.length >= best.length) best = pack;
  }
  const strays = best.length ? ids.indexOf(best[0]) : 0;
  const rest = Math.max(playing, ids.length) - strays;
  return best.length >= Math.max(2, Math.floor(rest / 2) + 1) ? best : null;
}

/** The bear's heavy end goes to whoever is last, or is shared by them. Nobody has it when that is more than half the table, or when there are only two. */
export function heavyEnd(scores: Readonly<Scores>, here: readonly PlayerId[]): PlayerId[] {
  if (here.length < 3) return [];
  const least = Math.min(...here.map((id) => scores[id] ?? 0));
  const last = here.filter((id) => (scores[id] ?? 0) === least);
  return last.length * 2 <= here.length ? last : [];
}

export function heave(x: HeaveInput): Heave {
  const lifted = Object.keys(x.lifts).sort(byTime(x.lifts));
  const pack = packOf(x.lifts, x.playing);
  const start = pack ? x.lifts[pack[0]] : 0;
  const middle = middleOf((pack ?? lifted).map((id) => x.lifts[id]));
  // Somebody who went long before the pack has been relieved. Long after it, they are simply last.
  const strays = lifted.filter((id) => x.lifts[id] < start);
  const strip = lifted.filter((id) => !strays.includes(id)).map((id) => ({ id, at: ms(x.lifts[id] - middle) }));
  const gap = strip.length >= 2 ? ms(strip[strip.length - 1].at - strip[0].at) : null;

  const w = windowsFor(strip.length);
  const tier: Tier = !lifted.length ? "nobody" : !pack || gap === null ? "few" : gap > w.loose ? "bad" : gap > w.close ? "loose" : gap > w.perfect ? "close" : "perfect";

  const from = x.sleep.stir;
  const next = from + stirBy(tier, x.stretch);
  const watched = watching(x.sleep);
  const awake = !watched && next >= STIRS.length;
  const to = watched ? from : awake ? 0 : next;

  const bonus = tier === "perfect" && strip.some((s) => s.id === x.caller) ? x.caller : null;
  const points: Scores = {};
  for (const id of x.here) {
    const spot = pack && !awake ? strip.find((s) => s.id === id) : undefined;
    // Whoever was in a perfect one did it right. Within a tenth of a second it's the clocks that differ, not the people.
    const near = !spot ? 0 : tier === "perfect" ? ZONES.gold.points : pointsFor(spot.at);
    points[id] = near ? (near + (x.heavy.includes(id) ? HEAVY_BONUS : 0) + (bonus === id ? CALLER_BONUS : 0)) * timesOf(x.stretch) : 0;
  }

  const verdict = judge(strip, tier, strays, x);
  const furthest = [...strip].sort((a, b) => Math.abs(b.at) - Math.abs(a.at))[0]?.id ?? null;
  return {
    tier,
    gap,
    strip,
    strays,
    missing: x.here.filter((id) => x.lifts[id] === undefined),
    points,
    bonus,
    record: tier === "perfect" && x.best !== null && gap !== null && gap <= x.best - RECORD_BY,
    from,
    to,
    awake,
    watched,
    near: verdict.kind === "late" || verdict.kind === "early" ? verdict.who[0] : furthest,
    verdict,
  };
}

/** Whom to blame, if anybody. Never for less than the clocks can prove. */
function judge(strip: Heave["strip"], tier: Tier, strays: PlayerId[], x: HeaveInput): Verdict {
  const say = (kind: Verdict["kind"], who: PlayerId[] = [], then: PlayerId[] = [], before = 0): Verdict => ({ kind, who, then, before });
  if (tier === "nobody") return say("nobody");
  if (strip.length === 1) return say("alone", [strip[0].id]);
  if (tier === "perfect") return strays.length ? say("stray", strays) : say("perfect");

  // The widest hole in the line splits it in two. It has to be wider than the rest of the line put together.
  let hole = 0;
  let cut = 1;
  for (let i = 1; i < strip.length; i++) {
    const d = strip[i].at - strip[i - 1].at;
    if (d > hole) [hole, cut] = [d, i];
  }
  const first = strip.slice(0, cut).map((s) => s.id);
  const last = strip.slice(cut).map((s) => s.id);
  const whole = strip[strip.length - 1].at - strip[0].at;
  if (strip.length > 2 && hole >= NAME_FROM && hole >= whole / 2) {
    if (last.length === 1) return say("late", last, [], x.named[last[0]]?.late ?? 0);
    if (first.length === 1) return say("early", first, [], x.named[first[0]]?.early ?? 0);
    if (hole >= 0.3) return say("split", first, last);
  }
  // Everybody lifted, but not together: nobody was missing, so don't say so.
  if (tier === "few" && x.here.some((id) => x.lifts[id] === undefined)) return say("few");
  if (strays.length) return say("stray", strays);
  return say(tier === "close" ? "close" : "loose");
}

/* ------------------------------------------------------------------ */
/* What kind of lifter are you?                                        */
/* ------------------------------------------------------------------ */

/** voice, backbone and pillow are for people who are ON THREE and have something else to be known for. */
export type Type = "metronome" | "on" | "after" | "before" | "whenever" | "cured" | "elsewhere" | "voice" | "backbone" | "pillow";
export interface Label {
  type: Type;
  /** Seconds they usually are from the middle. Minus is early. */
  by: number;
}

/** What somebody did during the game besides lifting. */
export interface Tally {
  /** Perfect heaves they called. */
  voice: number;
  /** How often they had the heavy end. */
  backbone: number;
  /** How often the bear put a paw or two around them. */
  pillow: number;
}

/** Fewer heaves than this say nothing about a person. */
const ENOUGH_TO_JUDGE = 3;
/** And it takes this many to be the steadiest of all: sitting out the hard ones is no way to win that. */
const ENOUGH_TO_SHINE = 5;
/** And not by a rounding error. Two people alone are always equally far from the middle, so neither of them is, whatever their signs say. */
const STEADIER_BY = 0.002;

/**
 * The signs at the end. `offs` has one entry for every heave somebody was part
 * of, `first` how far off they were on the plain count at the very start (empty
 * in later games, which don't begin with one).
 */
export function labelsOf(offs: Readonly<Record<PlayerId, readonly number[]>>, first: Readonly<Record<PlayerId, number>>, tally: Readonly<Record<PlayerId, Tally>> = {}): Record<PlayerId, Label> {
  const out: Record<PlayerId, Label> = {};
  const wobble: Record<PlayerId, number> = {};
  for (const [id, list] of Object.entries(offs)) {
    if (list.length < ENOUGH_TO_JUDGE) {
      out[id] = { type: "elsewhere", by: 0 };
      continue;
    }
    const usual = middleOf([...list].sort((a, b) => a - b));
    wobble[id] = list.reduce((sum, at) => sum + Math.min(1, Math.abs(at)), 0) / list.length;
    const type: Type = usual >= NAME_FROM ? "after" : usual <= -NAME_FROM ? "before" : (first[id] ?? 0) >= 0.3 ? "cured" : wobble[id] <= 0.2 ? "on" : "whenever";
    out[id] = { type, by: ms(usual) };
  }
  // One metronome, and only if there is one: steadier than everybody, also than those who get another sign.
  const [steady, next] = Object.keys(wobble).filter((id) => offs[id].length >= ENOUGH_TO_SHINE).sort((a, b) => wobble[a] - wobble[b]);
  const good = Object.keys(wobble).filter((id) => out[id].type === "on");
  if (good.includes(steady) && (!next || wobble[next] - wobble[steady] > STEADIER_BY)) out[steady].type = "metronome";
  // And one each of these, for whoever has the most of it.
  for (const what of ["voice", "pillow", "backbone"] as const) {
    const most = good.filter((id) => out[id].type === "on" && (tally[id]?.[what] ?? 0) >= (what === "backbone" ? 2 : 1)).sort((a, b) => tally[b][what] - tally[a][what])[0];
    if (most) out[most].type = what;
  }
  return out;
}

/** The order in which the signs go up: the ones worth waiting for last. */
export function labelOrder(labels: Readonly<Record<PlayerId, Label>>): PlayerId[] {
  const rank: Record<Type, number> = { elsewhere: 0, on: 1, backbone: 2, voice: 3, whenever: 4, cured: 5, pillow: 6, before: 7, after: 8, metronome: 9 };
  return Object.keys(labels).sort((a, b) => rank[labels[a].type] - rank[labels[b].type] || Math.abs(labels[a].by) - Math.abs(labels[b].by) || (a < b ? -1 : 1));
}

/* ------------------------------------------------------------------ */
/* When things happen, in seconds. The TV plays by the same numbers.   */
/* ------------------------------------------------------------------ */

/** The beginning: four lines of story while everybody takes hold of the mattress. The first waits until the hub's title card is gone. */
export const GRAB = { story: [2, 4.3, 6.2, 9], shortest: 10.8, longest: 18, settle: 1.2 } as const;

/** From the announcement to the beginning of the lift. The picture stands still from STILL on. */
export function setSeconds(kind: Kind, again: boolean): number {
  return { count: 4.5, list: 3.5, once: 3, voice: 3.5, body: 3.5, blind: 5, silent: 3.5 }[kind] - (again ? 0.5 : 0);
}
export const STILL = 2;
/** The same once more, shorter, when the call has gone to somebody else. */
export const HAND_SECONDS = 2.5;

/**
 * The buttons don't light up together, or everybody would simply lift at that
 * moment. The caller's is the last, at `all`; the others come one by one
 * between the first two. That is early enough that a thumb which can't help
 * following the light still lands before LIVE, where it does no harm.
 */
export const OPEN = { from: 0.6, others: 1.2, all: 1.8 } as const;
/** No tap counts before this: it bounces off the pad, and the same thumb can still lift. A tenth early for the clocks. */
export const LIVE = OPEN.all - 0.1;
/**
 * Without anybody lifting, a heave is given up this long after it began. No
 * screen can say that time is short, so it has to be enough for an opera, and
 * for everybody to calm down before it.
 */
export const LIFT_SECONDS = OPEN.all + 14;
/** A tap that was made in time may take this long to get here. */
export const LATE_SECONDS = 1;
/** "set" and "lift" look the same, so somebody who presses Skip in the first does it twice. The second press is let off. */
export const NUDGE = 2.5;

/** When each button lights up. `order` is everybody but the caller, shuffled. */
export function openings(order: readonly PlayerId[], caller: PlayerId | null): Record<PlayerId, number> {
  const step = (OPEN.others - OPEN.from) / Math.max(1, order.length - 1);
  return { ...Object.fromEntries(order.map((id, i) => [id, ms(OPEN.from + i * step)])), ...(caller ? { [caller]: OPEN.all } : {}) };
}

/**
 * How long a pad has to be left alone before a tap on it counts. Everybody
 * drumming away would otherwise lift together at LIVE, every time.
 */
const CALM = 0.8;

/**
 * For the phone: what a finger that lands `at` this second of the lift does.
 * `since` is how many seconds ago the last one landed or left, Infinity for
 * the first. Only "lift" is sent; after the others the pad comes back up.
 */
export function touch(at: number, since: number): "lift" | "early" | "drumming" {
  return at < LIVE ? "early" : since < CALM ? "drumming" : "lift";
}

/** For the phone: some people rest their thumb on the pad and lift the THUMB on three. Letting go at `at` after `held` seconds. */
export function letGo(at: number, held: number): "lift" | null {
  return at >= LIVE && at - held < LIVE && held >= CALM ? "lift" : null;
}

export interface ShowTimes {
  /** Everybody pulls and nothing is known yet. Hides the network. Starts at 0. */
  strain: number;
  /** One for each entry of `strip`: that corner goes up. */
  ticks: number[];
  /** What was it with these people. */
  line: number;
  /** What the bear does about it. If `awake`, he sits up here. */
  bear: number;
  /** What there is to say about that. Never before everybody has seen it. */
  says: number;
  points: number;
  end: number;
}

/** He gets from one place in STIRS to the next in this many seconds, and the last one needs a moment to be seen. */
export const STIR_SECONDS = 0.25;
const SEEN = 0.35;
/** What he does when he has woken up, in seconds after the "bear" beat. The first time he moves out; the second time he stays and folds his arms. */
export const AWAKE = { sees: 0.75, stares: 1.35, says: 2.25, leaves: 2.95, lies: 3.8, ends: 4.4 } as const;

export function showTimes(h: Heave, stretch: number): ShowTimes {
  const strain = 1;
  // Twice is enough to know how this goes. From then on it is quicker.
  const brisk = stretch > 2;
  // Slow motion: a tight heave is stretched six times, and none takes longer than this.
  const slow = h.gap ? Math.min(6, (brisk ? 1.2 : 1.8) / h.gap) : 0;
  const from = strain + (h.strays.length ? 0.6 : 0);
  const ticks = h.strip.map((s) => from + (s.at - h.strip[0].at) * slow);
  // Four faces side by side on the gold are worth looking at for a moment.
  const line = (ticks[ticks.length - 1] ?? strain) + (h.tier === "perfect" ? 0.9 : 0.6);
  // The very first verdict starts an argument. Leave them a moment for it.
  // After a perfect one he hangs in the air for a while, and nobody breathes.
  const bear = line + (stretch === 1 ? 3 : brisk && h.tier !== "perfect" ? 1.4 : 1.7);
  if (h.awake) return { strain, ticks, line, bear, says: bear + AWAKE.says, points: bear + AWAKE.ends, end: bear + AWAKE.ends };
  const stirs = !h.watched && h.to > h.from;
  const says = bear + (h.watched ? 0.8 : stirs ? (h.to - h.from - 1) * STIR_SECONDS + SEEN : 0);
  const points = says + (h.watched || stirs ? (brisk ? 1.1 : 1.6) : 1.2);
  return { strain, ticks, line, bear, says, points, end: points + (brisk ? 1.2 : 1.5) };
}

/** The signs at the end, one after the other in labelOrder(). */
export function signTimes(people: number): { signs: number[]; end: number } {
  const gap = Math.min(1.2, 6 / Math.max(1, people));
  const signs = Array.from({ length: people }, (_, i) => 1.6 + i * gap);
  return { signs, end: (signs[signs.length - 1] ?? 1.6) + 3.4 };
}
