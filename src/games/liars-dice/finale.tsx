/** The end: the last one with dice takes a bow, and beside them everybody they saw off, best first. */

import type { CSSProperties } from "react";
import type { TvProps } from "@/hub/contract";
import { Character, Confetti } from "@/hub/kit";
import { DiceLeft } from "./art";
import type { View } from "./rules";

const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

export function Finale({ view, table }: TvProps<View>) {
  const [first, ...rest] = [...table.results!.places].sort((a, b) => a.place - b.place);
  const winner = table.who(first.id);
  const rows = rest.length > 4 ? 2 : 1;
  return (
    <div className="ld-finale">
      {!table.calm && <Confetti />}
      {/* The hub's bar underneath has the headline, so this says it from the table's side. */}
      <h2 className="font-display">{winner.name} is the last one with dice!</h2>
      <div className="ld-bow">
        <figure className="ld-winner">
          <Character index={winner.avatar} mood="win" crowned />
          <figcaption>
            <b>{winner.name}</b>
            <DiceLeft left={view.seats.find((s) => s.id === first.id)!.dice} of={view.diceEach} />
          </figcaption>
        </figure>
        <div className="ld-seen-off" data-rows={rows} data-few={rest.length < 4 ? "" : undefined} style={{ "--columns": Math.ceil(rest.length / rows) } as CSSProperties}>
          {rest.map((p, i) => {
            const who = table.who(p.id);
            return (
              <figure key={p.id} style={{ "--i": i } as CSSProperties}>
                <span className="ld-spirit">
                  <Character index={who.avatar} mood={i ? "sad" : "deadpan"} />
                </span>
                <figcaption>
                  <small>{ORDINALS[p.place]}</small>
                  <b>{who.name}</b>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    </div>
  );
}
