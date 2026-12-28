/** Ten Thousand: what each screen gets to see. Dice are for everybody to look at, so there is nothing to hide. */

import { nextSeat } from "@/cards/tricks";
import { by, cap, placesBy, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { chooseMove } from "./bot";
import { diceToRoll, leadersOf, looseDice, pointsToLevel, topScore, valuesOf, waitsFor, winLine, type Leftovers, type Outcome, type Phase, type Shout, type State } from "./engine";
import { chanceByRolling, chanceOfBust, chanceToGet, percent } from "./odds";
import type { Move } from "./rules";
import { DICE, diceWords, groupsOf, labelOf, numberWord, pointsForSame, pointWords, waysToKeep, whyNothing, type Group } from "./scoring";

/** The smallest step between two scores. */
const STEP = 50;

/** One of the six dice. It keeps its place, 0 to 5, for the whole turn. */
export interface DieView {
  /** 1 to 6. Null while it is in the cup, before the first roll of a turn. */
  value: number | null;
  /** Set aside earlier. It has scored, and stays where it is until all six have. */
  aside: boolean;
  /** It scores in the roll that is on the table: light it up, and let it be picked. Always false except in "pick". */
  scores: boolean;
  /**
   * What to pick when this die is tapped: itself for a one or a five, all
   * three for one of three fours, all six for a straight. Put any of these
   * together and it is a legal choice. Empty if it doesn't score. tapped() in
   * screens.ts does this, and putting dice back as well.
   */
  with: number[];
  /** Why it can't be picked, for whoever taps it. Null if it can, or if there is nothing to pick. */
  why: string | null;
}

/**
 * What it would mean to bank: "safe" is nothing special, "target" starts the
 * last round. In the last round itself: "short" of the best score, "level"
 * with it, or in the "lead".
 */
export type Meaning = "safe" | "target" | "short" | "level" | "lead";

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
  /** My score if I then bank, and what that would mean. */
  total: number;
  means: Meaning;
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
   * picked dice up here to know what the buttons can say, with choiceFor() in
   * screens.ts. Empty otherwise.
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
  /** In "pick": what scores in this roll, in groups. Together they are the most points it can bring. Empty otherwise. */
  scoring: Group[];
  /** In "pick": how it stands if all of that is set aside. How many dice are then left to roll, and the chance in percent that they are a bust. Null otherwise. */
  ahead: { stake: number; dice: number; bust: number } | null;
  /** Points of this turn that are not safe yet. In "bust" and "banked": what was lost or banked. */
  stake: number;
  /** The score of `turn` if the points at stake make it to the bank, and what that would mean. Null while there are none. */
  ifBanked: { total: number; means: Meaning } | null;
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
    /** With an offer on the table: the same chance for each of the two buttons. Null otherwise. */
    either: { fresh: number; leftovers: number } | null;
  } | null;
  /** Without a TV: what the others are calling out to `turn`. Gone with the next roll. */
  shouts: Record<PlayerId, Shout>;
  /** Without a TV: who called "Bank!" before the newest roll. */
  told: PlayerId[];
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
/* What is on the table                                                */
/* ------------------------------------------------------------------ */

/** Every turn has been played. */
const isOver = (s: State): boolean => s.phase === "scores" || s.phase === "over";

/** All the dice that have to be picked together with this one, itself included. Empty if it can't be picked at all. */
function companions(s: State, i: number, scoring: readonly Group[], choices: readonly Choice[]): number[] {
  const group = scoring.find((g) => g.dice.includes(i));
  // The fours next to four ones: the ones pay more without them, but they are still good for three pairs.
  if (!group) return choices.find((c) => c.dice.includes(i))?.dice ?? [];
  const whole = group.dice.length === DICE && new Set(group.dice.map((d) => s.dice[d].value)).size > 1;
  return whole || pointsForSame(s.dice[i].value!, 1) === null ? group.dice : [i];
}

function diceOf(s: State, scoring: readonly Group[], choices: readonly Choice[]): DieView[] {
  const loose = looseDice(s);
  return s.dice.map(({ value, aside }, i) => {
    const together = companions(s, i, scoring, choices);
    const same = loose.filter((d) => s.dice[d].value === value).length;
    const useless = s.phase === "pick" && !aside && !together.length;
    return { value, aside, scores: together.length > 0, with: together, why: useless ? whyNothing(value!, same, same) : null };
  });
}

/** What the player on turn gets out of banking this much. */
function ifBanked(s: State, stake: number): { total: number; means: Meaning } {
  const total = s.scores[s.turn] + stake;
  if (!s.lastRound) return { total, means: total >= s.target ? "target" : "safe" };
  const lead = topScore(s);
  return { total, means: total > lead ? "lead" : total === lead ? "level" : "short" };
}

function choicesOf(s: State): Choice[] {
  const loose = looseDice(s);
  return waysToKeep(valuesOf(s), loose).map(({ dice, groups, points }) => {
    const left = loose.length - dice.length || DICE;
    const stake = s.stake + points;
    return { dice, points, label: labelOf(groups), stake, ...ifBanked(s, stake), left, bust: percent(chanceOfBust(left)) };
  });
}

