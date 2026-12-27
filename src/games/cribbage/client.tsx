"use client";

/** Cribbage on phones alone. Plain for now: every move is possible, and nothing is drawn yet. */

import { cardName } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { defineClient, type PocketProps, type SeatView } from "@/hub/contract";
import { Line, plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { PocketFacts, PocketHand, PocketMoment, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, View } from "./rules";

type Props = PocketProps<View, Move>;

const about =
  (view: View) =>
  (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: `${p.score}`,
      badge: p.dealer ? "D" : undefined,
      badgeName: "Dealer",
      cards: p.cards,
      active: view.turn === seat.id,
      says: p.go ? "Go" : view.answered.includes(seat.id) ? "\u2713" : undefined,
    };
  };

function Middle({ view, table }: Pick<Props, "view" | "table">) {
  if (view.show)
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="flex gap-1.5">
          {view.show.cards.map((c) => (
            <CardFace key={c} card={c} className="text-[2.4rem]" />
          ))}
          <CardFace card={view.starter!} ring="var(--game)" className="ml-2 text-[2.4rem]" />
        </div>
        <ol className="text-center text-[1rem] leading-snug font-semibold">
          {view.show.lines.map((x, i) => (
            <li key={i}>{x.text}</li>
          ))}
        </ol>
        <p className="text-center font-bold">
          <Line text={view.show.verdict} table={table} />
        </p>
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-2">
      <PocketFacts items={[{ label: "Count", value: view.count, tone: "gold" }, { label: "To", value: view.target }]} />
      <div className="flex items-center justify-center gap-1">
        {view.starter && <CardFace card={view.starter} ring="var(--game)" className="mr-3 text-[2.4rem]" />}
        {view.pile.map((p) => (
          <CardFace key={p.card} card={p.card} className="text-[2.4rem]" />
        ))}
      </div>
    </div>
  );
}

function Playing({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [picked, tap, drop] = usePicked(mine.hand, mine.lay?.need ?? 1);
  const [why, tellWhy] = useWhy();
  const ready = mine.lay ? picked.length === mine.lay.need : !!mine.legal?.includes(picked[0]);
  const play = mine.plays.find((x) => x.card === picked[0]);
  const label = mine.lay ? `Put ${mine.lay.need === 1 ? "it" : "them"} in the crib` : play ? `Play the ${cardName(play.card)}${play.text ? `: ${play.text}` : ""}` : "Pick a card";
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={plain(view.prompt, table)}
      why={why}
      moment={view.won && <PocketMoment table={table} who={view.won.who} title={<Line text={view.prompt} table={table} />} sub={view.won.groan && <Line text={view.won.groan} table={table} />} />}
      hand={<PocketHand cards={mine.hand} picked={picked} playable={mine.lay ? mine.hand : mine.legal} onTap={tap} onBlocked={() => tellWhy(mine.why ?? "Not that one.")} />}
      actions={
        <button
          type="button"
          className="btn btn-gold btn-lg"
          data-testid={mine.lay ? "lay" : "play"}
          style={me.waiting || mine.lay ? undefined : { visibility: "hidden" }}
          disabled={busy || !ready}
          onClick={() => {
            if (mine.lay) return void send({ type: "lay", cards: [...picked] });
            drop();
            void send({ type: "play", card: picked[0] });
          }}
        >
          {ready ? label : mine.lay ? `Pick ${mine.lay.need === 1 ? "one card" : "two cards"}` : "Pick a card"}
        </button>
      }
    >
      <Middle view={view} table={table} />
    </PocketTable>
  );
}

function Pocket(props: Props) {
  const { view, table, me } = props;
  if (!view.summary) return <Playing {...props} />;
  const { line, rows, nextDealer } = view.summary;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={false}
      sheet={
        <PocketScores
          table={table}
          me={me.id}
          title={<Line text={line} table={table} />}
          columns={["Play", "Hand", "Crib"]}
          rows={rows.map((r) => ({ who: r.id, cells: [r.play, r.hand, r.crib ?? ""], change: r.points, total: r.total }))}
          foot={`${table.who(nextDealer).name} deals next.`}
        />
      }
    />
  );
}

export default defineClient<View, Move>({ Pocket });
