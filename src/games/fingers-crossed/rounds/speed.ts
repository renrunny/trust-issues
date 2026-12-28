/**
 * Speed Lying. Everyone is paired up, face to face. One answers a question,
 * under orders to tell the truth or to lie; the other decides which it was.
 * They swap, the bell rings, and everybody moves on to somebody else.
 */

import { SPEED, TIMERS } from "../constants";
import { shuffle } from "@/game/rng";
import { ask, count, draw, isGone, live, notNow, pay, refuse, scores, show, type Ctx, type Game } from "../stage";
import type { BookCell, GameState, PlayerId, SpeedRound } from "../types";

type Seats = [PlayerId, PlayerId | null][];

/** Round-robin seating: nobody meets the same person twice until they have met everyone. */
export function seating(ids: readonly PlayerId[], bells: number): Seats[] {
  const ring: (PlayerId | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = ring.length;
  const table: Seats[] = [];
  for (let bell = 0; bell < bells; bell++) {
    const seats: Seats = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ring[i];
      const b = ring[n - 1 - i];
      if (a === null && b === null) continue;
      // Taking turns at going first.
      const flip = (bell + i) % 2 === 1;
      if (a === null) seats.push([b!, null]);
      else if (b === null) seats.push([a, null]);
      else seats.push(flip ? [b, a] : [a, b]);
    }
    table.push(seats);
    // The first seat stays, everyone else moves round one.
    ring.splice(1, 0, ring.pop()!);
  }
  return table;
}

/** The pairs facing each other at this bell. */
export function pairsAt(r: SpeedRound, bell = r.bell): [PlayerId, PlayerId][] {
  return r.table[bell].filter((p): p is [PlayerId, PlayerId] => p[1] !== null);
}

/** With an odd number, one person watches a pair and judges them both. */
export function spareAt(r: SpeedRound, bell = r.bell): { id: PlayerId; watches: [PlayerId, PlayerId] } | null {
  const seat = r.table[bell].find((p) => p[1] === null);
  const pairs = pairsAt(r, bell);
  return seat && pairs.length ? { id: seat[0], watches: pairs[bell % pairs.length] } : null;
}

/** Who is answering in the open step. */
export function speakers(r: SpeedRound): PlayerId[] {
  if (r.step !== "first" && r.step !== "second") return [];
  return pairsAt(r).map((p) => p[r.step === "first" ? 0 : 1]);
}

/** Who this player is listening to in the open step. */
export function subjectOf(r: SpeedRound, id: PlayerId): PlayerId | null {
  if (r.step !== "first" && r.step !== "second") return null;
  const turn = r.step === "first" ? 0 : 1;
  const pair = pairsAt(r).find((p) => p.includes(id));
  if (pair) return pair[turn] === id ? null : pair[turn];
  const spare = spareAt(r);
  return spare?.id === id ? spare.watches[turn] : null;
}

/** Everyone this player judged at this bell. */
export function judgedBy(r: SpeedRound, id: PlayerId): PlayerId[] {
  const pair = pairsAt(r).find((p) => p.includes(id));
  if (pair) return pair.filter((x) => x !== id);
  const spare = spareAt(r);
  return spare?.id === id ? spare.watches : [];
}

export function cellFor(r: SpeedRound, who: PlayerId, judge: PlayerId): BookCell {
  return {
    who,
    judge,
    bell: r.bell,
    lie: r.cards[who]?.lie ?? false,
    said: r.verdicts[who]?.[judge] ?? null,
    disputed: r.disputes[who]?.includes(judge) ?? false,
  };
}

function sitDown(s: GameState, r: SpeedRound, ctx: Ctx): void {
  r.cards = {};
  r.verdicts = {};
  r.disputes = {};
  for (const id of pairsAt(r).flat()) r.cards[id] = { question: draw(s, "questions", ctx), lie: ctx.rng() < 0.5, swaps: 0 };
  ask(s, r, "meet", TIMERS.meet);
}