function chaseOf(s: State, choices: readonly Choice[]): View["chase"] {
  if (!s.lastRound || s.outcome || isOver(s)) return null;
  const level = pointsToLevel(s);
  const needs = level + STEP;
  const from = (stake: number, dice: number) => percent(chanceToGet(needs - stake, dice));
  // Before a roll and during it nobody can stop, and somebody with enough points can still lose them.
  const byRolling = (stake: number, dice: number) => percent(chanceByRolling(needs - stake, dice));
  const either = s.phase === "ready" && s.offer ? { fresh: byRolling(0, DICE), leftovers: byRolling(s.offer.points, s.offer.dice) } : null;
  const chance = () => {
    if (either) return Math.max(either.fresh, either.leftovers);
    if (s.phase === "pick") return Math.max(...choices.map((c) => from(c.stake, c.left)));
    return (s.phase === "decide" ? from : byRolling)(s.stake, diceNow(s));
  };
  return { level, needs, chance: chance(), either };
}

/** How many dice the coming roll takes, or the one in the air. With an offer on the table that is the six fresh ones. */
const diceNow = (s: State): number => (s.phase === "ready" ? DICE : diceToRoll(s));

function rollOf(s: State): View["roll"] {
  if (s.phase === "pick" || s.phase === "banked" || isOver(s)) return null;
  const dice = diceNow(s);
  return { dice, bust: percent(chanceOfBust(dice)) };
}

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

const offerWords = (offer: Leftovers): string => `play on with ${diceWords(offer.dice)} and ${pointWords(offer.points)} points, or roll six fresh dice`;

function statusOf(s: State): string {
  const who = by(s.turn);
  const stake = pointWords(s.stake);
  switch (s.phase) {
    case "ready":
      if (s.offer) return `${s.lastRound ? "Last turn: " : ""}${who} can ${offerWords(s.offer)}.`;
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
    case "scores":
    case "over":
      return winLine(s);
  }
}

function noteOf(s: State, me: PlayerId): string {
  if (s.turn !== me || s.phase === "scores" || s.phase === "over") return statusOf(s);
  const stake = pointWords(s.stake);
  switch (s.phase) {
    case "ready":
      if (s.offer) return `${s.lastRound ? `You need more than ${pointWords(pointsToLevel(s))}. ` : ""}${cap(offerWords(s.offer))}?`;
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
  if (isOver(s)) return null;
  if (s.lastRound) return s.lastRound.toGo.find((id) => id !== s.turn) ?? null;
  return nextSeat(s.order, s.turn);
}

function summaryOf(s: State): View["summary"] {
  if (!isOver(s)) return null;
  const most = (points: (id: PlayerId) => number) => {
    const best = s.order.map((who) => ({ who, points: points(who) })).reduce((a, b) => (b.points > a.points ? b : a));
    return best.points > 0 ? best : null;
  };
  return { line: winLine(s), bestTurn: most((id) => Math.max(0, ...s.pad[id])), mostLost: most((id) => s.lost[id]) };
}

export function viewOf(s: State, me: PlayerId | null): View {
  const choices = s.phase === "pick" ? choicesOf(s) : [];
  // The first one brings the most.
  const scoring = choices.length ? groupsOf(valuesOf(s), choices[0].dice)! : [];
  const view: View = {
    phase: s.phase,
    turn: s.turn,
    next: nextOf(s),
    news: s.news,
    status: statusOf(s),
    target: s.target,
    dice: diceOf(s, scoring, choices),
    groups: s.groups,
    scoring,
    ahead: choices.length ? { stake: choices[0].stake, dice: choices[0].left, bust: choices[0].bust } : null,
    stake: s.stake,
    ifBanked: s.stake && !s.outcome ? ifBanked(s, s.stake) : null,
    laps: s.laps,
    roll: rollOf(s),
    offer: s.offer && { ...s.offer, bust: percent(chanceOfBust(s.offer.dice)) },
    took: s.took,
    outcome: s.outcome,
    lastRound: s.lastRound && { ...s.lastRound, lead: topScore(s), leaders: leadersOf(s) },
    chase: chaseOf(s, choices),
    shouts: s.shouts ?? {},
    told: s.told ?? [],
    players: playersOf(s),
    summary: summaryOf(s),
  };
  if (me && s.order.includes(me)) view.mine = mineOf(s, me, view, choices);
  return view;
}

function mineOf(s: State, me: PlayerId, view: View, choices: Choice[]): Mine {
  const myTurn = s.turn === me && waitsFor(s);
  const mine: Mine = {
    myTurn,
    note: noteOf(s, me),
    canRoll: myTurn && s.phase !== "pick",
    canPlayOn: myTurn && s.phase === "ready" && s.offer !== null,
    canBank: myTurn && s.phase === "decide",
    choices: myTurn ? choices : [],
    best: null,
    tip: null,
  };
  const tip = chooseMove({ ...view, mine });
  const best = tip?.type === "keep" ? mine.choices.find((c) => c.dice.join() === tip.dice.join())! : null;
  return { ...mine, best, tip };
}
