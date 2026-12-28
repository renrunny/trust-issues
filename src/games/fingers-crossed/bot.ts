/**
 * Plays from the outside, using nothing but the view a real phone would get.
 * There are no computer players in this show. This plays it in the tests.
 */

import { pickOne, type Rng } from "@/game/rng";
import { CUT } from "./constants";
import type { ClientView, Move, PlayerId } from "./types";

/**
 * True one time in `of`, and always the same for one person at one moment.
 * For choosing between two different kinds of move, where the room can see
 * which it was: whether somebody has finished, or has swapped a challenge.
 */
function whim(view: ClientView, me: PlayerId, of: number): boolean {
  let h = view.seq * 7919;
  for (const ch of me) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  return (h ^ (h >>> 9)) % of === 0;
}

/** What a player's phone should send next, or null if it has nothing to do. */
export function playerMove(view: ClientView, me: PlayerId, rng: Rng): Move | null {
  if (view.me.kind !== "player") return null;
  const pick = <T>(items: readonly T[]): T => pickOne(items, rng);
  if (view.stage === "intro" && view.intro) {
    const idle = view.me.grudges.find((g) => !g.armed);
    if (idle && view.intro.strikers.includes(me) && !view.intro.ready.includes(me) && whim(view, me, 2)) return { type: "grudge", id: idle.id, on: true };
    const wanted = view.intro.first || view.intro.strikers.includes(me);
    return wanted && !view.intro.ready.includes(me) ? { type: "ready" } : null;
  }
  const r = view.round;
  if (view.stage !== "play" || !r || !r.my || r.step === "reveal" || !r.participants.includes(me)) return null;
  const others = r.participants.filter((id) => id !== me);
  // You can't promise anything to somebody whose phone is asleep.
  const listening = others.filter((id) => view.players.some((p) => p.id === id && p.connected));

  switch (r.kind) {
    case "speed": {
      if (r.step === "meet" || r.step === "bell") {
        if (r.done.includes(me)) return null;
        const wrong = r.my.results?.find((x) => !x.disputed && x.lie);
        return wrong && whim(view, me, 5) ? { type: "dispute", who: wrong.who, on: true } : { type: "ready" };
      }
      if (r.my.role === "answer") return r.my.card?.canSwap && pick([true, false, false, false, false, false]) ? { type: "swap" } : null;
      return r.my.subject && !r.my.said ? { type: "call", who: r.my.subject, lie: pick([true, false]) } : null;
    }
    case "price": {
      if (r.step === "perform") {
        if (r.performer === me) return pick([true, ...Array<boolean>(30).fill(false)]) ? { type: "quit" } : null;
        return r.my.judged === undefined ? { type: "judge", yes: pick([true, true, true, false]) } : null;
      }
      if (r.my.bid === undefined && r.resting !== me) return { type: "bid", price: pick([null, 0, 20, 100, 150, 250, 300, 500]) };
      if (r.my.guess === undefined) return { type: "spot", target: pick(others.filter((id) => id !== r.resting)) };
      return null;
    }
    case "button":
      if (r.step === "vow") return r.my.vow === undefined ? { type: "vow", to: pick([...listening, null]) } : null;
      return r.my.touched ? null : { type: "press", on: pick([true, false, false]) };
    case "identity": {
      if (r.step === "study" || r.performer === me) return r.done.includes(me) ? null : { type: "ready" };
      const seen = r.order.slice(0, r.step === "match" ? r.order.length : r.turn + 1);
      const open = seen.find((id) => id !== me && !r.my!.guesses[id]);
      if (open) return { type: "who", performer: open, as: pick(r.participants) };
      return r.step === "match" && !r.done.includes(me) ? { type: "ready" } : null;
    }
    case "dive": {
      const { my } = r;
      if (r.performer === me) {
        if (r.step === "act" && r.target !== null) return r.done.includes(me) || pick([true, true, false]) ? null : { type: "ready" };
        if (r.step !== "deal") return null;
        if (!my.choice) return my.canReroll && whim(view, me, 4) ? { type: "reroll" } : { type: "deal", choice: pick(["straight", "dive"]) };
        return my.vow === undefined ? { type: "vow", to: pick([...listening, null]) } : null;
      }
      if (r.step === "deal") return my.bet === undefined ? { type: "bet", make: pick([true, false]) } : null;
      if (r.step === "accuse") return my.call === undefined ? { type: "accuse", dive: pick([true, false]) } : null;
      if (r.target === null) return my.judged === undefined ? { type: "judge", yes: pick([true, false]) } : null;
      return (my.count ?? 0) < r.target && pick([true, true, true, false]) ? { type: "count", n: (my.count ?? 0) + 1 } : null;
    }
    case "cut": {
      if (r.step === "vote") return r.driver === me || r.my.vote !== undefined ? null : { type: "vote", yes: pick([true, true, false]) };
      if (r.driver === me) {
        if (r.done.includes(me)) return null;
        if (others.some((id) => r.cuts[id] > 0)) return { type: "ready" };
        const fair = Math.floor(r.pot / r.participants.length / CUT.step) * CUT.step;
        return { type: "cut", cuts: Object.fromEntries(others.map((id, i) => [id, i === 0 && pick([true, false]) ? 0 : fair])) };
      }
      if (r.demands[me] === undefined) return { type: "demand", amount: pick([250, 500, 750]) };
      return !r.my.vow && pick([true, false]) ? { type: "vow", to: r.driver } : null;
    }
  }
}
