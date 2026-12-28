/**
 * Yacht (docs/TABLES.md): who may do what, and what each screen sees. The dice
 * and the cards are in engine.ts, the twelve boxes in boxes.ts, the computer
 * player in bot.ts.
 */

import { z } from "zod";
import { cap, some, winnersOf, wins, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table, type TableInfo } from "@/hub/contract";
import { decide } from "./bot";
import { BOX_HINTS, BOX_NAMES, BOXES, counting, DICE, entryWords, openBoxes, points, totalOf, type Box, type Card } from "./boxes";
import { afterShow, begin, cardBefore, fillBox, fillForTheLate, openCard, placeOf, roll, ROLLS, scored, standings, stillPlaying, totals, type State } from "./engine";

export type { Box } from "./boxes";
export type { State } from "./engine";

/**
 * Both moves say which roll they belong to. The step is the same all round, so
 * this is what stops a double tap from throwing the dice twice, and a tap on
 * dice that have changed since (a stand-in played while the phone was asleep).
 */
export type Move =
  /** `roll` is `mine.nextRoll`. `keep` lists the dice that stay, by position from 0. Empty for the first roll. */
  | { type: "roll"; roll: number; keep: number[] }
  /** `roll` is `mine.rolls`: the dice as they are now. */
  | { type: "score"; roll: number; box: Box };

/** One player, as everybody sees them. While a round is open this is how things stood when it began. */
export interface SeatInfo {
  id: PlayerId;
  /** They have filled a box this round. Which one stays a secret until the round is over. */
  done: boolean;
  /** Their card. Null is an empty box. */
  card: Record<Box, number | null>;
  /** How many boxes are filled. The game is over when this is `rounds` for everybody. */
  filled: number;
  total: number;
  /** Shared by equal totals, so it is 1 for everybody in the first round. */
  place: number;
  /** In front, alone or side by side: time for a crown. Nobody is while there are no points yet, or in a game for one. */
  leading: boolean;
}

/** What somebody did this round, once everybody may know. */
export interface Shown {
  id: PlayerId;
  /** Their dice, low to high. `counts` is false for the ones that bring nothing in this box. */
  dice: { face: number; counts: boolean }[];
  /** How many times they rolled, 1 to 3. */
  rolls: number;
  box: Box;
  /** "Full house" */
  name: string;
  points: number;
  /** "28 for a full house", "A zero in yacht" */
  line: string;
  /** The round ended before they chose, so it was filled in for them. */
  late: boolean;
  /** Five the same in the yacht box: time for a big moment. */
  yacht: boolean;
  /** Nobody got more this round. False for everybody if there were only zeros, or only one player. */
  best: boolean;
  /** Their total and place before this round, and now. */
  totalBefore: number;
  total: number;
  placeBefore: number;
  place: number;
}

/** One line of my own card. */
export interface Row {
  box: Box;
  /** "Four of a kind" */
  name: string;
  /** "Four the same: those four added up" */
  hint: string;
  /** What I have written here, or null while it is empty. This round's box is in, though nobody else sees it yet. */
  filled: number | null;
  /** I filled it this round. */
  fresh: boolean;
  /** What my dice would bring here right now, 0 included. Null if I can't fill it now. */
  now: number | null;
  /** For each of my dice, whether it would count here. Null if I can't fill it now. */
  counts: boolean[] | null;
  /** No open box pays more right now. Several can share it; none has it while everything pays 0. */
  most: boolean;
  /** Why I can't fill it now. Null if I can. */
  why: string | null;
}

/** The part of the view that only its owner gets. */
export interface Mine {
  /** My five dice, each in its own place all round. Empty before my first roll. */
  dice: number[];
  /** For each die: it stayed where it was at my last roll. The others have just been thrown. */
  kept: boolean[];
  /** How often I have rolled this round, 0 to 3. */
  rolls: number;
  /** How many rolls I have left this round. */
  rollsLeft: number;
  /** The number to send with my next roll. Null if I can't roll now, and `whyNoRoll` says so. */
  nextRoll: number | null;
  whyNoRoll: string | null;
  /** I have filled a box this round. */
  done: boolean;
  /** The twelve boxes in the order of the card. */
  rows: Row[];
  /** My total, this round's box included. */
  total: number;
  /** One line for the top of the phone: what to do now, or what I wrote down. */
  note: string;
}

