/**
 * Blind Man's Bluff: what each screen may see.
 *
 * It is the wrong way round here: a card is a secret from its owner, and from
 * nobody else at the table. The view for null is sent to every phone as well,
 * so there is no card in it at all before the showdown, and no line, prompt or
 * number that depends on one.
 */

import { rankName, RANKS, rankValue, type Card, type Rank } from "@/cards/cards";
import { by, placesBy, some, type News } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import * as game from "./engine";
import type { Action, Kind, State } from "./engine";

/* ------------------------------------------------------------------ */
/* What a screen gets                                                  */
/* ------------------------------------------------------------------ */

/** What this screen can see of one player. */
export interface PlayerView {
  /** They were dealt a card in this hand. False for somebody who is out of chips. */
  playing: boolean;
  /**
   * Their card. Before the showdown it is null for their own phone and in the
   * view for null, and everybody else at the table sees it. After it, all are open.
   */
  card: Card | null;
  /** They have folded in this hand. */
  folded: boolean;
  /** They have put in all they had, and wait for the showdown. */
  allIn: boolean;
  /** Chips in front of them, without what lies in the pot. */
  chips: number;
  /** What the house has lent them: 0 or 10. It comes off at the end. */
  lent: number;
  /** What they put in the pot in this hand, the ante included. 0 once it is paid out. */
  bet: number;
  /** The last thing they said in this hand, for a bubble: "Check", "Bet 2", "Call", "Raise", "Fold", "All in". Null if nothing yet. */
  says: string | null;
  /** The same as a word for the drawing. Null if nothing yet. */
  did: Kind | null;
  /** Out of chips for good. They watch, and see all the cards. */
  out: boolean;
  /** Chips less what was lent: what counts in the end. */
  score: number;
  /** Place in the match so far, 1 for the lead. Equal scores share one. */
  place: number;
}

/** One button. */
export interface ChoiceView {
  kind: Kind;
  /** Chips it costs me now. 0 for check and fold. */
  cost: number;
  /** It would be everything I have. */
  allIn: boolean;
  /** What it says: "Check", "Bet 2", "Call 2", "Raise: 4", "Fold", "Call with my last 3". */
  label: string;
}

/** What only the player at this phone is told. */
export interface MyView {
  /** My own card, from the showdown on. Null before that: I am the only one who doesn't know. */
  card: Card | null;
  /** What I may do now, from the careful to the bold. Null when it isn't my turn, and while a forced move plays itself. */
  choices: ChoiceView[] | null;
  /** What it costs me to stay in, 0 if nothing. */
  owes: number;
  /**
   * The best card I can see among those who are still in, and whose it is: the
   * one I have to beat. Null if nobody else is in.
   */
  toBeat: { rank: Rank; who: PlayerId[] } | null;
  /** The lowest card I would win with: "J" if a ten is the best I see. Null if that is an ace, which can only be shared. */
  need: Rank | null;
  /** How likely that is from the cards I can see and nothing else, from 0 to 1. What the others do may tell me more. */
  chance: number;
  /** "You need a jack or better." "Only an ace wins." In words, for whoever has never played. Once I have folded: what that may cost. */
  hint: string;
}

/** One line of the summary after a hand. */
export interface SummaryRow {
  id: PlayerId;
  card: Card;
  /** They folded, and with what they saw then. */
  folded: boolean;
  /** Nobody had a higher card, folded or not. */
  best: boolean;
  /** Chips out of the pot. 0 for most. */
  won: number;
  /** What folding the best card cost them. 0 for most. */
  sorry: number;
  /** Chips won or lost in this hand, all in all. */
  change: number;
  /** Chips less what was lent, after this hand. */
  total: number;
  /** Place in the match, this hand included. */
  place: number;
}

