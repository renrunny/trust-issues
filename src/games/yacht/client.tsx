"use client";

/** Yacht on the TV, on the phones beside it (phone.tsx), and on phones alone (pocket.tsx). */

import type { ReactNode } from "react";
import { some } from "@/games/_shared/play";
import { Fact, Stage } from "@/games/_shared/Tv";
import { defineClient, type TableView } from "@/hub/contract";
import { bannerFor, Briefly, useBeat, WinnerMoment, YACHT_SECONDS, YachtMoment } from "./calls";
import { COUNTED_AT, ScoreCard, TOLD_AT } from "./card";
import { YachtPhone } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import "./yacht.css";

/** Who is in front and by how much, so far. Nothing while there are no points, and for one player. */
function InFront({ view, table, counted }: { view: View; table: TableView; counted: boolean }) {
  const totals = view.shown && !counted ? view.shown.map((s) => ({ id: s.id, total: s.totalBefore })) : view.seats;
  const [first, second] = [...totals].sort((a, b) => b.total - a.total);
  if (!second || !first.total) return null;
  const lead = first.total - second.total;
  return (
    <span key={lead ? first.id : ""} className="yt-front">
      <Fact label={lead ? `In front by ${lead}` : "In front"}>{lead ? table.who(first.id).name : "It's level"}</Fact>
    </span>
  );
}

/** What the strip says where the newest line of the news would only repeat the rest of the screen. */
function headlineFor(view: View, table: TableView): ReactNode {
  if (view.phase === "roll") {
    // The round is on the left already, so this is the place to say how it goes.
    const opening = view.rolling.length === view.seats.length && view.round < view.rounds;
    return opening && <Opening round={view.round} />;
  }
  if (view.phase === "show") return !view.shown!.some((s) => s.yacht) && bannerFor(view.shown!, table);
  // The hub's own bar gives the winner's points.
  const [first, second] = [...view.seats].sort((a, b) => b.total - a.total);
  if (!second || first.total === second.total) return null;
  return (
    <>
      <b className="text-paper font-extrabold">{table.who(first.id).name}</b> wins by {some(first.total - second.total, "point")}.
    </>
  );
}

const OPENINGS = ["Everybody rolls at once. Your dice are on your phone.", "Three rolls each, then everybody fills one box.", "Everybody rolls!"];

function Opening({ round }: { round: number }) {
  return (
    <span key={round} className="yt-opening">
      {OPENINGS[Math.min(round, OPENINGS.length) - 1]}
    </span>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const showing = view.phase === "show" ? view.shown! : [];
    const yachts = showing.filter((s) => s.yacht);
    const late = showing.filter((s) => s.late);
    const winners = table.over && view.seats.length > 1 ? view.seats.filter((s) => s.place === 1) : [];
    // First the dice land, then the boxes and the words, then the totals and the crown.
    const wait = yachts.length ? YACHT_SECONDS - 0.6 : 0;
    const hold = showing.length && !table.calm;
    const told = useBeat(`${view.round}:told`, hold ? wait + TOLD_AT : 0);
    const counted = useBeat(`${view.round}:counted`, hold ? wait + COUNTED_AT : 0);
    return (
      <div className="yt-tv" data-show={showing.length ? "" : undefined}>
        <Stage
          table={table}
          news={view.news}
          headline={headlineFor(view, table) || undefined}
          left={
            <>
              <Fact label="Round">
                {view.round} of {view.rounds}
              </Fact>
              {late.length > 0 && <Fact label="Time ran out for">{late.length > 1 ? `${late.length} players` : table.who(late[0].id).name}</Fact>}
            </>
          }
          right={!table.over && <InFront view={view} table={table} counted={counted} />}
        >
          <ScoreCard view={view} table={table} wait={wait} told={told} counted={counted} />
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
  Pocket,
});
