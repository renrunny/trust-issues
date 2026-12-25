"use client";

/** After a hand: who won it, what their last cards really were, and who has been lying all along. */

import { Line } from "@/games/_shared/news";
import { some } from "@/games/_shared/play";
import { ScoreSheet } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { CardFace, Character, Confetti } from "@/hub/kit";
import type { View } from "./rules";
import { spoken } from "./words";

export function Ending({ view, table }: { view: View; table: TableView }) {
  const s = view.summary!;
  const match = view.hands > 1;
  // "Ana has no cards left and wins the hand." The rest of the line goes with the cards.
  const [won, ...truth] = s.line.split(/(?<=\.) (?=[A-Z])/);
  return (
    <div className="cht-ending" data-crowd={s.rows.length > 5 ? "" : undefined}>
      {!table.calm && !table.over && <Confetti />}
      <div className="cht-winner">
        <span className="flex justify-center">
          {s.winners.slice(0, 2).map((id) => (
            <Character key={id} index={table.who(id).avatar} mood="win" crowned />
          ))}
        </span>
        {s.last && (
          <>
            <p className="cht-quote">{spoken(s.last.claim)}</p>
            <span className="cht-last" style={{ fontSize: s.last.cards.length > 4 ? "3.4rem" : undefined }}>
              {s.last.cards.map((c) => (
                <CardFace key={c} card={c} ring={s.last!.honest ? "var(--color-mint)" : "var(--color-coral)"} />
              ))}
            </span>
            <p>{truth.length ? <Line text={truth.join(" ")} table={table} /> : "And it was the truth."}</p>
          </>
        )}
      </div>
      <ScoreSheet
        table={table}
        title={table.results?.headline ?? <Line text={s.last ? won : s.line} table={table} />}
        sub={match ? `Hand ${view.hand} of ${view.hands}. A point for every player you beat.` : undefined}
        columns={["Lies told", "Caught", "Right calls", ...(match ? ["Cards left"] : [])]}
        rows={s.rows.map((r) => ({
          who: r.id,
          cells: [r.lies || "none", r.caught || "never", r.calls ? `${r.right} of ${r.calls}` : "–", ...(match ? [r.cards] : [])],
          change: match ? r.gained : undefined,
          total: match ? r.points : r.cards,
          mark: r.place === 1 ? "good" : undefined,
        }))}
        best={match ? "high" : "low"}
        totalLabel={match ? "Points" : "Cards left"}
        foot={s.liar ? <Line text={s.liar} table={table} /> : `Not a single lie. ${some(s.rows.length, "saint")} at one table.`}
      />
    </div>
  );
}