export interface View {
  /**
   * "deal": one card each, and everybody looks at the others. "bet": it is
   * `turn`'s turn. "look": the betting is over, and everybody sees their own
   * card. "score": the pot is paid out. "over": the match is finished.
   */
  phase: State["phase"];
  /** The hand being played, from 1. */
  handNo: number;
  /** How many hands the match has. */
  hands: number;
  dealer: PlayerId;
  /** Whose turn it is to say something. Null while nobody's is. */
  turn: PlayerId | null;
  /** They can only check, so it happens by itself after a moment. */
  forced: boolean;
  /** Who still has to answer, in order. Whoever's turn it is comes first. */
  left: PlayerId[];
  /** Everything in the pot. After it is paid out: what lies there for the next hand. */
  pot: number;
  /** How much of that was lying there from the hand before. */
  lying: number;
  /** What everybody has to have put in to stay, the ante included: 1 as long as nobody has bet. */
  price: number;
  /** Raises so far, and how many there can be. */
  raises: number;
  maxRaises: number;
  /** Everything that was said in this hand, oldest first. */
  actions: Action[];
  /** One line about what is going on, written to whoever is looking. Ids in braces are names, as in the news. */
  prompt: string;
  /** Everybody at the table, by id, in seat order. */
  players: Record<PlayerId, PlayerView>;
  /** How the hand ended. Only in the phases "score" and "over". */
  summary: {
    /** "{p2} wins 9 chips with a queen." */
    line: string;
    /** "{p3} folded a king, the best card of all. 2 more for the next pot." Null if nobody did. The moment to laugh at. */
    sorry: string | null;
    /** Who took something from the pot. */
    winners: PlayerId[];
    /** Everybody else had folded. */
    alone: boolean;
    /** That worked although somebody had folded a better card: a bluff, whether they knew it or not. */
    bluff: boolean;
    /** What was in the pot. */
    pot: number;
    /** Chips that nobody at the showdown had enough to match, and who got them back. Not in `pot`. Null for most hands. */
    back: { who: PlayerId; chips: number } | null;
    /** Everybody who had a card, highest card first. */
    rows: SummaryRow[];
    /** The number of the next hand, or null if that was the last one. */
    next: number | null;
  } | null;
  /** The running commentary, newest last. Nobody's card is in it before the showdown. */
  news: News[];
  /** Only on the phone of somebody who has a card in this hand. Whoever is out watches without it. */
  mine?: MyView;
}

/* ------------------------------------------------------------------ */
/* Filling it in                                                       */
/* ------------------------------------------------------------------ */

const SAYS: Record<Kind, string> = { check: "Check", bet: `Bet ${game.BET}`, call: "Call", raise: "Raise", fold: "Fold" };

/** Whether this screen may show the card of `id`. */
function sees(s: State, me: PlayerId | null, id: PlayerId): boolean {
  return game.isShown(s) || (me !== null && me !== id && s.chips[me] !== undefined);
}

function playersOf(s: State, me: PlayerId | null): View["players"] {
  const places = placesBy(game.scoresOf(s));
  const paid = s.outcome !== null;
  return Object.fromEntries(
    s.order.map((id) => {
      const card = s.cards[id] as Card | undefined;
      const did = s.actions.findLast((a) => a.who === id);
      const { score, place } = places.find((p) => p.id === id)!;
      return [
        id,
        {
          playing: card !== undefined,
          card: card !== undefined && sees(s, me, id) ? card : null,
          folded: s.folded.includes(id),
          allIn: card !== undefined && !paid && s.chips[id] === 0 && !s.folded.includes(id),
          chips: s.chips[id],
          lent: s.lent[id],
          bet: s.bets[id] ?? 0,
          says: did ? (did.allIn ? "All in" : SAYS[did.kind]) : null,
          did: did?.kind ?? null,
          out: card === undefined || (paid && game.isOut(s, id)),
          score: score!,
          place,
        },
      ];
    }),
  );
}

function labelOf(kind: Kind, cost: number, allIn: boolean): string {
  if (kind === "call") return allIn ? `Call with my last ${cost}` : `Call ${cost}`;
  if (kind === "raise") return `Raise: ${cost}`;
  return SAYS[kind];
}

