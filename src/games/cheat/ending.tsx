"use client";

/** The scores after a hand: who won it, what their last cards really were, and who has been lying all along. */

import { rankOf } from "@/cards/cards";
import { Line } from "@/games/_shared/news";
import { ScoreSheet } from "@/games/_shared/Tv";
import type { TableView } from "@/hub/contract";
import { CardFace, Character, sentences } from "@/hub/kit";
import type { View } from "./rules";
import { spoken } from "./words";

export function Ending({ view, table }: { view: View; table: TableView }) {
  const s = view.summary!;
  const match = view.hands > 1;
  const [won, truth] = sentences(s.line);
  // At the end of a match it is no longer about who won the last hand.
  const overall = match ? table.results?.places.filter((p) => p.place === 1).map((p) => p.id) : undefined;
  const winners = overall ?? s.winners;
  const last = overall ? null : s.last;
  return (
    <div className="cht-ending" data-match={match ? "" : undefined}>
      <div className="cht-winner">
        {/* A crowd of winners has to make do with the first line of the sheet. */}
        {winners.length < 3 && (
          <span className="flex justify-center" data-two={winners.length === 2 ? "" : undefined}>
            {winners.map((id) => (
              <Character key={id} index={table.who(id).avatar} mood="win" crowned />
            ))}
          </span>
        )}
        {last && (
          <>
            <p className="cht-quote">{spoken(last.claim)}</p>
            <span className="cht-last" style={{ fontSize: `${Math.min(4.6, 15 / last.cards.length)}rem` }}>
              {last.cards.map((c) => (
                <CardFace key={c} card={c} ring={rankOf(c) === view.rank ? "var(--color-mint)" : "var(--color-coral)"} />
              ))}
            </span>
            <p>{truth ? <Line text={truth} table={table} /> : "And it was the truth."}</p>
          </>
        )}
      </div>
      <ScoreSheet
        table={table}
        title={table.results?.headline ?? <Line text={s.last ? won : truth} table={table} />}
        sub={match ? `Hand ${view.hand} of ${view.hands}. A point for every player you beat.` : undefined}
        columns={["Lies caught", "Right calls"]}
        rows={s.rows.map((r) => ({
          who: r.id,
          cells: [r.lies ? `${r.caught} of ${r.lies}` : "told none", r.calls ? `${r.right} of ${r.calls}` : "none"],
          change: match ? r.gained : undefined,
          total: match ? r.points : r.cards,
          mark: winners.includes(r.id) ? "good" : undefined,
        }))}
        best={match ? "high" : "low"}
        totalLabel={match ? "Points" : "Cards left"}
        foot={s.liar ? <Line text={s.liar} table={table} /> : s.rows.some((r) => r.lies) ? "Every single lie was caught." : "And nobody told a single lie."}
      />
    </div>
  );
}
