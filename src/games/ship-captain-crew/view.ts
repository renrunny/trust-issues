/** Ship, Captain, Crew: what each screen may see, worked out and put into words. */

import { by, placesBy, some, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { cargoAt, cargoOf, FACE, missing, ROLLS, type Role, type Throw } from "./dice";
import * as game from "./engine";
import type { Round, State } from "./engine";
import { onceMore } from "./odds";

/** One die after a roll. */
export interface DieView {
  /** 1 to 6. */
  face: number;
  /** Who it is. Null for cargo, and for a die that is still nothing. */
  role: Role | null;
  /** It lay there already and wasn't rolled this time. */
  kept: boolean;
  /** It came aboard with this very roll: worth a cheer. */
  fresh: boolean;
  /** It is one of the two cargo dice, because all three are aboard. */
  cargo: boolean;
}

/** What everybody can see of one player. */
export interface PlayerView {
  /** Coins won so far. */
  coins: number;
  /** Place by coins, 1 for the lead. Equal ones share it, so it is 1 for everybody at first. */
  place: number;
  /** They roll in this round. False only for those who watch a roll-off for the last pot. */
  playing: boolean;
  /** While everybody rolls: they are done. With what, nobody knows yet. */
  done: boolean;
}

/** What somebody rolled, once everybody may know. */
export interface Shown {
  id: PlayerId;
  /** One to three rolls, oldest first, each with all five dice in their own places. */
  throws: DieView[][];
  /** Their cargo, or null without a crew. */
  cargo: number | null;
  /** Their cargo dice, the higher one first, or null. */
  load: [number, number] | null;
  /** Who never came aboard, the first of them. Null if all did. */
  missing: Role | null;
  /** They take the pot. */
  winner: boolean;
  /** They share the best cargo, so nobody takes it. */
  tied: boolean;
  /** So close that it hurts: only the crew was missing, or one more would have made it the best cargo. */
  near: boolean;
  /** "9, with a five and a four", "Ship and captain, but no crew", "Not even a ship" */
  line: string;
  /** The clock ran out, so the computer rolled the rest for them. */
  late: boolean;
}

/** One way to go on with a full crew. */
export interface Choice {
  /** Which die stays: the higher one, the lower one, or none of the two. */
  what: "high" | "low" | "none";
  /** Which cargo dice stay, by position from 0. This goes into the move as it is. Empty rolls both again. */
  keep: number[];
  /** The faces that stay. */
  faces: number[];
  /** The faces that are rolled again. */
  again: number[];
  /** How likely one roll makes the cargo bigger than it is now, from 0 to 1. */
  better: number;
  /** And smaller. */
  worse: number;
}

/** What only the owner is told. */
export interface MyView {
  /** My dice as they lie now, each in its own place all round. Empty before my first roll. */
  dice: DieView[];
  /** All my rolls in this round, oldest first; the last one is `dice`. */
  throws: DieView[][];
  /** The number to send with my next roll, 1 to 3. Null if I can't roll now. */
  nextRoll: number | null;
  /** How many rolls I have left. 0 when I am done. */
  rollsLeft: number;
  /** Who has to come aboard next. Null when all three are. */
  next: { role: Role; face: number } | null;
  /** My cargo, or null as long as somebody is missing. */
  cargo: number | null;
  /** I may stop here, because all three are aboard. */
  canStop: boolean;
  /**
   * With a full crew and rolls left: keep the higher die, keep the lower one, or
   * roll both again. With a pair there are only two ways, because it doesn't
   * matter which one stays. Otherwise null, and a roll takes everything that
   * isn't aboard.
   */
  choices: Choice[] | null;
  /** I am done for this round. */
  done: boolean;
}

export interface View {
  /** "roll": everybody rolls at the same time, in secret. "done": all are done, but `shown` only comes a moment later. "show": all rolls are open, see `shown`. "over": the same, with a winner. */
  phase: State["phase"];
  /** From 1. In a roll-off it stays at the last one. */
  round: number;
  rounds: number;
  /** The last round, which pays double, and the roll-offs after it. */
  last: boolean;
  /** Which roll-off for the last pot this is, from 1. 0 in an ordinary round. */
  extra: number;
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Coins to be won in this round. While its rolls are shown this is still what was in it. */
  pot: number;
  /** How many of them were left lying by the rounds before. */
  carried: number;
  /** What everybody paid into it this round: 1, 2 in the last one, 0 in a roll-off. */
  stake: number;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** Who is still rolling. Empty once the round is over. */
  rolling: PlayerId[];
  /** What everybody rolled, in seat order: only those who took part. Null while anybody is still rolling. */
  shown: Shown[] | null;
  /** How the round ended. Null while anybody is still rolling. */
  ending: {
    /** Who takes the pot, or null if it stays. */
    winner: PlayerId | null;
    /** Who shares the best cargo, if that is why it stays. */
    tied: PlayerId[];
    /** The best cargo. Null if nobody had a crew. */
    best: number | null;
    /** Who rolls again for the last pot. Empty in any other round. */
    again: PlayerId[];
    /** "{p2} takes 8 coins with a cargo of 9." */
    line: string;
  } | null;
  /** Every finished round, oldest first, roll-offs included. */
  sheet: Round[];
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who rolls in this round. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Dice                                                                */
/* ------------------------------------------------------------------ */

function diceOf(now: Throw, before: Throw | undefined): DieView[] {
  const full = !missing(now.roles);
  return now.dice.map((face, i) => ({
    face,
    role: now.roles[i],
    kept: now.kept[i],
    fresh: now.roles[i] !== null && !before?.roles[i],
    cargo: full && now.roles[i] === null,
  }));
}

const throwsOf = (s: State, id: PlayerId): DieView[][] => s.turns[id].throws.map((x, i, all) => diceOf(x, all[i - 1]));

const NUMBERS = ["", "a one", "a two", "a three", "a four", "a five", "a six"];

/** "9, with a five and a four" */
function loadWords(cargo: number, [high, low]: [number, number]): string {
  return high === low ? `${cargo}, with two ${["", "ones", "twos", "threes", "fours", "fives", "sixes"][high]}` : `${cargo}, with ${NUMBERS[high]} and ${NUMBERS[low]}`;
}

/** Whom somebody never found. */
const MISSED: Record<Role, string> = { ship: "Not even a ship", captain: "A ship, but no captain", crew: "Ship and captain, but no crew" };

function shownOf(s: State): Shown[] {
  const { winner, tied, best } = s.ending!;
  return s.order
    .filter((id) => s.playing.includes(id))
    .map((id) => {
      const last = game.lastThrow(s, id)!;
      const cargo = cargoOf(last);
      const load = cargo === null ? null : (cargoAt(last.roles).map((i) => last.dice[i]).sort((a, b) => b - a) as [number, number]);
      const gone = missing(last.roles);
      const first = winner === id || tied.includes(id);
      return {
        id,
        throws: throwsOf(s, id),
        cargo,
        load,
        missing: gone,
        winner: winner === id,
        tied: tied.includes(id),
        near: gone === "crew" || (!first && cargo !== null && best! - cargo === 1),
        line: gone ? MISSED[gone] : loadWords(cargo!, load!),
        late: s.turns[id].late,
      };
    });
}

/* ------------------------------------------------------------------ */
/* One player                                                          */
/* ------------------------------------------------------------------ */

/** The ways to roll on with a full crew, the higher die kept first. Null if that isn't the question. */
function choicesOf(s: State, me: PlayerId): Choice[] | null {
  const last = game.lastThrow(s, me);
  const cargo = cargoOf(last);
  if (s.phase !== "roll" || s.turns[me].done || !last || cargo === null) return null;
  const [high, low] = cargoAt(last.roles).sort((a, b) => last.dice[b] - last.dice[a] || a - b);
  const ways: Pick<Choice, "what" | "keep">[] = [{ what: "high", keep: [high] }, { what: "low", keep: [low] }, { what: "none", keep: [] }];
  return ways
    .filter(({ what }) => what !== "low" || last.dice[high] !== last.dice[low])
    .map(({ what, keep }) => {
      const faces = keep.map((i) => last.dice[i]);
      return { what, keep, faces, again: [high, low].filter((i) => !keep.includes(i)).map((i) => last.dice[i]), ...onceMore(faces, cargo) };
    });
}

function mineOf(s: State, me: PlayerId): MyView {
  const { throws, done } = s.turns[me];
  const last = throws.at(-1);
  const role = missing(last?.roles ?? []);
  const rolling = s.phase === "roll" && !done;
  const all = throwsOf(s, me);
  return {
    dice: all.at(-1) ?? [],
    throws: all,
    nextRoll: rolling ? throws.length + 1 : null,
    rollsLeft: rolling ? ROLLS - throws.length : 0,
    next: role && { role, face: FACE[role] },
    cargo: cargoOf(last),
    canStop: rolling && !role,
    choices: choicesOf(s, me),
    done,
  };
}

/* ------------------------------------------------------------------ */
/* One line about what is going on                                     */
/* ------------------------------------------------------------------ */

function promptFor(s: State, me: PlayerId | null): string {
  if (s.ending) return me && s.turns[me] ? verdictFor(s, me) : game.endingLine(s.ending);
  if (s.phase === "done" && !(me && s.turns[me])) return "Everybody is done.";
  if (!me || !s.order.includes(me)) return s.extra ? `${game.names(s.playing)} ${s.playing.length === 1 ? "rolls" : "roll"} for the last pot.` : "Everybody is rolling.";
  if (!s.turns[me]) return `${game.names(s.playing)} ${s.playing.length === 1 ? "rolls" : "roll"} for the last pot. You watch.`;
  const last = game.lastThrow(s, me);
  const role = missing(last?.roles ?? []);
  const cargo = cargoOf(last);
  if (s.turns[me].done) return `${role ? `${MISSED[role]}.` : `Your cargo is ${cargo}.`} ${lateLine(s)}`;
  if (!last) return "Roll all five dice.";
  if (cargo !== null) return `All aboard, with a cargo of ${cargo}. Keep it?`;
  const left = ROLLS - s.turns[me].throws.length;
  return `You need a ${role}: ${NUMBERS[FACE[role!]]}. ${left === 1 ? "One roll" : `${left} rolls`} left.`;
}

/** "Only {p2} is still rolling." */
function lateLine(s: State): string {
  const late = game.stillRolling(s);
  if (!late.length) return "Everybody is done.";
  return late.length === 1 ? `Only ${by(late[0])} is still rolling.` : `${late.length} people are still rolling.`;
}

/** How the round ended for one player. */
function verdictFor(s: State, me: PlayerId): string {
  const { winner, tied, best, pot, again } = s.ending!;
  const cargo = cargoOf(game.lastThrow(s, me));
  const role = missing(game.lastThrow(s, me)!.roles);
  if (winner === me) return `Your ${best} is the best cargo. You take ${some(pot, "coin")}!`;
  if (tied.includes(me)) {
    const same = tied.length === 2 ? `${best} and ${best}.` : `${tied.length} of you have ${best}.`;
    return `${same} ${again.length ? "You roll again for the last pot." : "The pot stays where it is."}`;
  }
  if (!best) return again.length ? `Nobody has a full crew. ${again.length === s.order.length ? "Everybody rolls" : "You roll"} again.` : `${MISSED[role!]}. But nobody else has a full crew.`;
  return role ? `${MISSED[role]}.` : `Your ${cargo} isn't enough against ${best}.`;
}

/* ------------------------------------------------------------------ */
/* The whole of it                                                     */
/* ------------------------------------------------------------------ */

/** `me` is null for what every phone is sent, and for everybody who only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  const places = placesBy(s.coins);
  // Not before the last dice have been looked at.
  const open = s.ending !== null;
  return {
    phase: s.phase,
    round: s.round,
    rounds: s.rounds,
    last: s.round === s.rounds,
    extra: s.extra,
    prompt: promptFor(s, me),
    pot: open ? s.ending!.pot : s.pot,
    carried: s.carried,
    stake: game.stakeOf(s),
    players: Object.fromEntries(
      s.order.map((id) => [id, { coins: s.coins[id], place: places.find((p) => p.id === id)!.place, playing: s.playing.includes(id), done: !open && !!s.turns[id]?.done }]),
    ),
    rolling: game.stillRolling(s),
    shown: open ? shownOf(s) : null,
    ending: open ? { winner: s.ending!.winner, tied: s.ending!.tied, best: s.ending!.best, again: s.ending!.again, line: game.endingLine(s.ending!) } : null,
    sheet: s.sheet,
    news: s.news,
    ...(me && s.turns[me] ? { mine: mineOf(s, me) } : {}),
  };
}

