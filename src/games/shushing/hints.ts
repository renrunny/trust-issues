/** What a phone says above its button: one thing at a time, the first that is true. Pure. */

import type { PlayerId } from "@/hub/contract";
import { hurryAt } from "./engine";
import type { View } from "./rules";

/** Nobody minds waiting this long for somebody to find their courage. */
const PATIENCE = 5;

export type Where =
  /** Not yet, or not any more. */
  | "locked"
  | "closed"
  | "free"
  /** The thumb is down. */
  | "held"
  /** Only a tap. The phone on the table is still looking for the line that goes with it. */
  | "tapped"
  | "said";

/** Where I am with my line. `t` is stretch time, `held` and `tapped` are what my thumb knows before the rules do. */
export function whereAmI(view: View, me: PlayerId, t: number, held: boolean, just: "tapped" | "said" | null): Where {
  const { line } = view;
  const mine = view.bubbles.find((b) => b.id === me);
  if (held) return "held";
  if (just) return just;
  if (mine && !mine.on) return mine.tap ? "tapped" : "said";
  if (view.phase !== "stretch" || !line) return "locked";
  if (t >= view.lastCall) return "closed";
  return t < line.opens ? "locked" : "free";
}

export function hintFor(view: View, me: PlayerId, t: number, where: Where): string {
  const { line } = view;
  if (!line) return "";
  if (view.phase === "read") return view.gaveUp === me ? "Buttons it is. Read it. Not out loud." : "Read it. Not out loud.";
  if (where === "held") return "";
  if (where === "said") return view.early ? "All said. Now just be quiet." : "Said. Now not a sound.";
  if (where === "closed") {
    if (view.again[me] === "together") return "Somebody was talking already. Too late to say it again.";
    if (view.again[me] === "unheard") return "Too quiet to count. Too late to say it again.";
    return "The library is closed.";
  }
  if (where === "tapped") return "Just a tap. If you haven't said it yet, say it now.";
  if (view.again[me] === "unheard") return "Too quiet to count. A whisper can't wake her. Once more, out loud.";
  if (view.again[me] === "together") return "Somebody was talking already. Say it again.";
  if (line.missed) return "Said it without the button? Tap.";
  const loose = view.night === 1;
  const first = view.speakers[0] === me;
  if (t < line.opens) return loose || first ? "Let it get quiet first." : line.cue ? "Wait for your question." : "Not yet. Let them finish.";
  if (t >= hurryAt(line.text, view.lastCall)) return "Closing time.";
  if (line.late) return "They went on without you. Say it anyway, or nobody gets the bonus.";
  if (line.waited && t >= line.opens + PATIENCE) return "Everybody is waiting for you.";
  if (line.turn) return line.cue ? "They asked. Go on." : "Your turn.";
  if (loose) return view.bubbles.length ? "The nearer she is to waking, the more it pays." : "First to speak gets 1 more.";
  return first ? "Whenever you're ready." : "Don't wait any longer. Say it.";
}
