/**
 * The reveal as a list of moments: what happens when, and what it sounds like.
 * The seconds come from engine.ts, because the phones go by them too.
 */

import { fx, hiss, marimba, tone, tuba } from "@/party";
import { HOOKED, revealTimes, type Outcome } from "./engine";

export type Moment =
  /** The clock stops, or the hook pulls. */
  | "stop"
  /** After the hook: nobody at the lectern, and a glass that rocks. Then somebody comes back in on foot. */
  | "gone"
  | "feet"
  /** Nothing was said: what there was of the paper goes back in. */
  | "back"
  | "ahem"
  /** The paper is torn or cut, and the number is the true one. */
  | "tear"
  | "flag"
  /** The line of text, the lit window, the best bettor waves. */
  | "verdict"
  /** The couch gets its points. */
  | "points"
  /** The talker gets theirs: for the time, and then for one missed bet after the other. */
  | "time"
  | "miss";

export interface Act {
  at: number;
  what: Moment;
}

export function script(o: Outcome): Act[] {
  const t = revealTimes(o);
  const one = (what: Moment, at: number): Act => ({ at, what });
  if (o.end === "silent") return [one("back", t.stop), one("back", t.tear), one("ahem", 1.9), one("verdict", t.verdict)];
  const hook = o.end === "hook" ? [one("gone", HOOKED.gone), one("feet", HOOKED.back)] : [];
  const acts = [one("stop", t.stop), one("tear", t.tear), ...hook, ...t.flags.map((at) => one("flag", at)), one("verdict", t.verdict)];
  if (t.points !== null) acts.push(one("points", t.points), one("time", t.time), ...t.misses.map((at) => one("miss", at)));
  return acts;
}

const STEPS = [60, 62, 64, 65, 67, 69, 71, 72, 74];

export interface Heard {
  /** How many of these there have been, this one not counted. */
  n: number;
  /** Seconds the TV had run on too far. */
  ran: number;
  /** The thumb went up when the hook was already there. */
  escaped: boolean;
}

/** Everything here can also be seen. */
export function play(what: Moment, o: Outcome, { n, ran, escaped }: Heard): void {
  if (what === "stop") {
    if (o.end === "hook") {
      fx.boing(0, 0.35);
      fx.whoosh(0.02, 0.7, 0.42);
    } else if (escaped) {
      fx.knock(0, 0.5);
      fx.whoosh(0.08, 0.4, 0.4);
    } else if (ran > 0) {
      hiss({ len: 0.3, f: 3600, to: 900, gain: 0.16, q: 2.4, attack: 0.02 });
      tone({ f: 1250, to: 420, len: 0.3, type: "triangle", gain: 0.09, attack: 0.01 });
    }
  } else if (what === "gone") {
    fx.thud(0, 0.45);
    [0.16, 0.5, 0.84].forEach((at, i) => marimba(98, at, 0.1 - i * 0.03));
  } else if (what === "feet") {
    [0.05, 0.25, 0.45, 0.65].forEach((at) => fx.knock(at, 0.12));
  } else if (what === "tear") {
    if (o.end === "lift") {
      hiss({ len: 0.24, f: 2600, to: 5200, gain: 0.34, q: 0.7 });
      fx.slap(0.2, 0.35);
    } else if (o.end !== "hook") {
      hiss({ len: 0.07, f: 5200, gain: 0.35, q: 1.6 });
      fx.tick(0.05, 0.2);
      fx.trombone(0.12, 0.13);
    }
  } else if (what === "back") {
    fx.creak(0, 0.32, 0.12);
  } else if (what === "flag") {
    fx.knock(0, 0.5);
    marimba(STEPS[n % STEPS.length], 0.02, 0.3);
  } else if (what === "verdict") {
    const best = o.bets.find((b) => o.best.includes(b.id));
    if (best && best.how !== "miss") fx.ding(0, 0.32);
    else if (o.end !== "couch" && o.end !== "silent") {
      tuba(43, 0, 0.35);
      tuba(38, 0.3, 0.35);
    }
  } else if (what === "points") {
    // After the hook the coins for the time roll off the way it went.
    if (o.end === "hook") for (let c = 0; c < Math.floor(o.seconds / 10); c++) fx.coins(0.12 * c, 1, 0.07);
    if (o.best.length) fx.coins(0, 3, 0.16);
  } else if (what === "time") {
    if (o.time > 0) fx.coins(0, Math.min(4, o.time), 0.2);
  } else if (what === "miss") {
    fx.slap(0, 0.2);
    fx.coins(0.02, 1, 0.2);
  }
}
