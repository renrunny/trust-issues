/**
 * Liar's Dice (docs/TABLES.md): what there is to see, and who may do what.
 * What happens to the dice is in engine.ts, what is higher than what in
 * bids.ts, the words for the screens in view.ts, the computer player in bot.ts.
 */

import { z } from "zod";
import { by, tell, type News } from "@/games/_shared/play";
import { defineRules, refuse, type PlayerId, type Refusal, type Results, type Seat, type Table } from "@/hub/contract";
import { whyNot } from "./bids";
import { decide } from "./bot";
import {
  afterLift,
  begin,
  bidOnTable,
  houseRules,
  liftCups,
  makeCall,
  placeBid,
  statusOf,
  stopHoldingBack,
  winnerOf,
  type Bid,
  type Call,
  type House,
  type Lift,
  type Says,
  type State,
  type Status,
} from "./engine";
import { outNote, viewFor } from "./view";
import { diceWords } from "./words";

export type { Bid, Call, Cup, Lift, Says, State, Status } from "./engine";

export type Move =
  | { type: "bid"; count: number; face: number }
  /** "That's a lie": there are fewer than the bid. */
  | { type: "liar" }
  /** "Spot on": there are exactly as many as the bid. Only with that option. */
  | { type: "spot" }
  /** A ghost says whether the bid on the table is true. May be sent again to change it. */
  | { type: "guess"; says: Says };

/** One seat, as everybody sees it. */
export interface SeatInfo {
  id: PlayerId;
  /** How many dice they own. A lost die is gone from here as soon as the cups are up. */
  dice: number;
  /** "ghost": no dice, but can still guess their way back in. "out": no dice, and only watching. */
  status: Status;
  /** Their last bid this round, for a speech bubble. */
  lastBid: Bid | null;
  /** How many calls they have guessed right as a ghost, up to the last time the cups were up. Null unless they are a ghost. */
  guessedRight: number | null;
}

/** Which bids are legal, for a number picker and a face picker. */
export interface Raise {
  /** The most dice anybody can bid: all of them. */
  max: number;
  /**
   * All six numbers. Any count from `from` up to `max` is legal with that
   * number. `from` is null if the number can't be bid now, and `why` says so.
   */
  faces: { face: number; from: number | null; why: string | null }[];
  /** A legal bid to start the pickers on, close to what this player holds. */
  suggest: { count: number; face: number };
  /** The rule in one line: "More than 3 dice, or 3 dice of a number higher than four." */
  rule: string;
}

/** What a ghost's phone needs. */
export interface Ghost {
  /** Right guesses so far. */
  right: number;
  /** Right guesses it takes to come back. */
  needed: number;
  /** My guess about the bid on the table. Nobody else can see it, or that I have made one. */
  says: Says | null;
  /** The buttons work right now. */
  canGuess: boolean;
}

/** The part of the view that only its owner gets. */
export interface Mine {
  status: Status;
  /** My dice as I rolled them, low to high. Empty without dice. A lost die goes with the next roll. */
  dice: number[];
  /** For each number 1 to 6: how many of my dice count towards a bid on it, wild ones included. */
  holds: Record<number, number>;
  /** How many of my dice count towards the bid on the table. Null while there is no bid. */
  holding: number | null;
  /** How many dice were rolled under other people's cups this round. */
  hidden: number;
  /** "You hold 2 fours. 9 dice are hidden." Ghosts get the second half. Null for people who only watch, and once the cups are up. */
  help: string | null;
  /** One line for the top of the phone: what to do, what I'm waiting for, or how it went for me. Ids in braces, like the news. */
  note: string;
  myTurn: boolean;
  /** The bids I can make. Null when it isn't my turn, or when nobody can go any higher. */
  raise: Raise | null;
  /** I may call liar. */
  canCall: boolean;
  /** I may say spot on. Always false without that option. */
  canSpot: boolean;
  /** Null unless I am a ghost who can still come back. */
  ghost: Ghost | null;
}

