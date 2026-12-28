/**
 * Taking a Dive. One person has twenty seconds to do something silly while
 * the room bets on them. Only they know whether they are trying.
 */

import { DIVE, TIMERS } from "../constants";
import { shuffle } from "@/game/rng";
import { ask, count, draw, handedOut, isGone, live, notNow, pay, refuse, scoreOf, scores, settle, show, swear, without, type Ctx, type Game } from "../stage";
import type { Beat, DiveOutcome, DiveRound, GameState, PlayerId } from "../types";

export const performerOf = (r: DiveRound): PlayerId => r.order[Math.min(r.turn, r.order.length - 1)];

/** The middle of everybody's count. With an even number of counters, the performer gets the higher of the two. */
export function middleCount(counts: readonly number[]): number {
  const sorted = [...counts].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
}

export function roomCount(s: GameState, r: DiveRound): number {
  return middleCount(without(live(s, r), performerOf(r)).flatMap((id) => (r.counts[id] ? [r.counts[id]] : [])));
}

function madeIt(s: GameState, r: DiveRound): boolean {
  if (r.challenge.target !== undefined) return roomCount(s, r) >= r.challenge.target;
  const votes = without(live(s, r), performerOf(r)).flatMap((id) => (r.judged[id] === undefined ? [] : [r.judged[id]]));
  return votes.length > 0 && votes.filter(Boolean).length * 2 >= votes.length;
}

/** Words and body take turns, so the room keeps getting up and sitting down. */
function challengeFor(s: GameState, turn: number, ctx: Ctx) {
  const deck = turn % 2 ? "body" : "words";
  return draw(s, "challenges", ctx, (c) => c.deck === deck);
}

function callUp(s: GameState, r: DiveRound, from: number, ctx: Ctx): void {
  let turn = from;
  while (turn < r.order.length && (isGone(s, r.order[turn]) || !ctx.awake(r.order[turn]))) turn++;
  if (turn >= r.order.length) {
    show(s, r, [scores(s, r)]);
    return;
  }
  r.turn = turn;
  if (from > 0 || turn > 0) r.challenge = challengeFor(s, turn, ctx);
  r.challengeNo++;
  r.rerolled = false;
  r.choice = null;
  r.vows = {};
  r.bets = {};
  r.counts = {};
  r.judged = {};
  r.calls = {};
  ask(s, r, "deal", TIMERS.deal);
}

function resolve(s: GameState, r: DiveRound, made: boolean): void {
  const performer = performerOf(r);
  const audience = without(live(s, r), performer);
  // Doing nothing at all is going straight.
  const choice = r.choice ?? "straight";
  for (const id of audience) if (r.bets[id] !== undefined && r.bets[id] === made) pay(r, id, "Won a bet", DIVE.bet);

  const calls = made ? [] : audience.flatMap((id) => (r.calls[id] === undefined ? [] : [{ id, dive: r.calls[id] }]));
  const accusers = calls.filter((c) => c.dive).length;
  let outcome: DiveOutcome;
  let earned = 0;
  if (choice === "dive") {
    count(r, performer, "dives");
    if (made) outcome = "slipped";
    else if (accusers * 2 < calls.length || calls.length === 0) {
      // A dive nobody was asked about is still a dive, but it only pays if somebody judged it.
      outcome = "gotAway";
      earned = calls.length ? DIVE.gotAway : 0;
      if (calls.length) count(r, performer, "gotAway");
      pay(r, performer, "Got away with a dive", earned);
    } else {
      outcome = "caught";
      earned = DIVE.caught;
      pay(r, performer, "Caught taking a dive", earned);
    }
  } else if (made) {
    outcome = "made";
    earned = DIVE.made;
    pay(r, performer, "Made it", earned);
  } else {
    outcome = accusers ? "framed" : "honest";
    earned = accusers * DIVE.framed;
    pay(r, performer, "Falsely accused", earned);
    if (accusers) count(r, performer, "framed", accusers);
  }
  for (const c of calls) if (c.dive === (choice === "dive")) pay(r, c.id, "Called it right", DIVE.verdict);

  const vow = s.vows.find((v) => v.kind === "dive" && v.game === s.index && v.from === performer && v.kept === null);
  const grudge = vow ? settle(s, r, vow, choice === "straight") : null;
  const beats: Beat[] = [
    {
      t: "verdict",
      performer,
      challenge: r.challenge.text,
      made,
      count: r.challenge.target === undefined ? null : roomCount(s, r),
      target: r.challenge.target ?? null,
      choice,
      calls,
      outcome,
      pay: earned,
      to: vow?.to ?? null,
      no: r.turn + 1,
      of: r.order.length,
    },
  ];
  if (vow) {
    beats.push({
      t: "hands",
      rows: [{ id: performer, hand: choice === "dive" ? "crossed" : "open", to: vow.to, kept: vow.kept }],
      count: choice === "dive" ? 1 : 0,
      grudges: handedOut([grudge]),
    });
  }
  show(s, r, beats);
}

/** The attempt is over. A miss has to be explained. */
function afterAttempt(s: GameState, r: DiveRound): void {
  if (madeIt(s, r)) resolve(s, r, true);
  else ask(s, r, "accuse", TIMERS.accuse);
}

