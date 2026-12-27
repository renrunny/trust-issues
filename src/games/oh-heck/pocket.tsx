"use client";

/** Oh Heck without a TV. The one to copy from (see _shared/Pocket.tsx and docs/TABLES.md). */

import { useState } from "react";
import { cardName, SUIT_NAMES } from "@/cards/cards";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Avatar, signed } from "@/hub/kit";
import { plain, Line } from "@/games/_shared/news";
import { NumberPicker, usePicked, useWhy, waitingFor } from "@/games/_shared/Phone";
import { cap } from "@/games/_shared/play";
import { LastTrick, PocketFacts, PocketHand, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, PlayerView, View } from "./rules";
import "./oh-heck.css";

type Props = PocketProps<View, Move>;

/** "wants 3" would not fit under a face with eight at the table; "0 of 3" does, and says more. */
const progress = (p: PlayerView): string => (p.bid === null ? "" : `${p.taken} of ${p.bid}`);

function about(view: View) {
  const talking = view.phase === "bid" || view.phase === "reveal" || view.phase === "ready" || view.phase === "grudge";
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: talking || view.phase === "deal" ? undefined : progress(p),
      mark: p.mark === "exact" ? "good" : p.mark === "missed" ? "bad" : undefined,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      mood: p.mark === "missed" ? "sad" : undefined,
      active: view.turn === seat.id,
      says: !talking ? undefined : p.bid !== null ? p.bid : view.answered.includes(seat.id) ? "\u2713" : undefined,
    };
  };
}

/** What this hand is about: trumps, and how many tricks people want. */
function Middle({ view, table }: Pick<Props, "view" | "table">) {
  const grudge = view.phase === "play" || view.phase === "trick" ? view.mine!.grudge : null;
  const off = view.surplus !== null && view.surplus !== 0;
  return (
    <div className="flex items-center justify-center gap-5">
      <CardFace card={view.upcard} className="shrink-0 text-[2.6rem]" />
      <div className="flex flex-col gap-1.5">
        <p className="text-[1.05rem] leading-tight font-extrabold">
          {cap(SUIT_NAMES[view.trumps])} are trumps <SuitSign suit={view.trumps} />
        </p>
        <PocketFacts
          items={[
            { label: "Hand", value: `${view.handNo} of ${view.sizes.length}` },
            { label: "To win", value: view.size },
            ...(grudge ? [{ label: "Will miss", value: <Avatar index={table.who(grudge).avatar} className="align-middle text-[0.95rem]" /> }] : []),
            ...(view.wanted === null ? [] : [{ label: "Wanted", value: view.wanted, tone: off ? ("coral" as const) : view.surplus === 0 ? ("mint" as const) : undefined }]),
          ]}
        />
      </div>
    </div>
  );
}

/** The trick before this one, for whoever was talking. */
function Missed({ view, table, me }: Props) {
  const last = view.tricks.at(-1);
  return last ? <LastTrick plays={last.plays} winner={last.winner} table={table} me={me.id} /> : null;
}

/** Everybody says a number at the same time. With grudge bets, faces are buttons as well. */
function SayAtOnce(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [n, setN] = useState(mine.bid);
  const [on, setOn] = useState(mine.grudge);
  const said = view.answered.includes(me.id);
  const same = said && n === mine.bid && on === mine.grudge;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" {...(mine.rivals ? { onPick: (id) => setOn(on === id ? null : id), picked: on, pickable: mine.rivals } : {})} />}
      ask={same ? waitingFor(table, me.id) : "How many will you win?"}
      hand={
        <>
          <NumberPicker testid="bid" columns={view.size + 1} numbers={mine.bids!} picked={n} onPick={setN} />
          <PocketHand cards={mine.hand} playable={mine.hand} className="mt-2" />
        </>
      }
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="say" disabled={busy || n === null || same} onClick={() => void send({ type: "bid", n: n!, grudge: on })}>
          {n === null ? "Pick a number" : `${same ? "You say" : said ? "Change to" : "Say"} ${n || "none"}${on ? `, ${table.who(on).name} will miss` : ""}`}
        </button>
      }
    >
      <Middle view={view} table={table} />
      {mine.rivals && !on && <p className="oh-hint">Tap a face to bet that they will miss.</p>}
    </PocketTable>
  );
}

