/**
 * Builds the running order for one game: which round types, in which order,
 * at which multiplier, with which questions.
 *
 * To change the shape of the show, edit SHOWS below. Each row is one playlist
 * item; "board" rows are the standings breaks between acts.
 */

import { MIN_PLAYERS_FOR_RAT } from "./constants";
import { pickOne, type Rng } from "./rng";
import type { ContentLibrary, DilemmaKind, PlaylistItem, Settings } from "./types";

type Slot =
  | { kind: "fib"; final?: boolean }
  | { kind: "read"; sub: "poll" | "who" | "scale" | "pollOrWho" }
  | { kind: "trust" }
  | { kind: "dilemma" }
  | { kind: "board"; title: string };

interface Act {
  mult: number;
  slots: Slot[];
}

const SHOWS: Record<Settings["length"], Act[]> = {
  // About 25 minutes with six players.
  full: [
    { mult: 1, slots: [{ kind: "fib" }, { kind: "read", sub: "poll" }, { kind: "trust" }] },
    {
      mult: 2,
      slots: [
        { kind: "board", title: "Round 2" },
        { kind: "fib" },
        { kind: "read", sub: "who" },
        { kind: "trust" },
        { kind: "read", sub: "scale" },
        { kind: "dilemma" },
      ],
    },
    {
      mult: 3,
      slots: [{ kind: "board", title: "Final Round" }, { kind: "trust" }, { kind: "fib", final: true }],
    },
  ],
  // About 12 minutes.
  short: [
    { mult: 1, slots: [{ kind: "fib" }, { kind: "read", sub: "pollOrWho" }, { kind: "trust" }] },
    {
      mult: 2,
      slots: [{ kind: "board", title: "Final Round" }, { kind: "dilemma" }, { kind: "fib", final: true }],
    },
  ],
};

const DILEMMAS: DilemmaKind[] = ["pot", "unique", "rob"];

export class ContentError extends Error {}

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

  function takeDilemma(): DilemmaKind {
    const fresh = DILEMMAS.filter((d) => !seen.has(`dilemma:${d}`));
    const chosen = pickOne(fresh.length ? fresh : DILEMMAS, rng);
    seen.add(`dilemma:${chosen}`);
    return chosen;
  }

  const acts = SHOWS[settings.length];
  const items: PlaylistItem[] = [];
  acts.forEach((act, i) => {
    const base = { act: i + 1, mult: act.mult };
    for (const slot of act.slots) {
      switch (slot.kind) {
        case "board":
          items.push({ ...base, kind: "board", title: slot.title });
          break;
        case "fib":
          items.push({ ...base, kind: "fib", q: take(content.fib, "fib questions"), rat: false, final: !!slot.final });
          break;
        case "trust":
          items.push({ ...base, kind: "trust", q: take(content.trivia, "trivia questions") });
          break;
        case "dilemma":
          items.push({ ...base, kind: "dilemma", sub: takeDilemma() });
          break;
        case "read": {
          const sub = slot.sub === "pollOrWho" ? (rng() < 0.5 ? "poll" : "who") : slot.sub;
          if (sub === "poll") items.push({ ...base, kind: "read", sub, q: take(content.polls, "polls") });
          else if (sub === "who") items.push({ ...base, kind: "read", sub, q: take(content.who, '"who here" questions') });
          else items.push({ ...base, kind: "read", sub, q: take(content.scales, "scale questions") });
          break;
        }
      }
    }
  });

  // The Rat: at most one per game, never in the very first Fib (the room is
  // still learning the round), and sometimes not at all so nobody can be sure.
  if (playerCount >= MIN_PLAYERS_FOR_RAT) {
    const fibs = items.filter((it): it is Extract<PlaylistItem, { kind: "fib" }> => it.kind === "fib");
    const eligible = fibs.slice(1);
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
    if (it.kind === "fib" || it.kind === "trust" || it.kind === "read") ids.push(it.q.id);
    else if (it.kind === "dilemma") ids.push(`dilemma:${it.sub}`);
  }
  return ids;
}
