"use client";

/** Crazy Eights on the TV (table.tsx, signs.tsx, scores.tsx), on the phones (phone.tsx), and on phones alone (pocket.tsx). */

import { Line, plain } from "@/games/_shared/news";
import { Fact, Stage } from "@/games/_shared/Tv";
import { defineClient, type TableView } from "@/hub/contract";
import { CrazyEightsPhone } from "./phone";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Counted, Final } from "./scores";
import { Added, Pick } from "./signs";
import { Playing } from "./table";
import "./crazy-eights.css";

/** Between hands one thing fills the screen. */
function between(view: View, table: TableView) {
  switch (view.phase) {
    case "show":
      return <Counted view={view} table={table} />;
    case "pick":
      return <Pick view={view} table={table} />;
    case "added":
      return <Added view={view} table={table} />;
    case "over":
      return <Final view={view} table={table} />;
    default:
      return undefined;
  }
}

/** The newest line. One that has a lot to tell gets smaller letters, so that the table never moves. */
function Newest({ view, table }: { view: View; table: TableView }) {
  const line = view.news.at(-1);
  if (!line) return null;
  // Which hand it is stands at the left end of the strip already. The phones have no such corner.
  const text = line.text.replace(/^Hand \d+ of \d+\. /, "");
  const length = plain(text, table).length;
  return (
    <span key={line.n} className="ce8-line" data-long={length > 120 ? "2" : length > 58 ? "1" : undefined}>
      <Line text={text} table={table} />
    </span>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    return (
      <div className="ce8">
        <Stage
          table={table}
          news={view.news}
          sheet={between(view, table)}
          headline={<Newest view={view} table={table} />}
          left={
            view.rounds > 1 && (
              <Fact label="Hand">
                {view.round} of {view.rounds}
              </Fact>
            )
          }
        >
          <Playing view={view} table={table} />
        </Stage>
      </div>
    );
  },

  Phone: CrazyEightsPhone,

  Pocket,
});
