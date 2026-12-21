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
import { pickOne, shuffle, type Rng } from "./rng";
import type { ContentLibrary, DilemmaKind, PlaylistItem, ReadKind, RoundKind, Settings, SortQ } from "./types";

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
const OPENERS: readonly RoundKind[] = ["fib", "read", "memo", "sort"];
/** Better once there is a score worth stealing. */
const NOT_IN_ACT_ONE: readonly RoundKind[] = ["dilemma", "doors"];
/** When every game has had a turn, these are the ones that come round again. */
const ENCORES: readonly RoundKind[] = ["fib", "read", "trust", "memo", "face"];

export class ContentError extends Error {}

/** Which game goes in which slot. Exported for the tests. */
export function runningOrder(styles: readonly RoundKind[], acts: readonly { games: number }[], rng: Rng): RoundKind[] {
  const total = acts.reduce((n, a) => n + a.games, 0);
  // The signature game closes the show, if it is switched on.
  const finale = styles.includes("fib") ? "fib" : pickOne(styles, rng);
  const need = total - 1;

  // Everyone gets a turn before anyone gets two. When there are more games than
  // slots, the finale's own game sits out first, because it is coming anyway.
  const others = shuffle(styles.filter((k) => k !== finale), rng);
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
  /** Content ids to avoid if possible (already seen by this group). */
  exclude: readonly string[];
}): PlaylistItem[] {
  const { settings, playerCount, content, rng } = args;
  const seen = new Set(args.exclude);

  function take<T extends { id: string }>(pool: readonly T[], what: string): T {
    if (pool.length === 0) throw new ContentError(`The content pack has no ${what}.`);
    const fresh = pool.filter((q) => !seen.has(q.id));
    const chosen = pickOne(fresh.length ? fresh : pool, rng);
    seen.add(chosen.id);
    return chosen;
  }

  function takeKind<T extends string>(pool: readonly T[], prefix: string): T {
    const fresh = pool.filter((d) => !seen.has(`${prefix}:${d}`));
    const chosen = pickOne(fresh.length ? fresh : pool, rng);
    seen.add(`${prefix}:${chosen}`);
    return chosen;
  }

  const acts = SHOWS[settings.length];
  const order = runningOrder(stylesOf(settings), acts, rng);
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
        case "doors":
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

/** Ids of everything a playlist uses, for "don't repeat this next game". */
export function playlistContentIds(items: readonly PlaylistItem[]): string[] {
  const ids: string[] = [];
  for (const it of items) {
    if (it.kind === "dilemma") ids.push(`dilemma:${it.sub}`);
    else if (it.kind !== "board" && it.kind !== "doors") ids.push(it.q.id);
  }
  return ids;
}
