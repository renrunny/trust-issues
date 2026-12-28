/**
 * The contract between the hub and a game.
 *
 * The hub owns the room: who is in it, the code, the clock, pausing, skipping,
 * reconnecting, computer players, the scoreboard for the night and the way back
 * to the shelf. A game owns its rules and its two screens. Everything a game
 * needs to implement is in this file; docs/HUB.md explains it with an example.
 *
 * This file has no runtime dependencies and is safe to import from anywhere.
 */

import type { ComponentType } from "react";
import type { ZodType } from "zod";
import type { Rng } from "@/game/rng";

/** "p3" for a person, "b1" for a computer player. Stable for the whole night. */
export type PlayerId = string;

/* ------------------------------------------------------------------ */
/* meta.ts: what the shelf knows about a game                          */
/* ------------------------------------------------------------------ */

export type OptionValue = string | number | boolean;
export type Options = Record<string, OptionValue>;

export type OptionSpec =
  | {
      type: "choice";
      key: string;
      label: string;
      /** One line under the label, when the label can't say it all. */
      hint?: string;
      choices: { value: string | number; label: string }[];
      default: string | number;
    }
  | { type: "toggle"; key: string; label: string; hint?: string; default: boolean };

/**
 * What changes about a game when it is played without a TV, on phones alone.
 * Whatever is left out is the same as with a TV.
 */
export interface PocketMeta {
  /** Replaces the numbers in `players`. */
  players?: Partial<GameMeta["players"]>;
  minutes?: number;
  /** Replaces the whole list. For lines that speak of the TV. */
  howto?: string[];
  tagline?: string;
  /** The game is about the person next to you, so the box page asks who sits where before it starts. */
  row?: true;
  /** Made for phones alone: never offered on a TV, and it needs no `Tv` screen. */
  only?: true;
}

export interface GameMeta {
  /** The folder name in src/games, e.g. "euchre". Lower case, digits and dashes. */
  id: string;
  title: string;
  /** One line on the box. Says what you do, not how good it is. */
  tagline: string;
  kind: "show" | "cards" | "dice" | "tiles" | "party" | "words" | "board";
  players: {
    /** People needed in the room, with computer players filling in where `bots` allows it. */
    min: number;
    /** Seats at the table. Anyone beyond this watches and is first in line next time. */
    max: number;
    /** The number it is best with, shown on the box. */
    best?: number;
    /**
     * Computer players may take seats: empty seats are filled up to this many.
     * Leave it out if the game is for people only.
     */
    fillTo?: number;
  };
  /** Roughly how long one game takes, shown on the box. */
  minutes: number;
  /** Shown on the box: "5 and up" and so on. */
  ages: number;
  /** Names of the sides, if this is a team game: seat 0 is on teams[0], seat 1 on teams[1], and so on around the table. */
  teams?: string[];
  /** People arriving mid-game get a free seat straight away (roster() is called). Otherwise they watch until the next game. */
  lateJoin?: boolean;
  /**
   * Somebody whose phone has gone to sleep or who has left is played by the
   * computer until they are back. On unless set to false. Turn it off where a
   * made-up answer would spoil things, and let the clock deal with it.
   */
  standIn?: boolean;
  /** What the host can choose before starting. The hub draws the controls and remembers the answers for the night. */
  options?: OptionSpec[];
  /** How to play, in at most five short lines. Shown on the box page and on phones. */
  howto: string[];
  /** Set to "low" if the fewest points win, as in golf. Only for the house records. */
  scoring?: "low";
  /**
   * The game can be played on phones alone, with no TV in the room: at a bar,
   * on a train. Then its client has a `Pocket` screen. `true`: with the same
   * numbers as on a TV. Read it with pocketMeta() from "@/hub/facts".
   */
  pocket?: true | PocketMeta;
  /** "draft" keeps a game off the shelf of the live site; it still shows under `npm run dev`. */
  status: "ready" | "draft";
  /** Lower numbers stand further left on the shelf. Leave it out to be sorted by title after those. */
  order?: number;
  /** The game's own accent colour, e.g. "#34e8ad". Used for its spine, its frame and its buttons. */
  color: string;
  /**
   * "own": the game shows who is playing by itself, for example around a card
   * table, so the TV leaves out its row of players and gives Tv 76rem x 40rem.
   */
  seating?: "own";
  /** "own": the game's Tv draws the seconds itself, large, so the top bar leaves its small clock out. The last five still tick. */
  clock?: "own";
  /** While a hidden clock runs, the TV says "Something's ticking". Set to false where even that gives something away. */
  ticking?: false;
  /**
   * How often screens check for news while live pings are down, in ms. The
   * default (1500) suits taking turns; a fast game can ask for as little as 400.
   */
  pollMs?: number;
}

