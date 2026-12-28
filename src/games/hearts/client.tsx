"use client";

/** Hearts on the TV and on the phones. */

import type { ReactNode } from "react";
import { Line } from "@/games/_shared/news";
import { seatSpot } from "@/games/_shared/Table";
import { Fact, RoundTable, Stage } from "@/games/_shared/Tv";
import { defineClient, type SeatView, type TableView } from "@/hub/contract";
import { HeartSign } from "./art";
import { Between, Trick } from "./Between";
import { MoonShot, QueenLands } from "./Moments";
import { Passing } from "./Passing";
import { Pocket } from "./pocket";
import { LookPhone, PassPhone, PlayPhone, ScorePhone } from "./PhoneParts";
import { Caught, Total } from "./Plate";
import type { Move, SeatInfo, View } from "./rules";
import { Final, HandScores } from "./Scores";
import { aheadLine, opening, points, queenDown, useBeat } from "./words";
import "./hearts.css";

/** How long the four cards lie there before the queen gets her moment, and how long the moon is up. */
const QUEEN_BEAT = 1000;
const MOON_BEAT = 4600;

/** Instead of the newest line, when there is something better to say. */
function headline(view: View, table: TableView): ReactNode {
  if (view.phase === "pass" || view.phase === "passed") return beforePlay(view, table);
  if (view.trickNo > 1) return view.phase === "forced" && !view.trick.length ? <Line text={view.status} table={table} /> : undefined;
  // The first card plays itself, so whose it is gets said once, for as long as it lies there alone.
  const first = view.trick[0]?.seat ?? view.turn;
  return first && view.trick.length < 2 ? <Line text={`{${first}} has ${opening(view)} and starts.`} table={table} /> : undefined;
}

/** Which way the cards go is in the middle of the table, and who is ready is on the plates, so there is room for the rest. */
function beforePlay(view: View, table: TableView): string {
  if (view.phase === "pass" && view.direction === "across") return "Pass three straight across the table.";
  if (view.hand > 1 && view.hand === view.hands) return "This is the last hand. Fewest points wins.";
  if (view.phase === "passed") return view.direction === "keep" ? "What you have is what you play." : "Have a look at what you got.";
  return view.hand === 1 ? "Every heart costs a point, the queen of spades 13. Fewest points wins." : `${aheadLine(view, table)}.`;
}

function plate(seat: SeatView, p: SeatInfo, view: View) {
  const passing = view.phase === "pass";
  // Until the first card is played everybody holds the same number, and the table is busy enough.
  const dealt = passing || view.phase === "passed";
  const takes = view.phase === "trick" && view.winning === seat.id ? view.worth : 0;
  const mood = takes > 0 ? ("shock" as const) : takes < 0 ? ("win" as const) : view.chasing === seat.id ? ("sly" as const) : view.queenWith === seat.id ? ("sad" as const) : undefined;
  return {
    sub: passing ? p.ready ? <span className="text-mint">Ready</span> : "Choosing" : <Total p={p} view={view} />,
    cards: dealt ? undefined : p.cards,
    badge: p.caught.length > 0 && <Caught p={p} view={view} at={seatSpot(seat.index, view.seats.length)} />,
    mood: seat.waiting ? undefined : mood,
  };
}

function Sheet({ view, table, moon }: { view: View; table: TableView; moon: boolean }) {
  if (view.phase === "over") return <Final view={view} table={table} />;
  return moon ? <MoonShot summary={view.summary!} table={table} /> : <HandScores view={view} table={table} />;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const queen = view.phase === "trick" && queenDown(view);
    const shot = view.phase === "score" && !!view.summary?.moon;
    const past = useBeat(table.step, queen ? QUEEN_BEAT : shot ? MOON_BEAT : 0);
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
          <RoundTable table={table} about={(seat) => plate(seat, view.seats[seat.index], view)}>
            {view.trick.length ? (
              <Trick key={view.trickNo} view={view} table={table} />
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

  Pocket,

  Phone(props) {
    if (props.view.summary) return <ScorePhone {...props} />;
    if (props.view.phase === "pass") return <PassPhone {...props} />;
    if (props.view.phase === "passed") return <LookPhone {...props} />;
    // A new trick starts with nothing picked, whatever became of the last one.
    return <PlayPhone key={`${props.view.hand}:${props.view.trickNo}`} {...props} />;
  },
});
