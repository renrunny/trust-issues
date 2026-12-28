/**
 * Liar's Dice: what happens to the dice. A round is one roll, some bids, a call
 * and the cups going up. Who may do what, and what each screen sees, is in
 * rules.ts.
 */

import { by, cap, firstDealer, idsOf, nextWho, some, tell, turnClock, type Talk } from "@/games/_shared/play";
import { randInt } from "@/game/rng";
import type { PlayerId, Table, TableInfo } from "@/hub/contract";
import { liftSeconds, pocketLiftSeconds } from "./pace";
import { bidWords, faceName, listWords } from "./words";

/** Somebody has called. Long enough to read who called whom, and to hold your breath. */
const CALLED_SECONDS = 2;
/** Without a TV that shouts it, people have to look down at their phones first. */
const CALLED_SECONDS_POCKET = 3;
/** Computer players bid within a second or so. A ghost needs longer than that to read a bid and tap. */
const GHOST_SECONDS = 4;

/** With this few players left nobody comes back any more. The last two settle it between them. */
const TOO_FEW_TO_RETURN = 2;

export interface Bid {
  who: PlayerId;
  /** How many dice. */
  count: number;
  /** Of which number, 1 to 6. */
  face: number;
}

export type Says = "true" | "lie";
export type Status = "in" | "ghost" | "out";

/** Somebody ended the bidding. */
export interface Call {
  /** Who called. */
  who: PlayerId;
  /** "liar" says there are fewer dice than the bid, "spot" that the bid is exactly right. */
  kind: "liar" | "spot";
  /** There was no higher bid to make, so the call was made for them. */
  forced: boolean;
}

/** One player's dice in the open. */
export interface Cup {
  id: PlayerId;
  /** Low to high. `counts` is true for a die that counts towards the bid, wild ones included. */
  dice: { face: number; counts: boolean }[];
  /** How many of them count. */
  count: number;
}

/** Everything there is to see and say when the cups go up. */
export interface Lift {
  /** Everybody who had dice, in seat order, with the dice as they were rolled: the lost die is still among them. */
  cups: Cup[];
  /** How many dice count towards the bid, all cups together. */
  count: number;
  /** There were at least as many as the bid said. */
  bidWasTrue: boolean;
  /** There were exactly as many as the bid said. */
  exact: boolean;
  /** Who loses a die. Null only when somebody was spot on. */
  loses: PlayerId | null;
  /** Who gets a die back for being spot on. Null if they already had all of theirs. */
  gains: PlayerId | null;
  /** The one who lost their last die just now. */
  knockedOut: PlayerId | null;
  /** Everybody who was a ghost when the call came, and their right guesses until then. A screen that counts the dice first shows this until it knows. */
  ghosts: { id: PlayerId; right: number }[];
  /** What the ghosts had guessed about this bid. Secret until now. */
  guesses: { id: PlayerId; says: Says; right: boolean }[];
  /** Ghosts who are back in the game with one die. */
  back: PlayerId[];
  /** Who bids first in the next round. Null if the game is over. */
  starts: PlayerId | null;
  /** The verdict in a sentence or two, with ids in braces like the news. */
  line: string;
}

export interface State extends Talk {
  phase: "bid" | "called" | "lifted" | "over";
  round: number;
  /** Goes up whenever old answers stop counting. */
  moment: number;
  /** How many dice each player owns. Nobody with 0 is in the game. */
  left: Record<PlayerId, number>;
  /** What was rolled this round. Secret until the cups go up. */
  dice: Record<PlayerId, number[]>;
  /** Whose turn it is to bid or call. */
  turn: PlayerId;
  /** `turn` is a computer player, and holds back for a few seconds so that the ghosts can guess first. */
  holdsBack: boolean;
  /** This round's bids. The last one is on the table. */
  bids: Bid[];
  call: Call | null;
  lift: Lift | null;
  /** Ghosts' guesses about the bid on the table. Secret until the cups go up. */
  guesses: Record<PlayerId, Says>;
  /** How many calls each ghost has guessed right. */
  right: Record<PlayerId, number>;
  /** Everyone who has used their one way back. */
  returned: PlayerId[];
  /** Everyone without dice, first out first. */
  outs: PlayerId[];
}

/* ------------------------------------------------------------------ */
/* Looking at the table                                                */
/* ------------------------------------------------------------------ */

/** The host's choices. */
export interface House {
  /** Dice each at the start, and the most anybody can have. */
  dice: number;
  /** Ones count as every number. */
  wild: boolean;
  ghosts: boolean;
  spot: boolean;
}

export function houseRules(table: Pick<TableInfo, "options">): House {
  const { dice, wild, ghosts, spot } = table.options;
  return { dice: Number(dice ?? 3), wild: wild !== false, ghosts: ghosts !== false, spot: spot === true };
}