export const dive: Game<DiveRound> = {
  deal(s, base, ctx) {
    const ids = shuffle(base.participants, ctx.rng);
    // In a crowd only some get a turn, starting with whoever needs the points.
    const order = ids.length > DIVE.maxTurns ? shuffle(ids.sort((a, b) => scoreOf(s, a) - scoreOf(s, b)).slice(0, DIVE.maxTurns), ctx.rng) : ids;
    return {
      ...base,
      kind: "dive",
      step: "deal",
      order,
      turn: 0,
      challenge: challengeFor(s, 0, ctx),
      challengeNo: 0,
      rerolled: false,
      choice: null,
      vows: {},
      bets: {},
      counts: {},
      judged: {},
      calls: {},
    };
  },

  begin: (s, r, ctx) => callUp(s, r, 0, ctx),

  finished(_s, r) {
    const performer = performerOf(r);
    switch (r.step) {
      case "deal":
        return [...(r.vows[performer] !== undefined ? [performer] : []), ...Object.keys(r.bets)];
      case "act":
      case "rule":
        return [...r.ready, ...Object.keys(r.judged)];
      case "accuse":
        return Object.keys(r.calls);
      default:
        return [];
    }
  },

  expected(s, r) {
    const performer = performerOf(r);
    const here = live(s, r);
    if (r.step === "deal") return here;
    if (r.step === "act" && r.challenge.target !== undefined) return here.filter((id) => id === performer);
    return without(here, performer);
  },

  close(s, r) {
    const performer = performerOf(r);
    if (r.step === "deal") {
      const to = r.vows[performer];
      if (to) swear(s, "dive", performer, to);
      show(s, r, [{ t: "vows", kind: "dive", rows: to ? [{ from: performer, to }] : [], silent: to ? [] : [performer] }]);
    } else if (r.step === "act") {
      const judges = without(live(s, r), performer);
      if (r.challenge.target === undefined && !judges.every((id) => r.judged[id] !== undefined)) ask(s, r, "rule", TIMERS.rule);
      else afterAttempt(s, r);
    } else if (r.step === "rule") {
      afterAttempt(s, r);
    } else {
      resolve(s, r, false);
    }
  },

  more(s, r, ctx) {
    const last = r.beats.at(-1);
    if (!last || last.t === "scores") return false;
    if (last.t === "vows") ask(s, r, "act", r.challenge.seconds);
    else callUp(s, r, r.turn + 1, ctx);
    return true;
  },

  act(s, r, me, action, ctx) {
    const performer = performerOf(r);
    const mine = me === performer;
    switch (action.type) {
      case "reroll":
        if (r.step !== "deal" || !mine || r.choice) return refuse("Too late to swap it.");
        if (r.rerolled) return refuse("One swap each. This is the one.");
        r.rerolled = true;
        r.challenge = challengeFor(s, r.turn, ctx);
        r.challengeNo++;
        // Bets were on something else.
        r.bets = {};
        return "ok";
      case "deal":
        if (r.step !== "deal" || !mine || r.vows[me] !== undefined) return notNow();
        if (r.choice === action.choice) return "same";
        r.choice = action.choice;
        return "ok";
      case "vow":
        if (r.step !== "deal" || !mine || !r.choice) return refuse("Pick straight or dive first.");
        if (r.vows[me] !== undefined) return "same";
        if (action.to !== null && (action.to === me || !live(s, r).includes(action.to))) return refuse("Pick somebody who is playing.");
        if (action.to !== null && !ctx.awake(action.to)) return refuse("Their phone is asleep. Promise somebody who's here.");
        r.vows[me] = action.to;
        return "ok";
      case "bet":
        if (r.step !== "deal" || mine) return refuse("You can't bet on that.");
        if (r.bets[me] !== undefined) return "same";
        r.bets[me] = action.make;
        return "ok";
      case "count":
        if (r.step !== "act" || mine || r.challenge.target === undefined) return refuse("There's nothing to count.");
        if (!Number.isInteger(action.n) || action.n < 0 || action.n > 99) return refuse("That's not a number we can use.");
        if ((r.counts[me] ?? 0) === action.n) return "same";
        r.counts[me] = action.n;
        // They've done it. No need to watch the clock run down.
        if (madeIt(s, r) && without(live(s, r), performer).filter((id) => (r.counts[id] ?? 0) >= r.challenge.target!).length * 2 > without(live(s, r), performer).length) resolve(s, r, true);
        return "ok";
      case "judge":
        if ((r.step !== "act" && r.step !== "rule") || mine || r.challenge.target !== undefined) return refuse("That isn't yours to judge.");
        if (r.judged[me] !== undefined) return "same";
        r.judged[me] = action.yes;
        return "ok";
      case "ready":
        if (r.step !== "act" || !mine || r.challenge.target === undefined) return notNow();
        if (r.ready.includes(me)) return "same";
        r.ready.push(me);
        return "ok";
      case "accuse":
        if (r.step !== "accuse" || mine) return refuse("That isn't yours to judge.");
        if (r.calls[me] !== undefined) return "same";
        r.calls[me] = action.dive;
        return "ok";
      default:
        return notNow();
    }
  },

  left(s, r, id, ctx) {
    if (r.step !== "reveal" && performerOf(r) === id) callUp(s, r, r.turn + 1, ctx);
  },
};
