/** What each screen sees, put into words so that no screen has to know a rule. */

import { by, idsOf, nextWho } from "@/games/_shared/play";
import type { PlayerId, TableInfo } from "@/hub/contract";
import { raiseFor } from "./bids";
import { bidOnTable, countsAs, diceInPlay, guessesNeeded, houseRules, playersIn, statusOf, winnerOf, type Bid, type Call, type House, type Lift, type State } from "./engine";
import type { Ghost, Mine, SeatInfo, View } from "./rules";
import { bidWords, diceWords, hiddenWords, holdWords } from "./words";

export function viewFor(s: State, me: PlayerId | null, table: Pick<TableInfo, "seats" | "options" | "pocket">): View {
  const house = houseRules(table);
  return {
    phase: s.phase,
    round: s.round,
    diceEach: house.dice,
    wild: house.wild,
    ghosts: house.ghosts,
    guessesNeeded: guessesNeeded(s),
    spot: house.spot,
    inPlay: diceInPlay(s),
    turn: s.phase === "bid" ? s.turn : null,
    bid: bidOnTable(s),
    bids: s.bids,
    seats: idsOf(table).map((id) => seatInfo(s, id, house)),
    call: s.call,
    lift: s.lift,
    winner: winnerOf(s),
    news: s.news,
    ...(me && me in s.left ? { mine: mineFor(s, me, house, idsOf(table), !!table.pocket) } : {}),
  };
}

function seatInfo(s: State, id: PlayerId, house: House): SeatInfo {
  const status = statusOf(s, id, house);
  return {
    id,
    dice: s.left[id],
    status,
    lastBid: s.bids.findLast((bid) => bid.who === id) ?? null,
    guessedRight: status === "ghost" ? (s.right[id] ?? 0) : null,
  };
}

function mineFor(s: State, me: PlayerId, house: House, order: PlayerId[], pocket: boolean): Mine {
  const status = statusOf(s, me, house);
  const dice = s.dice[me];
  const holds = Object.fromEntries([1, 2, 3, 4, 5, 6].map((face) => [face, dice.filter((die) => countsAs(die, face, house)).length]));
  const bid = bidOnTable(s);
  const others = Object.entries(s.dice).filter(([id]) => id !== me);
  const hidden = others.reduce((sum, [, theirs]) => sum + theirs.length, 0);
  const myTurn = s.phase === "bid" && s.turn === me;
  const mine: Mine = {
    status,
    dice,
    holds,
    holding: bid && holds[bid.face],
    hidden,
    help: status === "out" || s.lift ? null : helpLine(dice, hidden, bid, house),
    note: "",
    myTurn,
    raise: myTurn ? raiseFor(s, holds, house) : null,
    canCall: myTurn && !!bid,
    canSpot: myTurn && !!bid && house.spot,
    ghost:
      status === "ghost"
        ? { right: s.right[me] ?? 0, needed: guessesNeeded(s), says: s.guesses[me] ?? null, canGuess: s.phase === "bid" && !!bid }
        : null,
  };
  mine.note = noteFor(s, me, mine, house, order, pocket);
  return mine;
}

/** "You hold 2 fours, ones included. 9 dice are hidden." A ghost holds nothing, so it only hears how many are hidden. */
function helpLine(dice: number[], hidden: number, bid: Bid | null, house: House): string {
  const others = hiddenWords(hidden);
  return bid && dice.length ? `${holdLine(dice, bid.face, house)} ${others}` : others;
}

function holdLine(dice: number[], face: number, house: House): string {
  const ones = house.wild ? dice.filter((die) => die === 1).length : 0;
  return holdWords(dice.filter((die) => countsAs(die, face, house)).length, ones, face);
}

function noteFor(s: State, me: PlayerId, mine: Mine, house: House, order: PlayerId[], pocket: boolean): string {
  const bid = bidOnTable(s);
  if (s.phase === "over") return winnerOf(s) === me ? "You win. Nobody lies like you." : `${by(winnerOf(s)!)} wins.`;
  if (s.lift) return pocket ? shortNote(s, s.lift, me, house) : liftNote(s, s.lift, me, house);
  if (s.call) return `${callNote(s.call, bid!, me)} ${pocket ? "Cups up!" : "Look up at the TV."}`;
  if (mine.ghost) return ghostNote(mine.ghost, bid);
  if (mine.status === "out") return outNote(s, me, house);
  if (!mine.myTurn) return `${by(s.turn)} is thinking.${isNext(s, me, order) ? " You are next." : ""}`;
  if (!bid) return "You start. How many of one number are there under all the cups?";
  if (!mine.raise) return `${by(bid.who)} says ${bidWords(bid)}. Nobody can bid higher, so it's time to call.`;
  return `${by(bid.who)} says ${bidWords(bid)}. Bid higher, or call it a lie.`;
}

