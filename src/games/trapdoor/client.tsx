"use client";

/** Trapdoor on the TV, on the phones, and on phones alone. */

import { Fact, ScoreSheet, Stage } from "@/games/_shared/Tv";
import { Line } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { defineClient, type PlayerId, type TableView } from "@/hub/contract";
import { Character, listNames } from "@/hub/kit";
import { Lineup } from "./lineup";
import { PhoneGame } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Walk } from "./walk";
import { times, turning, useBeat } from "./words";

/** Before the first card. The sign on the stage already names the rank, so this says what to do with it. */
function opening(view: View): string {
  if (view.phase === "deal" && view.round > 1) return `${view.round === view.rounds ? "Last round! " : ""}New cards for everybody.`;
  return `One to three cards, face down. Real ${view.ranks} or not.`;
}

/** The last picture: who won, and what nobody noticed at the time. */
function Final({ view, table }: { view: View; table: TableView }) {
  const lies = (id: PlayerId) => view.seats[id].tally.gotAway ?? 0;
  const most = Math.max(...table.seats.map((s) => lies(s.id)));
  const liars = table.seats.filter((s) => lies(s.id) === most).map((s) => s.name);
  // One winner stands beside the sheet, two on either side of it. A crowd has to make do with the first line.
  const winners = table.results?.places.filter((p) => p.place === 1) ?? [];
  const [left, right] = winners.length < 3 ? winners.map((w) => <Character key={w.id} index={table.who(w.id).avatar} mood="win" crowned />) : [];
  return (
    <div className="trap-final" data-two={right ? "" : undefined}>
      {left}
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
      {right}
    </div>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const { call, walk } = view;
    // The cards turn over first. Until then nothing on the screen says how it went.
    const told = useBeat(table.step, call ? turning(call.cards.length) : 0);
    const accusation = view.news.at(-2);
    const headline = call ? !told && accusation && <Line text={accusation.text} table={table} /> : !view.top && opening(view);
    return (
      <Stage
        table={table}
        news={view.news}
        headline={headline || undefined}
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
  Pocket,
});