/* ------------------------------------------------------------------ */
/* rules.ts: the rules, on the server                                  */
/* ------------------------------------------------------------------ */

/** One place at the table. */
export interface Seat {
  id: PlayerId;
  name: string;
  /** Index into the cast of characters (see components/cast). */
  avatar: number;
  /** A computer player. */
  bot: boolean;
  /** Their phone has checked in within the last few seconds. Always true for a computer player. */
  connected: boolean;
  /** Left or was removed during this game. The seat stays so that hands and scores still add up. */
  gone: boolean;
}

/** What the hub hands to a game on every call. */
export interface Table {
  /** The server's clock in epoch ms. Never use Date.now() in rules. */
  readonly now: number;
  /** The only source of chance. Never use Math.random() in rules. */
  readonly rng: Rng;
  /** Everyone playing this game, in seat order. Fixed for the game, except that late joiners are added at the end. */
  readonly seats: readonly Seat[];
  /** The host's choices, complete with defaults. */
  readonly options: Readonly<Options>;
  /** How many games have been played in this room tonight, this one included. Handy for rotating who starts. */
  readonly gameNo: number;
  /**
   * There is no TV: every phone shows the table as well (see `Pocket`). For
   * rules that give a picture more time, or leave out a step that only makes
   * sense on a big screen.
   */
  readonly pocket?: boolean;
  /**
   * When each piece of content was last played, in any room (epoch ms), by the
   * ids this game passed to markSeen. Only filled in for start(); draw your
   * whole deck of questions there.
   */
  readonly seen: Readonly<Record<string, number>>;
  /** Remembers that these questions have now been shown, so that no room gets them again soon. */
  markSeen(ids: readonly string[]): void;
  /**
   * Restarts the clock. When it runs out, or the host presses Skip, the hub
   * calls timeout(). `null` stops the clock. Without a call, a running clock
   * keeps running through move() and roster(), and is stopped after timeout().
   *
   * `hidden` clocks are never sent to any screen: views only learn that one is
   * burning. The hub also stretches clocks when the host picked relaxed pace.
   *
   * `steady` is a timeline and not a deadline, for a song or a race: it is
   * never stretched or extended, and the hub draws no countdown for it.
   * Pausing still works, so take the time from `clock.elapsed`, not `now`.
   *
   * `quiet` clocks don't tick aloud in their last five seconds, for a step in
   * which the room has to listen.
   */
  timer(seconds: number | null, opts?: { hidden?: boolean; steady?: boolean; quiet?: boolean }): void;
  /**
   * The clock that is running, pauses already taken out. In timeout() it is
   * the one that has just run out. view() and bot() get null for a hidden one.
   */
  readonly clock: ClockInfo | null;
}

/** In seconds. `total` includes what the pace and extra time have added. */
export interface ClockInfo {
  elapsed: number;
  total: number;
  steady: boolean;
}

/** What a game is told when it only has to describe itself. */
export type TableInfo = Pick<Table, "now" | "seats" | "options" | "gameNo" | "pocket" | "clock">;

/** Turn a move away. `message` is shown to the player, so write it for them. */
export interface Refusal {
  refused: string;
}

export function refuse(message: string): Refusal {
  return { refused: message };
}

export function isRefusal(x: unknown): x is Refusal {
  return typeof x === "object" && x !== null && "refused" in x;
}

