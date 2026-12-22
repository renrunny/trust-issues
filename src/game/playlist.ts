/**
 * Builds the running order for one game: which games, in which order, at
 * which multiplier, with which questions.
 *
 * To change the shape of the show, edit SHOWS below. The mix inside each act
 * is drawn fresh every time from the games the host has switched on, so two
 * nights in a row never have the same running order.
 */

import { FINALE_MULT, MIN_PLAYERS_FOR_RAT, SORT_COUNT } from "./constants";
import { stylesOf } from "./pacing";
import { pickOne, randInt, shuffle, type Rng } from "./rng";
import type { ContentLibrary, DilemmaKind, PlaylistItem, ReadKind, Round, RoundKind, Settings, SortQ } from "./types";

interface Act {
  mult: number;
  /** Games in this act, not counting the standings break that opens it. */
  games: number;
  /** Title of the standings break before this act. */
  board?: string;
}

/** The last game of the last act is the finale, and is worth FINALE_MULT. */
const SHOWS: Record<Settings["length"], Act[]> = {
  // 18 to 25 minutes when the show runs itself, depending on how fast people answer.
  full: [
    { mult: 1, games: 5 },
    { mult: 2, games: 5, board: "Act Two" },
    { mult: 3, games: 4, board: "The Final Act" },
  ],
  // 8 to 12 minutes.
  short: [
    { mult: 1, games: 3 },
    { mult: 2, games: 3, board: "The Final Act" },
  ],
};

const DILEMMAS: DilemmaKind[] = ["pot", "unique", "rob"];
const READS: ReadKind[] = ["poll", "who", "scale"];

/** Good first games: quick to grasp, and nobody needs a score to lose yet. */
const OPENERS: readonly RoundKind[] = ["fib", "read", "memo", "sort", "gift"];
/** Better once there is a score worth stealing. */
const NOT_IN_ACT_ONE: readonly RoundKind[] = ["dilemma", "doors"];
/** When every game has had a turn, these are the ones that come round again. */
const ENCORES: readonly RoundKind[] = ["fib", "read", "trust", "memo", "face", "doors", "hide", "hot"];
/** Most boxes of either sort that one round of White Lie Elephant can need. */
const GIFTS_EACH_WAY = 6;

export class ContentError extends Error {}

/**
 * Which game goes in which slot. Exported for the tests.
 *
 * `lastPlayed` says when each game last came up, so that a short show, which
 * only has room for some of them, brings the ones that have waited longest.
 */
