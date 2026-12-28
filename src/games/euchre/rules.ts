/**
 * Euchre as the hub plays it: the engine (engine.ts) plus time, chairs and
 * the moments people need to see what just happened.
 */

import { z } from "zod";
import { defineRules, refuse, type Options, type PlayerId, type Table, type TableInfo } from "@/hub/contract";
import { chooseMove, type Skill } from "./bot";
import { DECK, SUITS, type Card, type Suit } from "./cards";
import { advance, apply, awaiting, IllegalMove, newGame, SEATS, teamOf, tricksOf, type Game, type HouseRules, type Move as TableMove, type Seat } from "./engine";
import { viewFor, type TableView } from "./view";
import { sealed } from "./words";

/** Everything a phone can send: a move at the table, or "deal the next hand" once a hand is over. */
export type Move = TableMove | { t: "ready" };

export interface State {
  game: Game;
  /** Who sits where. Seats never change hands during a game. */
  ids: PlayerId[];
  /**
   * Trump has just been settled. Play waits a moment, so that the room can
   * take in what it is and who called it.
   */
  announcing: boolean;
  /** Who has seen enough of the last hand. */
  ready: Seat[];
  /** Whose turn the computer has just taken because time ran out, until they play again or the next hand is dealt. */
  late: Seat | null;
}

export interface View extends TableView {
  announcing: boolean;
  ready: Seat[];
  late: Seat | null;
}

const card = z.enum(DECK as [Card, ...Card[]]);
const suit = z.enum(SUITS as [Suit, ...Suit[]]);

const moves: z.ZodType<Move> = z.discriminatedUnion("t", [
  z.object({ t: z.literal("pass") }),
  z.object({ t: z.literal("order"), alone: z.boolean().optional() }),
  z.object({ t: z.literal("name"), suit, alone: z.boolean().optional() }),
  z.object({ t: z.literal("farmer") }),
  z.object({ t: z.literal("discard"), card }),
  z.object({ t: z.literal("defend"), alone: z.boolean() }),
  z.object({ t: z.literal("play"), card }),
  z.object({ t: z.literal("ready") }),
]);

function rulesFrom(options: Readonly<Options>): HouseRules {
  return {
    target: Number(options.target) || 10,
    stick: options.stick !== false,
    farmers: options.farmers === true,
    partnerAlone: options.partnerAlone === true,
    mustHold: options.mustHold === true,
    defendAlone: options.defendAlone === true,
  };
}

/** How long each moment that waits for nobody stays up, in seconds. */
const MOMENT = {
  /** The cut for deal: one card after another, then a look at the jack. */
  cutEach: 0.32,
  cutEnd: 2.2,
  deal: 2.6,
  announce: 2.6,
  /** All four cards face up before somebody rakes them in. */
  trick: 2.3,
  /** The third trick for the other side: the callers are euchred. */
  sealed: 2.3,
  /** The fifth trick decides things, so it stays a little longer. */
  lastTrick: 2.6,
  thrown: 3.4,
  result: 11,
  /** The hand that won it: the end is waiting. */
  lastResult: 6.5,
  /** Everyone has one card left, and it plays itself after this. */
  lastCard: 5,
} as const;

/**
 * The same without a TV. People look at their phones when it suits them, so
 * what decides things stays a little longer. The cut is hurried along instead:
 * from seven seconds the hub takes a moment for something to read. The last
 * result has to be read, because the hub's own ending comes right after it.
 */
const POCKET_MOMENT: { [K in keyof typeof MOMENT]: number } = {
  ...MOMENT,
  deal: 3,
  announce: 3.6,
  trick: 2.8,
  sealed: 4.2,
  lastTrick: 3.4,
  lastResult: 9,
  lastCard: 6,
};
/** The longest the cards go round for the deal without a TV, the look at the jack left out. */
const POCKET_CUT = 4.4;

/** Seconds between two cards of the cut. */
const cutEach = (cards: number, pocket: boolean | undefined): number => (pocket ? Math.min(MOMENT.cutEach, POCKET_CUT / cards) : MOMENT.cutEach);

