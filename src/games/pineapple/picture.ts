/** What each of the four pictures is given: the room, the last two, the minutes and the certificate. */

import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import type { Move, View } from "./rules";

export interface Picture {
  /** The height of the stage, in its units. */
  h: number;
  view: View;
  table: TableView;
  me: SeatView;
  name: (id: PlayerId) => string;
  send: PocketProps<View, Move>["send"];
  /** The next picture is there already, and this one goes. */
  leaving: boolean;
}