export interface View {
  /**
   * "bid": somebody is thinking. "called": somebody has called, the cups are
   * still down. "lifted": everything is visible, see `lift`. "over": the same,
   * with a winner.
   */
  phase: State["phase"];
  /** From 1. A new number means that everybody has just rolled. */
  round: number;
  /** Dice each at the start, and the most anybody can have. */
  diceEach: number;
  /** Ones count as every number, and can't be bid. */
  wild: boolean;
  /** Players without dice can guess their way back in. */
  ghosts: boolean;
  /** How many right guesses that takes, two or three: "1 of 2" next to a ghost, with `guessedRight` from their seat. */
  guessesNeeded: number;
  /** "Spot on" may be said. */
  spot: boolean;
  /** All dice that are still in the game. While the cups are down this is also the highest count anybody can bid. */
  inPlay: number;
  /**
   * Whose turn it is. Null while the cups are being lifted. Light up this seat,
   * and not the ones the hub is waiting for: a computer player who gives the
   * ghosts a moment to guess has the turn, but isn't waited for yet.
   */
  turn: PlayerId | null;
  /** The bid on the table: the last one made this round. */
  bid: Bid | null;
  /** All bids this round, first one first. */
  bids: Bid[];
  /** Everyone, in seat order. */
  seats: SeatInfo[];
  /** Who called, and how. Null while people are bidding. The one who was called is `bid.who`. */
  call: Call | null;
  /** All the dice and who was wrong. Null until the cups are up, stays until the next roll. */
  lift: Lift | null;
  /** The last one with dice. Set as soon as the cups that decide it are up. */
  winner: PlayerId | null;
  /** What just happened, oldest first. */
  news: News[];
  /** My own part. Missing on the TV and for people who only watch. */
  mine?: Mine;
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function play(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (s.phase !== "bid") return refuse("Hold on, the cups are going up. Wait for the next roll.");
  const house = houseRules(table);
  if (move.type === "guess") return takeGuess(s, me, move.says, house);
  const status = statusOf(s, me, house);
  if (status === "ghost") return refuse("You are a ghost now. Guess whether the bid is true or a lie.");
  if (status === "out") return refuse("You have no dice left. Lean back and enjoy the lies.");
  if (s.turn !== me) return refuse("It isn't your turn yet.");
  if (move.type === "bid") {
    const reason = whyNot(move.count, move.face, s, house);
    return reason ? refuse(reason) : placeBid(s, { who: me, count: move.count, face: move.face }, table);
  }
  if (!bidOnTable(s)) return refuse("There is no bid yet. You start, so make the first one.");
  if (move.type === "spot" && !house.spot) return refuse("Spot on is switched off tonight. Bid higher or call.");
  askComputerGhosts(s, table);
  return makeCall(s, { who: me, kind: move.type, forced: false }, table);
}

/** Nothing else changes, not even step(): nobody may notice that a ghost has made up their mind. */
function takeGuess(s: State, me: PlayerId, says: Says, house: House): State | Refusal {
  const status = statusOf(s, me, house);
  if (status === "in") return refuse("You still have dice, so you play for real. Only ghosts guess.");
  if (status === "out") return refuse(outNote(s, me, house));
  if (!bidOnTable(s)) return refuse("There is no bid yet. Wait for one, then guess.");
  s.guesses[me] = says;
  return s;
}

/**
 * The hub only asks players the game is waiting for, and it never waits for a
 * ghost. So computer players who are ghosts are asked here, at the last moment
 * and from their own view. People who have left don't guess.
 */
function askComputerGhosts(s: State, table: Table): void {
  for (const seat of table.seats) {
    if (!seat.bot || statusOf(s, seat.id, houseRules(table)) !== "ghost") continue;
    const move = decide(viewFor(s, seat.id, table), seat.id, table.rng);
    if (move?.type === "guess") s.guesses[seat.id] = move.says;
  }
}

/** Somebody is taking too long. Never "spot on", so that every round costs a die and the game ends. */
function playForThem(s: State, table: Table): State {
  const view = viewFor(s, s.turn, table);
  const move = decide({ ...view, mine: { ...view.mine!, canSpot: false } }, s.turn, table.rng);
  tell(s, `The table plays for ${by(s.turn)}.`);
  const next = play(s, s.turn, move ?? { type: "liar" }, table);
  if ("refused" in next) throw new Error(`the computer's move was turned away: ${next.refused}`);
  return next;
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** Last one with dice wins, then whoever held out longest. */
function standings(s: State, seats: readonly Seat[]): Results | null {
  if (s.phase !== "over") return null;
  const winner = winnerOf(s)!;
  const places = [winner, ...s.outs.toReversed()].map((id, i) => ({ id, place: i + 1 }));
  const name = seats.find((seat) => seat.id === winner)?.name ?? "Someone";
  return { places, headline: `${name} wins with ${diceWords(s.left[winner])} left` };
}

export default defineRules<State, Move, View>({
  moves: z.discriminatedUnion("type", [
    z.object({ type: z.literal("bid"), count: z.number().int().min(1).max(99), face: z.number().int().min(1).max(6) }),
    z.object({ type: z.literal("liar") }),
    z.object({ type: z.literal("spot") }),
    z.object({ type: z.literal("guess"), says: z.enum(["true", "lie"]) }),
  ]),

  start: begin,

  move: play,

  timeout(s, table) {
    if (s.phase === "bid") return s.holdsBack ? stopHoldingBack(s, table) : playForThem(s, table);
    if (s.phase === "called") return liftCups(s, table);
    if (s.phase === "lifted") return afterLift(s, table);
    return s;
  },

  view: viewFor,

  // Bids, calls and lifts change it. A ghost's guess doesn't, so it can't spoil anybody's turn or be noticed.
  step: (s) => `${s.phase}:${s.round}:${s.moment}`,

  // Nobody while a computer player holds back: the hub would let it play at once.
  waiting: (s) => (s.phase === "bid" && !s.holdsBack ? [s.turn] : []),

  results: standings,

  bot: (view, me, rng) => decide(view, me, rng),
});