export function bidOnTable(s: State): Bid | null {
  return s.bids.at(-1) ?? null;
}

/** All dice under all cups. */
export function diceInPlay(s: State): number {
  return Object.values(s.left).reduce((sum, n) => sum + n, 0);
}

export function playersIn(s: State): PlayerId[] {
  return Object.keys(s.left).filter((id) => s.left[id] > 0);
}

/** A ghost is somebody who can still come back. Everyone else without dice is out. */
export function statusOf(s: State, id: PlayerId, house: House): Status {
  if (s.left[id] > 0) return "in";
  const canReturn = house.ghosts && !s.returned.includes(id) && playersIn(s).length > TOO_FEW_TO_RETURN;
  return canReturn ? "ghost" : "out";
}

/** Right guesses that bring a ghost back. A small game has few calls left once somebody is out, so there it is two. */
export function guessesNeeded(s: State): number {
  const started = Object.keys(s.left).length;
  return started <= 5 ? 2 : 3;
}

/** Whether a die of this number helps a bid on `face`. */
export function countsAs(die: number, face: number, house: House): boolean {
  return die === face || (house.wild && die === 1);
}

/* ------------------------------------------------------------------ */
/* A round                                                             */
/* ------------------------------------------------------------------ */

export function begin(table: Table): State {
  const ids = idsOf(table);
  const { dice } = houseRules(table);
  const s: State = {
    phase: "bid",
    round: 0,
    moment: 0,
    left: Object.fromEntries(ids.map((id) => [id, dice])),
    dice: {},
    turn: ids[0],
    holdsBack: false,
    bids: [],
    call: null,
    lift: null,
    guesses: {},
    right: {},
    returned: [],
    outs: [],
    news: [],
  };
  return openRound(s, firstDealer(table), table);
}

function openRound(s: State, starter: PlayerId, table: Table): State {
  s.phase = "bid";
  s.round++;
  s.moment++;
  s.bids = [];
  s.call = null;
  s.lift = null;
  s.guesses = {};
  s.dice = Object.fromEntries(idsOf(table).map((id) => [id, roll(s.left[id], table)]));
  s.turn = starter;
  tell(s, `${s.round === 1 ? "Everyone rolls in secret" : "Everyone rolls again"}. ${by(starter)} starts.`, { sound: "dice", who: starter });
  turnClock(table);
  return s;
}

/** Low to high, the way they are shown. */
function roll(n: number, table: Table): number[] {
  return Array.from({ length: n }, () => 1 + randInt(table.rng, 6)).sort((a, b) => a - b);
}

/** The bid has been checked: it is higher than the last one. */
export function placeBid(s: State, bid: Bid, table: Table): State {
  s.bids.push(bid);
  s.moment++;
  // A guess is about one bid. A new bid is a new question.
  s.guesses = {};
  s.turn = nextWho(idsOf(table), bid.who, (id) => s.left[id] > 0)!;
  tell(s, `${by(bid.who)} bids ${bidWords(bid)}.`, { sound: "card", who: bid.who });
  if (nothingToDecide(s, table)) return makeCall(s, { who: s.turn, kind: "liar", forced: true }, table);
  s.holdsBack = ghostsAreRushed(s, table);
  if (s.holdsBack) table.timer(GHOST_SECONDS);
  else turnClock(table);
  return s;
}

/**
 * The computer is about to play, and somebody on the couch would like to guess
 * first. Whether they already have makes no difference, or everybody could tell.
 */
function ghostsAreRushed(s: State, table: Table): boolean {
  const next = table.seats.find((seat) => seat.id === s.turn)!;
  const house = houseRules(table);
  return (next.bot || next.gone) && table.seats.some((seat) => !seat.bot && seat.connected && statusOf(s, seat.id, house) === "ghost");
}

/** The ghosts have had their moment. */
export function stopHoldingBack(s: State, table: Table): State {
  s.holdsBack = false;
  turnClock(table);
  return s;
}

/** Every die is a six, says the bid. Nobody can go higher, so calling is all that is left. */
function nothingToDecide(s: State, table: Table): boolean {
  const house = houseRules(table);
  const bid = bidOnTable(s)!;
  if (bid.count < diceInPlay(s) || bid.face < 6 || house.spot) return false;
  // Ghosts still need their moment to guess.
  return !idsOf(table).some((id) => statusOf(s, id, house) === "ghost");
}

export function makeCall(s: State, call: Call, table: Table): State {
  const bid = bidOnTable(s)!;
  s.phase = "called";
  s.holdsBack = false;
  s.moment++;
  s.call = call;
  tell(s, callLine(call, bid, !!table.pocket), { sound: "knock", who: call.who });
  table.timer(table.pocket ? CALLED_SECONDS_POCKET : CALLED_SECONDS);
  return s;
}

