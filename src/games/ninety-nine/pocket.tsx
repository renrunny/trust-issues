"use client";

/** Ninety-Nine without a TV. Plain for now: every move is possible, and the count is big. */

import { cardName, rankName, rankOf } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import type { PocketProps, SeatView } from "@/hub/contract";
import { plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { PocketFacts, PocketHand, PocketMoment, PocketTable, Rail, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, View } from "./rules";

type Props = PocketProps<View, Move>;

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: p.out ? "out" : "\u2665".repeat(p.lives),
      mark: p.lives < 2 ? "bad" : undefined,
      dim: p.out,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      active: view.turn === seat.id,
      mood: view.stuck === seat.id ? "shock" : undefined,
    };
  };
}

export function Pocket({ view, table, me, send, busy }: Props) {
  const mine = view.mine;
  const [picked, tap, drop] = usePicked(mine?.hand ?? []);
  const [why, tellWhy] = useWhy();
  const [down] = useCover();
  const card = picked[0] ?? mine?.only ?? undefined;
  const chosen = mine?.legal && card ? mine.cards.find((c) => c.card === card) : undefined;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} front="card" plays={view.plays.slice(-1).map((p) => ({ seat: p.who, card: p.card }))} />}
      ask={plain(view.prompt, table)}
      why={why}
      moment={
        view.bust && (
          <PocketMoment
            table={table}
            tone="coral"
            who={view.bust.who}
            mood="shock"
            title={`Stuck on ${view.bust.count}!`}
            sub={view.bust.by === view.bust.who ? undefined : `${table.who(view.bust.by).name} left it there.`}
          >
            <span className="flex justify-center gap-2 text-[2.8rem]">
              {view.bust.hand.map((c) => (
                <CardFace key={c} card={c} />
              ))}
            </span>
          </PocketMoment>
        )
      }
      hand={mine && <PocketHand cards={mine.hand} picked={card ? [card] : []} playable={mine.legal ?? undefined} onTap={tap} onBlocked={(c) => tellWhy(mine.cards.find((x) => x.card === c)?.why ?? "It isn\u2019t your turn yet.")} />}
      actions={
        // They keep their place while others play, so that the hand never moves.
        <>
          {(chosen?.ways.length ? chosen.ways : [null]).map((way) => (
            <button
              key={way?.total ?? "none"}
              type="button"
              className="btn btn-gold btn-lg"
              data-testid={way?.as ? `play-${way.as}` : "play"}
              style={mine?.legal ? undefined : { visibility: "hidden" }}
              disabled={busy || !way}
              onClick={() => {
                drop();
                void send({ type: "play", card: card!, as: way!.as });
              }}
            >
              {!way || !card ? "Pick a card" : down ? "Play it" : `${way.as ? `Ace as ${way.as}` : `Play the ${rankName(rankOf(card))}`}: ${way.total}`}
            </button>
          ))}
        </>
      }
    >
      <div className="flex items-center justify-center gap-5">
        {view.top && <CardFace card={view.top} label={cardName(view.top)} className="text-[3.4rem]" />}
        <output className="font-display text-[5rem] leading-none font-extrabold" style={{ color: view.near > 0.85 ? "var(--color-coral)" : undefined }}>
          {view.count}
        </output>
      </div>
      <PocketFacts items={[{ label: "Hand", value: view.handNo }, { label: "Room", value: view.room, tone: view.room < 10 ? "coral" : undefined }, { label: "Goes", value: view.direction === 1 ? "\u2192" : "\u2190" }]} />
    </PocketTable>
  );
}
