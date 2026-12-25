/** What the room hears. Sound carries this game: people look at each other and not at the TV. */

import { brass, fx, hiss, marimba, midi, pluck, tone } from "@/party";
import type { Round } from "./engine";
import { CLIMB } from "./show";

/** A plate breaks, a little higher every time. */
function shatter(nth: number): void {
  const up = 2 ** ((Math.min(nth, 9) * 2) / 12);
  hiss({ len: 0.5, f: 3000 * up, gain: 0.2, q: 0.5 });
  for (let i = 0; i < 5; i++) tone({ f: (640 + ((i * 377) % 1300)) * up, at: i * 0.035, len: 0.13, type: "square", gain: 0.035, attack: 0.002 });
  tone({ f: 190 * up, len: 0.08, type: "sine", gain: 0.25, to: 120, attack: 0.002 });
}

function gong(): void {
  tone({ f: 98, len: 3.2, type: "sine", gain: 0.5, attack: 0.004 });
  tone({ f: 147.5, len: 2.4, type: "sine", gain: 0.22, attack: 0.004 });
  tone({ f: 262, len: 1.5, type: "triangle", gain: 0.12, attack: 0.004 });
  fx.boom(0, 0.22);
}

/** The same chord when two numbers turn out to be one, and when that is over because somebody helped. Only that then one of its notes can't hold on. */
function chord(sour: boolean, at = 0): void {
  for (const n of [55, 62, 67]) tone({ f: midi(n), at, len: 1.5, type: "triangle", gain: 0.13, attack: 0.02 });
  tone({ f: midi(71), at, len: 1.5, type: "triangle", gain: 0.15, attack: 0.02, ...(sour ? { to: midi(69.4), vibrato: [5, 5] as [number, number] } : {}) });
}

/** The last sounds of the evening. The tower is down: a knock, everybody listens whether that was all, and it was. */
export function landed(): void {
  fx.knock(0, 0.4);
  chord(false, 0.42);
}
/** Two teams: one of them has won, or neither. */
export const applauded = (): void => chord(false);
/** Nothing left to put on the table but a fork. */
export function fork(): void {
  tone({ f: 2217, len: 0.9, type: "sine", gain: 0.16, attack: 0.002 });
  tone({ f: 3729, len: 0.5, type: "sine", gain: 0.07, attack: 0.002 });
  tone({ f: 5920, len: 0.2, type: "sine", gain: 0.03, attack: 0.002 });
}

/** The sound of a moment of the show (see momentsOf in ./show), if it has one. */
export function hear(moment: string, round: Round | null): void {
  const [what, a, b] = moment.split(":");
  const i = Number(a);
  const sides = round?.sides ?? [];
  switch (what) {
    case "title":
      return fx.thud(0, 0.4);
    case "pop":
      return fx.pop(0, 0.2);
    case "fold":
      return [0, 0.06, 0.12].forEach((at) => fx.tick(at, 0.08));
    case "sum":
      return fx.thud(0, 0.45);
    // Two people at once.
    case "help":
      return [0, 0.09].forEach((at) => void pluck(66, at, 0.36));
    case "sign":
      fx.creak(0, 0.7, 0.08);
      return fx.knock(0.05, 0.25);
    case "question":
      marimba(67, 0, 0.3);
      return marimba(72, 0.16, 0.3);
    case "drum":
      return fx.drum(0, 0.45);
    // Nobody is looking at the TV just now. This has to be something else than a fourth drum.
    case "up":
      fx.drum(0, 0.75);
      return [62, 69, 74].forEach((n) => brass(n, 0, 0.22));
    case "look":
      return fx.ding(0, 0.22);
    case "gong":
      return gong();
    case "person": {
      // Louder as it climbs.
      const n = Math.max(1, ...sides.map((s) => s.order.length));
      return fx.drum(0, 0.3 + (0.4 * (i + 1)) / n);
    }
    case "change":
      return sides.some((s) => s.changes[i]) ? void pluck(64 + i * 2, 0, 0.36) : fx.knock(0, 0.3);
    case "aside": {
      const kinds = sides.map((s) => s.asides[i]?.kind);
      if (kinds.includes("dropped")) fx.fall(0.6, 0.35, 0.2);
      else if (kinds.includes("glued") || kinds.includes("slipped")) hiss({ len: 0.5, f: 500, to: 220, gain: 0.16, q: 3, attack: 0.15 });
      return;
    }
    case "total":
      return fx.thud(0, 0.6);
    case "truth":
      fx.boom(0, 0.42);
      return void tone({ f: 82, len: 0.9, type: "sine", gain: 0.4, attack: 0.003 });
    case "meet":
      return chord(false);
    case "words":
      return ["until", "had", "both"].includes(sides[i]?.story.kind ?? "") ? chord(true) : undefined;
    case "smash":
      // Only the plate of the first picture comes without a number.
      return shatter(a === undefined ? 0 : (i && b !== undefined ? sides[0].broke : 0) + Number(b));
    case "climb":
      return fx.rise(0, CLIMB * 0.9, 0.1);
    case "mend":
      fx.pop(0, 0.3);
      return void tone({ f: 900, at: 0.02, len: 0.1, type: "sine", gain: 0.12, to: 1500 });
    case "take":
      fx.whoosh(0, 0.3, 0.14);
      return fx.knock(0.2, 0.3);
    // One last look at the tower. If there is none, nobody hears a thing.
    case "hush":
      return sides[0].after.plates ? fx.creak(0, 1.2, 0.1) : undefined;
    case "stands":
      return chord(false);
  }
}