function callLine(call: Call, bid: Bid, pocket: boolean): string {
  if (call.kind === "spot") return `${by(call.who)} says ${bidWords(bid)} is spot on.`;
  if (call.forced && pocket) return `Nobody can go higher, so ${by(call.who)} calls ${by(bid.who)} a liar.`;
  if (call.forced) return `Nobody can bid higher than that, so ${by(call.who)} has to call ${by(bid.who)} a liar.`;
  return `${by(call.who)} calls ${by(bid.who)} a liar.`;
}

/** All cups go up: count, settle who was wrong, and see which ghosts knew it. */
export function liftCups(s: State, table: Table): State {
  const house = houseRules(table);
  const bid = bidOnTable(s)!;
  const call = s.call!;
  const cups = openCups(s, bid, house, table);
  const count = cups.reduce((sum, cup) => sum + cup.count, 0);
  const lift: Lift = {
    cups,
    count,
    bidWasTrue: count >= bid.count,
    exact: count === bid.count,
    loses: null,
    gains: null,
    knockedOut: null,
    ghosts: idsOf(table)
      .filter((id) => statusOf(s, id, house) === "ghost")
      .map((id) => ({ id, right: s.right[id] ?? 0 })),
    guesses: [],
    back: [],
    starts: null,
    line: "",
  };
  settleDice(s, lift, bid, call, house);
  lift.line = table.pocket ? shortVerdict(lift, bid, call) : verdict(lift, bid, call, house);
  s.lift = lift;
  s.phase = "lifted";
  s.moment++;
  const held = call.kind === "liar" ? lift.bidWasTrue : lift.exact;
  tell(s, lift.line, { sound: held ? "good" : "bad", who: lift.loses ?? call.who });
  const verdictNo = s.news.at(-1)!.n;
  if (lift.knockedOut) tell(s, outLine(s, lift.knockedOut, house), { sound: "bad", who: lift.knockedOut });
  settleGhosts(s, lift, house, table);

  // The loser starts, or the next one round the table who has dice.
  const starter = lift.loses ?? call.who;
  if (playersIn(s).length > 1) lift.starts = s.left[starter] > 0 ? starter : nextWho(idsOf(table), starter, (id) => s.left[id] > 0);
  table.timer((table.pocket ? pocketLiftSeconds : liftSeconds)(count, s.news.at(-1)!.n - verdictNo));
  return s;
}

function openCups(s: State, bid: Bid, house: House, table: Table): Cup[] {
  return idsOf(table)
    .filter((id) => s.dice[id].length > 0)
    .map((id) => {
      const dice = s.dice[id].map((face) => ({ face, counts: countsAs(face, bid.face, house) }));
      return { id, dice, count: dice.filter((die) => die.counts).length };
    });
}

function settleDice(s: State, lift: Lift, bid: Bid, call: Call, house: House): void {
  if (call.kind === "liar") lift.loses = lift.bidWasTrue ? call.who : bid.who;
  else if (!lift.exact) lift.loses = call.who;
  else if (s.left[call.who] < house.dice) lift.gains = call.who;

  if (lift.gains) s.left[lift.gains]++;
  if (lift.loses) {
    s.left[lift.loses]--;
    if (s.left[lift.loses] === 0) {
      lift.knockedOut = lift.loses;
      s.outs.push(lift.loses);
    }
  }
}

/** Marks the ghosts' guesses. A guess is right if the bid was: "true" means there were at least that many. */
function settleGhosts(s: State, lift: Lift, house: House, table: Table): void {
  // The order of the seats, not the order in which they guessed.
  for (const id of idsOf(table)) {
    const says = s.guesses[id];
    if (!says) continue;
    const right = (says === "true") === lift.bidWasTrue;
    lift.guesses.push({ id, says, right });
    if (right) s.right[id] = (s.right[id] ?? 0) + 1;
  }
  const knew = lift.guesses.filter((g) => g.right).map((g) => g.id);
  // Looked up first, all together: one ghost coming back never opens the door for another.
  const inTime = knew.filter((id) => statusOf(s, id, house) === "ghost");
  if (knew.length) tell(s, knewLine(s, knew, inTime.length === 0));

  lift.back = inTime.filter((id) => s.right[id] >= guessesNeeded(s));
  for (const id of lift.back) {
    s.left[id] = 1;
    s.returned.push(id);
    s.outs = s.outs.filter((x) => x !== id);
  }
  if (lift.back.length) {
    const several = lift.back.length > 1;
    tell(s, `${listWords(lift.back.map(by))} ${several ? "float" : "floats"} back into the game with one die${several ? " each" : ""}.`, { sound: "good", who: lift.back[0] });
  }
}