export interface View {
  /** "roll": everybody plays at the same time. "show": the round is over, see `shown`. "over": the same, with a winner. */
  phase: State["phase"];
  /** From 1. A new number means that everybody starts with five fresh dice. */
  round: number;
  /** 12, or 6 for the quick game, where every player fills any six of the twelve boxes. */
  rounds: number;
  /** Everyone, in seat order. */
  seats: SeatInfo[];
  /** Everyone who has not filled a box yet this round. Empty once the round is over. */
  rolling: PlayerId[];
  /** What everybody rolled and wrote down, in seat order. Null while a round is open, stays after the last one. */
  shown: Shown[] | null;
  /** What just happened, oldest first. */
  news: News[];
  /** My own dice and card. Missing on the TV and for people who only watch. */
  mine?: Mine;
}

/* ------------------------------------------------------------------ */
/* What is allowed                                                     */
/* ------------------------------------------------------------------ */

/** Why somebody can't do anything at all right now. */
function whyWait(s: State, me: PlayerId, pocket: boolean): string | null {
  if (s.phase === "over") return "The game is over.";
  if (s.phase === "show") return pocket ? "This round is over. See what the others rolled." : "This round is over. Look up at the TV.";
  return s.turns[me].box ? "You have filled your box. Now wait for the others." : null;
}

function whyNoRoll(s: State, me: PlayerId, pocket: boolean): string | null {
  return whyWait(s, me, pocket) ?? (s.turns[me].rolls >= ROLLS ? "That was your last roll. Now fill a box." : null);
}

function whyNotBox(s: State, me: PlayerId, box: Box, pocket: boolean): string | null {
  const wait = whyWait(s, me, pocket);
  if (wait) return wait;
  if (s.cards[me][box] !== undefined) return `You have used ${BOX_NAMES[box].toLowerCase()} already. Pick an empty box.`;
  return s.turns[me].rolls === 0 ? "Roll the dice first." : null;
}

function play(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const turn = s.turns[me];
  if (move.type === "score") {
    const why = whyNotBox(s, me, move.box, !!table.pocket);
    if (why) return refuse(why);
    if (move.roll !== turn.rolls) return refuse("Your dice have changed. Have another look, then pick a box.");
    return fillBox(s, me, move.box, table);
  }
  const why = whyNoRoll(s, me, !!table.pocket);
  if (why) return refuse(why);
  if (move.roll !== turn.rolls + 1) return refuse("Your dice have changed. Have another look before you roll again.");
  if (turn.rolls === 0 && move.keep.length) return refuse("Roll all five dice first. Then you can keep some.");
  if (new Set(move.keep).size === DICE) return refuse("You are keeping all five. Let one go to roll again, or fill a box.");
  return roll(s, me, move.keep, table);
}

/* ------------------------------------------------------------------ */
/* What each screen sees                                               */
/* ------------------------------------------------------------------ */

const wholeCard = (card: Card) => Object.fromEntries(BOXES.map((box) => [box, card[box] ?? null])) as Record<Box, number | null>;

function seatInfo(s: State, id: PlayerId): SeatInfo {
  const card = openCard(s, id);
  const total = totalOf(card);
  const place = placeOf(totals(s, openCard), id);
  return {
    id,
    done: s.turns[id].box !== null,
    card: wholeCard(card),
    filled: BOXES.length - openBoxes(card).length,
    total,
    place,
    leading: place === 1 && total > 0 && s.order.length > 1,
  };
}

