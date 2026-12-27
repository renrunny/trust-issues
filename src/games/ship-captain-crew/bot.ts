/**
 * The computer player. As long as somebody is missing there is nothing to
 * decide. With a full crew it knows how likely each cargo is to be the best
 * against so many others, and rolls again only if that makes it likelier. It
 * can't see what the others have, and nobody else can.
 */

import type { PlayerId, TableInfo } from "@/hub/contract";
import { FULL_CARGO } from "./dice";
import { bestKeep, potChance, type Keep } from "./odds";
import type { Move, View } from "./rules";

export function chooseMove(view: View, me: PlayerId, _rng: unknown, table: Pick<TableInfo, "seats">): Move | null {
  const { mine } = view;
  if (!mine || mine.nextRoll === null) return null;
  const { choices } = mine;
  if (!choices) return { type: "roll", roll: mine.nextRoll, keep: [] };
  const computer = table.seats.find((seat) => seat.id === me)?.bot ?? false;
  const keep = decide(view, computer ? whimOf(me) : 0);
  if (keep === "both") return { type: "stop", roll: mine.nextRoll - 1 };
  return { type: "roll", roll: mine.nextRoll, keep: choices.find((c) => c.what === keep)!.keep };
}

/** Which cargo dice to keep. `whim`: how much more, or less, the cargo in hand is worth to it than it should be. */
export function decide(view: View, whim = 0): Keep {
  const mine = view.mine!;
  const [high] = mine.choices!;
  const others = Object.values(view.players).filter((p) => p.playing).length - 1;
  // Worked out once for every cargo there is, because the same few come up again and again.
  const worth = Array.from({ length: FULL_CARGO + 1 }, (_, cargo) => (others ? potChance(cargo, others) : cargo));
  const { keep, value } = bestKeep(high.faces[0], high.again[0], mine.rollsLeft, (cargo) => worth[cargo]);
  if (keep === "both" || !others) return keep;
  return value > worth[mine.cargo!] + whim ? keep : "both";
}

/** One computer is easily contented, the next one isn't. It hangs on the seat, so that it is the same all night. */
const whimOf = (me: PlayerId): number => [0, 0.04, 0.02][me.charCodeAt(me.length - 1) % 3];
