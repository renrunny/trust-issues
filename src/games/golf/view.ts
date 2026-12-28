/** Golf: what each screen may see, worked out so that no screen has to know a rule. */

import type { Card } from "@/cards/cards";
import { by, placesBy, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { COLUMNS, downIn, inWords, isPair, pairsOf, PLACES, pointsOf, totalOf, withCard, type Grid } from "./count";
import * as game from "./engine";
import type { Happening, HoleRecord, State } from "./engine";

/* ------------------------------------------------------------------ */
/* What a screen gets                                                  */
/* ------------------------------------------------------------------ */

/** What everybody can see of one player. */
export interface PlayerView {
  /** Their six places: 0 1 2 is the upper row, 3 4 5 the lower one. Null lies face down, and its owner doesn't know it either. */
  grid: (Card | null)[];
  /** What each place counts now: its points, 0 in a pair, null while it lies face down. */
  counts: (number | null)[];
  /** What the open cards count together. Once everything is open: the points for this hole. */
  open: number;
  /** Columns, 0 to 2, that hold two of the same and so count nothing. */
  pairs: number[];
  /** How many of their cards still lie face down. */
  down: number;
  /** Places that were turned up only because the hole is over. Empty before that. */
  late: number[];
  /** They had all six open first. */
  closer: boolean;
  /** Once somebody has: their one last turn is "to come", going on "now", or "done". Null otherwise, and for the closer. */
  lastTurn: "to come" | "now" | "done" | null;
  /** Points from the finished holes. The lowest wins. Can be below zero. */
  total: number;
  /** Place in the match so far, 1 for the lowest. Equal totals share one. */
  place: number;
}

/** What it would come to if I put a card in this place. */
export interface PlaceView {
  /** 0 to 5. */
  at: number;
  /** The card that would go: null if it lies face down, so nobody knows. */
  out: Card | null;
  /** What my open cards would count then. */
  total: number;
  /** The difference to now. Below 0 is good. Uncovering a new place usually adds a little. */
  change: number;
  /** It would make a pair in this column, and those count nothing. */
  pair: boolean;
  /** It would break up a pair I have. */
  breaks: boolean;
  /** This is my last face-down card, so everybody else would get one more turn. Never true during the last turns. */
  ends: boolean;
}

/** What only the player at this phone is told. */
export interface MyView {
  /** In the phase "flip": the two places I have picked, or an empty list. I may pick again until everybody is ready. Null otherwise. */
  picked: number[] | null;
  /** I may take a card now, from the stock or from the discards. */
  canDraw: boolean;
  /** While I may take a card: the open one on the discards, and what it would come to in each place. */
  pile: { card: Card; points: number; places: PlaceView[] } | null;
  /** The card in my hand. Only I can see one from the stock. Null if there is none. */
  drawn: { card: Card; points: number; from: "stock" | "pile" } | null;
  /** Where it may go, all six, and what that would come to. Null while I hold no card. */
  places: PlaceView[] | null;
  /**
   * Or I throw it away and turn one of these places up. Null while I hold no
   * card, and if it came from the discards. `ends` as in PlaceView.
   */
  turns: { at: number; ends: boolean }[] | null;
  /** Why I can't throw it away: "You took it from the discards, so it has to go down." Null if I can, or hold none. */
  why: string | null;
}

/** One line of the summary after a hole. */
export interface SummaryRow {
  id: PlayerId;
  /** Their six cards, all open. */
  grid: Card[];
  /** Columns that count nothing. */
  pairs: number[];
  /** Places that were only turned up at the end. */
  hidden: number[];
  /** For this hole. */
  points: number;
  /** They have the lowest score of this hole, alone or not. */
  best: boolean;
  /** They ended it. */
  closer: boolean;
  /** For the match, this hole included. */
  total: number;
  /** Place in the match, this hole included. */
  place: number;
}

export interface View {
  /**
   * "deal": six cards each. "flip": everybody picks two of their own, at once
   * and in secret. "open": those are turned up, all together. "draw": it is
   * `turn`'s turn to take a card. "place": `turn` has one in their hand.
   * "last": a beat, because `closer` has all six open. "reveal": the rest is
   * turned up. "score": the hole is added up. "over": the match is finished.
   */
  phase: State["phase"];
  /** The hole being played, from 1. */
  hole: number;
  /** How many holes the match has. */
  holes: number;
  /** Which time round the table this is, from 1. */
  round: number;
  /** After this many rounds the hole ends, if nobody has all six open by then. Hardly ever happens. */
  maxRounds: number;
  dealer: PlayerId;
  /** Whose turn it is. Null while nobody's is. */
  turn: PlayerId | null;
  /** Who comes after them. Null if this is the last turn of the hole, or nobody's. */
  next: PlayerId | null;
  /** The open card on the discards. Null for as long as somebody has just taken the only one. */
  top: Card | null;
  /** How many cards are in the discards, the open one included. */
  discards: number;
  /** How many cards are left in the stock. When it is used up, the discards are shuffled. */
  stock: number;
  /** The card in `turn`'s hand. `card` is null if it came from the stock, unless it is mine. */
  drawn: { who: PlayerId; from: "stock" | "pile"; card: Card | null } | null;
  /** Who had all six open first. Null until somebody has. */
  closer: PlayerId | null;
  /** Who still has a last turn, in order; whoever's turn it is comes first. Empty before that, and after. */
  left: PlayerId[];
  /** In the phase "flip": who has picked two cards. Which ones is on nobody's screen but their own. */
  answered: PlayerId[];
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** The last thing that moved on the table. `n` goes up with each one. */
  last: Happening;
  /** Every finished hole of the match, oldest first. */
  sheet: HoleRecord[];
  /** The hole that has just been added up. Only in the phases "score" and "over". */
  summary: {
    /** "{p1} ended it with 12, but {p3} has 5." */
    line: string;
    /** Lowest total of the match first. */
    rows: SummaryRow[];
    /** The number of the next hole, or null if that was the last one. */
    next: number | null;
  } | null;
  /** The running commentary, newest last. */
  news: News[];
  /** Only on the phone of somebody who is playing. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Filling it in                                                       */
/* ------------------------------------------------------------------ */

const countsOf = (grid: Grid): (number | null)[] => grid.map((c, i) => (c === null ? null : isPair(grid, i % COLUMNS.length) ? 0 : pointsOf(c)));

function lastTurnOf(s: State, id: PlayerId): PlayerView["lastTurn"] {
  if (!s.closer || s.closer === id) return null;
  if (!s.left.includes(id)) return "done";
  return game.isTurn(s) && s.turn === id ? "now" : "to come";
}

function playersOf(s: State): View["players"] {
  const places = placesBy(game.scoresOf(s), "low");
  return Object.fromEntries(
    s.order.map((id) => {
      const grid = game.gridOf(s, id);
      const { score, place } = places.find((p) => p.id === id)!;
      return [
        id,
        {
          grid: [...grid],
          counts: countsOf(grid),
          open: totalOf(grid),
          pairs: pairsOf(grid),
          down: downIn(grid),
          late: s.hidden[id] ?? [],
          closer: s.closer === id,
          lastTurn: lastTurnOf(s, id),
          total: score!,
          place,
        },
      ];
    }),
  );
}

export const WHY_KEEP = "You took it from the discards, so it has to go down.";

/** What `card` would come to in each of my places. */
function placesFor(s: State, me: PlayerId, card: Card): PlaceView[] {
  const grid = game.gridOf(s, me);
  const now = totalOf(grid);
  return PLACES.map((at) => {
    const then = withCard(grid, at, card);
    const total = totalOf(then);
    const [was, is] = [isPair(grid, at % 3), isPair(then, at % 3)];
    return { at, out: grid[at], total, change: total - now, pair: is, breaks: was && !is, ends: !s.closer && grid[at] === null && downIn(grid) === 1 };
  });
}

function mineOf(s: State, me: PlayerId): MyView {
  const myTurn = game.isTurn(s) && s.turn === me;
  const drawing = myTurn && s.phase === "draw";
  const top = s.pile.at(-1);
  const drawn = myTurn ? s.drawn : null;
  const down = PLACES.filter((i) => !s.up[me][i]);
  return {
    picked: s.phase === "flip" ? (s.picks[me] ?? []) : null,
    canDraw: drawing,
    pile: drawing && top ? { card: top, points: pointsOf(top), places: placesFor(s, me, top) } : null,
    drawn: drawn && { card: drawn.card, points: pointsOf(drawn.card), from: drawn.from },
    places: drawn && placesFor(s, me, drawn.card),
    turns: drawn?.from === "stock" ? down.map((at) => ({ at, ends: !s.closer && down.length === 1 })) : null,
    why: drawn?.from === "pile" ? WHY_KEEP : null,
  };
}

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const mine = s.turn === me;
  const soon = game.isTurn(s) && me !== null && game.afterTurn(s) === me ? " You are next." : "";
  switch (s.phase) {
    case "deal":
      return s.dealer === me ? "You are dealing." : `${by(s.dealer)} is dealing.`;
    case "flip": {
      const late = game.undecided(s);
      if (me && late.includes(me)) return "Turn up two of your cards.";
      if (me && s.grids[me]) return "You can change them until everybody is ready.";
      return late.length === 1 ? `Only ${by(late[0])} is still picking.` : "Everybody picks two cards to turn up.";
    }
    case "open":
      return mine ? "You start." : `${who} starts.`;
    case "draw":
      if (s.closer) return mine ? "Your last turn. Take a card." : `One last turn for ${who}.${soon}`;
      return mine ? "Take a card." : `It is ${who}'s turn.${soon}`;
    case "place":
      if (mine) return s.drawn!.from === "pile" ? "Swap it for one of yours." : "Swap it for one of yours, or throw it away.";
      return `${who} has taken a card.${soon}`;
    case "last":
      if (s.closer === me) return `You have all six open. ${game.lastTurns(s)}`;
      return `${by(s.closer!)} has all six open. ${me && s.left.includes(me) ? "You get one last turn." : game.lastTurns(s)}`;
    case "reveal":
      return me && s.grids[me] ? `You have ${inWords(totalOf(s.grids[me]))}.` : "All cards are up.";
    default:
      return game.scoreLine(s.sheet.at(-1)!);
  }
}

function summaryOf(s: State): View["summary"] {
  const hole = s.sheet.at(-1);
  if (!hole || (s.phase !== "score" && s.phase !== "over")) return null;
  const least = Math.min(...Object.values(hole.points));
  const rows = placesBy(game.scoresOf(s), "low").map(({ id, score, place }) => ({
    id,
    grid: hole.grids[id],
    pairs: pairsOf(hole.grids[id]),
    hidden: s.hidden[id],
    points: hole.points[id],
    best: hole.points[id] === least,
    closer: hole.closer === id,
    total: score!,
    place,
  }));
  return { line: game.scoreLine(hole), rows, next: s.hole < s.holes ? s.hole + 1 : null };
}

/** `me` is null for whoever only watches. */
export function viewFor(s: State, me: PlayerId | null): View {
  const playing = game.isTurn(s);
  const late = game.undecided(s);
  return {
    phase: s.phase,
    hole: s.hole,
    holes: s.holes,
    round: game.roundOf(s),
    maxRounds: game.MOST_ROUNDS,
    dealer: s.dealer,
    turn: playing ? s.turn : null,
    next: playing ? game.afterTurn(s) : null,
    top: s.pile.at(-1) ?? null,
    discards: s.pile.length,
    stock: s.stock.length,
    drawn: s.drawn && { who: s.turn, from: s.drawn.from, card: s.drawn.from === "pile" || s.turn === me ? s.drawn.card : null },
    closer: s.closer,
    left: s.left,
    answered: s.phase === "flip" ? s.order.filter((id) => !late.includes(id)) : [],
    prompt: promptFor(s, me),
    players: playersOf(s),
    last: s.last,
    sheet: s.sheet,
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.grids[me] ? { mine: mineOf(s, me) } : {}),
  };
}