export interface Results {
  /** Everyone who played. 1 is the winner; ties and team-mates share a place. */
  places: { id: PlayerId; place: number; score?: number }[];
  /** The last line on the TV and in tonight's history: "Ana and Bo win, 10 to 7". */
  headline: string;
  /**
   * For games that everybody plays on the same side: how it went for all of
   * them. "won" pays like a shared first place. "lost" is worth one crown each
   * for having played and is nobody's win, whatever `places` says. Somebody who
   * plays all alone gets one crown for it as well, unless this says "won".
   */
  together?: "won" | "lost";
  /**
   * For games whose last picture has a surprise of its own, like a curtain that
   * opens on the winner: after how many seconds the hub may say who won, on the
   * TV and on the phones. Leave it out to say so at once.
   */
  after?: number;
}

/**
 * The rules of a game. Pure functions over a plain JSON state: no network, no
 * clock, no chance except through `table`, so that the same call gives the same
 * answer on any server and in the tests.
 *
 * `state` is always a private copy. Change it in place and return it, or return
 * a new one. It must survive JSON (no Map, Set, Date, undefined in arrays).
 */
export interface GameRules<S = unknown, M = unknown, V = unknown> {
  /** Every move a phone may send. Anything else is turned away before it reaches move(). */
  moves: ZodType<M>;

  /** Deal. Called when the host presses Start, and again for "play again". */
  start(table: Table): S;

  /**
   * One move by a seated player.
   *
   * The hub has already checked who is sending it, that it matches `moves`,
   * that the game isn't paused, that it was aimed at the current step() and
   * that it isn't a network repeat of the last one. Whether it is legal right
   * now is for the game to say.
   */
  move(state: S, me: PlayerId, move: M, table: Table): S | Refusal;

  /**
   * The clock ran out or the host pressed Skip: move things along. Play a
   * default for whoever is late, or turn to the next page of a reveal. Must
   * always make progress: calling it over and over has to finish the game.
   */
  timeout(state: S, table: Table): S;

  /**
   * Somebody left, or arrived late (with `lateJoin`). Most games can ignore a
   * leaver, because the hub plays for them from then on.
   */
  roster?(state: S, table: Table): S;

  /**
   * A pause is over: how many seconds of the running clock to play again. For
   * a count-in, a pattern to remember, anything that makes no sense from its
   * middle. 0 by default, and never further back than the clock's start. Only
   * go back over seconds in which nobody could do anything: what the state
   * says about them has happened, and would lie in the future.
   */
  rewind?(state: S, table: TableInfo): number;

  /**
   * What one screen may see right now. This is the privacy boundary: anything
   * returned here can be read by a curious teenager with developer tools.
   * `me` is null for the TV. Somebody in the room without a seat gets no view
   * at all, but a second screen may open the TV's page to watch along, so what
   * you send the TV can be read by whoever goes looking. That is fine for the
   * end of an animation, and not for anything people can still act on. In a
   * room without a TV every player is sent the TV's view next to their own.
   *
   * step(), waiting(), scores(), timer() and results() don't pass through it:
   * what they say goes to every screen as it is, so keep secrets out of them.
   */
  view(state: S, me: PlayerId | null, table: TableInfo): V;

  /**
   * A label for the current moment, e.g. "bid:3" or "trick:2:4". A move is
   * turned away as out of date if the label has changed since the screen was
   * drawn, so change it whenever old answers stop counting, and don't change
   * it while several people are answering the same thing.
   *
   * Every screen gets to read it: "pick:2", never "pick:2:queen of spades".
   */
  step(state: S): string;

  /**
   * Who the game is waiting for. Their phones buzz, the TV shows it, and
   * computer players among them are given their turn. Empty during reveals.
   * Everybody sees who is on this list, so being on it can't be a secret.
   */
  waiting(state: S): PlayerId[];

  /**
   * Optional: running points, shown under each name on the TV and at the top
   * of each phone. Everybody sees everybody's, so leave out what is a secret.
   */
  scores?(state: S): Readonly<Record<PlayerId, number>>;

