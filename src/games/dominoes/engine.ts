/**
 * Dominoes: dealing, turns, drawing and adding up. Everything that changes the
 * state is here. The line itself is in line.ts, what a screen may see is decided
 * in view.ts, and what is allowed in rules.ts.
 */

import { nextSeat } from "@/cards/tricks";
import { shuffle } from "@/game/rng";
import { by, placesBy, some, tell, turnClock, wins, type Talk } from "@/games/_shared/play";
import type { PlayerId, Results, Table } from "@/hub/contract";
import { endMatters, endsFor, fivesFor, lay, openNumbers, type End, type Placed } from "./line";
import { anyOf, isDouble, noneOf, pipsIn, starter, tileName, TILES, type Highest, type Tile } from "./tiles";

/** The tiles go round, and everybody has a first look. */
const DEAL_SECONDS = 3;
/** A drawn tile that didn't fit, before the next one is drawn. */
const DRAWN_SECONDS = 0.7;
/** A drawn tile that fits in one way only, before it plays itself. */
const FORCED_SECONDS = 1.3;
/** Somebody can't play and there is nothing to draw. */
const PASS_SECONDS = 1.6;
/** The last tile has landed, or the line is stuck. */
const END_SECONDS = 3;
/** Everybody's tiles are turned over and counted. */
const SCORE_SECONDS = 7;
/** Drawing needs no thought, so with a turn clock it gets less of it. */
const DRAW_CLOCK = 0.4;

/** Tiles each: seven for two players, five for everybody else. */
export const tilesEach = (players: number): number => (players === 2 ? 7 : 5);

/** Which set they play with. Double-six has 28 tiles, too few to go round five players and leave something to draw. */
export const setFor = (players: number): Highest => (players > 4 ? 9 : 6);

/** The value of the option "One hand". */
const ONE_HAND = 1;

/** The last thing that moved, so that the screens can show it moving. */
export type Happened =
  | { type: "deal" }
  /** `scored` is more than 0 only with "All fives". */
  | { type: "play"; who: PlayerId; tile: Tile; end: End; scored: number }
  /** Nobody else knows which tile it was. */
  | { type: "draw"; who: PlayerId }
  | { type: "pass"; who: PlayerId };

/** "out": somebody ran out of tiles. "stuck": nobody could play any more. "target": "All fives" won somebody the match there and then. */
export type How = "out" | "stuck" | "target";

/** One finished hand, as it is written on the score sheet. */
export interface HandRecord {
  how: How;
  /** More than one only if the line got stuck and the lightest hands weighed the same. */
  winners: PlayerId[];
  /** What the hand itself was worth, to each of the winners. */
  won: number;
  /** Dots left in each hand. */
  pips: Record<PlayerId, number>;
  /** How many of those went to the winner: all of them, or what a hand held more than the lightest one. */
  pays: Record<PlayerId, number>;
  /** Scored along the way with "All fives". All zeros without it. */
  fives: Record<PlayerId, number>;
  /** Everything each player scored in this hand, fives included. */
  points: Record<PlayerId, number>;
}

export interface State extends Talk {
  /**
   * "deal": the tiles go round. "play" and "draw": it is `turn`'s turn to do
   * that. "drawn": they drew a tile that doesn't fit. "pass": they can neither
   * play nor draw. "end": the hand has just ended. "score": it is counted.
   */
  phase: "deal" | "play" | "draw" | "drawn" | "pass" | "end" | "score" | "over";
  /** Everybody, in seat order. */
  order: PlayerId[];
  /** Points that end the match, or 1 for a single hand. */
  target: number;
  /** Draw until you can play. If not, whoever can't play just passes. */
  drawing: boolean;
  /** The "All fives" option. */
  fives: boolean;
  /** The hand being played, from 1. */
  handNo: number;
  /** Counts every new moment, so that no two of them share a step(). */
  beat: number;
  /** Whose turn it is. After a hand: who played last. */
  turn: PlayerId;
  /** Secret, each to its owner. */
  hands: Record<PlayerId, Tile[]>;
  /** Face down, the next one last. Nobody ever sees these. */
  boneyard: Tile[];
  /** From left to right. */
  line: Placed[];
  /** The tile that `turn` drew last, until their turn is over. Secret. */
  drawn: Tile | null;
  /** How many tiles `turn` has drawn in this turn. */
  drew: number;
  /** `turn` took too long, or the host pressed Skip: the table finishes this turn for them. */
  late: boolean;
  /** Whoever passed the last time it was their turn. */
  passed: PlayerId[];
  /** Numbers that everybody at the table knows a player doesn't have, because they couldn't play on them. */
  lacks: Record<PlayerId, number[]>;
  /** For the match, this hand's fives included. */
  scores: Record<PlayerId, number>;
  /** Scored in this hand with "All fives". */
  fivesNow: Record<PlayerId, number>;
  last: Happened;
  /** How this hand ended, and by whose doing. Null while it is being played. */
  ended: { how: How; who: PlayerId | null } | null;
  /** Every finished hand of the match. */
  sheet: HandRecord[];
}

