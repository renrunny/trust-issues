"use client";

/** Spades on the TV and on the phones. The pictures are in Scene.tsx and ScorePad.tsx, the phone's parts in PhoneParts.tsx, and phones alone in pocket.tsx. */

import { Stage } from "@/games/_shared/Tv";
import { plain } from "@/games/_shared/news";
import { defineClient, type TableView } from "@/hub/contract";
import { Added, Bidding, Playing } from "./PhoneParts";
import { Pocket } from "./pocket";
import type { Move, View } from "./rules";
import { Board, Scene } from "./Scene";
import { ScorePad } from "./ScorePad";
import { twoParts } from "./sides";

/**
 * The newest line, without what the table shows anyway: how the bids compare
 * is under the fan, who has made it or can't is on the boards, and a nil that
 * breaks gets the whole screen.
 */
function headlines(view: View): View["news"] {
  const last = view.news.at(-1);
  const bidding = view.phase === "deal" || view.phase === "bid";
  // While cards are going down, a second sentence is news: "Spades are open now."
  const underway = view.phase !== "trick" && view.trick.length > 0;
  if (!last || bidding || underway) return view.news;
  return [...view.news.slice(0, -1), { ...last, text: twoParts(last.text)[0].replace(", and there goes the nil", "") }];
}

/** Smaller letters for a long line, and "two" for one that won't fit on one. */
function lengthOf(view: View, table: TableView): "one" | "two" | undefined {
  const n = plain(headlines(view).at(-1)?.text ?? "", table).length;
  return n > 45 ? "two" : n > 36 ? "one" : undefined;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    return (
      <div className="sp" data-long={lengthOf(view, table)}>
        <Stage table={table} news={headlines(view)} sheet={view.summary && <ScorePad view={view} table={table} />}>
          <Scene view={view} table={table} />
        </Stage>
        {!view.summary && (
          <>
            <Board view={view} side={0} table={table} />
            <Board view={view} side={1} table={table} />
          </>
        )}
      </div>
    );
  },

  Phone(props) {
    const { view, table } = props;
    const mine = view.me!;
    if (view.summary) return <Added view={view} table={table} mine={mine} />;
    // A new hand starts with nothing picked.
    if (view.phase === "deal" || view.phase === "bid" || view.phase === "ready") return <Bidding key={view.hand} {...props} mine={mine} />;
    return <Playing {...props} mine={mine} />;
  },

  Pocket,
});
