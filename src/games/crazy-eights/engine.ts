/**
 * Crazy Eights: dealing, turns, drawing, "Last card!", and how a hand ends. What happens when a card is
 * played is in effects.ts, and whether a move is allowed is decided in rules.ts.
 */

import { cardName, dealSome, pack, shuffled, suitOf, type Card } from "@/cards/cards";
import { fromSeat, nextSeat } from "@/cards/tricks";
import { by, firstDealer, idsOf, some, tell, turnClock, type Sound } from "@/games/_shared/play";
import type { PlayerId, Table } from "@/hub/contract";
import { CLASSIC, drawOffer, houseRule, type RuleId } from "./rules-list";
import { beside, drawable, fits, isEight, pointsIn, ruleOf, type Arrival, type Happening, type State } from "./state";

/** The end of a hand is left on the table for this long before the hands are turned over. */
export const OUT_SECONDS = 3;
/** The hands are counted up. */
export const SHOW_SECONDS = 10;
/** The winner chooses a new rule, if the host chose no turn clock. */
export const PICK_SECONDS = 25;
/** A computer that has won the hand leaves the three rules up for this long, so that everybody can read them and have an opinion. */
export const BROWSE_SECONDS = 8;
/** Everybody reads the new rule. */
export const ADDED_SECONDS = 6;
/**
 * When a computer is next and somebody has forgotten to say "Last card!", it
 * holds back for this long. Computers are quick, and people need a moment to
 * notice, to press the button after all, or to pounce.
 */
export const SLIP_SECONDS = 4;
/** After a catch or a late "Last card!" it only waits this long, so that everyone can read what happened. */
export const SETTLED_SECONDS = 2;
/** After a card that did something, it waits this long, because a skipped turn or a swap is over in a blink otherwise. */
export const EFFECT_SECONDS = 2.5;

/** What a forgotten "Last card!" costs, and what each two costs the next player. */
export const PENALTY = 2;
/** A hand that has gone round the table this often is stopped, and the lowest hand wins it. */
export const ROUNDS_CAP = 40;

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function open(table: Table): State {
  const order = idsOf(table);
  const { hands, house, shout } = table.options;
  const s: State = {
    phase: "turn",
    moment: 0,
    round: 0,
    rounds: Number(hands),
    grows: house === "grow",
    shout: shout === true,
    rules: house === "classic" ? CLASSIC.map((id) => ({ id, by: null })) : [],
    offer: [],
    order,
    // deal() moves the deal on by one, so start from the seat before.
    dealer: nextSeat(order, firstDealer(table), -1),
    turn: order[0],
    direction: 1,
    turns: 0,
    hands: {},
    stock: [],
    pile: [],
    under: [],
    suit: "S",
    pending: 0,
    drawn: null,
    choice: null,
    arrived: {},
    said: [],
    slip: null,
    hold: false,
    scores: Object.fromEntries(order.map((id) => [id, 0])),
    history: [],
    last: { n: 0, kind: "deal", who: order[0] },
    news: [],
  };
  return deal(s, table);
}

export function deal(s: State, table: Table): State {
  const players = s.order.length;
  const cards = shuffled(pack({ packs: players >= 6 ? 2 : 1 }), table.rng);
  const { hands, stock } = dealSome(cards, players, players === 2 ? 7 : 5);

  s.phase = "turn";
  s.round++;
  s.dealer = nextSeat(s.order, s.dealer);
  s.direction = 1;
  s.turns = 0;
  s.hands = Object.fromEntries(s.order.map((id, i) => [id, hands[i]]));
  s.arrived = Object.fromEntries(s.order.map((id) => [id, []]));
  s.under = [];

  // The first card up is an ordinary one, or the first player would face a two or an eight that nobody played.
  // It comes from the bottom, so that what is on top of the stock stays pure chance.
  const [first] = stock.splice(stock.findIndex((card) => !isEight(card) && !ruleOf(s, card)), 1);
  s.stock = stock;
  s.pile = [first];
  s.suit = suitOf(first);

  const starts = nextSeat(s.order, s.dealer);
  const which = s.rounds === 1 ? "" : `Hand ${s.round} of ${s.rounds}. `;
  report(s, { kind: "deal", who: s.dealer }, `${which}${by(s.dealer)} deals and turns up the ${cardName(first)}. ${by(starts)} starts.`, "shuffle");
  return begin(s, starts, table);
}

/* ------------------------------------------------------------------ */
/* Turns                                                               */
/* ------------------------------------------------------------------ */

/** Writes down what just happened, once for screens that move cards about and once in words. */
export function report(s: State, what: Omit<Happening, "n">, text: string, sound?: Sound): void {
  s.last = { n: s.last.n + 1, ...what };
  tell(s, text, { who: what.who, ...(sound ? { sound } : {}) });
}

