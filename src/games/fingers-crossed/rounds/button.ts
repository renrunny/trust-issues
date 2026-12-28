/**
 * Big Red Regret. One button each, a pot, and a fuse nobody can see the end
 * of. If nobody presses, everyone shares. If exactly one person presses, they
 * take it all. Only what your thumb is doing at the bang counts.
 */

import { BUTTON, TIMERS } from "../constants";
import { count, ask, handedOut, live, notNow, pay, refuse, scores, settle, show, swear, type Ctx, type Game } from "../stage";
import type { ButtonRound, GameState, HandRow, PlayerId } from "../types";

/** Everyone whose phone has shown a sign of life. A sleeping phone isn't in on the pot. */
export function inOnIt(s: GameState, r: ButtonRound): PlayerId[] {
  return live(s, r).filter((id) => r.touched.includes(id));
}

/** Burns the next stretch of the fuse: up to a report, or up to the bang. */
function burn(s: GameState, r: ButtonRound): void {
  s.seconds = Math.min(BUTTON.report, r.fuse);
  r.fuse -= s.seconds;
}

function light(s: GameState, r: ButtonRound, ctx: Ctx): void {
  const [least, most] = BUTTON.fuse;
  r.pressed = {};
  r.report = null;
  r.fuse = Math.round((least + ctx.rng() * (most - least)) * 10) / 10;
  ask(s, r, "hold", 0);
  burn(s, r);
}

/**
 * A stretch of the fuse has burned down. Now and then the TV says whether any
 * thumb is down. Never how many: the first to press would simply win. Returns
 * false when there is no fuse left.
 */
export function smoulder(s: GameState, r: ButtonRound): boolean {
  if (r.fuse <= 0) return false;
  r.report = { no: (r.report?.no ?? 0) + 1, thumb: live(s, r).some((id) => r.pressed[id]) };
  burn(s, r);
  return true;
}

function bang(s: GameState, r: ButtonRound): void {
  const players = inOnIt(s, r);
  const thieves = players.filter((id) => r.pressed[id]);
  for (const id of players) {
    const guilty = thieves.includes(id);
    if (guilty) count(r, id, "presses");
    if (thieves.length === 0) pay(r, id, "Shared the pot", BUTTON.share);
    else if (thieves.length === 1) pay(r, id, "Took the pot", guilty ? BUTTON.thief : 0);
    else pay(r, id, guilty ? "Pressed. So did someone else" : "Kept their hands off", guilty ? BUTTON.pressed : BUTTON.spared);
  }
  const grudges = s.vows
    .filter((v) => v.kind === "button" && v.game === s.index && v.kept === null)
    .map((v) => settle(s, r, v, !thieves.includes(v.from)));
  const rows: HandRow[] = players
    .map((id): HandRow => {
      const vow = s.vows.find((v) => v.kind === "button" && v.game === s.index && v.from === id);
      return { id, hand: thieves.includes(id) ? "crossed" : "open", to: vow?.to ?? null, kept: vow?.kept ?? null };
    })
    // The guilty come last.
    .sort((a, b) => Number(a.hand === "crossed") - Number(b.hand === "crossed"));
  show(s, r, [
    { t: "bang", count: thieves.length, players: players.length },
    { t: "hands", rows, count: thieves.length, grudges: handedOut(grudges) },
    scores(s, r),
  ]);
}

export const button: Game<ButtonRound> = {
  deal(_s, base) {
    return { ...base, kind: "button", step: "vow", vows: {}, pressed: {}, touched: [], fuse: 0, report: null };
  },

  begin: (s, r) => ask(s, r, "vow", TIMERS.vow),

  // Nobody is ever finished with a button.
  finished: (_s, r) => (r.step === "vow" ? Object.keys(r.vows) : []),
  expected: (s, r) => live(s, r),

  close(s, r) {
    if (r.step === "hold") {
      bang(s, r);
      return;
    }
    const rows: { from: PlayerId; to: PlayerId }[] = [];
    const silent: PlayerId[] = [];
    for (const id of live(s, r)) {
      const to = r.vows[id];
      if (to) {
        swear(s, "button", id, to);
        rows.push({ from: id, to });
      } else silent.push(id);
    }
    show(s, r, [{ t: "vows", kind: "button", rows, silent }]);
  },

  more(s, r, ctx) {
    if (r.beats.at(-1)?.t !== "vows") return false;
    light(s, r, ctx);
    return true;
  },

  act(s, r, me, action, ctx) {
    switch (action.type) {
      case "vow":
        if (r.step !== "vow") return refuse("Too late for promises.");
        if (r.vows[me] !== undefined) return "same";
        if (action.to !== null && (action.to === me || !live(s, r).includes(action.to))) return refuse("Pick somebody who is playing.");
        if (action.to !== null && !ctx.awake(action.to)) return refuse("Their phone is asleep. Promise somebody who's here.");
        r.vows[me] = action.to;
        if (!r.touched.includes(me)) r.touched.push(me);
        return "ok";
      case "press":
        if (r.step !== "hold") return refuse("The button isn't live.");
        if (!!r.pressed[me] === action.on && r.touched.includes(me)) return "same";
        r.pressed[me] = action.on;
        if (!r.touched.includes(me)) r.touched.push(me);
        return "ok";
      default:
        return notNow();
    }
  },
};