/* ------------------------------------------------------------------ */
/* Questions about the hand                                            */
/* ------------------------------------------------------------------ */

const fits = (s: State, tile: Tile): boolean => endsFor(s.line, tile).length > 0;

export const canPlay = (s: State, id: PlayerId): boolean => s.hands[id].some((tile) => fits(s, tile));

const canDraw = (s: State): boolean => s.drawing && s.boneyard.length > 0;

/**
 * True if the tile in play was drawn just now and can go to one place only.
 * Whoever had to draw has nothing else that fits, and everybody knows it, so
 * there is nothing to decide. (If it fits both ends they are asked, which gives
 * the tile away a moment early. It is on its way to the table anyhow.)
 *
 * Two other moves are just as forced and are left to the player all the same.
 * Playing somebody's only fitting tile for them would tell the table that they
 * hold no other. And nobody's last tile is taken out of their fingers: putting
 * that one down is what the whole game is for.
 */
export const isForced = (s: State): boolean => s.phase === "play" && s.drawn !== null && !endMatters(s.line, s.drawn, s.fives);

/**
 * Nobody can play and nobody ever will. Either there is nothing left to draw,
 * or what is left won't help: that only happens when every tile with the open
 * number is in the line for everybody to see.
 */
function isStuck(s: State): boolean {
  const left = [...Object.values(s.hands).flat(), ...(canDraw(s) ? s.boneyard : [])];
  return !left.some((tile) => fits(s, tile));
}

const hasWon = (s: State, id: PlayerId): boolean => s.target !== ONE_HAND && s.scores[id] >= s.target;

/** The match is over once the hand that has been counted is put away. */
export const isLastHand = (s: State): boolean => s.target === ONE_HAND || s.order.some((id) => hasWon(s, id));

/**
 * Who is where in the match. A single hand can be worth nothing, if all that is
 * left is the double blank, so there whoever won it goes before anybody else
 * with the same score.
 */
export function standings(s: State): Results["places"] {
  const winners = s.target === ONE_HAND ? (s.sheet.at(-1)?.winners ?? []) : [];
  const ranked = Object.fromEntries(s.order.map((id) => [id, s.scores[id] + (winners.includes(id) ? 0.5 : 0)]));
  return placesBy(ranked).map((p) => ({ ...p, score: s.scores[p.id] }));
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

const zeros = (order: readonly PlayerId[]): Record<PlayerId, number> => Object.fromEntries(order.map((id) => [id, 0]));

export function newMatch(order: PlayerId[], table: Table): State {
  const s: State = {
    phase: "deal",
    order,
    target: Number(table.options.target),
    drawing: table.options.draw !== "block",
    fives: table.options.fives === true,
    handNo: 1,
    beat: 0,
    turn: order[0],
    hands: {},
    boneyard: [],
    line: [],
    drawn: null,
    drew: 0,
    late: false,
    passed: [],
    lacks: {},
    scores: zeros(order),
    fivesNow: zeros(order),
    last: { type: "deal" },
    ended: null,
    sheet: [],
    news: [],
  };
  return deal(s, table);
}

function deal(s: State, table: Table): State {
  const tiles = shuffle(TILES[setFor(s.order.length)], table.rng);
  const each = tilesEach(s.order.length);
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, tiles.slice(i * each, (i + 1) * each)]));
  s.boneyard = tiles.slice(s.order.length * each);
  s.line = [];
  s.drawn = null;
  s.drew = 0;
  s.late = false;
  s.passed = [];
  s.ended = null;
  s.lacks = Object.fromEntries(s.order.map((id) => [id, []]));
  s.fivesNow = zeros(s.order);
  s.last = { type: "deal" };
  s.phase = "deal";
  s.beat++;
  const rest = s.drawing ? `, and ${s.boneyard.length} in the boneyard` : `. The other ${s.boneyard.length} sit this one out`;
  tell(s, `${each} tiles each${rest}.`, { sound: "shuffle" });
  table.timer(DEAL_SECONDS);
  return s;
}

