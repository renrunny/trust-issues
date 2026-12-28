"use client";

/** Blind Man's Bluff without a TV. Plain for now: every move is possible, and you see everybody's card but your own. */

import { CardBack, CardFace } from "@/components/cards/CardFace";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Line, plain } from "@/games/_shared/news";
import { PocketFacts, PocketMoment, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, View } from "./rules";

type Props = PocketProps<View, Move>;

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: p.out ? "out" : `${p.chips}`,
      dim: p.out || p.folded,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      active: view.turn === seat.id,
      front: p.playing ? <span className="text-[2.4rem]">{p.card ? <CardFace card={p.card} dim={p.folded} /> : <CardBack dim={p.folded} />}</span> : undefined,
    };
  };
}

function Scores({ view, table, me }: Props) {
  const s = view.summary!;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={<Line text={s.line} table={table} />}
      sub={s.sorry && <Line text={s.sorry} table={table} />}
      columns={["Card"]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [
          <span key="card" className="inline-block text-[1.5rem]">
            <CardFace card={r.card} dim={r.folded} />
          </span>,
        ],
        change: r.change,
        total: r.total,
        mark: r.won ? "good" : r.sorry ? "bad" : undefined,
      }))}
      foot={s.next === null ? "That was the last hand." : `Next: hand ${s.next} of ${view.hands}.`}
    />
  );
}

export function Pocket(props: Props) {
  const { view, table, me, send, busy } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  const mine = view.mine;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="card" />}
      ask={plain(view.prompt, table)}
      moment={
        view.phase === "look" && mine?.card ? (
          <PocketMoment table={table} title={plain(view.prompt, table)} who={me.id} mood="shock">
            <span className="mx-auto text-[4.5rem]">
              <CardFace card={mine.card} />
            </span>
          </PocketMoment>
        ) : undefined
      }
      actions={mine?.choices?.map((c) => (
        <button key={c.kind} type="button" data-testid={c.kind} disabled={busy} className={`btn btn-lg ${c.kind === "fold" ? "btn-ghost" : c.cost ? "btn-gold" : "btn-mint"}`} onClick={() => void send({ type: c.kind })}>
          {c.label}
        </button>
      ))}
    >
      <PocketFacts items={[{ label: "Hand", value: `${view.handNo} of ${view.hands}` }, { label: "Pot", value: view.pot, tone: "gold" }, { label: "To stay", value: mine?.owes ?? 0 }]} />
      {mine && view.phase !== "look" && <p className="text-mute text-center font-semibold">{mine.hint}</p>}
    </PocketTable>
  );
}
