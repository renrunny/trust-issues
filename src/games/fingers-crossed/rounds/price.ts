/**
 * Everyone Has a Price. A dare goes up, everybody secretly names the price
 * they'd do it for, and the cheapest person does it, for the second-cheapest
 * price. Paying the second price means an honest price is always the best bid.
 */

import { PRICE, TIMERS } from "../constants";
import { ask, count, draw, live, notNow, pay, refuse, scoreOf, scores, show, without, type Ctx, type Game } from "../stage";
import type { Beat, GameState, PlayerId, PriceRound } from "../types";

function nextDare(s: GameState, ctx: Ctx) {
  return draw(s, "dares", ctx, (d) => s.settings.calls || !d.call);
}

export function bidders(s: GameState, r: PriceRound): PlayerId[] {
  return without(live(s, r), r.resting);
}

function openBids(s: GameState, r: PriceRound): void {
  r.bids = {};
  r.guesses = {};
  r.queue = [];
  r.performer = null;
  r.judged = {};
  ask(s, r, "bid", TIMERS.bid);
}

function flipTags(s: GameState, r: PriceRound, ctx: Ctx): void {
  const present = bidders(s, r);
  // Ties go to whoever is behind; still level, it's a coin toss.
  const toss = new Map(present.map((id) => [id, ctx.rng()]));
  r.queue = present
    .flatMap((id) => (typeof r.bids[id] === "number" ? [{ id, price: r.bids[id] }] : []))
    .sort((a, b) => a.price - b.price || scoreOf(s, a.id) - scoreOf(s, b.id) || toss.get(a.id)! - toss.get(b.id)!);
  const [cheapest, second] = r.queue;
  for (const { id, price } of r.queue) {
    const p = s.players.find((x) => x.id === id)!;
    if (!p.lowest || price < p.lowest.price) p.lowest = { price, dare: r.dare.text };
  }
  const spotters: PlayerId[] = [];
  if (cheapest) {
    for (const id of live(s, r)) {
      const guess = r.queue.find((q) => q.id === r.guesses[id]);
      if (guess?.price !== cheapest.price) continue;
      spotters.push(id);
      pay(r, id, "Spotted the cheapest", PRICE.spotted);
      count(r, id, "spotted");
    }
  }
  r.performer = cheapest?.id ?? null;
  r.pay = cheapest ? (second?.price ?? PRICE.alone) : 0;
  const rank = new Map(r.queue.map((q, i) => [q.id, i]));
  const tags = present
    .map((id) => ({ id, price: r.bids[id] ?? null }))
    // Dearest first, and "no way" is the dearest of all.
    .sort((a, b) => (rank.get(b.id) ?? Infinity) - (rank.get(a.id) ?? Infinity) || a.id.localeCompare(b.id));
  show(s, r, [{ t: "tags", dare: r.dare.text, tags, performer: r.performer, pay: r.pay, spotters }]);
}

/** They won't do it after all. The job goes to the next cheapest, at their own price. */
function backOut(s: GameState, r: PriceRound): void {
  const quitter = r.performer!;
  pay(r, quitter, "Backed out", PRICE.backedOut);
  count(r, quitter, "backedOut");
  const at = r.queue.findIndex((q) => q.id === quitter);
  const here = live(s, r);
  const next = r.queue.slice(at + 1).find((q) => here.includes(q.id));
  r.performer = next?.id ?? null;
  r.pay = next?.price ?? 0;
  r.judged = {};
  show(s, r, [{ t: "nextUp", dare: r.dare.text, quitter, performer: r.performer, pay: r.pay }]);
}

export const price: Game<PriceRound> = {
  deal(s, base, ctx) {
    return {
      ...base,
      kind: "price",
      step: "bid",
      auction: 0,
      dare: nextDare(s, ctx),
      resting: null,
      bids: {},
      guesses: {},
      queue: [],
      performer: null,
      pay: 0,
      judged: {},
    };
  },

  begin: (s, r) => openBids(s, r),

  finished(_s, r) {
    if (r.step === "perform") return Object.keys(r.judged);
    return r.participants.filter((id) => (id === r.resting || r.bids[id] !== undefined) && r.guesses[id] !== undefined);
  },

  expected(s, r) {
    return r.step === "perform" ? without(live(s, r), r.performer) : live(s, r);
  },

  close(s, r, ctx) {
    if (r.step === "bid") {
      flipTags(s, r, ctx);
      return;
    }
    const performer = r.performer!;
    const votes = Object.entries(r.judged).filter(([id]) => id !== performer);
    // Nobody objecting counts as done; so does a tie.
    const done = votes.filter(([, yes]) => yes).length * 2 >= votes.length;
    if (done) {
      pay(r, performer, "Did the dare", r.pay);
      count(r, performer, "dares");
    }
    show(s, r, [{ t: "paid", dare: r.dare.text, performer, done, pay: done ? r.pay : 0 }]);
  },

  more(s, r, ctx) {
    const last: Beat | undefined = r.beats.at(-1);
    if (!last || last.t === "scores") return false;
    if ((last.t === "tags" || last.t === "nextUp") && r.performer !== null) {
      ask(s, r, "perform", TIMERS.perform);
      return true;
    }
    if (r.auction + 1 < PRICE.auctions && live(s, r).length > 2) {
      r.auction++;
      // Nobody performs twice in a row, however shameless.
      r.resting = last.t === "paid" ? last.performer : null;
      r.dare = nextDare(s, ctx);
      openBids(s, r);
      return true;
    }
    show(s, r, [scores(s, r)]);
    return true;
  },

  act(s, r, me, action) {
    switch (action.type) {
      case "bid": {
        if (r.step !== "bid" || me === r.resting) return refuse("You're not bidding on this one.");
        if (r.bids[me] !== undefined) return "same";
        const { price: p } = action;
        if (p !== null && (!Number.isInteger(p) || p < 0 || p > PRICE.max || p % PRICE.step !== 0)) return refuse("Pick a price from the slider.");
        r.bids[me] = p;
        return "ok";
      }
      case "spot": {
        if (r.step !== "bid") return notNow();
        if (r.guesses[me] !== undefined) return "same";
        if (action.target === me) return refuse("Pick somebody else.");
        if (!bidders(s, r).includes(action.target)) return refuse("They're not bidding on this one.");
        r.guesses[me] = action.target;
        return "ok";
      }
      case "judge": {
        if (r.step !== "perform" || me === r.performer) return refuse("That isn't yours to judge.");
        if (r.judged[me] !== undefined) return "same";
        r.judged[me] = action.yes;
        return "ok";
      }
      case "quit": {
        if (r.step !== "perform" || me !== r.performer) return refuse("You're not performing.");
        backOut(s, r);
        return "ok";
      }
      default:
        return notNow();
    }
  },

  left(s, r, id) {
    // The star has walked out. Nobody is fined for having to go home.
    if (r.step === "perform" && r.performer === id) {
      show(s, r, [{ t: "paid", dare: r.dare.text, performer: id, done: false, pay: 0 }]);
    }
  },
};
