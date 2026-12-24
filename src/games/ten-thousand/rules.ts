/**
 * Ten Thousand (docs/TABLES.md): who may do what, and what each screen sees.
 * What dice are worth is in scoring.ts, the odds are in odds.ts, the turns in
 * engine.ts and the computer player in bot.ts.
 */

import { z } from "zod";
import { by, idsOf, placesBy, tell, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Table } from "@/hub/contract";
import { chooseMove, play } from "./bot";
import { bank, diceToRoll, keep, land, leadersOf, looseDice, newGame, nextTurn, pointsToLevel, results, rollFresh, rollLeftovers, rollOn, topScore, valuesOf, winLine, type Leftovers, type Outcome, type Phase, type State } from "./engine";
import { chanceOfBust, chanceToGet, percent } from "./odds";
import { DICE, diceWords, everythingThatScores, groupsOf, labelOf, numberWord, pointsForSame, pointWords, waysToKeep, whyNothing, type Group } from "./scoring";

export type { Leftovers, Outcome, Phase, State } from "./engine";
export type { Group } from "./scoring";

export type Move =
  /** Throw the dice: six fresh ones at the start of a turn, after that the ones that are left. */
  | { type: "roll" }
  /** At the start of a turn, when there is an offer: play on with the dice and points of the last player. */
  | { type: "leftovers" }
  /**
   * Set these dice aside (places 0 to 5). Every one of them has to score. With
   * `then` the player goes straight on, so that one press does both.
   */
  | { type: "keep"; dice: number[]; then?: "roll" | "bank" }
  /** Stop, and add the points of this turn to the score. */
  | { type: "bank" };

/** One of the six dice. It keeps its place, 0 to 5, for the whole turn. */
export interface DieView {
  /** 1 to 6. Null while it is in the cup, before the first roll of a turn. */
  value: number | null;
  /** Set aside earlier. It has scored, and stays where it is until all six have. */
  aside: boolean;
  /** It scores in the roll that is on the table: light it up, and let it be picked. Always false except in "pick". */
  scores: boolean;
  /**
   * What to pick or put back when this die is tapped: itself for a one or a
   * five, all three for one of three fours, all six for a straight. Any
   * collection of these is a legal choice. Empty if it doesn't score.
   */
  with: number[];
  /** Why it can't be picked, for whoever taps it. Null if it can, or if there is nothing to pick. */
  why: string | null;
}

/** One way to go on after a roll. */
export interface Choice {
  /** Which dice to set aside, lowest place first. */
  dice: number[];
  /** What they are worth. */
  points: number;
  /** "three fours and a one" */
  label: string;
  /** Points at stake once they are set aside. */
  stake: number;
  /** My score if I then bank. */
  total: number;
  /** How many dice I would roll next: 6 if this uses them all. */
  left: number;
  /** The chance in percent that this next roll is a bust. */
  bust: number;
}

/** What everybody can see about one player. */
export interface PlayerInfo {
  id: PlayerId;
  score: number;
  /** 1 for whoever is in front. Equal scores share a place. */
  place: number;
  /** Every finished turn, first to last: the points banked, 0 for a bust. */
  pad: number[];
  /** How many of those were busts. */
  busts: number;
  /** Their best turn. */
  best: number;
  /** Points lost in busts, all together. */
  lost: number;
  /** In the last round: "first" reached the target and started it, "waiting" still has a turn to finish, "done" has had it. Null before that. */
  last: "first" | "waiting" | "done" | null;
}

/** The part of the view that only its owner gets. Nothing in it is secret: dice are for everybody to see. */
export interface Mine {
  /** The game is waiting for me. */
  myTurn: boolean;
  /** One line for the top of the phone: what to do, or what I am looking at. Ids in braces, like the news. */
  note: string;
  /** I may roll now: "ready" and "decide". */
  canRoll: boolean;
  /** I may play on with view.offer. */
  canPlayOn: boolean;
  /** I may bank right now, without setting anything aside first: "decide". */
  canBank: boolean;
  /**
   * In "pick" on my turn: every legal selection, most points first. Look the
   * picked dice up here to know what the buttons can say. Empty otherwise.
   */
  choices: Choice[];
  /** The one of these with the best prospects. Not always the one with the most points. Null when there is nothing to pick. */
  best: Choice | null;
  /** The whole move that goes with it, or the best one in "ready" and "decide": what the computer would do. Null when it isn't my turn. */
  tip: Move | null;
}

