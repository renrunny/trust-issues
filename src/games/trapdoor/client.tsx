"use client";

/** Trapdoor on the TV and on the phones. */

import { Fact, ScoreSheet, Stage } from "@/games/_shared/Tv";
import { Line } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { defineClient, type TableView } from "@/hub/contract";
import { Lineup } from "./lineup";
import type { Move, View } from "./rules";
import { Walk } from "./walk";
import { useBeat } from "./words";

/** The last picture: who won, and what nobody noticed at the time. */
function Final({ view, table }: { view: View; table: TableView }) {
  return (
    <ScoreSheet
      table={table}
      title={table.results?.headline ?? "That was the last round"}
      columns={["Was right", "Fell through", "Got away with"]}
      rows={table.seats.map(({ id }) => {
        const { score, tally } = view.seats[id];
        const lies = tally.gotAway ?? 0;
        return { who: id, cells: [tally.right, tally.falls, lies === 1 ? "one lie" : `${lies || "no"} lies`], total: score };
      })}
    />
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const { call, walk } = view;
    // The cards turn over first. Until then nothing on the screen says how it went.
    const told = useBeat(table.step, call && !table.calm ? 1000 + call.cards.length * 350 : 0);
    const accusation = view.news.at(-2);
    return (
      <Stage
        table={table}
        news={view.news}
        headline={view.phase === "reveal" && !told && accusation ? <Line text={accusation.text} table={table} /> : undefined}
        sheet={view.phase === "over" ? <Final view={view} table={table} /> : walk && <Walk view={view} table={table} />}
        left={
          <Fact label="Round">
            {view.round} of {view.rounds}
          </Fact>
        }
        right={
          view.claimed > 0 && (
            <Fact label={`${cap(view.ranks)} so far`}>
              <span className={view.claimed > view.possible ? "text-coral" : undefined}>
                {view.claimed} of {view.possible}
              </span>
            </Fact>
          )
        }
      >
        <Lineup view={view} table={table} told={told} />
      </Stage>
    );
  },

  Phone: () => null,
});