  /** Null while the game is on. Standings once it is over; the state no longer changes after that. */
  results(state: S, seats: readonly Seat[]): Results | null;

  /**
   * A sensible move for `me`, decided from nothing but their own view, or null
   * if there is nothing to do. Plays the computer players, stands in for
   * sleeping phones, and plays whole games in the shared tests.
   */
  bot(view: V, me: PlayerId, rng: Rng, table: TableInfo): M | null;
}

/** Keeps the type arguments honest: `export default defineRules<State, Move, View>({...})`. */
export function defineRules<S, M, V>(rules: GameRules<S, M, V>): GameRules<S, M, V> {
  return rules;
}

/* ------------------------------------------------------------------ */
/* client.tsx: the two screens                                         */
/* ------------------------------------------------------------------ */

export interface SeatView extends Seat {
  /** Position at the table, from 0. */
  index: number;
  /** Index into meta.teams, or null. */
  team: number | null;
  /** The game is waiting for them. */
  waiting: boolean;
  /** Running points, if the game keeps any (see scores() in the rules). */
  score: number | null;
}

/** What both screens know about the table. */
export interface TableView {
  code: string;
  seats: SeatView[];
  /** Looks up a seat; never fails, so that names can be printed without checks. */
  who: (id: PlayerId) => SeatView;
  options: Options;
  step: string;
  gameNo: number;
  /** There is no TV in this room: the phones are all there is to look at. */
  pocket?: boolean;
  paused: boolean;
  /** True once results are in. */
  over: boolean;
  results: Results | null;
  /** The running clock, or null. For seconds that tick, use useClock() from "@/hub/kit". */
  clock: { deadline: number; total: number; steady?: true; breath?: true; quiet?: true } | null;
  /** A hidden clock is burning. */
  fuse: boolean;
  /** The server's clock as best this device can tell (epoch ms). */
  serverNow: () => number;
  /** Animations should be kept to simple fades. */
  calm: boolean;
}

/** `code` says why in one word: "offline", "stale" (that step is over), "not_now" (paused), "invalid" (the rules refused it). */
export type SendResult = { ok: true } | { ok: false; code?: string; message: string };

export interface TvProps<V = unknown> {
  view: V;
  table: TableView;
}

export interface PhoneProps<V = unknown, M = unknown> {
  view: V;
  table: TableView;
  me: SeatView;
  /** Sends a move. Retries by itself, and shows a refusal to the player; the result is there if the screen needs it. */
  send: (move: M) => Promise<SendResult>;
  /** A move is on its way. */
  busy: boolean;
}

export interface PocketProps<V = unknown, M = unknown> extends PhoneProps<V, M> {
  /** What the TV would have been sent: rules.view(state, null). Everybody at the table may see all of it. */
  tv: V;
}

interface TvClient<V, M> {
  /** Fills the space between the TV's top bar and its row of players: 76rem x 33rem (40 with `seating: "own"`). Nothing scrolls. */
  Tv: ComponentType<TvProps<V>>;
  /** Fills the phone below the top bar. Only shown to people who have a seat. */
  Phone: ComponentType<PhoneProps<V, M>>;
  /** Optional: a painted room behind the whole TV, frame included. It fills its parent and never moves the layout. */
  Backdrop?: ComponentType<TvProps<V>>;
  /**
   * The whole game on one phone, for a room without a TV: the table and
   * everybody round it, and below that what only this player may see. Drawn
   * instead of `Phone`. Needed if meta.ts says `pocket`. Same place and size
   * as `Phone`, and it shouldn't need to scroll while somebody has to act.
   */
  Pocket?: ComponentType<PocketProps<V, M>>;
}

/** A game that is never played on a TV (`pocket: { only: true }`). */
interface PocketClient<V, M> {
  Pocket: ComponentType<PocketProps<V, M>>;
  Tv?: undefined;
  Phone?: undefined;
  Backdrop?: undefined;
}

export type GameClient<V = unknown, M = unknown> = TvClient<V, M> | PocketClient<V, M>;

export function defineClient<V, M>(client: GameClient<V, M>): GameClient<V, M> {
  return client;
}
