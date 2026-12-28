/** Dominoes: which moves are allowed, and what the screens are told. The rules as played here are in docs/TABLES.md. */

import { z } from "zod";
import { by, idsOf, some, tell, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { chooseMove } from "./bot";
import * as game from "./engine";
import type { Happened, HandRecord, How, State } from "./engine";
import { endMatters, endsFor, openNumbers, type End, type Placed } from "./line";
import { anyOf, tileName, type Highest, type Tile } from "./tiles";
import { viewFor } from "./view";

export type { Happened, HandRecord, How, State } from "./engine";
export type { End, Placed } from "./line";
export type { Tile } from "./tiles";

export type Move =
  /** `end` may be left out unless `choose` is set for that tile (see MyTile). */
  | { type: "play"; tile: Tile; end?: End }
  /** Take one tile from the boneyard. */
  | { type: "draw" };

/* ------------------------------------------------------------------ */
/* What the screens get                                                */
/* ------------------------------------------------------------------ */

/** One of the two places where a tile can be put down. */
export interface OpenEnd {
  /** The number to match, from 0 (blank). */
  number: number;
  /** A double lies there. */
  double: boolean;
  /** What it counts for with "All fives": both halves of a double. The opening tile is both ends at once, with one half each. */
  counts: number;
}

/** What everybody can see of one player. */
export interface PlayerView {
  /** How many tiles they hold. */
  tiles: number;
  /** For the match. Points from "All fives" are in it at once, the rest after the hand. */
  score: number;
  /** Place in the match so far, 1 for the lead. Equal scores share one. */
  place: number;
  /** Scored in this hand with "All fives". 0 without that option. */
  fives: number;
  /** They couldn't play or draw the last time it was their turn, or can't right now. */
  passed: boolean;
  /** Tiles drawn so far in the turn that is going on. 0 for everybody else. */
  drew: number;
  /**
   * Numbers that everybody knows they don't have, lowest first, because they
   * couldn't play on them. No secret: it is what a good player remembers.
   */
  lacks: number[];
}

/** One way to put a tile down. */
export interface Fit {
  end: End;
  /** The open number it would leave at that end. */
  leaves: number;
  /** What it would pay with "All fives". 0 without that option. */
  scores: number;
}

/** A tile in my hand. */
export interface MyTile {
  tile: Tile;
  /** The two numbers, the higher one first: 6 and 4. */
  a: number;
  b: number;
  /** "six-four", "double three" */
  name: string;
  /** Where it fits on the line as it is now, also while somebody else is playing. Empty: nowhere. */
  fits: Fit[];
  /** I can play it right now. */
  playable: boolean;
  /** It fits both ends and that makes a difference, so ask which. Otherwise send the move without an end. */
  choose: boolean;
  /** Why I can't play it, for when I tap it. Null if I can. */
  why: string | null;
}

/** What only the owner of a hand is told. */
export interface MyView {
  /** My tiles, sorted for holding: the highest number first. */
  hand: MyTile[];
  /** The dots on them, which is what they cost if somebody else goes out. */
  pips: number;
  /** It is my turn, nothing fits, and I have to press Draw. */
  draw: boolean;
  /** The tile I drew last, until my turn is over. Worth a highlight. */
  drawn: Tile | null;
}

/** One line of the summary after a hand. */
export interface SummaryRow {
  id: PlayerId;
  /** What they were left with, face up. Empty for whoever went out. */
  tiles: Tile[];
  /** The dots on those. */
  pips: number;
  /** How many of those went to the winner. All of them if somebody went out; what they held more than the lightest hand if the line got stuck. */
  pays: number;
  /** They won the hand. */
  won: boolean;
  /** Scored along the way with "All fives". Included in `points`. */
  fives: number;
  /** Everything they scored in this hand. */
  points: number;
  /** For the match, this hand included. */
  total: number;
  /** Place in the match, this hand included. */
  place: number;
}

/** Texts name players by id in braces, "{p2}", exactly like the news. */
export interface View {
  /**
   * "deal": the tiles go round. "play": `turn` puts a tile down. "draw": `turn`
   * can't, and has to draw. "drawn": they drew one that doesn't fit; a short
   * look. "pass": they can neither play nor draw. "end": the hand has just
   * ended (see `ended`). "score": the tiles are turned over and counted.
   * "over": the match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** Points that end the match, or null if it is a single hand. */
  target: number | null;
  /** The highest number in the set they play with: 6, or 9 with five players and more. */
  highest: Highest;
  /** Whoever can't play draws until they can. If not, they just pass. */
  drawing: boolean;
  /** "All fives" is on. */
  fives: boolean;
  /** Whose turn it is, from "play" to "pass". Null in the other phases. */
  turn: PlayerId | null;
  /** Who comes after them. */
  next: PlayerId | null;
  /** The tile that was just drawn fits in one way only, so it plays itself after a moment. */
  forced: boolean;
  /** One line about what is going on, written to whoever is looking. After a hand it tells a player what the hand did for them; `summary.line` is the same for all. */
  prompt: string;
  /** The tiles on the table from left to right, each turned the way it lies there. */
  line: Placed[];
  /** Where in `line` the first tile of the hand is. The line grows away from it on both sides, so it can stay put. -1 before the first tile. */
  first: number;
  /** The two ends that can be played on. Null before the first tile. */
  ends: Record<End, OpenEnd> | null;
  /** What has to be matched, in words: "a five or a two". Empty before the first tile. */
  wanted: string;
  /** With "All fives": what the ends add up to now. Null without it, and before the first tile. */
  total: number | null;
  /** How many tiles are left to draw. In a game without drawing: how many stay out of it. */
  boneyard: number;
  /** Everybody at the table, by id. */
  players: Record<PlayerId, PlayerView>;
  /** The last thing that happened, for showing it move. A pass appears here once it is over; until then see `phase`. */
  last: Happened;
  /** The running commentary, newest last. */
  news: News[];
  /** Once the hand has ended: `who` went out, `who` reached the target with "All fives", or the line got stuck (`who` is null). */
  ended: { how: How; who: PlayerId | null } | null;
  /** The hand that has just been counted. Only in the phases "score" and "over". */
  summary: {
    /** "{p2} takes 34 points for the dots in the other hands." */
    line: string;
    how: How;
    winners: PlayerId[];
    /** Best total first. */
    rows: SummaryRow[];
    /** The match is over with this hand. */
    final: boolean;
  } | null;
  /** The score sheet: every finished hand of the match, oldest first. */
  sheet: HandRecord[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function tryPlay(s: State, me: PlayerId, tile: Tile, end: End | undefined, table: Table): State | Refusal {
  if (!s.hands[me].includes(tile)) return refuse("You don't have that tile. Pick one from your hand.");
  if (s.phase === "draw") return refuse("Nothing in your hand fits. Draw a tile.");
  const ends = endsFor(s.line, tile);
  if (!ends.length) return refuse(`The ${tileName(tile)} doesn't fit. You need ${anyOf(openNumbers(s.line))}.`);
  if (end && !ends.includes(end)) return refuse(`The ${tileName(tile)} doesn't fit there. Put it at the other end.`);
  if (!end && endMatters(s.line, tile, s.fives)) return refuse(`The ${tileName(tile)} fits both ends. Choose one.`);
  return game.play(s, tile, end ?? ends[0], table);
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.phase === "deal") return refuse("The tiles are still going round. One moment.");
  if (s.phase === "end" || s.phase === "score") return refuse(`This hand is over. ${table.pocket ? "The" : "Look up, the"} dots are being counted.`);
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (s.phase === "drawn") return refuse("That one doesn't fit. You can draw again in a moment.");
  if (s.phase === "pass") return refuse("You can't play this time, so you pass.");
  if (move.type === "play") return tryPlay(s, me, move.tile, move.end, table);
  return s.phase === "draw" ? game.draw(s, table) : refuse("You have a tile that fits. Play it instead of drawing.");
}

/** Time is up for whoever's turn it is: the computer plays what it would have played in their seat. */
function playFor(s: State, table: Table): State {
  const who = s.turn;
  if (!game.isForced(s) && !s.late) {
    s.late = true;
    tell(s, `The table plays for ${by(who)}.`, { who });
  }
  return act(s, who, chooseMove(viewFor(s, who), who)!, table) as State;
}

function results(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const places = game.standings(s);
  const best = places[0].score!;
  return { places, headline: `${winnersOf(places, seats)} ${wins(places)}${best ? ` with ${some(best, "point")}` : ""}` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("play"), tile: z.string().length(2), end: z.enum(["left", "right"]).optional() }),
    z.object({ type: z.literal("draw") }),
  ]),

  start: (table) => game.newMatch(idsOf(table), table),

  move: act,

  timeout(s, table) {
    switch (s.phase) {
      case "deal":
        return game.openHand(s, table);
      case "play":
      case "draw":
        return playFor(s, table);
      case "drawn":
        return game.drawOn(s, table);
      case "pass":
        return game.passOn(s, table);
      case "end":
        return game.count(s, table);
      case "score":
        return game.nextHand(s, table);
      default:
        return s;
    }
  },

  view: (s, me) => viewFor(s, me),

  step: (s) => `${s.phase}:${s.handNo}:${s.beat}`,

  // Nobody is kept waiting for a tile that plays itself.
  waiting: (s) => ((s.phase === "play" || s.phase === "draw") && !game.isForced(s) ? [s.turn] : []),

  scores: (s) => s.scores,

  results,

  bot: (view, me) => chooseMove(view, me),
});