export interface View {
  /** See Phase in engine.ts. "ready", "pick" and "decide" wait for `turn`, the others end by themselves. */
  phase: Phase;
  /** Whose turn it is. In "bust" and "banked": whose turn has just ended. */
  turn: PlayerId;
  /** Who comes after that. Null if nobody does. */
  next: PlayerId | null;
  /** The commentary. Names are ids in braces. */
  news: News[];
  /** What is going on right now in one line, also with ids in braces. */
  status: string;
  /** The score that starts the last round. */
  target: number;
  /** All six dice, always. In "rolling" the loose ones already have the values they will land on. */
  dice: DieView[];
  /** What has been set aside since all six dice were last in the cup, in groups that scored together. */
  groups: Group[];
  /** In "pick": everything that scores in this roll, in groups. Together they are the most this roll can bring. Empty otherwise. */
  scoring: Group[];
  /** Points of this turn that are not safe yet. In "bust" and "banked": what was lost or banked. */
  stake: number;
  /** The score of `turn` if they banked those points now. Null while there is nothing to bank. */
  ifBanked: number | null;
  /** How often all six dice have scored in this turn, so that they were rolled again. */
  laps: number;
  /**
   * The roll that everybody is thinking about: how many dice, and the chance in
   * percent that none of them score. The coming one in "ready" and "decide",
   * the one in the air in "rolling", the one that went wrong in "bust". Null otherwise.
   */
  roll: { dice: number; bust: number } | null;
  /** With the leftovers option, in "ready" (and already in "banked"): what the next player may play on with instead of six fresh dice. */
  offer: (Leftovers & { /** The chance in percent that rolling those dice is a bust. */ bust: number }) | null;
  /** Where the first points of this turn came from, if they were left by somebody else. */
  took: Leftovers | null;
  /** How the turn ended, in "bust" and "banked". */
  outcome: Outcome | null;
  /** Everybody has one last turn. Null until somebody reaches the target. */
  lastRound: {
    /** Who reached it. */
    by: PlayerId;
    /** Who still has a turn to finish, the one playing first. */
    toGo: PlayerId[];
    /** The score to beat, and who has it. */
    lead: number;
    leaders: PlayerId[];
  } | null;
  /** In the last round, during a turn: what `turn` is up against. */
  chase: {
    /** Points this turn has to bring to draw level with the best score. */
    level: number;
    /** Points it has to bring to go in front. */
    needs: number;
    /** The chance in percent of getting there from here, for somebody who plays it well. */
    chance: number;
  } | null;
  /** Everybody, by id. */
  players: Record<PlayerId, PlayerInfo>;
  /** For the sheet at the end. The rest of it is in `players`. Null before that. */
  summary: {
    /** "{p1} wins with 5,650." */
    line: string;
    /** The best single turn of the game. Null if nobody banked anything. */
    bestTurn: { who: PlayerId; points: number } | null;
    /** Who lost most to busts. Null if nobody lost anything. */
    mostLost: { who: PlayerId; points: number } | null;
  } | null;
  /** Only on the phone of somebody who has a seat. */
  mine?: Mine;
}

/* ------------------------------------------------------------------ */
/* May I?                                                              */
/* ------------------------------------------------------------------ */

/** The smallest step between two scores. */
const STEP = 50;

const waitsFor = (s: State): boolean => s.phase === "ready" || s.phase === "pick" || s.phase === "decide";

function notNow(s: State, me: PlayerId): string | null {
  if (s.phase === "over") return "The game is over.";
  if (s.turn !== me) return "It's not your turn yet.";
  if (s.phase === "rolling") return "Wait until the dice have stopped.";
  return waitsFor(s) ? null : "Your turn is over. Look up at the TV.";
}

/** Why these dice can't be set aside, or null if they can. */
function whyNot(s: State, dice: readonly number[]): string | null {
  if (!dice.length) return "Pick at least one die that scores.";
  if (new Set(dice).size < dice.length) return "You can only pick each die once.";
  if (dice.some((i) => s.dice[i].aside)) return "That one is already set aside. Pick from the dice you just rolled.";
  const values = valuesOf(s);
  if (groupsOf(values, dice)) return null;
  const having = (face: number | null, places: readonly number[]) => places.filter((i) => values[i] === face).length;
  const useless = values[dice.find((i) => pointsForSame(values[i]!, having(values[i], dice)) === null)!]!;
  return whyNothing(useless, having(useless, dice), having(useless, looseDice(s)));
}

function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  const no = notNow(s, me);
  if (no) return refuse(no);
  switch (move.type) {
    case "roll":
      if (s.phase === "pick") return refuse("Set aside at least one die that scores first.");
      return s.phase === "ready" ? rollFresh(s, table) : rollOn(s, table);
    case "leftovers":
      if (s.phase !== "ready" || !s.offer) return refuse("There is nothing left over to play on with.");
      return rollLeftovers(s, table);
    case "bank":
      if (s.phase === "ready") return refuse("There is nothing to bank yet. Roll the dice first.");
      if (s.phase === "pick") return refuse("Set aside at least one die that scores, and then you can bank.");
      return bank(s, table);
    case "keep": {
      if (s.phase === "ready") return refuse("Roll the dice first.");
      if (s.phase === "decide") return refuse("You have done that already. Roll on, or bank your points.");
      const why = whyNot(s, move.dice);
      return why ? refuse(why) : keep(s, move.dice, move.then, table);
    }
  }
}

