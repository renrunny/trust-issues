"use client";

/** Rummy on the TV and on the phones. */

import { defineClient } from "@/hub/contract";
import { Fact, Stage } from "@/games/_shared/Tv";
import { Out, Reckoning } from "./ending";
import { RummyPhone } from "./phone";
import type { Move, View } from "./rules";
import { Felt } from "./table";

export default defineClient<View, Move>({
  Tv({ view, table }) {
    return (
      <Stage
        table={table}
        news={view.news}
        sheet={view.summary && <Reckoning view={view} table={table} />}
        left={
          <>
            {view.target && <Fact label="Hand">{view.hand}</Fact>}
            {view.lastStock && <Fact label="Stock">Last one</Fact>}
          </>
        }
        right={view.target ? <Fact label="First to">{view.target} points</Fact> : <Fact label="This game">One hand</Fact>}
      >
        <Felt view={view} table={table} />
        {view.phase === "stop" && <Out view={view} table={table} />}
      </Stage>
    );
  },
  Phone: RummyPhone,
});