/** Starts whichever clock belongs to the moment the game is in now. */
function setClock(state: State, table: Table): void {
  const { game } = state;
  const moment = table.pocket ? POCKET_MOMENT : MOMENT;
  if (state.announcing) return table.timer(moment.announce);
  switch (game.phase) {
    case "cut":
      return table.timer(game.cut.length * cutEach(game.cut.length, table.pocket) + MOMENT.cutEnd);
    case "deal":
      return table.timer(moment.deal);
    case "trick":
      return table.timer(game.tricks.length === 5 ? moment.lastTrick : sealed({ ...game, tookBy: tricksOf(game.tricks) }) ? moment.sealed : moment.trick);
    case "thrown":
      return table.timer(moment.thrown);
    case "result":
      return table.timer(game.winner === null ? moment.result : moment.lastResult);
    case "over":
      return table.timer(null);
    default: {
      // Computer players keep their own time.
      if (table.seats[game.turn]?.bot) return table.timer(null);
      if (game.phase === "play" && game.tricks.length === 4) return table.timer(moment.lastCard);
      const seconds = Number(table.options.clock);
      return table.timer(seconds > 0 ? seconds : null);
    }
  }
}

const seatOf = (id: PlayerId, ids: readonly PlayerId[]): Seat | null => {
  const at = ids.indexOf(id);
  return at >= 0 && at < 4 ? (at as Seat) : null;
};

/** After any change to the game: notice that trump was settled, and restart the clock. */
function follow(state: State, before: Game["phase"], table: Table): State {
  state.announcing = before !== "play" && before !== "trick" && state.game.phase === "play";
  if (state.game.phase !== before) state.ready = [];
  if (state.game.phase === "deal") state.late = null;
  setClock(state, table);
  return state;
}

function onward(state: State, table: Table): State {
  const before = state.game.phase;
  if (state.announcing) {
    state.announcing = false;
    setClock(state, table);
    return state;
  }
  advance(state.game, table.rng);
  return follow(state, before, table);
}

export default defineRules<State, Move, View>({
  moves,

  start(table) {
    const state: State = { game: newGame(rulesFrom(table.options), table.rng), ids: table.seats.map((s) => s.id), announcing: false, ready: [], late: null };
    setClock(state, table);
    return state;
  },

  move(state, me, move, table) {
    const seat = seatOf(me, state.ids);
    if (seat === null) return refuse("You don't have a chair at this table.");
    if (move.t === "ready") {
      if (state.game.phase !== "result") return refuse("The cards are already out.");
      if (!state.ready.includes(seat)) state.ready.push(seat);
      const people = SEATS.filter((s) => {
        const p = table.seats[s];
        return p && !p.bot && !p.gone && p.connected;
      });
      return people.every((s) => state.ready.includes(s)) ? onward(state, table) : state;
    }
    if (state.announcing) return refuse("One moment.");
    const before = state.game.phase;
    try {
      apply(state.game, seat, move);
    } catch (err) {
      if (err instanceof IllegalMove) return refuse(err.message);
      throw err;
    }
    if (state.late === seat) state.late = null;
    return follow(state, before, table);
  },

  timeout(state, table) {
    const seat = state.announcing ? null : awaiting(state.game);
    if (seat === null) return onward(state, table);
    // Too slow, or skipped: the computer plays this one turn, and only this one.
    const move = chooseMove(viewFor(state.game, seat), table.rng, "normal");
    const before = state.game.phase;
    // The last card plays itself for everybody, so there is nothing to explain.
    state.late = state.game.phase === "play" && state.game.tricks.length === 4 ? null : seat;
    if (move) apply(state.game, seat, move);
    return follow(state, before, table);
  },

  view(state, me) {
    const seat = me === null ? null : seatOf(me, state.ids);
    const view: View = { ...viewFor(state.game, seat), announcing: state.announcing, ready: state.ready, late: state.late };
    if (state.announcing) {
      view.turn = null;
      if (view.me) view.me = { ...view.me, can: null };
    }
    return view;
  },

  step({ game, announcing }) {
    return [game.hand, announcing ? "announce" : game.phase, game.turn, game.tricks.length, game.trick.length, game.farmer ?? "-"].join(":");
  },

  waiting({ game, ids, announcing }) {
    const seat = announcing ? null : awaiting(game);
    return seat === null ? [] : [ids[seat]];
  },

  results(state, seats) {
    const { game } = state;
    if (game.phase !== "over" || game.winner === null) return null;
    const won = game.winner;
    const names = SEATS.filter((s) => teamOf(s) === won).map((s) => seats[s]?.name ?? "Someone");
    const [us, them] = [game.score[won], game.score[1 - won]];
    return {
      places: seats.map((s, i) => ({ id: s.id, place: i % 2 === won ? 1 : 2, score: game.score[i % 2] })),
      headline: `${names.join(" and ")} win, ${us} to ${them}`,
    };
  },

  bot(view, me, rng, table: TableInfo) {
    const seat = table.seats.find((s) => s.id === me);
    // Whoever is only being stood in for gets a steady hand, whatever the computer players are set to.
    const skill = seat?.bot ? (table.options.skill as Skill) : "normal";
    return chooseMove(view, rng, skill);
  },
});