/** Whether the hub plays this seat by itself, without waiting for a person. */
export function playsItself(table: Pick<Table, "seats">, id: PlayerId): boolean {
  const seat = table.seats.find((x) => x.id === id);
  return !seat || seat.bot || seat.gone;
}

/**
 * Gives the turn to somebody.
 *
 * Somebody who can only draw still has to press the button themselves. Doing it for them would tell
 * the table what they hold, and would close the moment in which the player before can be caught.
 */
export function begin(s: State, who: PlayerId, table: Table): State {
  if (++s.turns > ROUNDS_CAP * s.order.length) return stop(s, table);
  // "Last card!" was too early if they have kept two cards after all.
  s.said = s.said.filter((id) => s.hands[id].length === 1);
  s.phase = "turn";
  s.turn = who;
  s.drawn = null;
  s.moment++;
  const news = s.slip !== null || (s.last.effect !== undefined && s.last.effect !== "keep");
  s.hold = news && playsItself(table, who);
  if (s.hold) table.timer(s.slip ? SLIP_SECONDS : EFFECT_SECONDS);
  else turnClock(table);
  return s;
}

/** Everybody has had time to look: the computer may go on. If a person has come back to that seat, they get their time as usual. */
export function release(s: State, table: Table): State {
  s.hold = false;
  if (s.phase !== "pick") turnClock(table);
  else if (!playsItself(table, s.history.at(-1)!.winner)) pickClock(table);
  return s;
}

/* ------------------------------------------------------------------ */
/* Picking cards up                                                    */
/* ------------------------------------------------------------------ */

/** Puts cards in somebody's hand. Whoever picks up cards has to say "Last card!" again when they are back down to one. */
export function receive(s: State, who: PlayerId, arrival: Arrival): void {
  s.hands[who].push(...arrival.cards);
  s.arrived[who].push(arrival);
  if (s.hands[who].length <= 1) return;
  s.said = s.said.filter((id) => id !== who);
  if (s.slip === who) s.slip = null;
}

/** Hands somebody cards from the stock: `n`, or as many as there are. Says how many, and whether the discards were needed. */
export function take(s: State, who: PlayerId, n: number, why: Omit<Arrival, "cards">, table: Table): { got: Card[]; shuffled: boolean } {
  const ranOut = s.stock.length < n && drawable(s) > s.stock.length;
  if (ranOut) {
    // The discards go under what is left of the stock. Only the top card stays where it is.
    s.stock = [...shuffled([...s.under, ...s.pile.slice(0, -1)], table.rng), ...s.stock];
    s.pile = s.pile.slice(-1);
    s.under = [];
  }
  const got = s.stock.splice(-n).reverse();
  if (got.length) receive(s, who, { cards: got, ...why });
  return { got, shuffled: ranOut };
}

/** The rest of a line about taking cards, when the stock had to be made again. */
export const again = (ranOut: boolean): string => (ranOut ? " The stock ran out, so the discards go round again." : "");

/** Takes the cards that the twos have piled up, or draws one. */
export function draw(s: State, me: PlayerId, table: Table): State {
  s.slip = null;
  s.arrived[me] = [];
  if (s.pending) {
    const { got, shuffled } = take(s, me, s.pending, { how: "took", from: me }, table);
    s.pending = 0;
    report(s, { kind: "draw", who: me, moved: [{ from: "stock", to: me, cards: got.length }], shuffled }, `${by(me)} takes ${some(got.length, "card")} and loses the turn.${again(shuffled)}`, "bad");
    return begin(s, beside(s, me), table);
  }
  const { got, shuffled } = take(s, me, 1, { how: "drew", from: me }, table);
  const usable = fits(s, got[0]);
  report(s, { kind: "draw", who: me, moved: [{ from: "stock", to: me, cards: 1 }], shuffled }, `${by(me)} draws a card${usable ? "" : " and passes"}.${again(shuffled)}`, shuffled ? "shuffle" : "draw");
  if (!usable) return begin(s, beside(s, me), table);
  // The clock, if there is one, keeps running: it is still the same turn.
  s.drawn = got[0];
  s.moment++;
  return s;
}

export function pass(s: State, me: PlayerId, table: Table): State {
  s.slip = null;
  s.pending = 0;
  s.arrived[me] = [];
  report(s, { kind: "pass", who: me }, s.drawn ? `${by(me)} keeps it and passes.` : `${by(me)} can't play, and there is nothing left to draw.`);
  return begin(s, beside(s, me), table);
}

/* ------------------------------------------------------------------ */
/* Last card                                                           */
/* ------------------------------------------------------------------ */

/**
 * After a move that took cards out of a player's own hand: whoever is down to one has to have said so.
 * That goes for giving a card away and for swapping hands as much as for playing one. But whoever is
 * left with one card by somebody else's doing owes nobody a word.
 *
 * `aloud`: they say it with this very move. Returns the end of the sentence about the move.
 */