/** Worth knowing with three or more at the table. With two it goes without saying. */
function isNext(s: State, me: PlayerId, order: PlayerId[]): boolean {
  return playersIn(s).length > 2 && nextWho(order, s.turn, (id) => s.left[id] > 0) === me;
}

function callNote(call: Call, bid: Bid, me: PlayerId): string {
  if (call.who === me) return call.forced ? "Nobody can bid higher, so the table called for you." : "You called.";
  if (call.kind === "spot") return `${by(call.who)} says the bid is spot on.`;
  return `${by(call.who)} calls ${bid.who === me ? "you" : by(bid.who)} a liar.`;
}

function ghostNote(ghost: Ghost, bid: Bid | null): string {
  if (!bid) return "You are a ghost. Wait for a bid, then guess whether it is true.";
  if (!ghost.says) return `${by(bid.who)} says ${bidWords(bid)}. True, or a lie?`;
  return `You say it is ${ghost.says === "true" ? "true" : "a lie"}. You can change your mind until somebody calls or bids.`;
}

/** Why somebody without dice can only watch. */
export function outNote(s: State, me: PlayerId, house: House): string {
  if (!house.ghosts) return "You have no dice left. Lean back and enjoy the lies.";
  if (s.returned.includes(me)) return "You have been back once already. Lean back and enjoy the lies.";
  return "Only two players are left, so nobody comes back now. Watch them sweat.";
}

/** How the cups going up turned out for this player. */
function liftNote(s: State, lift: Lift, me: PlayerId, house: House): string {
  if (winnerOf(s) === me) return "You are the last one with dice.";
  if (lift.knockedOut === me) return statusOf(s, me, house) === "ghost" ? `You are out of dice. Guess ${guessesNeeded(s)} calls right as a ghost and you are back.` : "You are out of dice.";
  if (lift.loses === me) return `${whyILose(s, lift, me)} You lose a die and have ${diceWords(s.left[me])} left.`;
  if (lift.gains === me) return `Spot on. You get a die back and have ${diceWords(s.left[me])} now.`;
  if (lift.back.includes(me)) return "You are back in the game, with one die.";
  const guess = lift.guesses.find((g) => g.id === me);
  if (guess) return guessNote(s, guess.right, me, house);
  if (!lift.loses) return s.call!.who === me ? "Spot on, and you still have all your dice." : `${by(s.call!.who)} was spot on.`;
  return `${whyIAmSafe(s, me)}${by(lift.loses)} loses a die.`;
}

/**
 * The same without a TV, next to a picture of who loses a die. Only what the picture doesn't say, and empty for whoever had
 * nothing to do with it.
 */
function shortNote(s: State, lift: Lift, me: PlayerId, house: House): string {
  if (lift.knockedOut === me) return "That was your last one.";
  if (lift.loses === me) return `You have ${diceWords(s.left[me])} left.`;
  if (lift.gains === me) return `You have ${diceWords(s.left[me])} now.`;
  const guess = lift.guesses.find((g) => g.id === me);
  if (guess && !lift.back.includes(me) && statusOf(s, me, house) !== "ghost") return `You guessed ${guess.right ? "right" : "wrong"}, but it's too late to come back.`;
  if (guess) return `You guessed ${guess.right ? "right" : "wrong"}. That makes ${s.right[me] ?? 0} of ${guessesNeeded(s)}.`;
  if (!lift.loses) return "";
  if (s.call!.who === me) return "You were right.";
  return s.call!.kind === "liar" && bidOnTable(s)!.who === me ? "You told the truth." : "";
}

/** Only for the two who had something to lose. */
function whyIAmSafe(s: State, me: PlayerId): string {
  if (s.call!.who === me) return "You were right. ";
  return s.call!.kind === "liar" && bidOnTable(s)!.who === me ? "Your bid was true. " : "";
}

function whyILose(s: State, lift: Lift, me: PlayerId): string {
  if (bidOnTable(s)!.who === me) return "You were caught.";
  return s.call!.kind === "spot" ? "Not spot on." : `The bid was true${lift.exact ? ", to the die" : ""}.`;
}

function guessNote(s: State, right: boolean, me: PlayerId, house: House): string {
  const tooLate = statusOf(s, me, house) !== "ghost";
  if (tooLate) return `You guessed ${right ? "right, but" : "wrong, and"} only two are left now, so nobody comes back.`;
  return `You guessed ${right ? "right" : "wrong"}. That makes ${s.right[me] ?? 0} of ${guessesNeeded(s)}.`;
}
