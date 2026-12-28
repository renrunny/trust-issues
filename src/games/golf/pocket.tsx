"use client";

/** Golf without a TV. Plain for now: every move is possible, and the numbers are there. */

import { useState } from "react";
import { cardName } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import type { PocketProps, SeatView } from "@/hub/contract";
import { signed } from "@/hub/kit";
import { Line, plain } from "@/games/_shared/news";
import { waitingFor } from "@/games/_shared/Phone";
import { PocketFacts, PocketMoment, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, View } from "./rules";

type Props = PocketProps<View, Move>;

/** Somebody's six cards, in front of them. */
function Six({ grid, size }: { grid: readonly (string | null)[]; size: string }) {
  return (
    <span className="grid grid-cols-3 gap-[0.1em]" style={{ fontSize: size }}>
      {grid.map((c, i) => (c ? <CardFace key={i} card={c} decorative /> : <CardBack key={i} />))}
    </span>
  );
}

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: `${p.open}`,
      mark: p.closer ? "good" : undefined,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      active: view.turn === seat.id,
      front: <Six grid={p.grid} size="0.8rem" />,
    };
  };
}

/** What tapping one of my cards does. */
interface Tap {
  label: string;
  send: Move;
}

function Table({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const p = view.players[me.id];
  const [at, setAt] = useState<number | null>(null);
  const [two, setTwo] = useState<number[]>(mine.picked ?? []);
  const flipping = view.phase === "flip";
  const place = at === null ? undefined : mine.places?.find((x) => x.at === at);
  const buttons: Tap[] = [];
  if (mine.canDraw) {
    buttons.push({ label: "Take from the stock", send: { type: "draw", from: "stock" } });
    if (mine.pile) buttons.push({ label: `Take the ${cardName(mine.pile.card)}`, send: { type: "draw", from: "pile" } });
  }
  if (place) buttons.push({ label: `Put it there: ${place.total}`, send: { type: "put", at: place.at } });
  if (at !== null && mine.turns?.some((t) => t.at === at)) buttons.push({ label: "Throw it away, turn this up", send: { type: "turn", at } });
  const same = flipping && view.answered.includes(me.id) && two.length === 2 && two.every((i) => mine.picked!.includes(i));

  const tap = (i: number) => {
    if (flipping) setTwo((was) => (was.includes(i) ? was.filter((x) => x !== i) : [...was, i].slice(-2)));
    else setAt(at === i ? null : i);
  };
  const lit = (i: number) => (flipping ? two.includes(i) : at === i && !!mine.places);

  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={same ? waitingFor(table, me.id) : plain(view.prompt, table)}
      moment={view.phase === "last" ? <PocketMoment table={table} title="All six open!" who={view.closer} /> : undefined}
      hand={
        <div className="mx-auto grid w-fit grid-cols-3 gap-2 text-[3.4rem]">
          {p.grid.map((c, i) => (
            <button key={i} type="button" data-testid={`place-${i}`} aria-pressed={lit(i)} aria-label={c ? cardName(c) : "A card face down"} disabled={!flipping && !mine.places} className="rounded-lg" style={lit(i) ? { outline: "3px solid var(--color-gold)" } : undefined} onClick={() => tap(i)}>
              {c ? <CardFace card={c} decorative /> : <CardBack />}
            </button>
          ))}
        </div>
      }
      actions={
        flipping ? (
          <button type="button" className="btn btn-gold btn-lg" data-testid="flip" disabled={busy || two.length !== 2 || same} onClick={() => void send({ type: "flip", at: two })}>
            {two.length === 2 ? "Turn these up" : "Pick two"}
          </button>
        ) : (
          buttons.map((b) => (
            <button
              key={b.label}
              type="button"
              className="btn btn-gold"
              data-testid={"from" in b.send ? `draw-${b.send.from}` : b.send.type}
              disabled={busy}
              onClick={() => {
                setAt(null);
                void send(b.send);
              }}
            >
              {b.label}
            </button>
          ))
        )
      }
    >
      <div className="flex items-center justify-center gap-4">
        <CardBack className="text-[3rem]" />
        {view.top && <CardFace card={view.top} className="text-[3rem]" />}
        {view.drawn && (view.drawn.card ? <CardFace card={view.drawn.card} className="text-[3.6rem]" ring="var(--color-gold)" /> : <CardBack className="text-[3.6rem]" />)}
      </div>
      <PocketFacts items={[{ label: "Hole", value: `${view.hole} of ${view.holes}` }, { label: "Open", value: p.open }, { label: "Face down", value: p.down }]} />
    </PocketTable>
  );
}

function Scores({ view, table, me }: Props) {
  const s = view.summary!;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={<Line text={s.line} table={table} />}
      columns={["Hole"]}
      best="low"
      rows={s.rows.map((r) => ({ who: r.id, cells: [signed(r.points)], total: r.total, mark: r.best ? "good" : undefined }))}
      foot={s.next === null ? "That was the last hole." : `Next: hole ${s.next} of ${view.holes}.`}
    />
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  // A place that was picked in one turn means nothing in the next.
  return <Table key={`${view.hole}${view.phase === "flip"}${view.turn}`} {...props} />;
}