/* ------------------------------------------------------------------ */
/* What is on the table                                                */
/* ------------------------------------------------------------------ */

/** All the dice that have to be picked together with this one. */
function companions(s: State, i: number, scoring: readonly Group[]): number[] {
  const group = scoring.find((g) => g.dice.includes(i));
  if (!group) return [];
  const whole = group.dice.length === DICE && new Set(group.dice.map((d) => s.dice[d].value)).size > 1;
  return whole || pointsForSame(s.dice[i].value!, 1) === null ? group.dice : [i];
}

function diceOf(s: State, scoring: readonly Group[]): DieView[] {
  const loose = looseDice(s);
  return s.dice.map(({ value, aside }, i) => {
    const together = companions(s, i, scoring);
    const same = loose.filter((d) => s.dice[d].value === value).length;
    const useless = s.phase === "pick" && !aside && !together.length;
    return { value, aside, scores: together.length > 0, with: together, why: useless ? whyNothing(value!, same, same) : null };
  });
}

function choicesOf(s: State): Choice[] {
  const loose = looseDice(s);
  return waysToKeep(valuesOf(s), loose).map(({ dice, groups, points }) => {
    const left = loose.length - dice.length || DICE;
    const stake = s.stake + points;
    return { dice, points, label: labelOf(groups), stake, total: s.scores[s.turn] + stake, left, bust: percent(chanceOfBust(left)) };
  });
}

function chaseOf(s: State): View["chase"] {
  if (!s.lastRound || s.outcome || s.phase === "over") return null;
  const level = pointsToLevel(s);
  const needs = level + STEP;
  const from = (stake: number, dice: number) => chanceToGet(needs - stake, dice);
  const ways = s.phase === "pick" ? choicesOf(s).map((c) => from(c.stake, c.left)) : [from(s.stake, diceNow(s))];
  if (s.phase === "ready" && s.offer) ways.push(from(s.offer.points, s.offer.dice));
  return { level, needs, chance: percent(Math.max(...ways)) };
}

/** How many dice the coming roll takes, or the one in the air. With an offer on the table that is the six fresh ones. */
const diceNow = (s: State): number => (s.phase === "ready" ? DICE : diceToRoll(s));

function rollOf(s: State): View["roll"] {
  if (s.phase === "pick" || s.phase === "banked" || s.phase === "over") return null;
  const dice = diceNow(s);
  return { dice, bust: percent(chanceOfBust(dice)) };
}

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

function statusOf(s: State): string {
  const who = by(s.turn);
  const stake = pointWords(s.stake);
  switch (s.phase) {
    case "ready":
      if (s.offer) return `${who} can play on with ${diceWords(s.offer.dice)} and ${pointWords(s.offer.points)} points, or roll six fresh dice.`;
      return s.lastRound ? `One last turn for ${who}, who needs more than ${pointWords(pointsToLevel(s))}.` : `${who} is about to roll.`;
    case "rolling":
      return s.stake ? `${who} rolls ${diceWords(diceToRoll(s))} with ${stake} at stake.` : `${who} rolls.`;
    case "pick":
      return s.stake ? `${who} has ${stake} at stake and picks what to keep.` : `${who} picks what to keep.`;
    case "decide":
      return `${who} has ${stake} at stake. Roll ${diceWords(diceToRoll(s))}, or bank?`;
    case "bust":
      return s.stake ? `${who} loses ${stake}.` : `${who} gets nothing this turn.`;
    case "banked":
      return `${who} banks ${stake}.`;
    case "over":
      return winLine(s);
  }
}

function noteOf(s: State, me: PlayerId): string {
  if (s.turn !== me || s.phase === "over") return statusOf(s);
  const stake = pointWords(s.stake);
  switch (s.phase) {
    case "ready":
      if (s.offer) return `Play on with ${diceWords(s.offer.dice)} and ${pointWords(s.offer.points)} points, or roll six fresh dice?`;
      return s.lastRound ? `Your last turn. You need more than ${pointWords(pointsToLevel(s))}.` : "Your turn. Roll the dice.";
    case "rolling":
      return "Fingers crossed.";
    case "pick":
      return "Pick what to keep. Every die you pick has to score.";
    case "decide":
      return `Bank ${stake}, or roll ${looseDice(s).length ? `the other ${numberWord(looseDice(s).length)}` : "all six again"}?`;
    case "bust":
      return s.stake ? `Bust. You lose ${stake}.` : "Not one die scores. Better luck next time.";
    case "banked":
      return `You bank ${stake} and have ${pointWords(s.scores[me])}.`;
  }
}

