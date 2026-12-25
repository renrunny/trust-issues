/**
 * Builds the running order for one game: which games, in which order, at
 * which multiplier, with which questions.
 *
 * A show is made of blocks. A block is one game, played once or several times
 * in a row. Blocks are drawn from the hat, or are exactly the ones the host
 * asked for, and are shuffled fresh every time, so two nights in a row never
 * have the same running order. How long a show is lives in settings.ts.
 */

import { DETECTOR as CHAIR, MAX_PLAYERS, MIN_PLAYERS_FOR_RAT, SORT_COUNT } from "./constants";
import { howtoKey } from "./pacing";
import { pickOne, randInt, shuffle, type Rng } from "./rng";
import { actsFor, closes, drawsFor, withDefaults } from "./settings";
import type { ContentLibrary, DilemmaKind, Library, PlaylistItem, ReadKind, Round, RoundKind, SeasonId, Settings, SortQ } from "./types";

/** One game, played `rounds` times in a row. */
export interface Block {
  kind: RoundKind;
  rounds: number;
}

const ACT_TITLES = ["", "Act Two", "Act Three"];
const DILEMMAS: DilemmaKind[] = ["pot", "unique", "rob"];
const READS: ReadKind[] = ["poll", "who", "scale"];

/** Good first games: quick to grasp, and nobody needs a score to lose yet. */
const OPENERS: readonly RoundKind[] = ["fib", "read", "memo", "sort", "gift"];
/** Better once there is a score worth stealing, or losing. */
const NOT_IN_ACT_ONE: readonly RoundKind[] = ["dilemma", "doors"];
/** When every game has had a turn, these are the ones that come round again. */
const ENCORES: readonly RoundKind[] = ["fib", "read", "trust", "memo", "face", "doors", "hide", "hot"];
/** Most boxes of either sort that one round of White Lie Elephant can need. */
const GIFTS_EACH_WAY = 6;
/** One Rat for up to this many Fibs, two for twice as many, and so on. */
const FIBS_PER_RAT = 5;
/** How often a question belongs to the time of year, while there are new ones for it. */
const FESTIVE_SHARE = 0.5;
/** One round with a rule of its own for about this many rounds. */
const ROUNDS_PER_TWIST = 6;

/** "Last played" for a box that was put aside but not needed: after the untouched ones, before any that were opened. */
const SPARE = 0.5;

export class ContentError extends Error {}

/** Which of the games in the hat closes the show, if The Lie Detector doesn't. The signature game, if it is in it. */
function closer(kinds: readonly RoundKind[], rng: Rng): RoundKind {
  return kinds.includes("fib") ? "fib" : pickOne(kinds, rng);
}

const DETECTOR: Block = { kind: "detector", rounds: 1 };

/**
 * The blocks of a show that draws its own games, the last one being the finale.
 *
 * `lastPlayed` says when each game last came up, so that a short show, which
 * only has room for some of them, brings the ones that have waited longest.
 */
