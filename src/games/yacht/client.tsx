"use client";

/** Yacht on the TV and on the phones. */

import { defineClient } from "@/hub/contract";
import { Fact, Stage } from "@/games/_shared/Tv";
import { ScoreCard } from "./card";
import { YachtPhone } from "./phone";
import type { Move, View } from "./rules";
import "./yacht.css";

/** "Maya by 12", or how many are level. */
function inFront(view: View, name: (id: string) => string): string | null {
  const [first, second] = [...view.seats].sort((a, b) => b.total - a.total);
  if (!second || !first.total) return null;
  return first.total === second.total ? `Level at ${first.total}` : `${name(first.id)} by ${first.total - second.total}`;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const front = inFront(view, (id) => table.who(id).name);
    return (
      <Stage
        table={table}
        news={view.news}
        left={
          <Fact label="Round">
            {view.round} of {view.rounds}
          </Fact>
        }
        right={front && !table.over && <Fact label="In front">{front}</Fact>}
      >
        <ScoreCard view={view} table={table} />
      </Stage>
    );
  },

  Phone: YachtPhone,
});
