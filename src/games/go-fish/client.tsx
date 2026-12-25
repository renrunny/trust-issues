"use client";

/** Go Fish on the TV and on the phones. */

import { useState } from "react";
import { Line, plain } from "@/games/_shared/news";
import { PhoneScreen, Rest, Turn, useWhy } from "@/games/_shared/Phone";
import { Fact, Stage } from "@/games/_shared/Tv";
import { defineClient, type PlayerId, type SeatView, type TableView } from "@/hub/contract";
import type { Rank } from "@/cards/cards";
import { Ending } from "./Ending";
import { Night } from "./Night";
import { Faces, Laid, MyBooks, Ranks, Story } from "./PhoneParts";
import type { MyView, Move, View } from "./rules";
import { Scene } from "./Scene";
import { manyOf } from "./words";
import "./go-fish.css";

const ALL = 13;

/** What is picked: kept while others have their turn, for as long as it can still be asked. */
function usePick(mine: MyView) {
  const [pick, setPick] = useState<{ target: PlayerId | null; rank: Rank | null }>({ target: null, rank: null });
  const open = mine.targets.filter((x) => x.ok);
  // With one person to ask there is nothing to pick.
  const only = open.length === 1 ? open[0].id : null;
  const target = only ?? (open.some((x) => x.id === pick.target) ? pick.target : null);
  const rank = mine.ranks.length === 1 ? mine.ranks[0].rank : mine.ranks.some((x) => x.rank === pick.rank) ? pick.rank : null;
  return {
    target,
    rank,
    pickTarget: (id: PlayerId) => setPick((p) => ({ ...p, target: id })),
    pickRank: (r: Rank) => setPick((p) => ({ ...p, rank: r })),
    /** Just asked: still after the same rank, but from somebody else. With nobody else to ask, after something else. */
    asked: () => setPick({ target: null, rank: only ? null : rank }),
  };
}

/** The first sentence is the headline, the rest goes below it. Split before the names are filled in: some have a full stop. */
function Prompt({ view, table, mine, instead }: { view: View; table: TableView; mine: boolean; /** Only this, for a moment, or only the headline if it is null. */ instead?: string | null }) {
  const [, first, rest] = /^(.+?[.!])(?: (.+))?$/.exec(view.prompt) ?? [null, view.prompt, ""];
  const title = instead ?? plain(first, table);
  return (
    <div className="gf-head" data-long={title.length > 38 ? "" : undefined}>
      <Turn mine={mine} title={title} sub={rest && instead === undefined ? plain(rest, table) : undefined} />
    </div>
  );
}

/** No cards and an empty pond. Giving away or laying down the last ones comes first: that is still being shown. */
function isDone(view: View, me: PlayerId): boolean {
  const busy = view.phase === "answered" ? view.request?.target === me : view.laid.some((b) => b.who === me);
  return view.players[me].out && !busy;
}

function Doing({ view, table, me }: { view: View; table: TableView; me: SeatView }) {
  if (view.phase === "asked" || view.phase === "answered") return <Story view={view} table={table} me={me.id} />;
  if (view.phase === "book") return <Laid view={view} table={table} me={me.id} />;
  return <Faces targets={view.mine!.targets} table={table} busy={view.turn} />;
}

export default defineClient<View, Move>({
  Backdrop: () => <Night />,

  Tv({ view, table }) {
    return (
      <Stage
        table={table}
        news={view.news}
        sheet={view.summary && <Ending view={view} table={table} />}
        left={<Fact label="In the pond">{view.pond === 1 ? "1 card" : view.pond ? `${view.pond} cards` : "Empty"}</Fact>}
        right={
          <Fact label="Books">
            {ALL - view.booksLeft} of {ALL}
          </Fact>
        }
      >
        <Scene view={view} table={table} />
      </Stage>
    );
  },

  Phone({ view, table, me, send, busy }) {
    const mine = view.mine!;
    const pick = usePick(mine);
    const [why, tellWhy] = useWhy();
    const { target, rank } = pick;
    const books = view.players[me.id].books;

    if (view.summary) {
      return (
        <Rest title={table.results?.headline ?? <Line text={view.summary.line} table={table} />}>
          <MyBooks books={books} />
        </Rest>
      );
    }
    if (isDone(view, me.id)) {
      return (
        <Rest title="You're all done" sub="You have no cards left, and neither has the pond. Put your feet up.">
          <MyBooks books={books} />
        </Rest>
      );
    }
    if (!mine.turn) {
      return (
        <PhoneScreen actions={<MyBooks books={books} />}>
          <Prompt view={view} table={table} mine={view.turn === me.id} />
          <Doing view={view} table={table} me={me} />
          <Ranks mine={mine} empty={view.pond ? "No cards left. You get a new one." : "Those were your last cards."} />
        </PhoneScreen>
      );
    }

    const ask = async () => {
      if (target && rank && (await send({ type: "ask", target, rank })).ok) pick.asked();
    };
    const whom = target ? table.who(target).name : "who";
    const what = rank ? manyOf(rank) : "what";
    const label = target || rank ? `Ask ${whom} for ${what}${target && rank ? "" : "?"}` : "Pick a face and a card";
    return (
      <PhoneScreen
        actions={
          <button type="button" className="btn btn-gold btn-lg gf-ask" data-testid="ask" data-long={label.length > 27 ? "" : undefined} data-todo={target && rank ? undefined : ""} disabled={busy || !target || !rank} onClick={() => void ask()}>
            {label}
          </button>
        }
      >
        {/* What to do next is on the button, and that somebody else would be better goes without saying. */}
        <Prompt view={view} table={table} mine instead={why && plain(why.replace(/ [^.]+\.$/, ""), table)} />
        <Faces targets={mine.targets} table={table} picked={target} onPick={pick.pickTarget} onBlocked={(x) => tellWhy(x.why!)} />
        <Ranks mine={mine} picked={rank} onPick={pick.pickRank} />
      </PhoneScreen>
    );
  },
});
