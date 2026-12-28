"use client";

/** Dominoes on the TV and on the phones. */

import { Fact, Moment, Stage } from "@/games/_shared/Tv";
import { defineClient, type TableView } from "@/hub/contract";
import { Board } from "./Board";
import { PhoneInPlay, PhoneAfter } from "./Phone";
import { Pocket } from "./pocket";
import { HandSheet } from "./Sheet";
import type { Move, View } from "./rules";
import { unbroken } from "./tiles";

/** How the hand ended. It waits until the last tile has landed. */
function TheEnd({ view, table }: { view: View; table: TableView }) {
  const { how, who } = view.ended!;
  const name = who && table.who(who).name;
  return (
    <div className="dm-end">
      {how === "stuck" && <Moment table={table} tone="coral" title="Stuck!" sub="Whoever holds the fewest dots wins." />}
      {how === "out" && <Moment table={table} who={who} title="Out!" sub={`${name} has no tiles left and wins the hand.`} />}
      {how === "target" && <Moment table={table} who={who} title={`${view.players[who!].score} points!`} sub={`${name} wins the match.`} confetti />}
    </div>
  );
}

/** "All fives": what the ends add up to now. */
function Sum({ view }: { view: View }) {
  const { left, right } = view.ends!;
  return (
    <Fact label="The ends add up to">
      {left.counts} + {right.counts} = {view.total}
    </Fact>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    return (
      <Stage
        table={table}
        news={unbroken(view.news)}
        sheet={view.summary && <HandSheet view={view} table={table} />}
        left={
          view.target ? (
            <>
              <Fact label="Hand">{view.handNo}</Fact>
              <Fact label="First to">{view.target}</Fact>
            </>
          ) : (
            <Fact label="Playing">One hand</Fact>
          )
        }
        right={view.total !== null && <Sum view={view} />}
      >
        <Board view={view} table={table} />
        {view.phase === "end" && <TheEnd view={view} table={table} />}
      </Stage>
    );
  },

  Phone(props) {
    return props.view.ended ? <PhoneAfter {...props} /> : <PhoneInPlay {...props} />;
  },

  Pocket,
});
