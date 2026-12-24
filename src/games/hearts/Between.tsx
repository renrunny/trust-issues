/** The empty table between two tricks: who leads, and what is still out there to be caught. */

import { CardFace, SuitSign } from "@/components/cards/CardFace";
import { Line } from "@/games/_shared/news";
import type { TableView } from "@/hub/contract";
import type { View } from "./rules";
import { JACK, QUEEN, stillToCome } from "./words";

const HEARTS = Array.from({ length: 13 }, (_, i) => i);

export function Between({ view, table }: { view: View; table: TableView }) {
  return (
    <div className="hrt-between" key={view.trickNo}>
      {!view.queenWith && <CardFace card={QUEEN} className="-rotate-6 text-[7rem]" />}
      {view.jack && !view.jackWith && <CardFace card={JACK} className="rotate-3 text-[7rem]" />}
      <div>
        <p className="font-display text-[2.4rem] leading-none font-extrabold">{view.turn && <Line text={`{${view.turn}} leads`} table={table} />}</p>
        <p className="hrt-pips" aria-hidden>
          {HEARTS.map((i) => (
            <SuitSign key={i} suit="H" fill={i < view.heartsLeft ? "var(--color-coral)" : "#ffffff26"} />
          ))}
        </p>
        <p className="text-mute text-[1.5rem] font-bold">{stillToCome(view)}</p>
      </div>
    </div>
  );
}
