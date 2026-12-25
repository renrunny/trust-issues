"use client";

/** Cheat on the TV and on the phones. */

import { Line } from "@/games/_shared/news";
import { Fact, Stage } from "@/games/_shared/Tv";
import { cap } from "@/games/_shared/play";
import { defineClient } from "@/hub/contract";
import { Ending } from "./ending";
import { CheatPhone } from "./phone";
import { Room } from "./room";
import type { Move, View } from "./rules";
import { allTurned, useBeat } from "./words";
import "./cheat.css";

/** Seconds into a reveal at which the pile starts to move. The phase takes five. */
const GOES_AT = 4;

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const { reveal, next, countdown } = view;
    // The cards turn over first. Until then nothing on the screen says how it went.
    const told = useBeat(table.step, reveal && !table.calm ? allTurned(reveal.cards.length) : 0) && !!reveal;
    const going = useBeat(`${table.step}:go`, reveal ? GOES_AT : 0) && told && !table.calm;
    return (
      <Stage
        table={table}
        news={view.news}
        headline={told ? <Line text={reveal!.line.slice(0, reveal!.line.indexOf("{"))} table={table} /> : undefined}
        sheet={view.summary && <Ending view={view} table={table} />}
        left={
          <>
            {view.hands > 1 && (
              <Fact label="Hand">
                {view.hand} of {view.hands}
              </Fact>
            )}
            {countdown && <Fact label="Fewest cards wins">{countdown.words}</Fact>}
          </>
        }
        right={next && <Fact label={`Then ${table.who(next.who).name}`}>{cap(next.name)}</Fact>}
      >
        <Room view={view} table={table} told={told} going={going} />
      </Stage>
    );
  },

  Phone: CheatPhone,
});
