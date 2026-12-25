/** The trapdoor on the TV: one light, six boards or fewer, and a held breath. */

import type { CSSProperties } from "react";
import type { TableView } from "@/hub/contract";
import { CardBack, Character } from "@/hub/kit";
import { Curtain, Faller, lastBoard, Trapdoor } from "./art";
import type { View } from "./rules";
import { change } from "./words";

/** Where the boards complain, and when. */
const CREAKS = [
  { "--x": "13rem", "--y": "2.4rem", "--turn": "-8deg", "--when": "0.95s" },
  { "--x": "-0.6rem", "--y": "-6.4rem", "--turn": "6deg", "--when": "1.6s" },
];

/** What is left of their hand comes to rest on the stage: how far from the hole and at what angle. */
const LOOSE = [
  { "--x": "-14.9rem", "--y": "1.1rem", "--turn": "-24deg", "--i": 0 },
  { "--x": "15.6rem", "--y": "0.4rem", "--turn": "38deg", "--i": 1 },
  { "--x": "19.4rem", "--y": "2rem", "--turn": "-12deg", "--i": 2 },
];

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
      <div className="trap-shaft" aria-hidden>
        <span className="trap-eyes" />
      </div>
      <div className="trap-beam" aria-hidden />
      <Trapdoor left={odds} going={outcome === "held"} open={outcome === "fell"} className="trap-doors" />
      <div className="trap-hero" style={{ "--step": lastBoard(outcome === "held" ? left : odds) } as CSSProperties}>
        {outcome === "fell" ? <Faller index={avatar} /> : <Character index={avatar} mood={outcome ? "happy" : "shock"} />}
        {outcome === "held" && <span className="trap-says">Phew!</span>}
      </div>
      {!outcome &&
        CREAKS.map((style, i) => (
          <span key={i} className="trap-creak" style={style as CSSProperties} aria-hidden>
            {i ? "creeeak" : "creak"}
          </span>
        ))}
      {outcome === "fell" && (
        <>
          <span className="trap-dust" aria-hidden />
          {LOOSE.map((style, i) => (
            <CardBack key={i} className="trap-loose" style={style as CSSProperties} />
          ))}
          {!table.calm && <span className="trap-says trap-below">I&apos;m okay!</span>}
        </>
      )}
      <Words key={outcome} name={name} odds={odds} outcome={outcome} points={points} left={left} last={view.round >= view.rounds} stakes={view.stakes} />
    </div>
  );
}

function Words({ name, odds, outcome, points, left, last, stakes }: { name: string; odds: number; outcome: "held" | "fell" | null; points: number | null; left: number; last: boolean; stakes: View["stakes"] }) {
  if (!outcome) {
    return (
      <div className="trap-words" data-risk={odds < 3 ? "" : undefined} role="status">
        <p>{name} steps on the trapdoor</p>
        <strong>
          1 <small>in</small> {odds}
        </strong>
        <p>{odds === 1 ? "Only the rotten board is left" : "chance of falling"}</p>
        <p className="trap-stakes">
          {odds > 1 && (
            <span>
              <b className="text-mint">{change(stakes.holds)}</b> if it holds
            </span>
          )}
          <span>
            <b className="text-coral">{change(stakes.falls)}</b> {odds > 1 ? "if it breaks" : "coming up"}
          </span>
        </p>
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
