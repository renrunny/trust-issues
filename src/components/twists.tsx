/** A round's own rule, as a label: on the title card, and next to the game's name while the round is on. */

import { TWISTS } from "@/game/twists";
import type { TwistId } from "@/game/types";
import { cx } from "./ui";

export function TwistTag({ id, className }: { id: TwistId; className?: string }) {
  return <span className={cx("pill twist-tag", className)}>{TWISTS[id].name}</span>;
}