/* ------------------------------------------------------------------ */
/* Who sees what                                                       */
/* ------------------------------------------------------------------ */

function playersOf(s: State): Record<PlayerId, PlayerInfo> {
  const places = placesBy(s.scores);
  const last = (id: PlayerId): PlayerInfo["last"] => {
    if (!s.lastRound) return null;
    if (s.lastRound.by === id) return "first";
    return s.lastRound.toGo.includes(id) ? "waiting" : "done";
  };
  const info = (id: PlayerId): PlayerInfo => ({
    id,
    score: s.scores[id],
    place: places.find((p) => p.id === id)!.place,
    pad: s.pad[id],
    busts: s.pad[id].filter((points) => points === 0).length,
    best: Math.max(0, ...s.pad[id]),
    lost: s.lost[id],
    last: last(id),
  });
  return Object.fromEntries(s.order.map((id) => [id, info(id)]));
}

function nextOf(s: State): PlayerId | null {
  if (s.phase === "over") return null;
  if (s.lastRound) return s.lastRound.toGo.find((id) => id !== s.turn) ?? null;
  return s.order[(s.order.indexOf(s.turn) + 1) % s.order.length];
}

function summaryOf(s: State): View["summary"] {
  if (s.phase !== "over") return null;
  const most = (points: (id: PlayerId) => number) => {
    const best = s.order.map((who) => ({ who, points: points(who) })).reduce((a, b) => (b.points > a.points ? b : a));
    return best.points > 0 ? best : null;
  };
  return { line: winLine(s), bestTurn: most((id) => Math.max(0, ...s.pad[id])), mostLost: most((id) => s.lost[id]) };
}

function viewOf(s: State, me: PlayerId | null): View {
  const scoring = s.phase === "pick" ? everythingThatScores(valuesOf(s), looseDice(s)) : [];
  const view: View = {
    phase: s.phase,
    turn: s.turn,
    next: nextOf(s),
    news: s.news,
    status: statusOf(s),
    target: s.target,
    dice: diceOf(s, scoring),
    groups: s.groups,
    scoring,
    stake: s.stake,
    ifBanked: s.stake && !s.outcome && s.phase !== "over" ? s.scores[s.turn] + s.stake : null,
    laps: s.laps,
    roll: rollOf(s),
    offer: s.offer && { ...s.offer, bust: percent(chanceOfBust(s.offer.dice)) },
    took: s.took,
    outcome: s.outcome,
    lastRound: s.lastRound && { ...s.lastRound, lead: topScore(s), leaders: leadersOf(s) },
    chase: chaseOf(s),
    players: playersOf(s),
    summary: summaryOf(s),
  };
  if (me && s.order.includes(me)) view.mine = mineOf(s, me, view);
  return view;
}

function mineOf(s: State, me: PlayerId, view: View): Mine {
  const myTurn = s.turn === me && waitsFor(s);
  const mine: Mine = {
    myTurn,
    note: noteOf(s, me),
    canRoll: myTurn && s.phase !== "pick",
    canPlayOn: myTurn && s.phase === "ready" && s.offer !== null,
    canBank: myTurn && s.phase === "decide",
    choices: myTurn && s.phase === "pick" ? choicesOf(s) : [],
    best: null,
    tip: null,
  };
  const tip = chooseMove({ ...view, mine });
  const best = tip?.type === "keep" ? mine.choices.find((c) => c.dice.join() === tip.dice.join())! : null;
  return { ...mine, best, tip };
}

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("roll") }),
    z.object({ type: z.literal("leftovers") }),
    z.object({ type: z.literal("keep"), dice: z.array(z.number().int().min(0).max(DICE - 1)).max(DICE), then: z.enum(["roll", "bank"]).optional() }),
    z.object({ type: z.literal("bank") }),
  ]),

  start: (table) => newGame(table),

  move: (s, me, move, table) => act(s, me, move, table),

  timeout(s, table) {
    if (s.phase === "rolling") return land(s, table);
    if (s.phase === "bust" || s.phase === "banked") return nextTurn(s, table);
    if (s.phase === "over") return s;
    tell(s, `The computer plays this one for ${by(s.turn)}.`, { who: s.turn });
    return act(s, s.turn, viewOf(s, s.turn).mine!.tip!, table) as State;
  },

  view: (s, me) => viewOf(s, me),

  step: (s) => `${s.phase}:${s.moment}`,

  waiting: (s) => (waitsFor(s) ? [s.turn] : []),

  results: (s, seats) => results(s, seats),

  bot: (view, _me, rng) => play(view, rng),
});
