/** What every game needs from the show around it: people, clocks, points, promises and Grudges. */

import { KEPT } from "./constants";
import { shuffle, type Rng } from "@/game/rng";
import type {
  Beat,
  Content,
  Delta,
  GameState,
  Grudge,
  GrudgeHit,
  Move,
  Player,
  PlayerId,
  Round,
  Stats,
  Vow,
  VowKind,
} from "./types";

export interface Ctx {
  rng: Rng;
  content: Content;
  /** When each card was last played, in any room. */
  seen: Readonly<Record<string, number>>;
  /** This card has gone up. */
  played: (id: string) => void;
  /** Whether a player's phone is awake. */
  awake: (id: PlayerId) => boolean;
}

/** What a game says about a player's move: "same" if it changes nothing. */
export type Reply = "ok" | "same" | { refused: string };

export const refuse = (message: string): Reply => ({ refused: message });
/** For a move that belongs to another step. */
export const notNow = (): Reply => refuse("That isn't happening right now.");

export interface Game<R extends Round> {
  /** Builds the round. Runs before the title card, so nothing is asked yet. */
  deal(s: GameState, base: Base, ctx: Ctx): R;
  /** The title card is over: open the first step. */
  begin(s: GameState, r: R, ctx: Ctx): void;
  /** Who has done what the open step asks. */
  finished(s: GameState, r: R): PlayerId[];
  /** Who the open step is waiting for. */
  expected(s: GameState, r: R): PlayerId[];
  /** The open step is over, by the clock or because everybody is in. */
  close(s: GameState, r: R, ctx: Ctx): void;
  /** Everything on screen has been watched. Opens whatever comes next, or returns false if the game is over. */
  more(s: GameState, r: R, ctx: Ctx): boolean;
  act(s: GameState, r: R, me: PlayerId, action: Move, ctx: Ctx): Reply;
  /** Someone has left who may have been in the middle of something. */
  left?(s: GameState, r: R, id: PlayerId, ctx: Ctx): void;
}

/** The part of a round that every game shares. */
export type Base = Pick<Round, "participants" | "ready" | "beats" | "points" | "tally" | "applied">;

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export function activePlayers(s: GameState): Player[] {
  return s.players.filter((p) => p.role === "player" && !p.gone);
}

export function isGone(s: GameState, id: PlayerId): boolean {
  const p = s.players.find((x) => x.id === id);
  return !p || p.gone;
}

/** Everyone in this game who is still in the room. */
export function live(s: GameState, r: Pick<Round, "participants">): PlayerId[] {
  return r.participants.filter((id) => !isGone(s, id));
}

export function scoreOf(s: GameState, id: PlayerId): number {
  return s.players.find((p) => p.id === id)?.score ?? 0;
}

export const without = (ids: readonly PlayerId[], id: PlayerId | null): PlayerId[] => ids.filter((x) => x !== id);

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** Takes the next card that fits, and remembers that it has been played. */
export function draw<K extends keyof Content>(s: GameState, deck: K, ctx: Ctx, fits: (card: Content[K][number]) => boolean = () => true): Content[K][number] {
  type Card = Content[K][number];
  const cards = s.decks[deck] as Card[];
  let at = cards.findIndex(fits);
  if (at < 0) {
    // A very long night: start again with whatever isn't in hand.
    cards.push(...shuffle(ctx.content[deck] as Card[], ctx.rng));
    at = Math.max(0, cards.findIndex(fits));
  }
  const [card] = cards.splice(at, 1);
  ctx.played(card.id);
  return card;
}

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

/** Opens a step on the phones. */
export function ask<R extends Round>(s: GameState, r: R, step: R["step"], seconds: number): void {
  r.step = step;
  r.ready = [];
  r.beats = [];
  s.beat = 0;
  s.seconds = seconds;
  s.seq++;
}

/** Puts moments on the TV, one after another. */
export function show(s: GameState, r: Round, beats: Beat[]): void {
  r.step = "reveal";
  r.beats = beats;
  s.beat = 0;
  s.seq++;
  if (beats[0]?.t === "scores") applyPoints(s);
}

/* ------------------------------------------------------------------ */
/* Points                                                              */
/* ------------------------------------------------------------------ */

export function pay(r: Round, id: PlayerId, label: string, points: number): void {
  if (!points) return;
  const lines = (r.points[id] ??= []);
  // "Read Theo, read Rosa" adds up to one line.
  const same = lines.find((l) => l.label === label);
  if (same) same.points += points;
  else lines.push({ label, points });
}