/** What the cards of the others tell me about mine. */
function oddsFor(s: State, me: PlayerId): Pick<MyView, "toBeat" | "need" | "chance" | "hint"> {
  const rivals = game.stillIn(s).filter((id) => id !== me);
  if (!rivals.length) return { toBeat: null, need: null, chance: 1, hint: "Everybody else has folded." };
  const most = Math.max(...rivals.map((id) => rankValue(s.cards[id])));
  const seen = game.inHand(s).filter((id) => id !== me).map((id) => rankValue(s.cards[id]));
  const rank = RANKS[most - 2];
  const need = RANKS[most - 1] ?? null;
  const higher = 4 * (RANKS.length + 1 - most) - seen.filter((v) => v > most).length;
  const toBeat = { rank, who: rivals.filter((id) => rankValue(s.cards[id]) === most) };
  const hint = s.folded.includes(me) ? `You folded. If yours was the best card of all, it costs ${game.SORRY} more.` : !need ? "There is an ace. The best you can do is share." : need === "A" ? "Only an ace wins." : `You need a ${rankName(need)} or better.`.replace("a eight", "an eight");
  return { toBeat, need, chance: higher / (52 - seen.length), hint };
}

function mineOf(s: State, me: PlayerId): MyView {
  const myTurn = s.phase === "bet" && s.turn === me && !game.isForced(s);
  const choices = myTurn
    ? game.choices(s).map((kind) => {
        const cost = game.costOf(s, kind);
        const allIn = cost > 0 && cost === s.chips[me];
        return { kind, cost, allIn, label: labelOf(kind, cost, allIn) };
      })
    : null;
  return {
    card: game.isShown(s) ? s.cards[me] : null,
    choices,
    owes: s.phase === "bet" && !s.folded.includes(me) ? game.owes(s, me) : 0,
    ...oddsFor(s, me),
  };
}

function promptFor(s: State, me: PlayerId | null): string {
  const who = by(s.turn);
  const watching = me !== null && s.chips[me] !== undefined && s.cards[me] === undefined;
  switch (s.phase) {
    case "deal":
      return watching ? "You are out of chips, so you see everything." : "Look at the others. Keep a straight face.";
    case "bet": {
      if (s.turn !== me) return `It is ${who}'s turn.${me && s.left[1] === me ? " You are next." : ""}`;
      if (game.isForced(s)) return "With one chip you can only check.";
      const due = game.owes(s, me);
      return due ? `${some(due, "chip")} to stay in.`.replace("one", "One") : `Check, or bet ${game.BET}.`;
    }
    case "look":
      return me && s.cards[me] ? `You had ${game.aCard(s.cards[me])}.` : "Everybody sees their own card.";
    default:
      return game.wonLine(s);
  }
}

function summaryOf(s: State): View["summary"] {
  if (!s.outcome) return null;
  const { won, alone, sorry, change, pot, back, last } = s.outcome;
  const best = game.bestAtTable(s);
  const winners = s.order.filter((id) => won[id]);
  const places = placesBy(game.scoresOf(s));
  const rows = game.inHand(s).map((id) => {
    const { score, place } = places.find((p) => p.id === id)!;
    return { id, card: s.cards[id], folded: s.folded.includes(id), best: best.includes(id), won: won[id] ?? 0, sorry: sorry[id] ?? 0, change: change[id], total: score!, place };
  });
  return {
    line: game.wonLine(s),
    sorry: game.sorryLine(s),
    winners,
    alone,
    bluff: alone && !best.includes(winners[0]),
    pot,
    back,
    rows: rows.sort((a, b) => rankValue(b.card) - rankValue(a.card)),
    next: last ? null : s.handNo + 1,
  };
}

/** `me` is null for whoever only watches, and for what every phone is sent beside its own view. */
export function viewFor(s: State, me: PlayerId | null): View {
  const betting = s.phase === "bet";
  return {
    phase: s.phase,
    handNo: s.handNo,
    hands: s.hands,
    dealer: s.dealer,
    turn: betting ? s.turn : null,
    forced: game.isForced(s),
    left: s.left,
    pot: game.potOf(s),
    lying: s.lying,
    price: s.price,
    raises: s.raises,
    maxRaises: game.MOST_RAISES,
    actions: s.actions,
    prompt: promptFor(s, me),
    players: playersOf(s, me),
    summary: summaryOf(s),
    news: s.news,
    ...(me && s.cards[me] ? { mine: mineOf(s, me) } : {}),
  };
}