function drawBlocks(settings: Settings, rng: Rng, lastPlayed: (kind: RoundKind) => number): Block[] {
  const { styles, streak, ending } = settings;
  const finale = closes(settings) ? null : closer(styles, rng);
  const need = drawsFor(settings.length, streak, ending) - (finale ? 1 : 0);

  // Everyone gets a turn before anyone gets two. When there are more games than
  // slots, the finale's own game sits out first, because it is coming anyway.
  const others = shuffle(styles.filter((k) => k !== finale), rng).sort((a, b) => lastPlayed(a) - lastPlayed(b));
  const bag: RoundKind[] = finale ? [...others, finale] : others.slice();
  // The signature game is always in the show, and the first to come round again.
  if (!finale && others.indexOf("fib") >= need) bag.splice(need - 1, 0, "fib");
  const encores = shuffle(ENCORES.filter((k) => styles.includes(k)), rng).sort((a, b) => (finale ? 0 : Number(b === "fib") - Number(a === "fib")));
  for (const k of encores) if (bag.length < need) bag.push(k);
  while (bag.length < need) bag.push(...shuffle(styles, rng));

  const asBlocks = (kinds: readonly RoundKind[]) => kinds.map((kind) => ({ kind, rounds: streak }));
  const last: Block = finale ? { kind: finale, rounds: streak } : DETECTOR;
  const drawn = bag.slice(0, need);
  // The first act has to be filled with games that suit it, and opened with an
  // easy one. If the draw can't do that, a game that can takes the place of the
  // one that waited least. With a single game before the finale there is no
  // choice to make, or most games would never get a turn in such a show.
  if (need > 1) {
    const waiting = others.filter((k) => !drawn.includes(k));
    const wantAtLeast = (n: number, suits: (kind: RoundKind) => boolean) => {
      while (drawn.filter(suits).length < n) {
        const from = waiting.findIndex(suits);
        const to = drawn.findLastIndex((k) => !suits(k) && (k !== "fib" || !!finale));
        if (from < 0 || to < 0) return;
        [drawn[to]] = waiting.splice(from, 1);
      }
    };
    wantAtLeast(cutActs([...asBlocks(drawn), last])[0].length, (k) => !NOT_IN_ACT_ONE.includes(k));
    wantAtLeast(1, (k) => OPENERS.includes(k));
  }
  return [...asBlocks(drawn), last];
}

/** The blocks of a show the host put together, the last one being the finale. Every round asked for is in there. */
function pickedBlocks(settings: Settings, rng: Rng): Block[] {
  const kinds = Object.keys(settings.amounts) as RoundKind[];
  if (!kinds.length) throw new ContentError("Pick at least one game first.");
  const blocks = kinds.flatMap((kind) => {
    const out: Block[] = [];
    // Ten rounds, three at a time, is three, three, three and one.
    for (let left = settings.amounts[kind]!; left > 0; left -= settings.streak) out.push({ kind, rounds: Math.min(left, settings.streak) });
    return out;
  });
  if (closes(settings)) return [...blocks, DETECTOR];
  const finale = closer(kinds, rng);
  const last = blocks.findIndex((b) => b.kind === finale);
  return [...blocks.slice(0, last), ...blocks.slice(last + 1), blocks[last]];
}

/** How many times running each game may come up. Once, unless there is far more of it than of everything else. */
type Limits = Partial<Record<RoundKind, number>>;

/**
 * Whether `counts` can still be laid out before `prev` (which has come up
 * `run` times in a row already) with every game inside its limit. Says which
 * game there is too much of, or null if it all fits.
 */
function tooMuch(counts: ReadonlyMap<RoundKind, number>, prev: RoundKind, run: number, limits: Limits): RoundKind | null {
  const most = (kind: RoundKind) => limits[kind] ?? 1;
  if (run > most(prev)) return prev;
  let total = 0;
  for (const n of counts.values()) total += n;
  for (const [kind, n] of counts) {
    // One stretch of it fits between any two others, and one more at the front.
    if (n > most(kind) * (total - n + 1) - (kind === prev ? run : 0)) return kind;
  }
  return null;
}

/**
 * Shuffles games so that they are spread as evenly as the numbers allow: the
 * same one twice in a row only happens when there are too few others to go in
 * between. `finale` is already on its way and comes after everything else.
 */
