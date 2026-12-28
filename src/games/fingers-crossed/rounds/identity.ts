/**
 * Identity Theft. Every phone names somebody in the room. One at a time,
 * everyone answers the same situation as that person. Then: who was who?
 */

import { IDENTITY, TIMERS } from "../constants";
import { randInt, shuffle } from "@/game/rng";
import { ask, count, draw, isGone, live, notNow, pay, refuse, scores, show, without, type Ctx, type Game } from "../stage";
import type { Beat, GameState, IdentityRound, PlayerId } from "../types";

/**
 * Hands out parts. Two people may get the same one and one person may get
 * their own, so nobody can work it out by elimination.
 */
export function castParts(ids: readonly PlayerId[], rng: Ctx["rng"]): Record<PlayerId, PlayerId> {
  for (let attempt = 0; attempt < 60; attempt++) {
    const parts = ids.map(() => ids[randInt(rng, ids.length)]);
    const selves = parts.filter((p, i) => p === ids[i]).length;
    const most = Math.max(...ids.map((id) => parts.filter((p) => p === id).length));
    if (selves <= 1 && most <= 2) return Object.fromEntries(ids.map((id, i) => [id, parts[i]]));
  }
  return Object.fromEntries(ids.map((id, i) => [id, ids[(i + 1) % ids.length]]));
}

/** Puts the next person who is here and awake in the spotlight, or moves on to the guessing. */
function spotlight(s: GameState, r: IdentityRound, from: number, ctx: Ctx): void {
  const turn = from;
  while (turn < r.order.length && (isGone(s, r.order[turn]) || !ctx.awake(r.order[turn]))) {
    r.order.splice(turn, 1);
  }
  r.turn = turn;
  if (turn < r.order.length) ask(s, r, "perform", TIMERS.impression);
  else if (r.order.length) ask(s, r, "match", TIMERS.match);
  else show(s, r, [scores(s, r)]);
}

function unmask(s: GameState, r: IdentityRound): void {
  const audience = live(s, r);
  const beats: Beat[] = [];
  r.order.forEach((performer, i) => {
    const as = r.roles[performer];
    const right: PlayerId[] = [];
    const wrong: { id: PlayerId; said: PlayerId | null }[] = [];
    for (const id of without(audience, performer)) {
      const said = r.guesses[id]?.[performer] ?? null;
      if (said !== as) {
        wrong.push({ id, said });
        continue;
      }
      right.push(id);
      pay(r, id, "Knew who it was", IDENTITY.right);
      count(r, id, "impressions");
      if (!isGone(s, performer)) {
        pay(r, performer, "Did a good impression", IDENTITY.nailed);
        count(r, performer, "nailed");
      }
    }
    beats.push({ t: "unmask", performer, as, right, wrong, no: i + 1, of: r.order.length });
  });
  // Recognizing yourself is worth something, once.
  for (const id of audience) {
    if (r.order.some((p) => p !== id && r.roles[p] === id && r.guesses[id]?.[p] === id)) pay(r, id, "Recognized themselves", IDENTITY.spottedSelf);
  }
  show(s, r, [...beats, scores(s, r)]);
}

export const identity: Game<IdentityRound> = {
  deal(s, base, ctx) {
    return {
      ...base,
      kind: "identity",
      step: "study",
      situation: draw(s, "situations", ctx),
      roles: castParts(base.participants, ctx.rng),
      order: shuffle(base.participants, ctx.rng),
      turn: 0,
      guesses: {},
    };
  },

  begin: (s, r) => ask(s, r, "study", TIMERS.study),

  finished: (_s, r) => r.ready,

  expected(s, r) {
    // The spotlight moves when the performer says so, and nobody else can hurry them.
    if (r.step === "perform") return live(s, r).filter((id) => id === r.order[r.turn]);
    return live(s, r);
  },

  close(s, r, ctx) {
    if (r.step === "study") spotlight(s, r, 0, ctx);
    else if (r.step === "perform") spotlight(s, r, r.turn + 1, ctx);
    else unmask(s, r);
  },

  more: () => false,

  act(s, r, me, action) {
    switch (action.type) {
      case "ready":
        if (r.step === "perform" && me !== r.order[r.turn]) return refuse("It isn't your turn.");
        if (r.ready.includes(me)) return "same";
        r.ready.push(me);
        return "ok";
      case "who": {
        const at = r.order.indexOf(action.performer);
        if (action.performer === me || at < 0) return refuse("Pick one of the performers.");
        if (r.step === "study" || (r.step === "perform" && at > r.turn)) return refuse("They haven't been on yet.");
        if (!r.participants.includes(action.as)) return refuse("Pick somebody in the room.");
        if (r.ready.includes(me) && r.step === "match") return refuse("You've locked those in.");
        const mine = (r.guesses[me] ??= {});
        if (mine[action.performer] === action.as) return "same";
        mine[action.performer] = action.as;
        return "ok";
      }
      default:
        return notNow();
    }
  },
};
