/** How long everything stays on screen, and the running order. The hub stretches it all for a relaxed table. */

import type { Beat, ClientView, GameKind, GameState, Round } from "./types";

/** The show always runs in this order: simple first, promises in the middle, money last. */
export const GAME_ORDER: readonly GameKind[] = ["speed", "price", "button", "identity", "dive", "cut"];
export const SHORT_SHOW: readonly GameKind[] = ["speed", "price", "button", "cut"];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const reading = (text: string) => text.length / 15;

/** Seconds between two tags, two votes, two book rows. The TV animates on the same beat. */
export const STAGGER = { tag: 1.5, vote: 1.3, hand: 1.1, book: 0.45 } as const;

export function beatSeconds(beat: Beat): number {
  switch (beat.t) {
    case "cast":
      return 9;
    case "rule":
      return 17;
    case "vows":
      return clamp(5 + beat.rows.length * 1.2, 5, 10);
    case "book":
      return clamp(4 + beat.pairs.length * STAGGER.book + beat.cells.length * 0.25, 8, 16);
    case "tags":
      return clamp(3.5 + beat.tags.length * STAGGER.tag, 7, 18);
    case "nextUp":
      return 6;
    case "paid":
      return 6;
    case "bang":
      return 4.5;
    case "hands":
      return clamp(4.5 + beat.rows.length * STAGGER.hand, 7, 16);
    case "unmask":
      return 8;
    case "verdict":
      return 10;
    case "count":
      return clamp(4.5 + beat.votes.length * STAGGER.vote, 8, 17);
    case "payout":
      return 7;
    case "ashes":
      return 7;
    case "scores":
      return 8 + (beat.grudges.length ? 3 : 0);
    case "palm":
      return clamp(4 + reading(beat.palm.heart + beat.palm.head + beat.palm.life + beat.palm.fortune), 11, 16);
    case "winner":
      return 14;
  }
}

/** A title card on its own, one that explains the game, and one that waits for a Grudge to be considered. */
export function introSeconds(explains: boolean, grudges: boolean): number {
  return explains ? 24 : grudges ? 11 : 6.5;
}

/** Whether the phones are being asked something, rather than the room watching. */
export function isInputStep(view: Pick<ClientView, "stage"> & { round: Pick<Round, "step"> | null }): boolean {
  return view.stage === "play" && !!view.round && view.round.step !== "reveal";
}

export function gameAt(s: GameState): GameKind | null {
  return s.playlist[s.index] ?? null;
}
