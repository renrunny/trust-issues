"use client";

/** Hearts on the TV and on the phones. */

import type { ReactNode } from "react";
import { Line } from "@/games/_shared/news";
import { seatSpot, TrickPile } from "@/games/_shared/Table";
import { Fact, RoundTable, Stage } from "@/games/_shared/Tv";
import { defineClient, type SeatView, type TableView } from "@/hub/contract";
import { HeartSign } from "./art";
import { Between } from "./Between";
import { MoonShot, QueenLands } from "./Moments";
import { Passing } from "./Passing";
import { LookPhone, PassPhone, PlayPhone, ScorePhone } from "./PhoneParts";
import { Caught, Total } from "./Plate";
import type { Move, SeatInfo, View } from "./rules";
import { Final, HandScores } from "./Scores";
import { points, queenDown, useBeat } from "./words";
import "./hearts.css";

/** How long the four cards lie there before the queen gets her moment, and how long the moon is up. */
const QUEEN_BEAT = 1000;
const MOON_BEAT = 4600;

/** Instead of the newest line, when there is something better to say. */
function headline(view: View, table: TableView): ReactNode {
  if (view.phase === "forced" && !view.trick.length) return <Line text={view.status} table={table} />;
  if (view.phase !== "pass" && view.phase !== "passed") return undefined;
  // Which way the cards go is in the middle of the table already.
  if (view.hand > 1 && view.hand === view.hands) return "This is the last hand. Fewest points wins.";
  if (view.phase === "pass") return view.direction === "across" ? view.status : undefined;
  return view.direction === "keep" ? "What you have is what you play." : "Have a look at what you got.";
}

function plate(seat: SeatView, p: SeatInfo, view: View, below: boolean) {
  const passing = view.phase === "pass";
  // Until the first card is played everybody holds the same number, and the table is busy enough.
  const dealt = passing || view.phase === "passed";
  const takes = view.phase === "trick" && view.winning === seat.id && view.worth > 0;
  const mood = takes ? ("shock" as const) : view.chasing === seat.id ? ("sly" as const) : view.queenWith === seat.id ? ("sad" as const) : undefined;
  return {
    sub: passing ? p.ready ? <span className="text-mint">Ready</span> : "Choosing" : <Total p={p} view={view} />,
    cards: dealt ? undefined : p.cards,
    badge: p.caught.length > 0 && <Caught p={p} view={view} below={below} />,
    mood: seat.waiting ? undefined : mood,
  };
}

function Sheet({ view, table, moon }: { view: View; table: TableView; moon: boolean }) {
  if (view.phase === "over") return <Final view={view} table={table} />;
  return moon ? <MoonShot who={view.summary!.moon!} table={table} /> : <HandScores view={view} table={table} />;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const queen = view.phase === "trick" && queenDown(view);
    const shot = view.phase === "score" && !!view.summary?.moon;
    const past = useBeat(table.step, queen ? QUEEN_BEAT : shot ? MOON_BEAT : 0);
    const order = view.seats.map((s) => s.id);
    return (
      <div className="hrt">
        <Stage
          table={table}
          news={view.news}
          headline={headline(view, table)}
          sheet={view.summary && <Sheet view={view} table={table} moon={shot && !past} />}
          left={
            <>
              <Fact label="Hand">{view.hands === 1 ? "Just one" : view.hands ? `${view.hand} of ${view.hands}` : view.hand}</Fact>
              {view.limit !== null && <Fact label="Ends at">{points(view.limit)}</Fact>}
            </>
          }
          right={
            <Fact label="Hearts">
              <span className="inline-flex items-center gap-2">
                <HeartSign locked={!view.broken} className="text-[1.9rem]" /> {view.broken ? "Open" : "Locked"}
              </span>
            </Fact>
          }
        >
          <RoundTable table={table} about={(seat) => plate(seat, view.seats[seat.index], view, seatSpot(seat.index, order.length).y < 30)}>
            {view.trick.length ? (
              <TrickPile plays={view.trick} order={order} winner={view.phase === "trick" ? view.winning : null} sweep={view.phase === "trick"} size={order.length > 4 ? undefined : "7rem"} />
            ) : view.phase === "pass" || view.phase === "passed" ? (
              <Passing view={view} table={table} />
            ) : (
              <Between view={view} table={table} />
            )}
          </RoundTable>
          {queen && past && <QueenLands view={view} table={table} />}
        </Stage>
      </div>
    );
  },

  Phone(props) {
    if (props.view.summary) return <ScorePhone {...props} />;
    if (props.view.phase === "pass") return <PassPhone {...props} />;
    if (props.view.phase === "passed") return <LookPhone {...props} />;
    return <PlayPhone {...props} />;
  },
});
