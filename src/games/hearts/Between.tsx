/** The empty table between two tricks: who leads, and what is still out there to be caught. */

import { CardFace } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import type { TableView } from "@/hub/contract";
import { Pips } from "./art";
import type { View } from "./rules";
import { JACK, QUEEN, stillToCome } from "./words";

export function Between({ view, table }: { view: View; table: TableView }) {
  const queen = !view.queenWith;
  const jack = view.jack && !view.jackWith;
  return (
    <div className="hrt-between" key={view.trickNo}>
      {(queen || jack) && (
        <span className="hrt-out">
          {jack && <CardFace card={JACK} className="-rotate-12" />}
          {queen && <CardFace card={QUEEN} className={jack ? "rotate-3" : "-rotate-6"} />}
        </span>
      )}
      <div className="max-w-[17rem]">
        <p className="font-display text-[2.4rem] leading-none font-extrabold text-balance">{view.turn && <Line text={`{${view.turn}} leads`} table={table} />}</p>
        <Pips left={view.heartsLeft} />
        <p className="text-mute text-[1.5rem] leading-snug font-bold text-balance">{stillToCome(view)}</p>
      </div>
    </div>
  );
}
