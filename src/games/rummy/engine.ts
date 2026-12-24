/** A hand of rummy from the deal to the reckoning, one move at a time. */

import { byRank, cardName, dealSome, holds, lowValue, pack, rankLabel, rankOf, shuffled, SUIT_NAMES, suitOf, without, type Card } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, some, tell, turnClock } from "@/games/_shared/play";
import { refuse, type PlayerId, type Refusal, type Table } from "@/hub/contract";
import { added, additionsFrom, fitting, groupName, groupOf, pointsOf, whyNoGroup } from "./melds";
import type { Meld, Move, State } from "./rules";

/** Everybody finds their cards before somebody starts. */
const DEAL_SECONDS = 3;
/** The table stays as it is, so that the last move can be seen. */
const STOP_SECONDS = 3;
/** What everyone was left with, and who gets the points. */
const COUNT_SECONDS = 12;

/** Somebody can draw, lay down or throw away. */
export function inTurn(s: State): boolean {
  return s.phase === "draw" || s.phase === "lay";
}

/** The card that can't be thrown away this turn, because it was just taken from the discards. */
export function lockedCard(s: State): Card | null {
  return s.drawn?.from === "pile" ? s.drawn.card : null;
}

/* ------------------------------------------------------------------ */
/* A hand from start to finish                                         */
/* ------------------------------------------------------------------ */

function cardsEach(players: number): number {
  return players <= 2 ? 10 : players <= 4 ? 7 : 6;
}

export function deal(s: State, table: Table): State {
  const each = cardsEach(s.order.length);
  const { hands, stock } = dealSome(shuffled(pack(), table.rng), s.order.length, each);
  s.order.forEach((id, i) => (s.hands[id] = hands[i]));
  s.pile = [stock.pop()!];
  s.stock = stock;
  s.melds = [];
  s.remade = false;
  s.drawn = null;
  s.down = [];
  s.laid = false;
  s.last = { type: "deal" };
  s.summary = null;
  s.turn = nextSeat(s.order, s.dealer);
  s.phase = "deal";
  s.beat++;
  tell(s, `${by(s.dealer)} deals ${some(each, "card")} each. ${by(s.turn)} starts.`, { sound: "shuffle", who: s.dealer });
  table.timer(DEAL_SECONDS);
  return s;
}

export function nextHand(s: State, table: Table): State {
  s.hand++;
  s.dealer = nextSeat(s.order, s.dealer);
  return deal(s, table);
}

export function startTurn(s: State, table: Table): State {
  s.phase = "draw";
  s.drawn = null;
  s.laid = false;
  turnClock(table);
  return s;
}

/** The turn passes on. An empty stock is made up from the discards once; the second time the hand is over. */
function endTurn(s: State, table: Table): State {
  if (s.laid && !s.down.includes(s.turn)) s.down.push(s.turn);
  if (!s.stock.length) {
    if (s.remade || s.pile.length < 2) {
      tell(s, "The stock has run out for good, so the hand ends here.", { sound: "knock" });
      return stop(s, table);
    }
    s.stock = shuffled(s.pile.slice(0, -1), table.rng);
    s.pile = s.pile.slice(-1);
    s.remade = true;
    tell(s, "The stock has run out, so the discards are shuffled into a new one.", { sound: "shuffle" });
  }
  s.turn = nextSeat(s.order, s.turn);
  return startTurn(s, table);
}

function stop(s: State, table: Table): State {
  s.phase = "stop";
  table.timer(STOP_SECONDS);
  return s;
}

/** Works out who takes how much. Whoever is out holds nothing; if nobody is, the lowest hand takes the difference. */
export function count(s: State, table: Table): State {
  const left = Object.fromEntries(s.order.map((id) => [id, pointsOf(s.hands[id])]));
  const low = Math.min(...Object.values(left));
  const winners = s.order.filter((id) => left[id] === low);
  const how = s.order.some((id) => !s.hands[id].length) ? "out" : "stock";
  const double = how === "out" && !s.down.includes(winners[0]);
  const total = s.order.reduce((sum, id) => sum + left[id] - low, 0) * (double ? 2 : 1);
  // Equal hands share. Nobody wants to keep score in halves, so a point that can't be split is lost.
  const each = Math.floor(total / winners.length);
  for (const id of winners) s.scores[id] += each;

  const last = s.target === 1 || Object.values(s.scores).some((n) => n >= s.target);
  const rows = s.order.map((id) => ({ id, cards: byRank(s.hands[id], lowValue), points: left[id], won: winners.includes(id) ? each : 0, score: s.scores[id] }));
  s.summary = { how, winners, double, rows, last };
  s.phase = "count";
  if (how === "out") {
    const twice = double ? "All in one go, so it counts double: " : "";
    tell(s, `${twice}${by(winners[0])} takes ${some(each, "point")}.`, { sound: double ? "big" : "good", who: winners[0] });
  } else if (winners.length === 1) {
    tell(s, `${by(winners[0])} has the lowest hand and takes the difference, ${some(each, "point")}.`, { sound: "good", who: winners[0] });
  } else tell(s, `${winners.map(by).join(" and ")} have the lowest hands and take ${some(each, "point")} each.`, { sound: "good" });
  table.timer(COUNT_SECONDS);
  return s;
}

