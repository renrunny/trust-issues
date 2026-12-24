"use client";

/** Trapdoor on the TV and on the phones. */

import { Fact, ScoreSheet, Stage } from "@/games/_shared/Tv";
import { Line } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { defineClient, type PlayerId, type TableView } from "@/hub/contract";
import { Character, listNames } from "@/hub/kit";
import { Lineup } from "./lineup";
import { PhoneGame } from "./phone";
import type { Move, View } from "./rules";
import { Walk } from "./walk";
import { times, useBeat } from "./words";

/** The last picture: who won, and what nobody noticed at the time. */
function Final({ view, table }: { view: View; table: TableView }) {
  const lies = (id: PlayerId) => view.seats[id].tally.gotAway ?? 0;
  const most = Math.max(...table.seats.map((s) => lies(s.id)));
  const liars = table.seats.filter((s) => lies(s.id) === most).map((s) => s.name);
  const winners = table.results?.places.filter((p) => p.place === 1) ?? [];
  return (
    <div className="trap-final">
      {winners.length === 1 && <Character index={table.who(winners[0].id).avatar} mood="win" crowned className="text-[10rem]" />}
      <ScoreSheet
        table={table}
        title={table.results?.headline ?? "That was the last round"}
        columns={["Right", "Fell", "Got away with"]}
        rows={table.seats.map(({ id }) => ({
          who: id,
          cells: [times(view.seats[id].tally.right), times(view.seats[id].tally.falls), lies(id) === 1 ? "one lie" : `${lies(id) || "no"} lies`],
          total: view.seats[id].score,
        }))}
        foot={most > 1 && liars.length < 3 ? `${listNames(liars)} told the most lies that nobody caught.` : undefined}
      />
    </div>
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
            <Fact label={`${cap(view.ranks)} claimed`}>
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

  Phone: PhoneGame,
});
