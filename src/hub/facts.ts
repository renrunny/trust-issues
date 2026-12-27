/** The small print on a box, in words. */

import type { GameMeta } from "./contract";

/**
 * The same game as it is on phones alone, with its own numbers filled in, or
 * null if it needs a TV. Everything that takes a GameMeta takes this one too.
 */
export function pocketMeta(meta: GameMeta): GameMeta | null {
  if (!meta.pocket) return null;
  if (meta.pocket === true) return meta;
  const { players, minutes, howto, tagline } = meta.pocket;
  return { ...meta, players: { ...meta.players, ...players }, minutes: minutes ?? meta.minutes, howto: howto ?? meta.howto, tagline: tagline ?? meta.tagline };
}

/** The game as this room plays it: on phones alone, or with a TV. */
export const metaFor = (meta: GameMeta, pocket: boolean): GameMeta => (pocket && pocketMeta(meta)) || meta;

/** Whether it has to know who sits next to whom. */
export const asksRow = (meta: GameMeta): boolean => typeof meta.pocket === "object" && !!meta.pocket.row;

/** Whether a room can play it at all. */
export const playable = (meta: GameMeta, pocket: boolean): boolean => (pocket ? !!meta.pocket : !(typeof meta.pocket === "object" && meta.pocket.only));

export function playersLine(meta: GameMeta): string {
  const { min, max } = meta.players;
  return min === max ? `${min} ${min === 1 ? "player" : "players"}` : `${min} to ${max} players`;
}

export function shortPlayers(meta: GameMeta): string {
  const { min, max } = meta.players;
  return min === max ? `${min}` : `${min}–${max}`;
}

export function bestLine(meta: GameMeta): string | null {
  return meta.players.best ? `Best with ${meta.players.best}` : null;
}

/** Both in one line, where there is little room: "For 2 to 10, best with 4". */
export function peopleLine(meta: GameMeta): string {
  const { min, max, best } = meta.players;
  return best && min !== max ? `For ${min} to ${max}, best with ${best}` : playersLine(meta);
}

export const minutesLine = (meta: GameMeta) => `About ${meta.minutes} min`;
export const agesLine = (meta: GameMeta) => `${meta.ages} and up`;

export interface Fits {
  ok: boolean;
  /** Worth saying about this number of people, or null. */
  note: string | null;
}

/** How a game suits the number of people in the room. */
export function fits(meta: GameMeta, people: number): Fits {
  const { min, max } = meta.players;
  // The first one in would find nearly the whole shelf greyed out. Give the others a minute.
  if (people < 2) return { ok: true, note: null };
  if (people > 0 && people < min) return { ok: false, note: `Needs ${min}` };
  if (people > max) return { ok: true, note: `${max} play, ${people - max} ${people - max === 1 ? "watches" : "watch"}` };
  return { ok: true, note: null };
}

/** Shelves by mood, for the filter. */
export const SHELVES: { key: string; label: string; kinds: GameMeta["kind"][] }[] = [
  { key: "party", label: "Party", kinds: ["show", "party"] },
  { key: "cards", label: "Cards", kinds: ["cards"] },
  { key: "dice", label: "Dice and tiles", kinds: ["dice", "tiles", "board"] },
  { key: "words", label: "Words", kinds: ["words"] },
];