/* ------------------------------------------------------------------ */
/* Moves                                                               */
/* ------------------------------------------------------------------ */

function draw(s: State, me: PlayerId, from: "stock" | "pile", table: Table): State | Refusal {
  if (s.phase !== "draw") return refuse("You already have your card. Lay something down, or throw one away.");
  const card = from === "stock" ? s.stock.pop() : s.pile.pop();
  if (!card) return refuse(`There is nothing to take there. Draw from the ${from === "pile" ? "stock" : "discards"}.`);
  s.hands[me].push(card);
  s.drawn = { card, from };
  s.last = { type: "draw", who: me, from, ...(from === "pile" ? { card } : {}) };
  tell(s, from === "pile" ? `${by(me)} takes the ${cardName(card)}.` : `${by(me)} draws a card.`, { sound: "draw", who: me });
  s.phase = "lay";
  turnClock(table);
  return s;
}

/** After something was put on the table: that may have been the last card, or leave nothing that can be thrown. */
function afterLaying(s: State, me: PlayerId, what: string, table: Table): State {
  s.laid = true;
  const hand = s.hands[me];
  const left = hand.length;
  tell(s, `${by(me)} ${what}${left ? "" : " and is out"}.`, { sound: left ? "good" : "win", who: me });
  if (!left) return stop(s, table);
  if (left === 1 && hand[0] === lockedCard(s) && !additionsFrom(hand, s.melds).length) {
    tell(s, `${by(me)} keeps the ${cardName(hand[0])}, because it can't go straight back.`, { who: me });
    return endTurn(s, table);
  }
  turnClock(table);
  return s;
}

function meld(s: State, me: PlayerId, cards: Card[], table: Table): State | Refusal {
  const group = groupOf(cards);
  if (!group) return refuse(whyNoGroup(cards));
  const id = `m${s.hand}.${s.melds.length + 1}`;
  s.melds.push({ id, owner: me, ...group });
  s.hands[me] = without(s.hands[me], cards);
  s.last = { type: "meld", who: me, meld: id, cards: group.cards };
  return afterLaying(s, me, `lays down ${groupName(group)}`, table);
}

function whyNotThere(m: Meld): string {
  const fits = fitting(m);
  if (!fits.length) return "That one is complete. Nothing more fits on it.";
  if (m.kind === "set") return `Only the ${cardName(fits[0])} fits there.`;
  return `Only the ${fits.map((c) => rankLabel(rankOf(c))).join(" or the ")} of ${SUIT_NAMES[suitOf(fits[0])]} fits there.`;
}

function add(s: State, me: PlayerId, card: Card, id: string, table: Table): State | Refusal {
  const i = s.melds.findIndex((m) => m.id === id);
  if (i < 0) return refuse("Pick one of the sets or runs on the table.");
  const m = s.melds[i];
  if (!fitting(m).includes(card)) return refuse(whyNotThere(m));
  s.melds[i] = added(m, card);
  s.hands[me] = without(s.hands[me], [card]);
  s.last = { type: "add", who: me, meld: id, card };
  return afterLaying(s, me, `adds the ${cardName(card)} to ${m.owner === me ? "their own" : `${by(m.owner)}'s`} ${m.kind}`, table);
}

function discard(s: State, me: PlayerId, card: Card, table: Table): State | Refusal {
  if (card === lockedCard(s)) return refuse("You just took that card, so it can't go straight back. Throw a different one.");
  s.hands[me] = without(s.hands[me], [card]);
  s.pile.push(card);
  s.last = { type: "discard", who: me, card };
  const left = s.hands[me].length;
  const after = left === 0 ? " and is out" : left === 1 ? " and has one card left" : "";
  tell(s, `${by(me)} throws the ${cardName(card)}${after}.`, { sound: left ? "card" : "win", who: me });
  return left ? endTurn(s, table) : stop(s, table);
}

export function act(s: State, me: PlayerId, move: Move, table: Table): State | Refusal {
  if (!inTurn(s)) return refuse(s.phase === "deal" ? "One moment, the cards are still being dealt." : "Wait for the next hand.");
  if (me !== s.turn) return refuse("It isn't your turn yet.");
  if (move.type !== "draw" && s.phase === "draw") return refuse("Draw a card first.");
  const cards = move.type === "meld" ? move.cards : move.type === "draw" ? [] : [move.card];
  if (!holds(s.hands[me], cards)) return refuse("Pick cards from your own hand.");
  s.beat++;
  if (move.type === "draw") return draw(s, me, move.from, table);
  if (move.type === "meld") return meld(s, me, move.cards, table);
  if (move.type === "add") return add(s, me, move.card, move.meld, table);
  return discard(s, me, move.card, table);
}
