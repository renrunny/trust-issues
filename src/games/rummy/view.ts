/** What each screen may see of a game of rummy. The only place where a hand leaves the state. */

import { byRank, cardName, lowValue, suitOf, SUITS, type Card } from "@/cards/cards";
import { nextSeat } from "@/cards/tricks";
import { by, some } from "@/games/_shared/play";
import type { PlayerId } from "@/hub/contract";
import { inTurn, lockedCard } from "./engine";
import { additionsFrom, bestPlan, fitting, groupName, groupsIn, pointsOf, wholeGroups, type Addition, type Plan } from "./melds";
import type { Meld, Mine, State, View } from "./rules";

/** By suit like any hand of cards, but from the ace up, because that is how runs go here. */
function forHolding(cards: readonly Card[]): Card[] {
  return SUITS.flatMap((suit) => byRank(cards.filter((c) => suitOf(c) === suit), lowValue));
}

function prompt(s: State): string {
  switch (s.phase) {
    case "deal":
      return `${by(s.turn)} starts`;
    case "draw":
      return `It's ${by(s.turn)}'s turn to draw a card`;
    case "lay":
      return `${by(s.turn)} may lay cards down, then throws one away`;
    case "stop":
      return s.hands[s.turn].length ? "The stock has run out" : `${by(s.turn)} goes out`;
    default:
      if (s.summary!.how === "out") return `${by(s.summary!.winners[0])} went out`;
      return s.summary!.winners.length === 1 ? "The lowest hand wins" : "The lowest hands share the points";
  }
}

const whose = (m: Meld, me: PlayerId): string => (m.owner === me ? `your ${m.kind}` : `${by(m.owner)}'s ${m.kind}`);

/** What the top discard would be good for, if it were taken now: only if the best way to lay the hand down uses it. */
function pileHelps(s: State, me: PlayerId): string | null {
  const top = s.pile.at(-1);
  if (!top) return null;
  const plan = bestPlan(forHolding([...s.hands[me], top]), s.melds, top);
  const group = plan.groups.find((g) => g.cards.includes(top));
  if (group) return `The ${cardName(top)} gives you ${groupName(group)}.`;
  const meld = s.melds.find((m) => plan.adds.some((a) => a.card === top && a.meld === m.id));
  return meld ? `The ${cardName(top)} fits on ${whose(meld, me)}.` : null;
}

/** What to say to somebody who has nothing to do. */
function restPrompt(s: State, me: PlayerId): string {
  if (inTurn(s)) return `${by(s.turn)} is playing.${nextSeat(s.order, s.turn) === me ? " You're next." : ""}`;
  if (s.phase === "deal") return "Have a look at your cards.";
  const won = s.summary?.rows.find((r) => r.id === me)?.won;
  if (won) return `You take ${some(won, "point")}.`;
  return s.hands[me].length ? "The hand is over." : "You went out.";
}

function myPrompt(s: State, me: PlayerId, can: { lay: boolean; goOut: boolean }): string {
  if (me !== s.turn || !inTurn(s)) return restPrompt(s, me);
  if (s.phase === "draw") return s.pile.length ? "Draw a card: from the stock, or the top discard." : "Draw a card from the stock.";
  if (can.goOut) return s.down.includes(me) ? "You can go out now." : "You can go out now, and it counts double.";
  return can.lay ? "Lay down what you can, then throw one card away." : "Throw one card away.";
}

/** Whatever goes on the table now. The best way to use them comes first, and cards that are wanted for a group of my own get no button. */
function myAdds(s: State, me: PlayerId, plan: Plan): Mine["adds"] {
  const planned = (a: Addition) => plan.adds.some((b) => b.card === a.card && b.meld === a.meld);
  const all = additionsFrom(forHolding(s.hands[me]), s.melds);
  return [...all.filter(planned), ...all.filter((a) => !planned(a))].map(({ card, meld }) => ({
    card,
    meld,
    name: `${cardName(card)} on ${whose(s.melds.find((m) => m.id === meld)!, me)}`,
    button: !plan.groups.some((g) => g.cards.includes(card)),
  }));
}

function mine(s: State, me: PlayerId): Mine {
  const hand = forHolding(s.hands[me]);
  const doing = me === s.turn && inTurn(s) ? (s.phase as "draw" | "lay") : "wait";
  const locked = doing === "lay" ? lockedCard(s) : null;
  const plan = bestPlan(hand, s.melds, locked);
  const groups = groupsIn(hand);

  // The best way to lay the hand down comes first, then whatever else is as long as it can be.
  const same = (a: readonly Card[], b: readonly Card[]) => a.join() === b.join();
  const buttons = [...plan.groups, ...wholeGroups(groups).filter((g) => !plan.groups.some((p) => same(p.cards, g.cards)))];
  const others = groups.filter((g) => !buttons.some((b) => same(b.cards, g.cards)));
  const adds = myAdds(s, me, plan);
  const canGoOut = doing === "lay" && plan.cost === 0;
  return {
    doing,
    prompt: myPrompt(s, me, { lay: groups.length + adds.length > 0, goOut: canGoOut }),
    hand,
    byRank: byRank(hand, lowValue),
    points: pointsOf(hand),
    drawn: doing === "lay" && s.drawn && hand.includes(s.drawn.card) ? s.drawn.card : null,
    pileHelps: doing === "draw" ? pileHelps(s, me) : null,
    melds: [...buttons, ...others].map((g, i) => ({ ...g, name: groupName(g), button: i < buttons.length })),
    adds,
    discards: doing === "lay" ? hand.filter((c) => c !== locked) : [],
    locked,
    lockedWhy: locked && "You just took this card, so it can't go straight back.",
    canGoOut,
    double: !s.down.includes(me),
  };
}

export function view(s: State, me: PlayerId | null): View {
  const counted = s.phase === "count" || s.phase === "over";
  return {
    phase: s.phase,
    hand: s.hand,
    target: s.target === 1 ? null : s.target,
    prompt: prompt(s),
    news: s.news,
    last: s.last,
    dealer: s.dealer,
    turn: inTurn(s) ? s.turn : null,
    next: inTurn(s) ? nextSeat(s.order, s.turn) : null,
    seats: s.order.map((id) => ({
      id,
      cards: s.hands[id].length,
      score: s.scores[id],
      down: s.down.includes(id),
    })),
    stock: s.stock.length,
    lastStock: s.remade,
    pile: { top: s.pile.at(-1) ?? null, count: s.pile.length },
    melds: s.melds.map((m) => ({ ...m, name: groupName(m), fits: fitting(m) })),
    summary: counted ? s.summary : null,
    ...(me && s.hands[me] ? { mine: mine(s, me) } : {}),
  };
}
