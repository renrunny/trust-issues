"use client";

/** Rummy on the TV, on the phones, and on phones alone. */

import { defineClient } from "@/hub/contract";
import { Fact, Stage } from "@/games/_shared/Tv";
import { Out, Reckoning } from "./ending";
import { RummyPhone } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Felt } from "./table";

export default defineClient<View, Move>({
  Tv({ view, table }) {
    return (
      <Stage
        table={table}
        news={view.news}
        sheet={view.summary && <Reckoning view={view} table={table} />}
        left={view.target && <Fact label="Hand">{view.hand}</Fact>}
        right={view.target ? <Fact label="First to">{view.target} points</Fact> : <Fact label="This game">One hand</Fact>}
      >
        <Felt view={view} table={table} />
        {view.phase === "stop" && <Out view={view} table={table} />}
      </Stage>
    );
  },
  Phone: RummyPhone,
  Pocket,
});
