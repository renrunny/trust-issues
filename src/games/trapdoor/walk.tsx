/** The trapdoor on the TV: one light, six boards or fewer, and a held breath. */

import type { CSSProperties } from "react";
import type { TableView } from "@/hub/contract";
import { Character } from "@/hub/kit";
import { Curtain, Faller, lastBoard, Trapdoor } from "./art";
import type { View } from "./rules";
import { change } from "./words";

export function Walk({ view, table }: { view: View; table: TableView }) {
  const { who, odds, outcome, points } = view.walk!;
  const { name, avatar } = table.who(who);
  const left = view.seats[who].odds;
  return (
    <div className="trap-walk" data-outcome={outcome ?? "wait"} data-calm={table.calm ? "" : undefined}>
      <div className="trap-wall" aria-hidden />
      <Curtain side="left" />
      <Curtain side="right" />
      <div className="trap-floor" aria-hidden />
      <div className="trap-under" aria-hidden />
      <div className="trap-shaft" aria-hidden />
      <div className="trap-beam" aria-hidden />
      <Trapdoor left={odds} going={outcome === "held"} open={outcome === "fell"} className="trap-doors" />
      <div className="trap-hero" style={{ "--step": lastBoard(outcome === "held" ? left : odds) } as CSSProperties}>
        {outcome === "fell" ? <Faller index={avatar} /> : <Character index={avatar} mood={outcome ? "happy" : "shock"} />}
        {outcome === "held" && <span className="trap-says">Phew!</span>}
      </div>
      <Words key={outcome} name={name} odds={odds} outcome={outcome} points={points} left={left} last={view.round >= view.rounds} />
    </div>
  );
}

function Words({ name, odds, outcome, points, left, last }: { name: string; odds: number; outcome: "held" | "fell" | null; points: number | null; left: number; last: boolean }) {
  if (!outcome) {
    return (
      <div className="trap-words" role="status">
        <p>{name} steps on the trapdoor</p>
        <strong>
          1 <small>in</small> {odds}
        </strong>
        <p>{odds === 1 ? "Only the rotten board is left" : "chance of falling"}</p>
      </div>
    );
  }
  const fell = outcome === "fell";
  return (
    <div className="trap-words" data-tone={fell ? "coral" : "mint"} role="status">
      <p>{fell ? `Down goes ${name}!` : "It holds!"}</p>
      <strong>{change(points!)}</strong>
      <p>{last ? (fell ? "And that was the last round" : `${name} is safe`) : fell ? "Six new boards for next time" : left === 1 ? "Only the rotten board is left now" : `Next time it's 1 in ${left}`}</p>
    </div>
  );
}
