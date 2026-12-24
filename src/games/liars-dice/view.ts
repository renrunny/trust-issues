/** What each screen sees, put into words so that no screen has to know a rule. */

import { by, cap, idsOf } from "@/games/_shared/play";
import type { PlayerId, TableInfo } from "@/hub/contract";
import { raiseFor } from "./bids";
import { GUESSES_NEEDED, bidOnTable, countsAs, diceInPlay, houseRules, statusOf, winnerOf, type Bid, type House, type Lift, type State } from "./engine";
import type { Ghost, Mine, SeatInfo, View } from "./rules";
import { bidWords, diceWords, faceName } from "./words";

export function viewFor(s: State, me: PlayerId | null, table: Pick<TableInfo, "seats" | "options">): View {
  const house = houseRules(table);
  return {
    phase: s.phase,
    round: s.round,
    diceEach: house.dice,
    wild: house.wild,
    ghosts: house.ghosts,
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
    ...(me && me in s.left ? { mine: mineFor(s, me, house) } : {}),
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

function mineFor(s: State, me: PlayerId, house: House): Mine {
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
    help: dice.length && !s.lift ? helpLine(dice, holds, hidden, bid, house) : null,
    note: "",
    myTurn,
    raise: myTurn ? raiseFor(s, holds, house) : null,
    canCall: myTurn && !!bid,
    canSpot: myTurn && !!bid && house.spot,
    ghost:
      status === "ghost"
        ? { right: s.right[me] ?? 0, needed: GUESSES_NEEDED, says: s.guesses[me] ?? null, canGuess: s.phase === "bid" && !!bid }
        : null,
  };
  mine.note = noteFor(s, me, mine, house);
  return mine;
}

/** "You hold 2 fours, ones included. 9 dice are hidden." */
function helpLine(dice: number[], holds: Record<number, number>, hidden: number, bid: Bid | null, house: House): string {
  const others = cap(`${diceWords(hidden)} ${hidden === 1 ? "is" : "are"} hidden.`);
  if (!bid) return others;
  const n = holds[bid.face];
  const held = n ? bidWords({ count: n, face: bid.face }) : `no ${faceName(bid.face, 0)}`;
  return `You hold ${held}${n && house.wild && dice.includes(1) ? ", ones included" : ""}. ${others}`;
}

function noteFor(s: State, me: PlayerId, mine: Mine, house: House): string {
  const bid = bidOnTable(s);
  if (s.phase === "over") return winnerOf(s) === me ? "You win. Nobody lies like you." : `${by(winnerOf(s)!)} wins.`;
  if (s.lift) return liftNote(s, s.lift, me, house);
  if (s.call) {
    if (s.call.who === me) return "You called. Look up at the TV.";
    const whom = bid!.who === me ? "you" : by(bid!.who);
    return `${by(s.call.who)} ${s.call.kind === "spot" ? "says the bid is spot on" : `calls ${whom} a liar`}. Look up at the TV.`;
  }
  if (mine.ghost) return ghostNote(mine.ghost, bid);
  if (mine.status === "out") return outNote(s, me, house);
  if (!mine.myTurn) return `${by(s.turn)} is thinking.`;
  if (!bid) return "You start. How many of one number are there under all the cups?";
  if (!mine.raise) return `${by(bid.who)} says ${bidWords(bid)}. Nobody can bid higher, so it's time to call.`;
  return `${by(bid.who)} says ${bidWords(bid)}. Bid higher, or call it a lie.`;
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
  if (lift.knockedOut === me) return statusOf(s, me, house) === "ghost" ? `You are out of dice. Guess ${GUESSES_NEEDED} calls right as a ghost and you are back.` : "You are out of dice.";
  if (lift.loses === me) return `You lose a die and have ${diceWords(s.left[me])} left.`;
  if (lift.gains === me) return `Spot on. You get a die back and have ${diceWords(s.left[me])} now.`;
  if (lift.back.includes(me)) return "You are back in the game, with one die.";
  const guess = lift.guesses.find((g) => g.id === me);
  if (guess) return `You guessed ${guess.right ? "right" : "wrong"}. That makes ${s.right[me] ?? 0} of ${GUESSES_NEEDED}.`;
  return lift.loses ? `${by(lift.loses)} loses a die.` : `${by(s.call!.who)} was spot on.`;
}