function shown(s: State): Shown[] {
  const most = Math.max(...s.order.map((id) => scored(s, id)));
  const [before, after] = [totals(s, cardBefore), totals(s, openCard)];
  return s.order.map((id) => {
    const turn = s.turns[id];
    const box = turn.box!;
    const score = scored(s, id);
    const dice = [...turn.dice].sort((a, b) => a - b);
    const counts = counting(box, dice);
    return {
      id,
      dice: dice.map((face, i) => ({ face, counts: counts[i] })),
      rolls: turn.rolls,
      box,
      name: BOX_NAMES[box],
      points: score,
      line: cap(entryWords(box, score)),
      late: turn.late,
      yacht: box === "yacht" && score > 0,
      best: s.order.length > 1 && score > 0 && score === most,
      totalBefore: before[id],
      total: after[id],
      placeBefore: placeOf(before, id),
      place: placeOf(after, id),
    };
  });
}

function mineOf(s: State, me: PlayerId, pocket: boolean): Mine {
  const turn = s.turns[me];
  const noRoll = whyNoRoll(s, me, pocket);
  const rows = BOXES.map((box): Row => {
    const why = whyNotBox(s, me, box, pocket);
    return {
      box,
      name: BOX_NAMES[box],
      hint: BOX_HINTS[box],
      filled: s.cards[me][box] ?? null,
      fresh: turn.box === box,
      now: why ? null : points(box, turn.dice),
      counts: why ? null : counting(box, turn.dice),
      most: false,
      why,
    };
  });
  const most = Math.max(...rows.map((row) => row.now ?? 0));
  for (const row of rows) row.most = most > 0 && row.now === most;
  return {
    dice: turn.dice,
    kept: turn.kept,
    rolls: turn.rolls,
    rollsLeft: ROLLS - turn.rolls,
    nextRoll: noRoll ? null : turn.rolls + 1,
    whyNoRoll: noRoll,
    done: turn.box !== null,
    rows,
    total: totalOf(s.cards[me]),
    note: noteFor(s, me),
  };
}

function noteFor(s: State, me: PlayerId): string {
  const turn = s.turns[me];
  if (turn.box) {
    const words = entryWords(turn.box, scored(s, me));
    if (turn.late) return `The round ended before you chose, so this was written down for you: ${words}.`;
    if (turn.rolls === ROLLS && !openBoxes(s.cards[me]).length) return `You had one box left, so it filled itself: ${words}.`;
    return `You wrote down ${words}.`;
  }
  if (turn.rolls === 0) return "Roll all five dice.";
  if (turn.rolls === ROLLS) return "That was your last roll. Fill a box.";
  return `Keep what you like and roll the rest, or fill a box. You have ${some(ROLLS - turn.rolls, "roll")} left.`;
}

function viewFor(s: State, me: PlayerId | null, table: Pick<TableInfo, "pocket">): View {
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.rounds,
    seats: s.order.map((id) => seatInfo(s, id)),
    rolling: stillPlaying(s),
    shown: s.phase === "roll" ? null : shown(s),
    news: s.news,
    ...(me && s.turns[me] ? { mine: mineOf(s, me, !!table.pocket) } : {}),
  };
}

/* ------------------------------------------------------------------ */

function finish(s: State, seats: readonly Seat[]): Results | null {
  const places = standings(s);
  if (!places) return null;
  const how = places.length === 1 ? "finishes" : wins(places);
  return { places, headline: `${winnersOf(places, seats)} ${how} with ${places[0].score} points` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("roll"), roll: z.number().int().min(1).max(ROLLS), keep: z.array(z.number().int().min(0).max(DICE - 1)).max(DICE) }),
    z.object({ type: z.literal("score"), roll: z.number().int().min(0).max(ROLLS), box: z.enum(BOXES) }),
  ]),

  start: begin,

  move: play,

  timeout(s, table) {
    if (s.phase === "roll") return fillForTheLate(s, table);
    if (s.phase === "show") return afterShow(s, table);
    return s;
  },

  view: viewFor,

  // The same all round, because everybody plays at once. The number in each move does the rest.
  step: (s) => `${s.phase}:${s.round}`,

  waiting: (s) => (s.phase === "roll" ? stillPlaying(s) : []),

  // Without this round's boxes until everybody may see them.
  scores: (s) => totals(s, openCard),

  results: finish,

  bot: (view) => decide(view),
});
