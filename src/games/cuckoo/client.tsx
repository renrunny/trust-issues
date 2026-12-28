"use client";

/**
 * Cuckoo on phones alone. Plain for now: every move is possible and every fact
 * is there, but it is still waiting for somebody to draw it.
 */

import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Line, plain } from "@/games/_shared/news";
import { useWhy } from "@/games/_shared/Phone";
import { PocketFacts, PocketMoment, PocketScores, PocketTable, Rail, Secret, type RailSeat } from "@/games/_shared/Pocket";
import { defineClient, type PocketProps, type SeatView } from "@/hub/contract";
import type { Move, View } from "./rules";

type Props = PocketProps<View, Move>;

const SAYS = { keep: "Keeps", swap: "Swaps", cuckoo: "Stuck", pack: "Pack", king: "Stuck" } as const;

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: p.out ? "out" : "\u2665".repeat(p.lives),
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      active: view.turn === seat.id,
      dim: !p.in,
      front: p.card ? <CardFace card={p.card} className="text-[1.6rem]" /> : undefined,
      says: p.did ? SAYS[p.did] : undefined,
    };
  };
}

function Pocket({ view, table, me, send, busy }: Props) {
  const [why, tellWhy] = useWhy();
  const { mine, summary } = view;
  if (summary)
    return (
      <PocketTable
        table={table}
        news={view.news}
        mine={false}
        sheet={
          <PocketScores
            table={table}
            me={me.id}
            title={<Line text={summary.line} table={table} />}
            sub={summary.note && plain(summary.note, table)}
            columns={["Card"]}
            rows={summary.rows.map((r) => ({ who: r.id, cells: [<CardFace key="card" card={r.card} className="text-[1.3rem]" />], total: r.lives, mark: r.lost ? "bad" : undefined }))}
          />
        }
      />
    );
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="card" />}
      ask={plain(view.prompt, table)}
      why={why}
      moment={view.last.kind === "cuckoo" && view.phase === "look" && <PocketMoment title="Cuckoo!" who={view.last.with} table={table} />}
      hand={
        mine && (
          <Secret covered={<CardBack className="text-[4.6rem]" />}>
            <div className="flex items-center justify-center gap-4">
              <CardFace card={mine.card} className="text-[4.6rem]" />
              <div className="max-w-[11rem] text-left text-[0.95rem] leading-snug font-semibold">
                <p>{plain(mine.text, table)}</p>
                {mine.knows.slice(0, 2).map((k) => (
                  <p key={k.card}>{plain(k.text, table)}</p>
                ))}
              </div>
            </div>
          </Secret>
        )
      }
      actions={
        mine && (
          <div className="grid grid-cols-2 gap-2" style={mine.canKeep ? undefined : { visibility: "hidden" }}>
            <button type="button" className="btn btn-gold btn-lg" data-testid="keep" disabled={busy} onClick={() => void send({ type: "keep" })}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn-coral btn-lg"
              data-testid="swap"
              disabled={busy}
              onClick={() => (mine.canSwap ? void send({ type: "swap" }) : tellWhy(mine.whyNoSwap))}
            >
              {mine.neighbour ? `Swap with ${table.who(mine.neighbour).name}` : "Take from the pack"}
            </button>
          </div>
        )
      }
    >
      <PocketFacts items={[{ label: "Hand", value: view.handNo }, ...(mine ? [{ label: "Your lives", value: view.players[me.id].lives, tone: "coral" as const }] : [])]} />
    </PocketTable>
  );
}

export default defineClient<View, Move>({ Pocket });