/** Writes this bell into the book and hands out its points. */
function record(s: GameState, r: SpeedRound, ctx: Ctx): void {
  for (const judge of r.participants) {
    for (const who of judgedBy(r, judge)) {
      const cell = cellFor(r, who, judge);
      // A sleeping phone never saw its order, so there was nothing to follow.
      if (isGone(s, who) || isGone(s, judge) || !ctx.awake(who)) continue;
      r.book.push(cell);
      if (cell.said === null || cell.disputed) continue;
      const fooled = (cell.said === "lie") !== cell.lie;
      if (cell.lie) {
        count(r, judge, "heard");
        if (fooled) count(r, judge, "believed");
      }
      if (!fooled) {
        pay(r, judge, "Read people right", SPEED.read);
        count(r, judge, "read");
      } else if (spareAt(r)?.id !== judge) {
        pay(r, who, "Fooled people", SPEED.fooled);
        count(r, who, "fooled");
      }
    }
  }
}

export const speed: Game<SpeedRound> = {
  deal(_s, base, ctx) {
    const ids = shuffle(base.participants, ctx.rng);
    const rounds = ids.length % 2 ? ids.length : ids.length - 1;
    const bells = Math.min(SPEED.bells, rounds);
    return { ...base, kind: "speed", step: "meet", bell: 0, bells, table: seating(ids, bells), cards: {}, verdicts: {}, disputes: {}, book: [] };
  },

  begin: sitDown,

  finished(_s, r) {
    if (r.step === "meet" || r.step === "bell") return r.ready;
    // A story is over once the person hearing it has made up their mind.
    return r.participants.filter((id) => {
      const subject = subjectOf(r, id);
      return subject !== null && r.verdicts[subject]?.[id] !== undefined;
    });
  },

  expected(s, r) {
    const here = live(s, r);
    if (r.step === "meet") return here;
    if (r.step === "bell") return here.filter((id) => judgedBy(r, id).some((who) => !isGone(s, who)));
    return here.filter((id) => {
      const subject = subjectOf(r, id);
      return subject !== null && !isGone(s, subject);
    });
  },

  close(s, r, ctx) {
    if (r.step === "meet") ask(s, r, "first", TIMERS.talk);
    else if (r.step === "first") ask(s, r, "second", TIMERS.talk);
    else if (r.step === "second") ask(s, r, "bell", TIMERS.bell);
    else {
      record(s, r, ctx);
      if (r.bell + 1 < r.bells) {
        r.bell++;
        sitDown(s, r, ctx);
      } else {
        show(s, r, [{ t: "book", cells: r.book, pairs: r.table.flatMap((_, bell) => pairsAt(r, bell)) }, scores(s, r)]);
      }
    }
  },

  more: () => false,

  act(s, r, me, action, ctx) {
    switch (action.type) {
      case "ready":
        if (r.step !== "meet" && r.step !== "bell") return notNow();
        if (r.ready.includes(me)) return "same";
        r.ready.push(me);
        return "ok";
      case "swap": {
        const card = r.cards[me];
        if (!card || !speakers(r).includes(me)) return refuse("You can only swap while it's your turn.");
        if (card.swaps >= 2) return refuse("Two swaps is plenty. Answer that one.");
        r.cards[me] = { ...card, question: draw(s, "questions", ctx), swaps: card.swaps + 1 };
        return "ok";
      }
      case "call": {
        if (action.who !== subjectOf(r, me)) return refuse("You're not listening to them.");
        const said = action.lie ? "lie" : "truth";
        const verdicts = (r.verdicts[action.who] ??= {});
        if (verdicts[me] === said) return "same";
        verdicts[me] = said;
        return "ok";
      }
      case "dispute": {
        if (r.step !== "bell" || !judgedBy(r, me).includes(action.who)) return notNow();
        const by = (r.disputes[action.who] ??= []);
        if (by.includes(me) === action.on) return "same";
        r.disputes[action.who] = action.on ? [...by, me] : by.filter((id) => id !== me);
        return "ok";
      }
      default:
        return notNow();
    }
  },
};
