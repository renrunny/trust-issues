/** The empty table between two tricks: who leads, and what is still out there to be caught. */

import { CardFace } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import type { TableView } from "@/hub/contract";
import { Pips } from "./art";
import type { View } from "./rules";
import { JACK, QUEEN, stillToCome } from "./words";

export function Between({ view, table }: { view: View; table: TableView }) {
  return (
    <div className="hrt-between" key={view.trickNo}>
      {!view.queenWith && <CardFace card={QUEEN} className="-rotate-6 text-[7rem]" />}
      {view.jack && !view.jackWith && <CardFace card={JACK} className="rotate-3 text-[7rem]" />}
      <div>
        <p className="font-display text-[2.4rem] leading-none font-extrabold">{view.turn && <Line text={`{${view.turn}} leads`} table={table} />}</p>
        <Pips left={view.heartsLeft} />
        <p className="text-mute text-[1.5rem] font-bold">{stillToCome(view)}</p>
      </div>
    </div>
  );
}