export function countDown(s: State, me: PlayerId, aloud: boolean): string {
  const left = s.hands[me].length;
  if (left === 0) return " and is out of cards.";
  if (left > 1) return ".";
  if (aloud) {
    s.said.push(me);
    if (s.slip === me) s.slip = null;
    return ': "Last card!"';
  }
  if (!s.shout || s.said.includes(me)) return " and has one card left.";
  // Two people can only slip in a row, and then it is the newer one who can be caught.
  s.slip = me;
  return ", has one card left and says nothing.";
}

/** Nobody can be caught any more, one way or the other. A computer that was holding back for it goes on soon. */
function settle(s: State, table: Table): void {
  s.slip = null;
  if (s.hold) table.timer(SETTLED_SECONDS);
}

/** Says "Last card!", in good time or only just. */
export function shout(s: State, me: PlayerId, table: Table): State {
  const late = s.slip === me;
  if (late) settle(s, table);
  s.said.push(me);
  report(s, { kind: "shout", who: me }, late ? `${by(me)} remembers just in time: "Last card!"` : `${by(me)} says "Last card!"`, "knock");
  return s;
}

/** Somebody noticed. */
export function catchOut(s: State, me: PlayerId, target: PlayerId, table: Table): State {
  settle(s, table);
  const { got, shuffled } = take(s, target, PENALTY, { how: "took", from: me }, table);
  const text = `${by(me)} catches ${by(target)}, who never said "Last card!" That costs ${some(got.length, "card")}.${again(shuffled)}`;
  report(s, { kind: "catch", who: me, target, moved: [{ from: "stock", to: target, cards: got.length }], shuffled }, text, "bad");
  // Everybody else may be in the middle of their move, which still counts. But a computer that has
  // just caught somebody on its own turn takes a breath before it plays.
  if (s.turn === me) s.moment++;
  return s;
}

/* ------------------------------------------------------------------ */
/* The end of a hand                                                   */
/* ------------------------------------------------------------------ */

/** The hand is over, and this is who won it. */
export function finish(s: State, winner: PlayerId, table: Table): State {
  s.phase = "out";
  s.moment++;
  s.pending = 0;
  s.drawn = null;
  s.choice = null;
  s.said = [];
  s.slip = null;
  s.hold = false;
  s.history.push({ winner, points: s.order.filter((id) => id !== winner).reduce((sum, id) => sum + pointsIn(s.hands[id]), 0) });
  table.timer(OUT_SECONDS);
  return s;
}

/** Nobody runs out of cards tonight. In a tie the fewest cards win, and then whoever started. */
function stop(s: State, table: Table): State {
  const [winner] = fromSeat(s.order, nextSeat(s.order, s.dealer)).sort((a, b) => pointsIn(s.hands[a]) - pointsIn(s.hands[b]) || s.hands[a].length - s.hands[b].length);
  report(s, { kind: "cap", who: winner }, `That was ${ROUNDS_CAP} times round the table, which is plenty. ${by(winner)} has the lowest hand and wins.`, "big");
  return finish(s, winner, table);
}

/** Turns the hands over and counts them. */
export function show(s: State, table: Table): State {
  const { winner, points } = s.history.at(-1)!;
  s.phase = "show";
  s.moment++;
  s.scores[winner] += points;
  tell(s, `${by(winner)} gets ${some(points, "point")} for what the others still hold.`, { sound: "good", who: winner });
  table.timer(SHOW_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* Rules that grow                                                     */
/* ------------------------------------------------------------------ */

/** Offers the winner three rules that aren't in force yet. */
export function offerRules(s: State, table: Table): State {
  const { winner } = s.history.at(-1)!;
  s.phase = "pick";
  s.moment++;
  s.offer = drawOffer(s.rules.map((r) => r.id), s.order.length, table.rng);
  tell(s, `${by(winner)} won the hand and may add a rule to the game.`, { sound: "reveal", who: winner });
  s.hold = playsItself(table, winner);
  if (s.hold) table.timer(BROWSE_SECONDS);
  else pickClock(table);
  return s;
}

function pickClock(table: Table): void {
  if (Number(table.options.clock)) turnClock(table);
  else table.timer(PICK_SECONDS);
}

/** Puts a rule in force, from the next hand to the end of the match. */
export function addRule(s: State, me: PlayerId, id: RuleId, table: Table): State {
  s.phase = "added";
  s.moment++;
  s.hold = false;
  s.rules.push({ id, by: me });
  s.offer = [];
  const { name } = houseRule(id, s.order.length);
  report(s, { kind: "rule", who: me }, `${by(me)} adds a rule: ${name.charAt(0).toLowerCase()}${name.slice(1)}.`, "big");
  // Long enough on phones alone for the hub to ask whether everybody has read it.
  table.timer(table.pocket ? ADDED_SECONDS + 1 : ADDED_SECONDS);
  return s;
}
