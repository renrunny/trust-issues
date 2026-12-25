"use client";

/** Yacht on the TV and on the phones. */

import { Fact, Stage } from "@/games/_shared/Tv";
import { defineClient, type TableView } from "@/hub/contract";
import { bannerFor, Briefly, WinnerMoment, YACHT_SECONDS, YachtMoment } from "./calls";
import { ScoreCard } from "./card";
import { YachtPhone } from "./phone";
import type { Move, View } from "./rules";
import "./yacht.css";

/** Who is in front and by how much. Nothing while there are no points, and for one player. */
function InFront({ view, table }: { view: View; table: TableView }) {
  const [first, second] = [...view.seats].sort((a, b) => b.total - a.total);
  if (!second || !first.total) return null;
  const lead = first.total - second.total;
  return <Fact label={lead ? `In front by ${lead}` : "In front"}>{lead ? table.who(first.id).name : "It's level"}</Fact>;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const showing = view.phase === "show" ? view.shown : null;
    const yachts = showing?.filter((s) => s.yacht) ?? [];
    const winners = table.over && view.seats.length > 1 ? view.seats.filter((s) => s.place === 1) : [];
    return (
      <div className="yt-tv" data-show={showing ? "" : undefined}>
        <Stage
          table={table}
          news={view.news}
          headline={showing && !yachts.length ? bannerFor(showing, table) : undefined}
          left={
            <Fact label="Round">
              {view.round} of {view.rounds}
            </Fact>
          }
          right={!table.over && <InFront view={view} table={table} />}
        >
          <ScoreCard view={view} table={table} wait={yachts.length ? YACHT_SECONDS - 0.6 : 0} />
          {yachts.length > 0 && (
            <Briefly key={view.round} seconds={YACHT_SECONDS}>
              <YachtMoment yachts={yachts} table={table} />
            </Briefly>
          )}
          {winners.length > 0 && (
            <Briefly key="over" seconds={5}>
              <WinnerMoment winners={winners.map((s) => s.id)} score={winners[0].total} table={table} />
            </Briefly>
          )}
        </Stage>
      </div>
    );
  },

  Phone: YachtPhone,
});