/** Turns the page after the cups: another round, or the end. */
export function afterLift(s: State, table: Table): State {
  if (s.lift?.starts) return openRound(s, s.lift.starts, table);
  s.phase = "over";
  s.moment++;
  const winner = winnerOf(s)!;
  tell(s, `${by(winner)} is the last one with dice, and wins.`, { sound: "win", who: winner });
  return s;
}

/** The last one with dice, once there is only one. */
export function winnerOf(s: State): PlayerId | null {
  const still = playersIn(s);
  return still.length === 1 ? still[0] : null;
}

/* ------------------------------------------------------------------ */
/* The commentary                                                      */
/* ------------------------------------------------------------------ */

function verdict(lift: Lift, bid: Bid, call: Call, house: House): string {
  const found = countLine(lift, bid, house);
  if (call.kind === "liar") return `${found} ${howClose(lift.count - bid.count)}, so ${by(lift.loses!)} loses a die.`;
  if (lift.loses) return `${found} ${by(lift.loses)} said ${bid.count} exactly, and loses a die.`;
  return `${found} ${by(call.who)} was spot on${lift.gains ? " and gets a die back" : ", and still has all their dice"}.`;
}

/** The same without a TV. It has to fit in two lines on the narrowest phone, and who loses a die may not be what falls off. */
function shortVerdict(lift: Lift, bid: Bid, call: Call): string {
  const { count } = lift;
  const over = count - bid.count;
  // Nobody should have to look for fours that are all ones.
  const wild = count > 0 && lift.cups.every((cup) => cup.dice.every((die) => !die.counts || die.face !== bid.face));
  const found = !count ? `Not a single ${faceName(bid.face)}` : wild ? some(count, "wild one", "wild ones") : bidWords({ count, face: bid.face });
  if (!lift.loses) return `Exactly ${found}. ${by(call.who)} was spot on${lift.gains ? " and gets a die back" : ", with every die still there"}.`;
  const loses = `${by(lift.loses)} loses a die.`;
  if (call.kind === "spot") return `${cap(found)}, not ${bid.count}. ${loses}`;
  if (over === 0) return `Exactly ${found}, so the bid was true. ${loses}`;
  if (over > 0) return `${cap(found)}, so the bid was true. ${loses}`;
  if (!count) return `${found}! ${loses}`;
  return over === -1 ? `${cap(found)}, one short. ${loses}` : `Only ${found}${over <= -3 ? ", not even close" : ""}. ${loses}`;
}

/** The bid was true or it wasn't, and by how much. `over` is how many more dice there were than it said. */
function howClose(over: number): string {
  if (over === -1) return "One short";
  if (over <= -3) return "Not even close";
  if (over < 0) return "It was a lie";
  return over < 2 ? "The bid was true" : `The bid was true with ${over} to spare`;
}

/** "There are 5 fours, ones included." */
function countLine(lift: Lift, bid: Bid, house: House): string {
  const none = `There is not a single ${faceName(bid.face)}`;
  if (lift.count === 0) return `${none}.`;
  const ones = house.wild ? lift.cups.flatMap((cup) => cup.dice).filter((die) => die.face === 1).length : 0;
  if (ones === lift.count) return `${none}, but ${ones === 1 ? "a wild one counts" : `${ones} wild ones count`}.`;
  const words = bidWords({ count: lift.count, face: bid.face });
  return `There ${lift.count === 1 ? "is" : "are"} ${lift.exact ? "exactly " : ""}${words}${ones ? ", ones included" : ""}.`;
}

/** Which ghosts were right, and how far that gets them. One line for all, because only a few lines are kept. */
function knewLine(s: State, knew: PlayerId[], tooLate: boolean): string {
  if (tooLate) return `${listWords(knew.map(by))} guessed right, but too late to come back.`;
  if (knew.length === 1) return `${by(knew[0])} guessed right, ${s.right[knew[0]]} of ${guessesNeeded(s)}.`;
  return `${listWords(knew.map((id) => `${by(id)} (${s.right[id]} of ${guessesNeeded(s)})`))} guessed right.`;
}

function outLine(s: State, id: PlayerId, house: House): string {
  if (statusOf(s, id, house) === "ghost") return `${by(id)} is out of dice, and is now a ghost.`;
  if (house.ghosts && playersIn(s).length === TOO_FEW_TO_RETURN) return `${by(id)} is out of dice. Only two are left, so nobody comes back now.`;
  return `${by(id)} is out of dice${s.returned.includes(id) ? ", this time for good" : ""}.`;
}
