"use client";

/** Cheat on the TV and on the phones. */

import { Line } from "@/games/_shared/news";
import { Fact, Stage } from "@/games/_shared/Tv";
import { cap, some } from "@/games/_shared/play";
import { defineClient } from "@/hub/contract";
import { Ending } from "./ending";
import { CheatPhone } from "./phone";
import { Room } from "./room";
import type { Move, View } from "./rules";
import { allTurned, useBeat } from "./words";
import "./cheat.css";

/** Seconds into a reveal at which the pile starts to move. The phase takes five. */
const GOES_AT = 4;

/** While cards can be called, the strip puts it to the couch. What was said is in the bubble. */
function question({ phase, claim, seats }: View): string | null {
  if (phase !== "window" || !claim) return null;
  const { cards } = seats[claim.who];
  if (!cards) return `The last cards of {${claim.who}}. Do you believe it?`;
  return `${cards < 3 ? `${cap(some(cards, "card"))} left. ` : ""}Do you believe {${claim.who}}?`;
}

/** What the cards turned out to be. Who takes the pile, the other half of the line, is said beside them. */
const verdict = ({ reveal }: View): string => reveal!.line.slice(0, reveal!.line.indexOf("{")).trim();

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
        headline={question(view) ? <Line text={question(view)!} table={table} /> : told ? verdict(view) : undefined}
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