export function spread(kinds: readonly RoundKind[], finale: RoundKind, rng: Rng): RoundKind[] {
  const counts = new Map<RoundKind, number>();
  for (const k of kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  const limits: Limits = {};
  for (let k = tooMuch(counts, finale, 1, limits); k; k = tooMuch(counts, finale, 1, limits)) limits[k] = (limits[k] ?? 1) + 1;

  // Laid out from the back, so that the finale counts as a neighbour too.
  const order: RoundKind[] = [];
  let prev = finale;
  let run = 1;
  while (order.length < kinds.length) {
    const open: RoundKind[] = [];
    for (const [k, n] of counts) {
      if (!n) continue;
      counts.set(k, n - 1);
      // As many tickets as there are rounds of it left, as if drawn from a bag.
      if (!tooMuch(counts, k, k === prev ? run + 1 : 1, limits)) for (let i = 0; i < n; i++) open.push(k);
      counts.set(k, n);
    }
    const next = pickOne(open, rng);
    counts.set(next, counts.get(next)! - 1);
    run = next === prev ? run + 1 : 1;
    prev = next;
    order.push(next);
  }
  return order.reverse();
}

/** Cuts a show into acts of about the same size, never in the middle of a block. */
function cutActs(blocks: readonly Block[]): Block[][] {
  const total = blocks.reduce((n, b) => n + b.rounds, 0);
  const acts = actsFor(total, blocks.length);
  const out: Block[][] = [[]];
  let sum = 0;
  blocks.forEach((block, i) => {
    const act = out.length;
    // Close enough to its share of the show. If the next block would overshoot
    // by exactly as much as is missing now, it goes to the later act.
    const missing = (total * act) / acts - sum;
    const enough = act < acts && (missing <= 0 || 2 * missing === block.rounds);
    // Every act still to come needs at least one block.
    const mustCut = act < acts && blocks.length - i === acts - act;
    if (out[act - 1].length && (enough || mustCut)) out.push([]);
    out[out.length - 1].push(block);
    sum += block.rounds;
  });
  return out;
}

/**
 * Puts the actual blocks into an order of games. When a game was asked for ten
 * times, three in a row, one of its blocks is shorter than the others. If two
 * of them have to stand next to each other, the short one is one of the two.
 */
function fillIn(order: readonly RoundKind[], blocks: readonly Block[], finale: Block, rng: Rng): Block[] {
  const all = [...order, finale.kind];
  /** How many blocks of the same game stand together at this place, the finale included. */
  const together = (at: number) => {
    let from = at;
    let to = at;
    while (all[from - 1] === all[at]) from--;
    while (all[to + 1] === all[at]) to++;
    return to - from + 1;
  };
  const out = new Array<Block>(order.length);
  for (const kind of new Set(order)) {
    const places = shuffle(order.flatMap((k, at) => (k === kind ? [at] : [])), rng).sort((a, b) => together(b) - together(a));
    const mine = blocks.filter((b) => b.kind === kind).sort((a, b) => a.rounds - b.rounds);
    places.forEach((at, i) => (out[at] = mine[i]));
  }
  return out;
}

/** Which games are played in which act, in order. Exported for the tests. */
export function planShow(settings: Settings, rng: Rng, lastPlayed: (kind: RoundKind) => number = () => 0): Block[][] {
  const blocks = settings.mode === "pick" ? pickedBlocks(settings, rng) : drawBlocks(settings, rng, lastPlayed);
  const finale = blocks[blocks.length - 1];
  const rest = blocks.slice(0, -1);

  const deal = (): Block[][] => cutActs([...fillIn(spread(rest.map((b) => b.kind), finale.kind, rng), rest, finale, rng), finale]);
  const faults = (acts: Block[][]): number =>
    (OPENERS.includes(acts[0][0].kind) ? 0 : 3) + (acts.length > 1 ? 3 * acts[0].filter((b) => NOT_IN_ACT_ONE.includes(b.kind)).length : 0);

  let best = deal();
  for (let tries = 0; tries < 200 && faults(best) > 0; tries++) {
    const next = deal();
    if (faults(next) < faults(best)) best = next;
  }
  return best;
}

/** Leaves out everything that belongs to another time of year. */
function inSeason(content: ContentLibrary, season: SeasonId | null): ContentLibrary {
  const now = <T extends { season?: SeasonId }>(pool: readonly T[]) => pool.filter((q) => !q.season || q.season === season);
  return {
    fib: now(content.fib),
    polls: now(content.polls),
    who: now(content.who),
    scales: now(content.scales),
    trivia: now(content.trivia),
    memos: now(content.memos),
    faces: now(content.faces),
    sorts: now(content.sorts),
    gifts: now(content.gifts),
    pitches: content.pitches,
  };
}

/** Cuts a deck down to one round's worth, with a fair share of both piles, in a random order. */
export function dealSort(q: SortQ, rng: Rng): SortQ {
  const left = shuffle(q.items.filter((i) => i.side === 0), rng);
  const right = shuffle(q.items.filter((i) => i.side === 1), rng);
  // Not always an even split, or the last few could be worked out by counting.
  const half = SORT_COUNT / 2 + (Math.floor(rng() * 3) - 1);
  const wantLeft = Math.min(left.length, Math.max(half, SORT_COUNT - right.length));
  const items = [...left.slice(0, wantLeft), ...right.slice(0, SORT_COUNT - wantLeft)];
  return { ...q, items: shuffle(items, rng) };
}

export function buildPlaylist(args: {
  settings: Partial<Settings>;
  playerCount: number;
  library: Library;
  rng: Rng;
  /** Content ids this room has already used. */
  exclude: readonly string[];
  /** When each content id was last played anywhere, in epoch ms. See server/rooms.ts. */
  seen?: Readonly<Record<string, number>>;
  /** The time of year, if there are questions for it. */
  season?: SeasonId | null;
  /** Whether everybody here has played Fib before. */
  regulars?: boolean;
}): PlaylistItem[] {
  const { playerCount, rng } = args;
  const settings = withDefaults(args.settings);
  const season = settings.festive ? (args.season ?? null) : null;
  const content = inSeason(args.library[settings.ages], season);
  // Never played counts as 0. The room's own list is only needed if the shared
  // memory could not be read, so the time for those is anyone's guess.
  const played = new Map<string, number>(Object.entries(args.seen ?? {}));
  for (const id of args.exclude) if (!played.has(id)) played.set(id, 1);

  // Later than anything that was ever played, and later still for every next one.
  let latest = Number.MAX_SAFE_INTEGER / 2;

  /**
   * Something that has never been played, if there is any. Once a pool runs
   * dry it is whatever was played longest ago, with a little luck mixed in so
   * that shows don't come round again in the same order.
   */
  function leastPlayed<T>(pool: readonly T[], idOf: (item: T) => string): T {
    const at = (item: T) => played.get(idOf(item)) ?? 0;
    const fresh = pool.filter((item) => at(item) === 0);
    const oldest = () => pool.slice().sort((a, b) => at(a) - at(b)).slice(0, Math.max(1, Math.floor(pool.length / 8)));
    const chosen = pickOne(fresh.length ? fresh : oldest(), rng);
    played.set(idOf(chosen), latest++);
    return chosen;
  }

  function take<T extends { id: string }>(pool: readonly T[], what: string): T {
    if (pool.length === 0) throw new ContentError(`The content pack has no ${what}.`);
    // Something for the time of year about half the time, for as long as it is new.
    const festive = season ? pool.filter((q) => (q as { season?: SeasonId }).season === season && !played.get(q.id)) : [];
    if (festive.length) {
      if (rng() < FESTIVE_SHARE) return leastPlayed(festive, (q) => q.id);
      const ordinary = pool.filter((q) => !(q as { season?: SeasonId }).season);
      if (ordinary.length) return leastPlayed(ordinary, (q) => q.id);
    }
    return leastPlayed(pool, (q) => q.id);
  }

  function takeKind<T extends string>(pool: readonly T[], prefix: string): T {
    return leastPlayed(pool, (d) => `${prefix}:${d}`);
  }

  /**
   * Several at once, the first `sure` of which will be used. The rest are
   * spares for latecomers. They go back on the pile afterwards, below the ones
   * nobody has touched yet and above everything that has really been played.
   */
  function takeSome<T extends { id: string }>(pool: readonly T[], count: number, sure: number, what: string): T[] {
    if (pool.length < count) throw new ContentError(`The content pack needs at least ${count} ${what}.`);
    const before = new Map(played);
    const taken = Array.from({ length: count }, () => take(pool, what));
    for (const { id } of taken.slice(sure)) played.set(id, before.get(id) || SPARE);
    return taken;
  }

  // The most of either sort that dealGifts can use for a room this size.
  const boxes = Math.min(GIFTS_EACH_WAY, Math.floor(playerCount / 2) + 1);
  const acts = planShow(settings, rng, (kind) => played.get(`game:${kind}`) ?? 0);
  const reads = shuffle(READS, rng);
  const items: PlaylistItem[] = [];
  let readNo = 0;

  /** Every question for one block. */
  function addBlock(block: Block, act: number, closing: boolean): void {
    // A second go at the Dilemma means the same one again, now that everybody
    // knows how the others think. Read the Room changes its question type.
    const sub = block.kind === "dilemma" ? takeKind(DILEMMAS, "dilemma") : null;
    for (let n = 1; n <= block.rounds; n++) {
      const last = closing && n === block.rounds;
      // The last game of the night is worth one step more than the act it is in.
      const base = { act, mult: last ? act + 1 : act };
      const kind = block.kind;
      switch (kind) {
        case "fib":
          items.push({ ...base, kind, q: take(content.fib, "fib questions"), rat: false, final: last });
          break;
        case "trust":
          items.push({ ...base, kind, q: take(content.trivia, "trivia questions") });
          break;
        case "dilemma":
          items.push({ ...base, kind, sub: sub! });
          break;
        case "read": {
          const sub = reads[readNo++ % reads.length];
          if (sub === "poll") items.push({ ...base, kind, sub, q: take(content.polls, "polls") });
          else if (sub === "who") items.push({ ...base, kind, sub, q: take(content.who, '"who here" questions') });
          else items.push({ ...base, kind, sub, q: take(content.scales, "scale questions") });
          break;
        }
        case "memo":
          items.push({ ...base, kind, q: take(content.memos, "Wrong Memo questions"), real: rng() < 0.5 ? "a" : "b" });
          break;
        case "face":
          items.push({ ...base, kind, q: take(content.faces, "Straight Face setups") });
          break;
        case "sort":
          items.push({ ...base, kind, q: dealSort(take(content.sorts, "sorting decks"), rng) });
          break;
        case "gift":
          items.push({
            ...base,
            kind,
            gifts: [
              ...takeSome(content.gifts.filter((g) => g.good), GIFTS_EACH_WAY, boxes, "treasures"),
              ...takeSome(content.gifts.filter((g) => !g.good), GIFTS_EACH_WAY, boxes, "pieces of junk"),
            ],
            lines: shuffle(content.pitches, rng).slice(0, 30),
          });
          break;
        case "doors":
        case "hot":
        case "hide":
          items.push({ ...base, kind });
          break;
        case "detector":
          // One for every turn in the chair there could be, whoever comes and goes, in case the
          // show knows nothing at all about anybody. What isn't used goes back on the pile.
          items.push({ ...base, kind, facts: takeSome(content.fib, Math.min(content.fib.length, Math.max(MAX_PLAYERS, 2 * CHAIR.twiceUpTo) + 3), 0, "fib questions") });
          break;
      }
    }
  }

  acts.forEach((blocks, i) => {
    const act = i + 1;
    const lastAct = act === acts.length;
    if (i > 0) items.push({ act, mult: act, kind: "board", title: lastAct ? "The Final Act" : ACT_TITLES[i] });
    blocks.forEach((block, k) => addBlock(block, act, lastAct && k === blocks.length - 1));
  });

  // The Rat: at most one in a show of the usual size, and sometimes not at all
  // so nobody can be sure. Never in the first of several Fibs, while the room
  // is still learning the round. A show whose only Fib is the big finish can
  // still have one: that is the twist. A night full of Fibs can have more.
  if (playerCount >= MIN_PLAYERS_FOR_RAT) {
    const fibs = items.filter((it): it is Extract<PlaylistItem, { kind: "fib" }> => it.kind === "fib");
    const eligible = fibs.length > 1 && !args.regulars ? fibs.slice(1) : fibs.filter((f) => fibs.length > 1 || f.final || args.regulars);
    const rats = Math.ceil(fibs.length / FIBS_PER_RAT);
    for (let i = 0; i < rats; i++) {
      // One stretch of the show each, so that they don't come all at once.
      const stretch = eligible.slice(Math.floor((eligible.length * i) / rats), Math.floor((eligible.length * (i + 1)) / rats));
      if (stretch.length > 0 && rng() < 0.8) pickOne(stretch, rng).rat = true;
    }
  }

  // A rule of its own for a few rounds. Not in the first act of a show that
  // has more than one, never in the last round, and not together with the Rat.
  if (settings.twists) {
    const games = items.slice(0, -1).filter((it) => it.kind !== "board");
    const later = games.filter((it) => (acts.length === 1 || it.act > 1) && !(it.kind === "fib" && it.rat));
    const wanted = Math.min(later.length, Math.round(items.filter((it) => it.kind !== "board").length / ROUNDS_PER_TWIST));
    for (let i = 0; i < wanted; i++) {
      const stretch = later.slice(Math.floor((later.length * i) / wanted), Math.floor((later.length * (i + 1)) / wanted));
      if (stretch.length) pickOne(stretch, rng).shake = true;
    }
  }
  return items;
}

/**
 * Where a playlist item stands in a run of the same game, if it is in one.
 * The three Dilemmas count as different games, because they are.
 */
export function runAt(items: readonly PlaylistItem[], index: number): { no: number; of: number } | undefined {
  const keyAt = (i: number) => {
    const it = items[i];
    return !it || it.kind === "board" ? null : howtoKey(it);
  };
  const key = keyAt(index);
  if (!key) return undefined;
  let first = index;
  let last = index;
  while (keyAt(first - 1) === key) first--;
  while (keyAt(last + 1) === key) last++;
  return last > first ? { no: index - first + 1, of: last - first + 1 } : undefined;
}

/** Deals one round of boxes: about half treasure, but never so exactly that anyone can count on it. */
export function dealGifts(item: Extract<PlaylistItem, { kind: "gift" }>, players: readonly string[], rng: Rng): Pick<Extract<Round, { kind: "gift" }>, "gifts" | "lines"> {
  const n = players.length;
  const half = n % 2 ? Math.floor(n / 2) + randInt(rng, 2) : n / 2 + (n >= 4 ? pickOne([-1, 0, 0, 1], rng) : 0);
  const good = Math.min(GIFTS_EACH_WAY, Math.max(1, Math.min(n - 1, half)));
  const boxes = shuffle([...item.gifts.filter((g) => g.good).slice(0, good), ...item.gifts.filter((g) => !g.good).slice(0, n - good)], rng);
  return {
    gifts: Object.fromEntries(players.map((p, i) => [p, boxes[i]])),
    lines: Object.fromEntries(players.map((p, i) => [p, item.lines.filter((_, k) => k % n === i).slice(0, 3)])),
  };
}

/** Ids of everything a playlist uses, for "don't repeat this next game". */
export function playlistContentIds(items: readonly PlaylistItem[]): string[] {
  return items.flatMap((it) => {
    switch (it.kind) {
      case "board":
      case "doors":
      case "hot":
      case "hide":
        return [];
      // Most of these will never be needed. The ones that are get remembered as they come up.
      case "detector":
        return [];
      case "dilemma":
        return [`dilemma:${it.sub}`];
      case "gift":
        return it.gifts.map((g) => g.id);
      default:
        return [it.q.id];
    }
  });
}

/** Ids to remember for the game that is on now: what the room is about to see, and which game it is. */
export function shownIds(item: PlaylistItem | undefined, round: Round | null): string[] {
  if (!item || item.kind === "board") return [];
  // Only the boxes that were dealt. The spares were never opened.
  const content =
    round?.kind === "gift"
      ? Object.values(round.gifts).map((g) => g.id)
      : round?.kind === "detector"
        ? round.statements.flatMap((st) => (st.factId ? [st.factId] : []))
        : playlistContentIds([item]);
  return [`game:${item.kind}`, ...content];
}
