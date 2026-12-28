"use client";

/** Palace without a TV: plain but complete. Every move can be made here. */

import { useState } from "react";
import { rankOf, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Line, plain } from "@/games/_shared/news";
import { usePicked, useWhy, waitingFor } from "@/games/_shared/Phone";
import { PocketFacts, PocketHand, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, PlayerView, View } from "./rules";

type Props = PocketProps<View, Move>;

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: p.out ? `no. ${p.out}` : p.stage === "down" ? "blind" : `${p.left} left`,
      mark: p.out ? "good" : undefined,
      cards: p.hand,
      dim: p.out !== null,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      active: view.turn === seat.id,
      says: view.answered.includes(seat.id) ? "\u2713" : undefined,
      front: view.phase === "arrange" ? undefined : <Row player={p} size="0.95rem" />,
    };
  };
}

/** Three places: a card face up, or face down, or nothing. */
function Row({ player, size, onFlip, flips }: { player: PlayerView; size: string; onFlip?: (slot: number) => void; flips?: number[] | null }) {
  return (
    <span className="inline-flex justify-center gap-[0.15em]" style={{ fontSize: size }}>
      {player.up.map((card, i) => {
        const face = card ? <CardFace card={card} decorative={!!onFlip} /> : player.down[i] ? <CardBack /> : null;
        const box = <span className="inline-block h-[1.4em] w-[1em]">{face}</span>;
        return flips?.includes(i) ? (
          <button key={i} type="button" data-testid={`flip-${i}`} className="p-1" aria-label={`Turn over card ${i + 1}`} onClick={() => onFlip?.(i)}>
            {box}
          </button>
        ) : (
          <span key={i}>{box}</span>
        );
      })}
    </span>
  );
}

/** Six cards, three of them to lie face up. */
function Arrange({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [up, setUp] = useState<Card[]>(() => mine.plan ?? view.players[me.id].up.filter((c) => c !== null));
  const said = !!mine.plan && mine.plan.length === up.length && up.every((c) => mine.plan!.includes(c));
  const tap = (card: Card) => setUp((was) => (was.includes(card) ? was.filter((c) => c !== card) : [...was, card].slice(-3)));
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={said ? waitingFor(table, me.id) : plain(view.prompt, table)}
      hand={<PocketHand cards={mine.six!} picked={up} playable={mine.six} onTap={tap} />}
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="ready" disabled={busy || up.length !== 3 || said} onClick={() => void send({ type: "arrange", up })}>
          {up.length !== 3 ? "Pick three" : said ? "Ready" : "These three face up"}
        </button>
      }
    >
      <p className="font-semibold">The raised ones lie face up in front of you.</p>
    </PocketTable>
  );
}

function Playing({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const own = view.players[me.id];
  const fromTable = own.stage === "up";
  const cards = fromTable ? own.up.filter((c) => c !== null) : mine.hand;
  const [picked, tap, drop] = usePicked(cards, 8);
  const [why, tellWhy] = useWhy();
  const same = picked.filter((c) => rankOf(c) === rankOf(picked.at(-1)!));
  const choice = mine.choices.find((x) => x.rank === (same[0] && rankOf(same[0])));
  const label = choice?.plays.find((x) => x.count === same.length)?.label;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="talk" />}
      ask={plain(view.prompt, table)}
      why={why}
      hand={
        <>
          {!fromTable && own.stage !== "out" && (
            <div className="mb-2 text-center">
              <Row player={own} size="2.2rem" flips={busy ? null : mine.flips} onFlip={(slot) => void send({ type: "flip", slot })} />
            </div>
          )}
          <PocketHand cards={cards} picked={same} playable={view.turn === me.id ? (mine.legal ?? []) : null} fresh={mine.drew} onTap={tap} onBlocked={(c) => tellWhy(mine.blocked[c] ?? "Not now.")} />
        </>
      }
      actions={
        <button
          type="button"
          className="btn btn-gold btn-lg"
          data-testid="play"
          style={mine.legal ? undefined : { visibility: "hidden" }}
          disabled={busy || !label}
          onClick={() => {
            drop();
            void send({ type: "play", cards: same });
          }}
        >
          {label ?? "Pick a card"}
        </button>
      }
    >
      <div className="flex items-center justify-center gap-5">
        <span className="inline-flex shrink-0 gap-1 text-[2.6rem]">
          {view.flip ? <CardFace card={view.flip.card} ring={view.flip.fits ? "var(--color-mint)" : "var(--color-coral)"} /> : null}
          {view.pile.flatMap((x) => x.cards).slice(-3).map((c) => (
            <CardFace key={c} card={c} />
          ))}
        </span>
        <PocketFacts
          items={[
            { label: "Pile", value: view.pileCount },
            { label: "To draw", value: view.stock },
          ]}
        />
      </div>
    </PocketTable>
  );
}

function Places({ view, table, me }: Props) {
  const s = view.summary!;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={<Line text={s.line} table={table} />}
      best="low"
      columns={["Place"]}
      rows={s.rows.map((r) => ({ who: r.id, cells: [r.place], total: r.left, mark: r.place === 1 ? "good" : undefined }))}
      foot={s.counted ? "It went on for long enough, so the cards were counted." : "The total is how many cards were left."}
    />
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Places {...props} />} />;
  return view.mine!.six ? <Arrange {...props} /> : <Playing {...props} />;
}
