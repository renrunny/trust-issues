/**
 * How the computer plays Blind Man's Bluff. Like everybody else it sees all
 * cards but its own, and what the others have said so far.
 *
 * That second part is the game. Everybody else can see its card. Somebody who
 * folds although it can see nothing to be afraid of was afraid of its own card,
 * and somebody who bets into it probably wasn't.
 */

import { RANKS, rankValue } from "@/cards/cards";
import type { Rng } from "@/game/rng";
import type { PlayerId } from "@/hub/contract";
import { ANTE, BET, SORRY } from "./engine";
import type { Kind, Move, View } from "./rules";

/** Settled by playing thousands of hands against itself. */
export const TUNED = {
  /** How much it reads into what the others do. 1 would be believing that they always mean it. */
  trust: 0.7,
  /** Chips that a bet or a raise seems to be worth more than it is, at most: that is where bluffs come from. */
  nerve: 0.9,
  /** Whoever has bet or raised already lets go this much less often than fear alone would say. */
  proud: 0.5,
  /** What a bet really costs if somebody stays, because they may raise it. */
  again: 1.2,
  /** It isn't that sure of its sums. */
  mood: 0.5,
  /** How often people fold when they shouldn't, and the other way round. */
  whim: 0.16,
};

const ACE = 14;

/** What somebody thinks of their own card, if this is the highest they can see: how likely it is to be better, ties half. */
const hope = (most: number): number => (ACE - most + 0.5) / RANKS.length;

const steps = (x: number): number => 1 / (1 + Math.exp(-x));

/**
 * How likely somebody is to say this, if they have that much hope, when it costs them `owes` to stay in for `pot`.
 * Most people bet from about an even chance on, and call as long as the pot is worth it.
 */
function likely(kind: Kind, h: number, owes: number, pot: number, whim: number): number {
  const often = (x: number) => whim + (1 - 2 * whim) * x;
  if (!owes) {
    const bets = often(steps((h - 0.45) / 0.12));
    return kind === "bet" ? bets : 1 - bets;
  }
  const folds = often(steps((1 - (h * (pot + owes)) / owes) / 0.35));
  if (kind === "fold") return folds;
  const raises = often(steps((h - 0.65) / 0.12));
  return (1 - folds) * (kind === "raise" ? raises : 1 - raises);
}

/** For every card I could have, 2 to ace: how likely it is, from what I see and from what the others have said. */
export function beliefs(view: View, me: PlayerId, how = TUNED): { value: number; chance: number }[] {
  const values = Object.entries(view.players).flatMap(([id, p]) => (id !== me && p.card ? [{ id, value: rankValue(p.card) }] : []));
  const players = Object.values(view.players).filter((p) => p.playing).length;
  const out = RANKS.map((_, i) => {
    const value = i + 2;
    let chance = 4 - values.filter((x) => x.value === value).length;
    const gone = new Set<PlayerId>();
    // The betting once more from the start, because what somebody says depends on what it cost them.
    const bets: Record<PlayerId, number> = {};
    let price = ANTE;
    let pot = view.lying + players * ANTE;
    for (const a of view.actions) {
      const paid = bets[a.who] ?? ANTE;
      if (a.who !== me) {
        // The highest card they were up against then, mine included.
        const seen = values.filter((x) => x.id !== a.who && !gone.has(x.id)).map((x) => x.value);
        const most = Math.max(2, ...seen, ...(gone.has(me) ? [] : [value]));
        chance *= likely(a.kind, hope(most), price - paid, pot, how.whim) ** how.trust;
      }
      if (a.kind === "fold") gone.add(a.who);
      bets[a.who] = paid + a.paid;
      pot += a.paid;
      if (a.kind === "bet" || a.kind === "raise") price = bets[a.who];
    }
    return { value, chance };
  });
  const all = out.reduce((sum, x) => sum + x.chance, 0);
  return out.map((x) => ({ ...x, chance: x.chance / all }));
}

/** My share of the pot with this card, against these. */
function share(value: number, rivals: readonly number[]): number {
  const most = Math.max(0, ...rivals);
  return value > most ? 1 : value === most ? 1 / (rivals.filter((v) => v === most).length + 1) : 0;
}

/** A move for the owner of this view, or null if it isn't their turn. */
export function chooseMove(view: View, me: PlayerId, rng: Rng, how = TUNED): Move | null {
  const choices = view.mine?.choices;
  if (!choices || view.turn !== me) return null;
  const mine = beliefs(view, me, how);
  const others = Object.entries(view.players).filter(([id, p]) => id !== me && p.card);
  const rivals = others.filter(([, p]) => !p.folded);
  const values = rivals.map(([, p]) => rankValue(p.card!));
  const wins = mine.reduce((sum, x) => sum + x.chance * share(x.value, values), 0);
  const proud = view.actions.filter((a) => a.kind === "bet" || a.kind === "raise").map((a) => a.who);
  /** Folding the best card of all costs extra. */
  const best = Math.max(...others.map(([, p]) => rankValue(p.card!)));
  const regret = SORRY * mine.reduce((sum, x) => sum + (x.value >= best ? x.chance : 0), 0);

  /**
   * What betting or raising comes to: they all fold, or some of them stay. Card by card, because those who stay
   * can see mine, and they stay more gladly if it is a bad one.
   */
  const push = (cost: number): number => {
    /** What everybody has to have put in then. */
    const after = view.players[me].bet + cost;
    return mine.reduce((sum, x) => {
      let allFold = 1;
      let stay = 0;
      rivals.forEach(([id, p], i) => {
        // What they are up against: the others I see, and me.
        const most = Math.max(x.value, ...values.filter((_, k) => k !== i));
        const folds = p.allIn ? 0 : likely("fold", hope(most), after - p.bet, view.pot + cost, how.whim) * (proud.includes(id) ? how.proud : 1);
        allFold *= folds;
        stay += p.allIn ? 0 : 1 - folds;
      });
      const called = share(x.value, values) * (view.pot + cost + BET * stay) - cost * how.again;
      return sum + x.chance * (allFold * view.pot + (1 - allFold) * called);
    }, 0);
  };
  const worth = (kind: Kind, cost: number): number => {
    if (kind === "fold") return -regret;
    if (kind === "check") return wins * view.pot;
    if (kind === "call") return wins * (view.pot + cost) - cost;
    return push(cost) + rng() * how.nerve;
  };
  const scored = choices.map((c) => ({ kind: c.kind, worth: worth(c.kind, c.cost) + rng() * how.mood }));
  return { type: scored.reduce((a, b) => (b.worth > a.worth ? b : a)).kind };
}

