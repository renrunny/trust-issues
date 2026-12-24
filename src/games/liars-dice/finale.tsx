/** The end: the last one with dice takes a bow, and everybody they saw off floats round them. */

import type { CSSProperties } from "react";
import type { TvProps } from "@/hub/contract";
import { Character, Confetti } from "@/hub/kit";
import { DiceLeft } from "./art";
import type { View } from "./rules";

const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

export function Finale({ view, table }: TvProps<View>) {
  const places = [...table.results!.places].sort((a, b) => a.place - b.place);
  const [first, ...rest] = places;
  const winner = table.who(first.id);
  return (
    <div className="ld-finale">
      {!table.calm && <Confetti />}
      <h2 className="font-display">{table.results!.headline}</h2>
      <div className="ld-bow" data-crowd={rest.length > 4 ? "" : undefined}>
        <figure className="ld-winner">
          <Character index={winner.avatar} mood="win" crowned />
          <figcaption>
            <b>{winner.name}</b>
            <DiceLeft left={view.seats.find((s) => s.id === first.id)!.dice} of={view.diceEach} />
          </figcaption>
        </figure>
        {rest.map((p, i) => {
          const who = table.who(p.id);
          // Second on the left, third on the right, and so on outwards. A crowd needs a row above.
          const out = Math.floor(i / 2);
          const at = { "--side": i % 2 ? 1 : -1, "--out": out % 2, "--up": Math.floor(out / 2), "--i": i } as CSSProperties;
          return (
            <figure key={p.id} className="ld-seen-off" style={at}>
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
  );
}
