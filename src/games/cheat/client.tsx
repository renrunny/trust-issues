"use client";

/** Cheat on the TV, on the phones, and on phones alone. */

import { Line } from "@/games/_shared/news";
import { Fact, Stage } from "@/games/_shared/Tv";
import { cap, some } from "@/games/_shared/play";
import { defineClient, type TableView } from "@/hub/contract";
import { Ending } from "./ending";
import { CheatPhone } from "./phone";
import { Pocket } from "./pocket";
import { Room } from "./room";
import type { Move, View } from "./rules";
import { sentences } from "@/hub/kit";
import { allTurned, inWords, useBeat } from "./words";
import "./cheat.css";

/** Seconds into a reveal at which the pile starts to move. The phase takes six. */
const GOES_AT = 5;
/** How long the winner has the table to themselves before the scores come up, in seconds. */
const CHEER = 4.4;

/**
 * What the strip says. What was said is already in a bubble and who takes the
 * pile beside the cards, so it asks the couch, or tells the other half. Between
 * two claims it says how the last one went.
 */
function headline(view: View, told: boolean): string {
  const { phase, claim, seats, reveal, summary } = view;
  const news = view.news.at(-1);
  const text = news?.text ?? "";
  if (phase === "window" && claim) {
    const { cards } = seats[claim.who];
    return cards < 3 ? `${cards ? cap(some(cards, "card")) : "No cards"} left. Do you believe it?` : `Do you believe {${claim.who}}?`;
  }
  if (reveal && told) return sentences(reveal.line)[0];
  if (reveal) {
    const { callers, who } = reveal;
    const several = callers.length > 2 && callers.length < Object.keys(seats).length - 1;
    return several ? `${cap(inWords(callers.length))} of you don't believe {${who}}.` : text;
  }
  if (summary) return !summary.last ? "That was the last round." : summary.last.called ? "The last call came to nothing." : `{${summary.winners[0]}} wins${view.hands > 1 ? " the hand" : ""}!`;
  // Nothing was said since the cards went down, so nobody called.
  if (news?.sound === "card") return `Nobody doubts {${view.said.at(-1)!.who}}. Your turn, {${view.current}}.`;
  // Right after a call: whether it was a lie has been on the screen already.
  return news?.sound === "bad" || news?.sound === "draw" ? sentences(text).slice(1).join(" ") : text;
}

/** One sentence on a line if they don't all fit on one, and never half a name. */
function Said({ text, table }: { text: string; table: TableView }) {
  return (
    <span key={text} className="cht-said">
      {sentences(text).map((sentence, i) => (
        <span key={i}>
          <Line text={sentence} table={table} />{" "}
        </span>
      ))}
    </span>
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const { reveal, next, countdown, summary, phase } = view;
    // Cards turn over first. Until then nothing on the screen says how it went.
    const turning = reveal?.cards ?? (summary?.last?.called === false ? summary.last.cards : null);
    const told = useBeat(table.step, turning && !table.calm ? allTurned(turning.length) : 0);
    const going = useBeat(`${table.step}:go`, reveal ? GOES_AT : 0) && !!reveal && !table.calm;
    const cheered = useBeat(`${table.step}:cheer`, phase === "summary" ? CHEER : 0);
    return (
      <Stage
        table={table}
        news={view.news}
        headline={<Said text={headline(view, told)} table={table} />}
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
  Pocket,
});
