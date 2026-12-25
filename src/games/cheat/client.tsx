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
import { allTurned, sentences, useBeat } from "./words";
import "./cheat.css";

/** Seconds into a reveal at which the pile starts to move. The phase takes five. */
const GOES_AT = 4;
/** How long the winner has the table to themselves before the scores come up, in seconds. */
const CHEER = 4.4;

/**
 * What the strip says. What was said is already in a bubble and who takes the
 * pile beside the cards, so it asks the couch, or tells the other half.
 */
function headline(view: View, told: boolean): string | null {
  const { phase, claim, seats, reveal, summary, news } = view;
  if (phase === "window" && claim) {
    const { cards } = seats[claim.who];
    return `${cards < 3 ? `${cards ? cap(some(cards, "card")) : "No cards"} left. ` : ""}Do you believe {${claim.who}}?`;
  }
  if (reveal && told) return sentences(reveal.line)[0];
  if (summary) return summary.last ? `{${summary.winners[0]}} wins${view.hands > 1 ? " the hand" : ""}!` : "That was the last round.";
  // There is room for two sentences. If there are more, everybody has just seen the first one.
  const said = sentences(news.at(-1)?.text ?? "");
  return phase === "play" && said.length > 2 ? said.slice(1).join(" ") : null;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const { reveal, next, countdown, summary, phase } = view;
    // Cards turn over first. Until then nothing on the screen says how it went.
    const turning = reveal?.cards ?? (summary?.last?.called === false ? summary.last.cards : null);
    const told = useBeat(table.step, turning && !table.calm ? allTurned(turning.length) : 0);
    const going = useBeat(`${table.step}:go`, reveal ? GOES_AT : 0) && !!reveal && !table.calm;
    const cheered = useBeat(`${table.step}:cheer`, phase === "summary" ? CHEER : 0);
    const line = headline(view, told);
    return (
      <Stage
        table={table}
        news={view.news}
        headline={line && <Line text={line} table={table} />}
        sheet={summary && cheered && <Ending view={view} table={table} />}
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