/** With bids in turn, the bets come after them. */
function HoldGrudge({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [on, setOn] = useState(mine.grudge);
  const same = view.answered.includes(me.id) && on === mine.grudge;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" onPick={(id) => setOn(on === id ? null : id)} picked={on} pickable={mine.rivals!} />}
      ask={same ? waitingFor(table, me.id) : "Who won\u2019t get it right? Tap a face."}
      hand={<PocketHand cards={mine.hand} playable={mine.hand} />}
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="say" disabled={busy || same} onClick={() => void send({ type: "grudge", on })}>
          {on ? `${table.who(on).name} will miss` : "Bet on nobody"}
        </button>
      }
    >
      <Middle view={view} table={table} />
      <p className="oh-hint">5 points if they miss, 5 off if they get it exactly right.</p>
    </PocketTable>
  );
}

/** Bidding in turn, and the tricks. */
function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [picked, tap, drop] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const card = picked[0];
  const myTurn = view.turn === me.id && !view.forced;
  const bidding = mine.bids !== null && !view.forced;
  const canPlay = !!card && !!mine.legal?.includes(card);
  const tricks = view.phase === "play" || view.phase === "trick";
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      missed={<Missed {...props} />}
      rail={<Rail table={table} me={me.id} about={about(view)} front={tricks ? "card" : "talk"} plays={view.trick} winner={view.winner} done={view.phase === "trick"} />}
      ask={plain(view.prompt, table)}
      why={why}
      hand={
        <>
          {bidding && (
            <NumberPicker
              testid="bid"
              columns={view.size + 1}
              numbers={Array.from({ length: view.size + 1 }, (_, n) => n)}
              blocked={view.forbidden ? [view.forbidden.bid] : []}
              onBlocked={() => tellWhy(view.forbidden!.why)}
              onPick={(n) => !busy && void send({ type: "bid", n })}
            />
          )}
          <PocketHand cards={mine.hand} picked={picked} playable={mine.legal} onTap={tap} onBlocked={() => tellWhy(mine.why ?? "Not that one.")} />
        </>
      }
      actions={
        bidding ? undefined : (
          <button
            type="button"
            className="btn btn-gold btn-lg"
            data-testid="play"
            // It keeps its place while others play, so that the hand never moves.
            style={myTurn && tricks ? undefined : { visibility: "hidden" }}
            disabled={busy || !canPlay}
            onClick={() => {
              drop();
              void send({ type: "play", card });
            }}
          >
            {canPlay ? `Play the ${cardName(card)}` : "Pick a card"}
          </button>
        )
      }
    >
      <Middle view={view} table={table} />
      {view.surplus !== null && !tricks && <p className="oh-hint text-paper!">{view.surplus === 0 ? "It adds up. Everybody could be right." : "Somebody is going to be wrong."}</p>}
    </PocketTable>
  );
}

function Scores({ view, table, me }: Props) {
  const s = view.summary!;
  const mine = s.rows.find((r) => r.id === me.id);
  const bets = s.rows.some((r) => r.grudge);
  const right = s.rows.filter((r) => r.right).length;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={right > 2 && right < s.rows.length - 1 ? `${right} of ${s.rows.length} got it right.` : <Line text={s.line} table={table} />}
      sub={
        mine?.grudge
          ? `${table.who(mine.grudge.on).name} ${mine.grudge.missed ? "missed, as you said" : "got it right after all"}: ${signed(mine.grudge.points)} for you.`
          : undefined
      }
      columns={bets ? ["Said", "Took", "Bet"] : ["Said", "Took"]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [r.bid, r.taken, ...(bets ? [r.grudge ? <Avatar key="bet" index={table.who(r.grudge.on).avatar} mood={r.grudge.missed ? "sad" : "win"} className="align-middle text-[0.8rem]" /> : ""] : [])],
        change: r.points,
        total: r.total,
        mark: r.right ? "good" : r.points > 0 ? undefined : "bad",
      }))}
      foot={s.next === null ? "That was the last hand." : `Next: ${s.next === 1 ? "one card" : `${s.next} cards`} each.`}
    />
  );
}

export function Pocket(props: Props) {
  const { view, table, me } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  if (view.phase === "bid" && view.mine!.bids && view.turn === null) return <SayAtOnce key={`${view.handNo}${me.id}`} {...props} />;
  if (view.phase === "grudge") return <HoldGrudge key={view.handNo} {...props} />;
  return <Playing {...props} />;
}
