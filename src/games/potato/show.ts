/** Every show on the TV, moment by moment. The names are what Tv.tsx asks for with past("..."). */

import type { PlayerId } from "@/hub/contract";
import type { Moment } from "./bits";
import { BRIEF, PLAQUE, RAISE, RAISE_SWAP, resultTimes, REVEAL, SWAP } from "./engine";
import type { View } from "./rules";

/** When the fifth contest comes out from under its sheet, and when its title moves to the wall. */
export const UNVEIL = { pull: 1.1, wall: 2.5, arrows: 2.8 } as const;
/** The hub shows the box for the first two seconds, so the first lamp waits for that. */
const LAMPS = [2.3, 3.1, 3.9, 4.7] as const;

/** When each spare thing goes back to the floor, once they know what they need. */
export function drops(view: View): { side: PlayerId; k: number; at: number }[] {
  const all = view.lineup.flatMap((side) => Array.from({ length: Math.max(0, (view.left[side] ?? 0) - 1) }, (_, i) => ({ side, k: (view.left[side] ?? 0) - 1 - i })));
  // Round and round, so that everybody is busy.
  all.sort((a, b) => b.k - a.k || view.lineup.indexOf(a.side) - view.lineup.indexOf(b.side));
  const gap = Math.min(0.42, 3 / Math.max(1, all.length));
  return all.map((d, i) => ({ ...d, at: REVEAL.keep + 0.6 + i * gap }));
}

export function momentsOf(view: View, calm: boolean): Moment[] {
  const m = (at: number, name: string): Moment => ({ at, name });
  switch (view.phase) {
    case "brief":
      return [...(calm ? BRIEF.cards : LAMPS).map((at, i) => m(at, `lamp:${i}`)), m(BRIEF.surprise, "surprise"), m(BRIEF.safety, "safety"), ...(calm ? [] : [m(BRIEF.safety + 0.68, "trip"), m(BRIEF.safety + 1.3, "lands")]), m(BRIEF.end - 1.1, "ready")];
    case "dash":
      return [m(0, "bang")];
    case "think":
      return view.round === SWAP ? [m(UNVEIL.pull, "pull"), m(UNVEIL.wall, "wall"), m(UNVEIL.arrows, "arrows")] : [];
    case "raise": {
      const t = view.givers ? RAISE_SWAP : RAISE;
      return [m(t.three, "three"), m(t.two, "two"), m(t.one, "one"), m(t.up, "up"), m(t.up + 0.9, "peek"), ...(view.givers ? [m(RAISE_SWAP.hand, "hand")] : [])];
    }
    case "reveal":
      return [m(REVEAL.drum, "drum"), m(REVEAL.title, "title"), m(REVEAL.how, "how"), m(REVEAL.keep, "keep"), ...drops(view).map((d, i) => m(d.at, `drop:${i}`))];
    case "do":
      return view.calls.map((c, i) => m(c.at, `call:${i}`));
    case "result": {
      const o = view.outcome;
      if (!o) return [];
      const t = resultTimes(o);
      return [
        ...t.votes.map((at, i) => m(at, `vote:${i}`)),
        m(t.verdict, "verdict"),
        // The crowd takes its time to look at the one it was for.
        ...(o.flop ? [m(t.verdict + 0.45, "turn"), m(t.verdict + 1.65, "sink")] : []),
        // The winner comes to the middle: at once, or after a push, or once everybody has stared enough.
        ...(o.kind === "win" ? [m(o.flop ? t.points! - 0.45 : o.behind ? t.verdict + 0.4 : t.verdict, "center")] : []),
        ...(t.points !== null ? [m(t.points, "points"), ...(view.givers && o.kind === "win" ? [m(t.points + 0.35, "return"), m(t.points + 0.95, "ouch")] : [])] : []),
      ].sort((a, b) => a.at - b.at);
    }
    case "plaque":
      return [m(PLAQUE.hang, "hang"), m(PLAQUE.hang + 0.32, "on"), m(PLAQUE.straighten, "straighten"), m(PLAQUE.name, "name"), m(PLAQUE.note, "note"), m(PLAQUE.crooked, "crooked")];
    default:
      return [];
  }
}