/** Everybody has seen their tiles. The first one is not a choice, so it plays itself. */
export function openHand(s: State, table: Table): State {
  const first = starter(Object.values(s.hands).flat());
  s.turn = s.order.find((id) => s.hands[id].includes(first))!;
  const has = `${by(s.turn)} has the ${tileName(first)}`;
  return put(s, first, "right", isDouble(first) ? `${has} and starts with it` : `Nobody has a double. ${has}, the heaviest tile, and starts`, table);
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** Gives `who` the turn: to play, to draw, or to do neither. */
function ask(s: State, who: PlayerId, table: Table): State {
  if (who !== s.turn) {
    s.drawn = null;
    s.drew = 0;
    s.late = false;
  }
  s.turn = who;
  s.passed = s.passed.filter((id) => id !== who);
  s.beat++;
  if (canPlay(s, who)) {
    s.phase = "play";
    if (isForced(s)) table.timer(FORCED_SECONDS);
    else turnClock(table);
    return s;
  }
  s.lacks[who] = [...new Set([...s.lacks[who], ...openNumbers(s.line)])];
  if (canDraw(s)) {
    s.phase = "draw";
    turnClock(table, DRAW_CLOCK);
    return s;
  }
  s.phase = "pass";
  s.passed.push(who);
  table.timer(PASS_SECONDS);
  return s;
}

/** Whoever's turn it is plays `tile` at `end`, which has been checked. */
export function play(s: State, tile: Tile, end: End, table: Table): State {
  return put(s, tile, end, `${by(s.turn)} plays the ${tileName(tile)}`, table);
}

/** Puts a tile down, says so, and works out what comes next. `line` is how the sentence begins. */
function put(s: State, tile: Tile, end: End, line: string, table: Table): State {
  const who = s.turn;
  s.line = lay(s.line, tile, end, who);
  s.hands[who] = s.hands[who].filter((x) => x !== tile);
  s.drawn = null;
  const scored = s.fives ? fivesFor(s.line) : 0;
  s.scores[who] += scored;
  s.fivesNow[who] += scored;
  s.last = { type: "play", who, tile, end, scored };

  const left = s.hands[who].length;
  const paid = scored ? ` for ${scored} points` : "";
  const after = left === 0 ? " and is out" : left === 1 ? " and has one tile left" : "";
  // Only "All fives" gets anybody there in the middle of a hand. Whoever goes out as well takes the dots first.
  const there = left > 0 && hasWon(s, who);
  const won = there ? ` That makes ${s.scores[who]}, and wins the match.` : "";
  const sound = left === 0 || there ? "win" : scored ? "chips" : left === 1 ? "knock" : "card";
  tell(s, `${line}${paid}${after}.${won}`, { sound, who });
  if (left === 0) return finish(s, "out", who, table);
  if (there) return finish(s, "target", who, table);
  return isStuck(s) ? stuck(s, table) : ask(s, nextSeat(s.order, who), table);
}

/** Whoever's turn it is can't play, and takes one tile from the boneyard. */
export function draw(s: State, table: Table): State {
  const who = s.turn;
  const tile = s.boneyard.pop()!;
  s.hands[who].push(tile);
  s.drawn = tile;
  s.drew++;
  s.last = { type: "draw", who };
  const fitting = fits(s, tile);
  tell(s, drawLine(s, fitting), { sound: "draw", who });
  if (fitting) return ask(s, who, table);

  // What they were known not to have may just have come in. Not the open numbers, though: this one didn't fit.
  s.lacks[who] = [...new Set(openNumbers(s.line))];
  if (isStuck(s)) return stuck(s, table);
  if (!s.boneyard.length) return ask(s, who, table);
  s.phase = "drawn";
  s.beat++;
  table.timer(DRAWN_SECONDS);
  return s;
}

function drawLine(s: State, fitting: boolean): string {
  const who = by(s.turn);
  if (!s.boneyard.length) return `${who} draws the last tile in the boneyard, and it ${fitting ? "fits" : "doesn't fit either"}.`;
  if (fitting) return s.drew === 1 ? `${who} draws a tile, and it fits.` : `${who} draws another, and this one fits.`;
  if (s.drew === 1) return `${who} can't play and draws a tile.`;
  return `${who} draws another. That makes ${s.drew}${s.drew >= 5 ? ", and still nothing" : ""}.`;
}

/**
 * The tile that didn't fit has been seen. Same player again. People press for
 * every tile, which is half the fun. Nobody wants to wait for a computer to do
 * that, and it can take a dozen tiles.
 */
export function drawOn(s: State, table: Table): State {
  const seat = table.seats.find((x) => x.id === s.turn);
  return s.late || seat?.bot || seat?.gone ? draw(s, table) : ask(s, s.turn, table);
}

/** The pass has been watched, and the turn goes on. */
export function passOn(s: State, table: Table): State {
  s.last = { type: "pass", who: s.turn };
  tell(s, `${by(s.turn)} has ${noneOf(openNumbers(s.line))}, and passes.`, { sound: "knock", who: s.turn });
  return ask(s, nextSeat(s.order, s.turn), table);
}

/* ------------------------------------------------------------------ */
/* The end of a hand                                                   */
/* ------------------------------------------------------------------ */

/** The line is stuck, so the hand is over although everybody still holds something. */
function stuck(s: State, table: Table): State {
  const open = openNumbers(s.line);
  const why = canDraw(s) ? `That was the last tile with ${anyOf(open)}, so nobody can play any more.` : `Nobody has ${anyOf(open)}, so the line is stuck.`;
  tell(s, why, { sound: "bad" });
  return finish(s, "stuck", null, table);
}

function finish(s: State, how: How, who: PlayerId | null, table: Table): State {
  s.ended = { how, who };
  s.phase = "end";
  s.beat++;
  table.timer(END_SECONDS);
  return s;
}

/**
 * First out takes the dots in all the other hands. If the line is stuck, the
 * lightest hand takes what each of the others holds more than it does. Equally
 * light hands share that; nobody wants to keep score in halves, so a point that
 * can't be split is lost. If "All fives" has decided the match, the dots don't
 * count any more.
 */
export function count(s: State, table: Table): State {
  const { how, who } = s.ended!;
  const pips = Object.fromEntries(s.order.map((id) => [id, pipsIn(s.hands[id])]));
  // Whoever is out holds nothing, so this is also right for them: every other hand pays all it has.
  const lightest = Math.min(...Object.values(pips));
  const pays = Object.fromEntries(s.order.map((id) => [id, how === "target" ? 0 : pips[id] - lightest]));
  const winners = who ? [who] : s.order.filter((id) => pips[id] === lightest);
  const total = Object.values(pays).reduce((sum, n) => sum + n, 0);
  const each = Math.floor(total / winners.length);
  for (const id of winners) s.scores[id] += each;

  const points = Object.fromEntries(s.order.map((id) => [id, s.fivesNow[id] + (winners.includes(id) ? each : 0)]));
  s.sheet.push({ how, winners, won: each, pips, pays, fives: { ...s.fivesNow }, points });
  s.phase = "score";
  s.beat++;
  tell(s, scoreLine(s.sheet.at(-1)!), { sound: "good", ...(winners.length === 1 ? { who: winners[0] } : {}) });
  table.timer(SCORE_SECONDS);
  return s;
}

/** "{p1}", "{p1} and {p2}", "{p1}, {p2} and {p3}" */
const names = (ids: readonly PlayerId[]): string => (ids.length === 1 ? by(ids[0]) : `${ids.slice(0, -1).map(by).join(", ")} and ${by(ids.at(-1)!)}`);

/** "{p2} takes 34 points for the dots in the other hands." */
export function scoreLine({ how, winners, won }: HandRecord): string {
  const who = names(winners);
  if (how === "target") return `${who} has all the points it takes, so the dots that are left don't count.`;
  if (how === "out") return won ? `${who} takes ${some(won, "point")} for the dots in the other hands.` : `${who} is out, but there isn't a dot left to be paid for.`;
  if (winners.length === 1) return `${who} has the lightest hand and wins the difference, ${some(won, "point")}.`;
  return won ? `${who} are equally light and share the difference, ${some(won, "point")} each.` : `${who} are equally light, and there is nothing to share.`;
}

/** The scores have been read: another hand, or the match is over. */
export function nextHand(s: State, table: Table): State {
  if (!isLastHand(s)) {
    s.handNo++;
    return deal(s, table);
  }
  s.phase = "over";
  s.beat++;
  const places = standings(s);
  tell(s, `${names(places.filter((p) => p.place === 1).map((p) => p.id))} ${wins(places)}.`, { sound: "win" });
  return s;
}
