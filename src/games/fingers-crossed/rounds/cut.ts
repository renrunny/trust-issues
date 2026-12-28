/**
 * Cut Me In. One person divides the money, live, while everybody shouts at
 * them. It only counts if more than half of the others vote yes. Every failed
 * deal burns a quarter of the pot, and the third burns all of it.
 */

import { CUT, TIMERS } from "../constants";
import { ask, count, handedOut, isGone, live, notNow, pay, refuse, scoreOf, scores, settle, show, swear, without, type Ctx, type Game } from "../stage";
import type { Beat, CutRound, GameState, PlayerId } from "../types";

const round = (n: number) => Math.round(n / CUT.step) * CUT.step;

export function voters(s: GameState, r: CutRound): PlayerId[] {
  return without(live(s, r), r.driver);
}

/** Votes a deal needs: more than half of everyone except the driver. */
export function needed(s: GameState, r: CutRound): number {
  return Math.floor(voters(s, r).length / 2) + 1;
}

/** What each person gets as things stand. Whatever isn't given away is the driver's. */
export function shares(s: GameState, r: CutRound): Record<PlayerId, number> {
  const out: Record<PlayerId, number> = {};
  let left = r.pot;
  for (const id of voters(s, r)) {
    out[id] = r.cuts[id] ?? 0;
    left -= out[id];
  }
  out[r.driver] = left;
  return out;
}

/** Last place drives first, then the next one up. Sleeping phones are passed over if anyone else is awake. */
function nextDriver(s: GameState, r: CutRound, ctx: Ctx): PlayerId | null {
  const waiting = live(s, r)
    .filter((id) => !r.drove.includes(id))
    .map((id) => ({ id, score: scoreOf(s, id), asleep: !ctx.awake(id), toss: ctx.rng() }))
    .sort((a, b) => Number(a.asleep) - Number(b.asleep) || a.score - b.score || a.toss - b.toss);
  return waiting[0]?.id ?? null;
}

function takeTheWheel(s: GameState, r: CutRound, ctx: Ctx): void {
  const driver = nextDriver(s, r, ctx);
  if (driver === null || live(s, r).length < 2) {
    r.pot = 0;
    show(s, r, [{ t: "ashes" }, scores(s, r, () => false)]);
    return;
  }
  r.driver = driver;
  r.drove.push(driver);
  r.cuts = {};
  r.demands = {};
  r.vows = {};
  r.votes = {};
  ask(s, r, "offer", TIMERS.offer);
}

function countVotes(s: GameState, r: CutRound): void {
  const all = voters(s, r);
  // Not voting is a no: a deal needs people who want it.
  const votes = all.map((id) => ({ id, yes: r.votes[id] === true, swore: r.vows[id] === r.driver }));
  const yes = votes.filter((v) => v.yes).length;
  const need = needed(s, r);
  const passed = yes >= need;
  const cuts = shares(s, r);
  // Grudges from tonight's earlier business. One earned by this very vote is for next time.
  const old = new Set(s.grudges.filter((g) => !g.spent).map((g) => g.id));
  const grudges = s.vows.filter((v) => v.kind === "cut" && v.game === s.index && v.kept === null).map((v) => settle(s, r, v, r.votes[v.from] === true));
  const pot = r.pot;
  const last = r.deal + 1 >= CUT.deals || !live(s, r).some((id) => !r.drove.includes(id));
  if (!passed) r.pot = last ? 0 : round(r.pot * CUT.shrink);

  const beats: Beat[] = [
    {
      t: "count",
      driver: r.driver,
      // Broken promises come up last.
      votes: votes.sort((a, b) => Number(a.swore && !a.yes) - Number(b.swore && !b.yes) || Number(b.yes) - Number(a.yes)),
      yes,
      need,
      passed,
      pot,
      left: r.pot,
      deal: r.deal + 1,
      grudges: handedOut(grudges),
    },
  ];
  if (passed) {
    count(r, r.driver, "deals");
    for (const [id, amount] of Object.entries(cuts)) pay(r, id, id === r.driver ? "Your cut, and your deal" : "Your cut", amount);
    beats.push({ t: "payout", driver: r.driver, cuts: Object.entries(cuts).map(([id, amount]) => ({ id, amount })).sort((a, b) => b.amount - a.amount) });
    beats.push(scores(s, r, (g) => old.has(g.id)));
  } else if (last) {
    beats.push({ t: "ashes" }, scores(s, r, () => false));
  }
  show(s, r, beats);
}

export const cut: Game<CutRound> = {
  deal(_s, base) {
    return {
      ...base,
      kind: "cut",
      step: "offer",
      pot: base.participants.length * CUT.perPlayer,
      deal: 0,
      driver: base.participants[0],
      drove: [],
      cuts: {},
      demands: {},
      vows: {},
      votes: {},
    };
  },

  begin: takeTheWheel,

  finished: (_s, r) => (r.step === "offer" ? r.ready : Object.keys(r.votes)),
  expected: (s, r) => (r.step === "offer" ? live(s, r).filter((id) => id === r.driver) : voters(s, r)),

  close(s, r) {
    if (r.step === "vote") {
      countVotes(s, r);
      return;
    }
    for (const id of voters(s, r)) if (r.vows[id] === r.driver) swear(s, "cut", id, r.driver);
    ask(s, r, "vote", TIMERS.vote);
  },

  more(s, r, ctx) {
    if (r.beats.at(-1)?.t === "scores") return false;
    r.deal++;
    takeTheWheel(s, r, ctx);
    return true;
  },

  act(s, r, me, action) {
    const driving = me === r.driver;
    switch (action.type) {
      case "cut": {
        if (r.step !== "offer" || !driving) return refuse("You're not dividing the money.");
        const next: Record<PlayerId, number> = {};
        let total = 0;
        for (const id of voters(s, r)) {
          const amount = action.cuts[id] ?? 0;
          if (!Number.isInteger(amount) || amount < 0 || amount % CUT.step !== 0) return refuse("Use the sliders.");
          next[id] = amount;
          total += amount;
        }
        if (total > r.pot) return refuse("There isn't that much money.");
        r.cuts = next;
        return "ok";
      }
      case "demand": {
        if (r.step !== "offer" || driving) return notNow();
        if (!Number.isInteger(action.amount) || action.amount < 0 || action.amount > r.pot || action.amount % CUT.step !== 0) return refuse("Ask for something that's in the pot.");
        if (r.demands[me] === action.amount) return "same";
        r.demands[me] = action.amount;
        return "ok";
      }
      case "vow":
        if (r.step !== "offer" || driving) return notNow();
        if (action.to !== r.driver) return refuse("Only the driver needs your vote.");
        if (r.vows[me] !== undefined) return "same";
        r.vows[me] = r.driver;
        return "ok";
      case "ready":
        if (r.step !== "offer" || !driving) return refuse("Only the driver can call the vote.");
        if (r.ready.includes(me)) return "same";
        r.ready.push(me);
        return "ok";
      case "vote":
        if (r.step !== "vote" || driving) return notNow();
        if (r.votes[me] !== undefined) return "same";
        r.votes[me] = action.yes;
        return "ok";
      default:
        return notNow();
    }
  },

  left(s, r, id, ctx) {
    if (r.step === "reveal" || r.driver !== id || !isGone(s, id)) return;
    // The driver has got out of the car. Same pot, next driver.
    s.vows = s.vows.filter((v) => !(v.kind === "cut" && v.to === id && v.kept === null));
    takeTheWheel(s, r, ctx);
  },
};
