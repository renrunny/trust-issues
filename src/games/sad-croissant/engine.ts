/**
 * Who gets which blobs, and what everybody's picks are worth. Pure, so that
 * the rules, the TV's timing, the tests and the simulations agree.
 */

import { pickOne, shuffle, type Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { recipe, related, seedOf, twistOf, twistsFor, type BlobId, type Twist } from "./blobs";
import { museumName, NAME_MAX, SEEDS } from "./content";
import { BODIES } from "./parts";

/** Blobs on one phone. */
export const HAND = 6;

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

/** Everybody on the same blob: each of them gets this, and one more for every second they had left. */
export const MATCH = 100;
/** Everybody but one: this for the ones who were right. One person's slip shouldn't cost the others half a round. */
export const NEARLY = 60;
/** At least half the room: this for the ones who were right. */
export const PART = 40;
/**
 * On a match, on top: for whoever gets to name it (see finder()), or, if it
 * has a name already, for whoever had it first.
 */
export const FIRST = 20;
/** Taken off for every change of mind, or a blind tap in the first second would be a free lottery ticket. */
export const CHANGE = 10;
/** The final: each time, for everybody. */
export const FINAL_MATCH = 30;
/** The final: on top, for whoever called it, so that calling pays double. */
export const FINAL_CALL = 30;

/* ------------------------------------------------------------------ */
/* The deal                                                            */
/* ------------------------------------------------------------------ */

export interface Deal {
  /** The one that is on every phone. Never leaves the server before the reveal. */
  shared: BlobId;
  hands: Record<PlayerId, BlobId[]>;
}

/**
 * Which phones have each blob, for `n` phones. The first is on all of them and
 * no other is, and every phone has exactly HAND blobs.
 *
 * Up to six phones, one blob is missing from each phone ("everybody but Bo")
 * and the rest are yours alone. From seven on, the others are on five phones
 * each, because six blobs are too few for everything to be nearly everywhere.
 */
export function pattern(n: number): number[][] {
  const all = Array.from({ length: n }, (_, i) => i);
  if (n <= 1) return Array.from({ length: HAND }, () => all);
  if (n > HAND) return [all, ...all.map((i) => Array.from({ length: HAND - 1 }, (_, k) => (i + k) % n))];
  const alone = all.flatMap((i) => Array.from({ length: HAND - n }, () => [i]));
  return [all, ...all.map((i) => all.filter((x) => x !== i)), ...alone];
}

/** Something that is on several phones but not on all of them, and what it is easily mixed up with. */
export interface Decoy {
  blob: BlobId;
  /** Easily mixed up with it, if there is such a thing. */
  like?: BlobId;
  /** `like` always goes to somebody who doesn't have `blob`, and who will say "yes, me too" all the same. */
  apart?: true;
  /** The answer itself is what this one is easily mixed up with. */
  ofAnswer?: true;
}

/**
 * Deals to everybody who is awake. `spare` are the phones that have gone
 * quiet: they get the shared blob and five others, so that they can join in
 * by tapping, but the puzzle works without them.
 *
 * The coin tosses are there because of the bored teenager. If only the answer
 * sat next to its lookalike, "it's the one I have twice" would be right most of
 * the time and nobody would need to talk. With these odds, having something
 * twice means nothing: in the final it is as good a tip as any other name.
 */
export function deal(live: readonly PlayerId[], spare: readonly PlayerId[], shared: BlobId, decoys: readonly Decoy[], stranger: () => BlobId, rng: Rng): Deal {
  const order = shuffle(live, rng);
  const slots = pattern(order.length).map((on) => ({ on, blob: null as BlobId | null }));
  slots[0].blob = shared;
  type Wish = (on: number[]) => boolean;
  const several: Wish = (on) => on.length > 1;
  const alone: Wish = (on) => on.length === 1;
  const put = (blob: BlobId, ...wishes: Wish[]): number[] => {
    for (const wish of [...wishes, () => true]) {
      const open = slots.filter((s) => s.blob === null && wish(s.on));
      if (!open.length) continue;
      const slot = pickOne(open, rng);
      slot.blob = blob;
      return slot.on;
    }
    return [];
  };
  for (const d of decoys) {
    if (d.ofAnswer) {
      put(d.blob, rng() < 0.4 ? several : alone);
      continue;
    }
    const on = put(d.blob, several);
    if (!d.like) continue;
    const without: Wish[] = [(x) => x.every((i) => !on.includes(i)), (x) => x.some((i) => !on.includes(i))];
    put(d.like, ...(!d.apart && rng() < 0.6 ? [several] : without));
  }
  for (const s of slots) s.blob ??= stranger();
  const hands: Record<PlayerId, BlobId[]> = {};
  order.forEach((id, i) => {
    hands[id] = shuffle(slots.filter((s) => s.on.includes(i)).map((s) => s.blob!), rng);
  });
  const out = { shared, hands };
  for (const id of spare) hands[id] = spareHand(out, rng);
  return out;
}

/** A hand for somebody the deal wasn't made for: the shared blob is in it, and nothing new is on every phone. */
export function spareHand(d: Deal, rng: Rng): BlobId[] {
  const others = shuffle([...new Set(Object.values(d.hands).flat())], rng);
  // If the whole room walked out, there is nobody left to copy from.
  if (others.length < HAND) others.push(...shuffle(SEEDS, rng).slice(0, 2 * HAND).map(String));
  return shuffle([...new Set([d.shared, ...others])].slice(0, HAND), rng);
}

/** The same creature with one thing different, or null if every version is taken. */
export function lookalike(of: BlobId, taken: ReadonlySet<BlobId>, rng: Rng): BlobId | null {
  const seed = seedOf(of);
  const open = [String(seed), ...twistsFor(seed).map((t) => `${seed}+${t}`)].filter((b) => b !== of && !taken.has(b));
  return open.length ? pickOne(open, rng) : null;
}

/** Bodies that most people have the same word for, whatever is stuck on them: "a donut?" gets a yes from anybody with a donut. */
const ONE_WORD = new Set(["arch", "smile", "boot", "wedge", "tooth", "cloud", "ring", "star", "onion", "fish", "bucket", "crown", "kite", "magnet", "humps", "house"]);

/**
 * The trap in a round without names: two strangers with the same body, the
 * first such pair in the deck. Three people have the boot, the fourth has a
 * slipper and says yes to "boot". Taken out of the deck, or null if there is none.
 */
export function twins(deck: number[]): [BlobId, BlobId] | null {
  for (let i = 1; i < deck.length; i++) {
    const { body } = recipe(deck[i]);
    const j = deck.findIndex((s) => recipe(s).body === body);
    if (j === i || !ONE_WORD.has(BODIES[body].id)) continue;
    const [b] = deck.splice(i, 1);
    const [a] = deck.splice(j, 1);
    deck.push(a, b);
    return [String(a), String(b)];
  }
  return null;
}

/** Hands out strangers that look like nothing else in this deal: no two with the same body. */
function strangers(deck: number[], inUse: readonly BlobId[]): () => BlobId {
  const bodies = new Set(inUse.map((b) => recipe(seedOf(b)).body));
  const seeds = new Set(inUse.map(seedOf));
  return () => {
    let at = deck.findIndex((s) => !bodies.has(recipe(s).body) && !seeds.has(s));
    if (at < 0) at = Math.max(0, deck.findIndex((s) => !seeds.has(s)));
    const [seed] = deck.splice(at, 1);
    // To the back of the deck, for the day somebody plays a very long night.
    deck.push(seed);
    bodies.add(recipe(seed).body);
    seeds.add(seed);
    return String(seed);
  };
}

/* ------------------------------------------------------------------ */
/* What the picks are worth                                            */
/* ------------------------------------------------------------------ */

export interface Tap {
  blob: BlobId;
  /** Seconds into the hunt. */
  at: number;
  /** Whole seconds that were left then. Worth a point each. */
  left: number;
  /** How many times they had something else before. */
  changes: number;
}

export interface Verdict {
  /** The blob it was. */
  answer: BlobId;
  /** Everybody who counts had it. */
  all: boolean;
  /** Who had it, the earliest first. */
  right: PlayerId[];
  /** Everybody had it but this one. Null if it was more than one, or if there are only two people. */
  but: PlayerId | null;
}

/**
 * `counted` is everybody the room is waiting for, plus anybody who picked
 * something. A phone that died is not among them, and then its blobs don't
 * matter either: the answer is any blob that everybody who counts has.
 *
 * `holding` is everybody whose six matter, if those are more people: somebody
 * the room has stopped waiting for can still say "I don't have that".
 */
export function judge(d: Deal, picks: Readonly<Record<PlayerId, Tap>>, counted: readonly PlayerId[], holding: readonly PlayerId[] = counted): Verdict {
  const everywhere = (b: BlobId) => holding.every((id) => d.hands[id]?.includes(b));
  const had = (b: BlobId) => counted.filter((id) => picks[id]?.blob === b);
  const picked = [...new Set(counted.map((id) => picks[id]?.blob).filter((b) => b !== undefined))].filter(everywhere);
  const answer = picked.reduce((best, b) => (had(b).length > had(best).length ? b : best), d.shared);
  const right = had(answer).sort((a, b) => picks[a].at - picks[b].at);
  const others = counted.filter((id) => !right.includes(id));
  // It takes two.
  return { answer, right, all: right.length >= 2 && !others.length, but: right.length >= 2 && others.length === 1 ? others[0] : null };
}

/** The one person who has something else than all the others, right or wrong. An empty frame counts as something else. */
export function oddOne(picks: Readonly<Record<PlayerId, Tap>>, counted: readonly PlayerId[]): PlayerId | null {
  if (counted.length < 3) return null;
  return (
    counted.find((id) => {
      const [first, ...rest] = counted.filter((o) => o !== id).map((o) => picks[o]?.blob);
      return first !== undefined && first !== picks[id]?.blob && rest.every((b) => b === first);
    }) ?? null
  );
}

/**
 * Who gets to name it, and on a match the extra points too: the quickest of
 * those who have had the fewest turns at it, or one fast person would write
 * the whole dictionary. If it has a name already, simply the quickest.
 */
export function finder(right: readonly PlayerId[], cast: readonly Named[], known: boolean): PlayerId | null {
  if (known) return right[0] ?? null;
  const turns = (id: PlayerId) => cast.filter((c) => c.turn === id).length;
  const least = Math.min(...right.map(turns));
  return right.find((id) => turns(id) === least) ?? null;
}

/** Points for one round. */
export function points(v: Verdict, picks: Readonly<Record<PlayerId, Tap>>, counted: readonly PlayerId[], first: PlayerId | null): Record<PlayerId, number> {
  const enough = v.all || v.right.length >= Math.max(2, counted.length / 2);
  return Object.fromEntries(
    counted.map((id) => {
      if (!enough || !v.right.includes(id)) return [id, 0];
      const won = v.all ? MATCH + picks[id].left + (id === first ? FIRST : 0) : v.but ? NEARLY : PART;
      return [id, Math.max(0, won - CHANGE * picks[id].changes)];
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Names                                                               */
/* ------------------------------------------------------------------ */

export interface Named {
  blob: BlobId;
  name: string;
  /** Who named it, or null if the museum did. */
  by: PlayerId | null;
  /** Whose turn it was to name it, whether they did or left it to the museum. Null if nobody had it. */
  turn: PlayerId | null;
  round: number;
}

/** What a lookalike is called after its relative, and what it is called if that doesn't fit on the plaque. */
const RELATIVE: Record<Twist, readonly [(x: string) => string, string]> = {
  hat: [(x) => `${x} in a Hat`, "Him With the Hat"],
  mirror: [(x) => `Mirror ${x}`, "Facing the Exit"],
  asleep: [(x) => `Sleepy ${x}`, "Do Not Wake"],
  leg: [(x) => `${x} Plus Leg`, "One Leg Too Many"],
  upside: [(x) => `Capsized ${x}`, "Somebody Tipped It"],
  mustache: [(x) => `Uncle ${x}`, "Undercover"],
  spots: [(x) => `Freckled ${x}`, "Connect the Dots"],
};

/** The part of a name that a hat can be put on, best first: "The Ham on the Move" gives "Ham on the Move", "Ham" and "Move". */
export function stems(name: string): string[] {
  const whole = name
    .replace(/^(?:(?:not|it's|its|the|an?|my|our)\s+)+(?=\S)/i, "")
    .replace(/[^\p{L}\p{N}]+$/u, "")
    .trim();
  const short = whole.split(/,|\s(?:in|on|at|with|for|of|to|and)\s/i)[0].trim();
  const last = whole.split(/\s+/).at(-1)!;
  const words = /^(?:again|thing|one|it|that|this|too)$/i.test(last) ? [whole, short] : [whole, short, last];
  return [...new Set(words)].filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));
}

/** The same name once more, with a number behind it: "Boot II". */
export function numbered(name: string, cast: readonly Named[]): string {
  const taken = (x: string) => cast.some((c) => c.name.toLowerCase() === x.toLowerCase());
  if (!taken(name)) return name;
  const tries = ["II", "III", "IV", "V", "VI", "VII", "VIII", "IX"].map((n) => `${[...name].slice(0, NAME_MAX - n.length - 1).join("").trim()} ${n}`);
  return tries.find((x) => !taken(x)) ?? `Exhibit ${cast.length + 1}`;
}

/** What the museum calls it: its own label, or the family's word with something added for a lookalike. */
export function museumSays(blob: BlobId, cast: readonly Named[]): string {
  const relative = cast.find((c) => seedOf(c.blob) === seedOf(blob));
  const twist = twistOf(blob);
  const own = museumName(seedOf(blob));
  const tries = [own];
  if (relative && twist) {
    const [say, otherwise] = RELATIVE[twist];
    // Nobody is their own uncle.
    const words = stems(relative.name).filter((x) => twist !== "mustache" || !/^uncle\b/i.test(x));
    tries.unshift(...words.map(say), otherwise);
  }
  const free = tries.find((x) => x.length <= NAME_MAX && !cast.some((c) => c.name.toLowerCase() === x.toLowerCase()));
  return free ?? numbered(own, cast);
}

/* ------------------------------------------------------------------ */
/* The five rounds and the final                                       */
/* ------------------------------------------------------------------ */

/** What the shared blob of a round is: somebody nobody has met, one with a plaque, or a lookalike of one with a plaque. */
export type Kind = "stranger" | "named" | "lookalike";

/** Every night has at least one of each after the first round, in any order, so that a plaque is a hint and never a proof. */
export function schedule(rounds: number, rng: Rng): Kind[] {
  const later: Kind[] = ["named", "lookalike", "stranger"];
  // Never two lookalikes: both would get a plaque, and the collection would be one drawing with and without a hat.
  while (later.length < rounds - 1) later.push(pickOne<Kind>(["named", "stranger", "stranger"], rng));
  return ["stranger", ...shuffle(later, rng).slice(0, rounds - 1)];
}

/**
 * One round. From round 2 on it brings back one blob with a plaque, from round
 * 3 on two, each with a lookalike. Before there are any names, two strangers
 * with the same body do that job, or the first reveal is four polite nods.
 */
export function roundDeal(args: { round: number; kind: Kind; cast: readonly Named[]; live: readonly PlayerId[]; spare: readonly PlayerId[]; deck: number[]; rng: Rng }): Deal {
  const { round, cast, live, spare, deck, rng } = args;
  const back = shuffle(cast.map((c) => c.blob), rng).slice(0, round <= 1 ? 0 : round === 2 ? 1 : 2);
  const taken = new Set(cast.map((c) => c.blob));
  const kin = (b: BlobId): BlobId | null => {
    const k = lookalike(b, taken, rng);
    if (k) taken.add(k);
    return k;
  };
  let shared: BlobId | null = null;
  const decoys: Decoy[] = [];
  back.forEach((b, i) => {
    const like = kin(b) ?? undefined;
    if (i === 0 && args.kind === "named") {
      shared = b;
      if (like) decoys.push({ blob: like, ofAnswer: true });
    } else if (i === 0 && args.kind === "lookalike" && like) {
      shared = like;
      decoys.push({ blob: b, ofAnswer: true });
    } else decoys.push({ blob: b, like });
  });
  const trap = back.length ? null : twins(deck);
  if (trap) decoys.push({ blob: trap[0], like: trap[1], apart: true });
  const known = [...decoys.flatMap((d) => [d.blob, d.like]), shared].filter((b) => b != null);
  // Nobody with a plaque ever turns up as a stranger.
  const next = strangers(deck, [...known, ...cast.map((c) => c.blob)]);
  return deal(live, spare, shared ?? next(), shuffle(decoys, rng), next, rng);
}

/** Whoever is in last place calls the next one in the final. Equal scores take turns. */
export function callerOf(awake: readonly PlayerId[], scores: Readonly<Record<PlayerId, number>>, before: PlayerId | null): PlayerId | null {
  if (!awake.length) return null;
  const from = before ? awake.indexOf(before) + 1 : 0;
  const turn = [...awake.slice(from), ...awake.slice(0, from)];
  const least = Math.min(...turn.map((id) => scores[id] ?? 0));
  return turn.find((id) => (scores[id] ?? 0) === least)!;
}

/**
 * The final: nothing but tonight's names, their lookalikes, and a few faces
 * from earlier. The answer always has a name. The lookalikes are the traps.
 */
export function finalDeals(args: { n: number; cast: readonly Named[]; met: readonly BlobId[]; live: readonly PlayerId[]; spare: readonly PlayerId[]; rng: Rng }): Deal[] {
  const { n, cast, met, live, spare, rng } = args;
  const named = cast.map((c) => c.blob);
  const turns = new Map(named.map((b) => [b, 0]));
  const passersby = met.filter((b) => !named.some((x) => related(x, b)));
  let last: BlobId | null = null;
  return Array.from({ length: n }, () => {
    // Whoever hasn't had a turn is likelier, but never certain, so that counting doesn't replace talking.
    const open = named.length > 1 ? named.filter((b) => b !== last) : named;
    const pool = open.flatMap((b) => Array<BlobId>(Math.max(1, 4 - 2 * turns.get(b)!)).fill(b));
    const star = pickOne(pool, rng);
    turns.set(star, turns.get(star)! + 1);
    last = star;
    const used = new Set<BlobId>(named);
    const kin = (b: BlobId): BlobId | null => {
      const k = lookalike(b, used, rng);
      if (k) used.add(k);
      return k;
    };
    // Everything else with a plaque, also the last answer, or somebody would hold a single name and simply know. Each
    // has a lookalike, and so has the answer. In any order, so that none of them always gets the best places.
    const decoys: Decoy[] = named.filter((b) => b !== star).map((b) => ({ blob: b, like: kin(b) ?? undefined }));
    const like = kin(star);
    if (like) decoys.push({ blob: like, ofAnswer: true });
    const extras = shuffle(passersby, rng);
    const next = (): BlobId => (rng() < 0.5 ? kin(pickOne(named, rng)) : null) ?? extras.pop() ?? kin(star) ?? "0";
    return deal(live, spare, star, shuffle(decoys, rng), next, rng);
  });
}

/* ------------------------------------------------------------------ */
/* The shows                                                           */
/* ------------------------------------------------------------------ */

/**
 * When things happen in the reveal, in seconds. The TV plays by the same
 * numbers as the rules' timer. `odd`: one person has something else than all
 * the others, and gets three seconds to explain themselves before the verdict.
 */
export function revealTimes({ frames, all, odd }: { frames: number; all: boolean; odd: boolean }): { drops: number[]; verdict: number; points: number; end: number } {
  const gap = Math.min(0.9, 4.5 / Math.max(1, frames));
  const drops = Array.from({ length: frames }, (_, i) => 0.6 + i * gap);
  const verdict = (drops[drops.length - 1] ?? 0.6) + (odd ? 3.2 : 0.9);
  // On a miss, the TV shows where it was on the phones of those who didn't see it before it hands out the points.
  const points = verdict + (all ? 1.2 : 2.4);
  return { drops, verdict, points, end: points + 1.8 };
}

/** In the final: how long the TV may celebrate a find. The next deal is already on the phones by then. */
export const FOUND_SECONDS = 0.9;
/** In the final: how long the TV shows what somebody was holding who didn't make it, in their own place and not in the way. */
export const HELD_SECONDS = 2;

/**
 * In the final: how long you are stuck with whatever you have tapped. Without
 * this, one person reads the names off the wall, everybody taps along until it
 * moves on, and nobody ever has to ask anybody anything.
 */
export const STUCK_SECONDS = 3;

/** In the final: when it's down to one person, they get this long, and then it goes on without them. */
export const LAST_SECONDS = 6;
/** Their ring on the TV is empty this much before their time is up, for a tap that is still on its way. */
export const LAST_SPARE = 0.5;

/** Five seconds of glory: the new one walks on, gets its plaque, takes a bow, and climbs into its frame in the gallery. */
export const PLAQUE = { walk: 0.3, plaque: 1.4, bow: 2.7, hang: 3.9, end: 5 } as const;

/** After the final: the cast takes a bow one by one, then the points. */
export function tallyTimes(cast: number): { bows: number[]; points: number; end: number } {
  const bows = Array.from({ length: cast }, (_, i) => 0.6 + i * 0.45);
  const points = (bows[bows.length - 1] ?? 0.6) + 1;
  return { bows, points, end: points + 3.2 };
}