export function count(r: Round, id: PlayerId, stat: keyof Stats, n = 1): void {
  const tally = (r.tally[id] ??= {});
  tally[stat] = (tally[stat] ?? 0) + n;
}

/** Adds the game's points to the scores. Happens once, when the points go up. */
export function applyPoints(s: GameState): void {
  const r = s.round;
  const beat = r?.beats.find((b) => b.t === "scores");
  if (!r || r.applied || beat?.t !== "scores") return;
  r.applied = true;
  for (const p of s.players) {
    const delta = beat.deltas[p.id];
    if (delta) p.score = Math.max(0, p.score + delta.total);
    for (const [key, n] of Object.entries(r.tally[p.id] ?? {}) as [keyof Stats, number][]) p.stats[key] += n;
  }
}

/* ------------------------------------------------------------------ */
/* Promises                                                            */
/* ------------------------------------------------------------------ */

export function swear(s: GameState, kind: VowKind, from: PlayerId, to: PlayerId): Vow {
  const vow: Vow = { id: s.nextNo++, from, to, kind, game: s.index, kept: null };
  s.vows.push(vow);
  return vow;
}

/** Hands out: was the promise kept? Pays both people, or hands the let-down one a Grudge. */
export function settle(s: GameState, r: Round, vow: Vow, kept: boolean): Grudge | null {
  if (vow.kept !== null) return null;
  vow.kept = kept;
  count(r, vow.from, kept ? "kept" : "broken");
  if (kept) {
    pay(r, vow.from, "Kept a promise", KEPT);
    pay(r, vow.to, "Was told the truth", KEPT);
    return null;
  }
  count(r, vow.to, "jilted");
  const grudge: Grudge = { id: s.nextNo++, holder: vow.to, against: vow.from, game: s.index, armed: null, spent: false };
  s.grudges.push(grudge);
  return grudge;
}

/* ------------------------------------------------------------------ */
/* The end of a game                                                   */
/* ------------------------------------------------------------------ */

/**
 * Grudges that go off now: whoever was let down takes half of what the other
 * one just won. However many go off at once, nobody loses more than half.
 */
function setOff(s: GameState, r: Round, fires: (g: Grudge) => boolean): GrudgeHit[] {
  const present = new Set(live(s, r));
  const won = (id: PlayerId) => (r.points[id] ?? []).reduce((sum, l) => sum + l.points, 0);
  const byTarget = new Map<PlayerId, Grudge[]>();
  for (const g of s.grudges) {
    if (g.spent || !fires(g)) continue;
    // Nothing to take, or nobody to take it: it keeps.
    if (!present.has(g.holder) || !present.has(g.against) || won(g.against) <= 0) {
      g.armed = null;
      continue;
    }
    byTarget.set(g.against, [...(byTarget.get(g.against) ?? []), g]);
  }
  // Everything is worked out from the winnings before any Grudge, so the order can't matter.
  const hits: GrudgeHit[] = [];
  for (const [against, grudges] of byTarget) {
    const each = Math.floor(won(against) / 2 / grudges.length / 5) * 5;
    for (const g of grudges) {
      g.spent = true;
      hits.push({ holder: g.holder, against, points: each });
    }
  }
  for (const hit of hits) {
    pay(r, hit.against, "Lost to a Grudge", -hit.points);
    pay(r, hit.holder, "Took with a Grudge", hit.points);
    count(r, hit.holder, "revenge", hit.points);
  }
  return hits;
}

/** The last thing any game shows: who won what. In the last game of the night, every Grudge still held goes off. */
export function scores(
  s: GameState,
  r: Round,
  fires: (g: Grudge) => boolean = (g) => g.game < s.index && (g.armed === s.index || s.index === s.playlist.length - 1),
): Beat {
  const grudges = setOff(s, r, fires);
  const deltas: Record<PlayerId, Delta> = {};
  for (const id of live(s, r)) {
    const lines = (r.points[id] ?? []).filter((l) => l.points !== 0);
    deltas[id] = { total: lines.reduce((sum, l) => sum + l.points, 0), lines };
  }
  return { t: "scores", deltas, grudges };
}

export function handedOut(grudges: readonly (Grudge | null)[]): { holder: PlayerId; against: PlayerId }[] {
  return grudges.filter((g): g is Grudge => g !== null).map(({ holder, against }) => ({ holder, against }));
}