export function runningOrder(
  styles: readonly RoundKind[],
  acts: readonly { games: number }[],
  rng: Rng,
  lastPlayed: (kind: RoundKind) => number = () => 0,
): RoundKind[] {
  const total = acts.reduce((n, a) => n + a.games, 0);
  // The signature game closes the show, if it is switched on.
  const finale = styles.includes("fib") ? "fib" : pickOne(styles, rng);
  const need = total - 1;

  // Everyone gets a turn before anyone gets two. When there are more games than
  // slots, the finale's own game sits out first, because it is coming anyway.
  const others = shuffle(styles.filter((k) => k !== finale), rng).sort((a, b) => lastPlayed(a) - lastPlayed(b));
  const bag: RoundKind[] = [...others, finale];
  const encores = shuffle(ENCORES.filter((k) => styles.includes(k)), rng);
  for (const k of encores) if (bag.length < need) bag.push(k);
  while (bag.length < need) bag.push(...shuffle(styles, rng));
  const chosen = bag.slice(0, need);

  const faults = (order: readonly RoundKind[]): number => {
    let n = OPENERS.includes(order[0]) ? 0 : 3;
    const full = [...order, finale];
    for (let i = 1; i < full.length; i++) if (full[i] === full[i - 1]) n += 2;
    for (let i = 0; i < acts[0].games && i < order.length; i++) if (NOT_IN_ACT_ONE.includes(order[i])) n += 3;
    return n;
  };
  let best = shuffle(chosen, rng);
  for (let tries = 0; tries < 300 && faults(best) > 0; tries++) {
    const next = shuffle(chosen, rng);
    if (faults(next) < faults(best)) best = next;
  }
  return [...best, finale];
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
  settings: Settings;
  playerCount: number;
  content: ContentLibrary;
  rng: Rng;
  /** Content ids this room has already used. */
  exclude: readonly string[];
  /** When each content id was last played anywhere, in epoch ms. See server/rooms.ts. */
  seen?: Readonly<Record<string, number>>;
}): PlaylistItem[] {
  const { settings, playerCount, content, rng } = args;
  // Never played counts as 0. The room's own list is only needed if the shared
  // memory could not be read, so the time for those is anyone's guess.
  const played = new Map<string, number>(Object.entries(args.seen ?? {}));
  for (const id of args.exclude) if (!played.has(id)) played.set(id, 1);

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
    played.set(idOf(chosen), Number.MAX_SAFE_INTEGER);
    return chosen;
  }

  function take<T extends { id: string }>(pool: readonly T[], what: string): T {
    if (pool.length === 0) throw new ContentError(`The content pack has no ${what}.`);
    return leastPlayed(pool, (q) => q.id);
  }

  function takeKind<T extends string>(pool: readonly T[], prefix: string): T {
    return leastPlayed(pool, (d) => `${prefix}:${d}`);
  }

  function takeSome<T extends { id: string }>(pool: readonly T[], count: number, what: string): T[] {
    if (pool.length < count) throw new ContentError(`The content pack needs at least ${count} ${what}.`);
    return Array.from({ length: count }, () => take(pool, what));
  }

  const acts = SHOWS[settings.length];
  const order = runningOrder(stylesOf(settings), acts, rng, (kind) => played.get(`game:${kind}`) ?? 0);
  const reads = shuffle(READS, rng);
  const items: PlaylistItem[] = [];
  let slot = 0;
  let readNo = 0;

  acts.forEach((act, i) => {
    if (act.board) items.push({ act: i + 1, mult: act.mult, kind: "board", title: act.board });
    for (let g = 0; g < act.games; g++, slot++) {
      const last = slot === order.length - 1;
      const base = { act: i + 1, mult: last ? FINALE_MULT[settings.length] : act.mult };
      const kind = order[slot];
      switch (kind) {
        case "fib":
          items.push({ ...base, kind, q: take(content.fib, "fib questions"), rat: false, final: last });
          break;
        case "trust":
          items.push({ ...base, kind, q: take(content.trivia, "trivia questions") });
          break;
        case "dilemma":
          items.push({ ...base, kind, sub: takeKind(DILEMMAS, "dilemma") });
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
              ...takeSome(content.gifts.filter((g) => g.good), GIFTS_EACH_WAY, "treasures"),
              ...takeSome(content.gifts.filter((g) => !g.good), GIFTS_EACH_WAY, "pieces of junk"),
            ],
            lines: shuffle(content.pitches, rng).slice(0, 30),
          });
          break;
        case "doors":
        case "hot":
        case "hide":
          items.push({ ...base, kind });
          break;
      }
    }
  });

  // The Rat: at most one per game, and sometimes not at all so nobody can be sure.
  // Never in the first of several Fibs, while the room is still learning the round.
  // A show whose only Fib is the big finish can still have one: that is the twist.
  if (playerCount >= MIN_PLAYERS_FOR_RAT) {
    const fibs = items.filter((it): it is Extract<PlaylistItem, { kind: "fib" }> => it.kind === "fib");
    const eligible = fibs.length > 1 ? fibs.slice(1) : fibs.filter((f) => f.final);
    if (eligible.length > 0 && rng() < 0.8) {
      pickOne(eligible, rng).rat = true;
    }
  }
  return items;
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
  const content = round?.kind === "gift" ? Object.values(round.gifts).map((g) => g.id) : playlistContentIds([item]);
  return [`game:${item.kind}`, ...content];
}
