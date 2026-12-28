"use client";

/**
 * Blackjack on phones alone. Plain for now: every move is possible and every
 * fact is there, but it is still waiting for somebody to draw it.
 */

import { CardBack, CardFace } from "@/components/cards/CardFace";
import { plain } from "@/games/_shared/news";
import { NumberPicker, useWhy } from "@/games/_shared/Phone";
import { PocketFacts, PocketScores, PocketTable, Rail, Secret, type RailSeat } from "@/games/_shared/Pocket";
import { defineClient, type PocketProps, type SeatView } from "@/hub/contract";
import { Character, signed } from "@/hub/kit";
import type { Act, HandView, Move, View } from "./rules";

type Props = PocketProps<View, Move>;

const WORDS: Record<Act, string> = { hit: "Hit", stand: "Stand", double: "Double", split: "Split" };

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return {
      sub: p.net,
      says: p.change !== null ? signed(p.change) : p.hands ? p.hands.map((h) => (h.blackjack ? "BJ" : h.total)).join("+") : p.done ? "\u2713" : (p.bet ?? undefined),
      mark: p.change === null || p.change === 0 ? undefined : p.change > 0 ? "good" : "bad",
    };
  };
}

function Dealer({ view }: { view: View }) {
  const { dealer } = view;
  return (
    <div className="flex items-center justify-center gap-3">
      <Character index={dealer.character} mood={dealer.bust ? "shock" : "idle"} className="shrink-0 text-[4rem]" />
      <div className="flex gap-1 text-[2.4rem]">{dealer.cards.map((card, i) => (card ? <CardFace key={i} card={card} /> : <CardBack key={i} />))}</div>
      {dealer.text && <b className="text-[1.2rem]">{dealer.text}</b>}
    </div>
  );
}

function MyHand({ hand, active }: { hand: HandView; active: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1" style={{ opacity: active ? 1 : 0.55 }}>
      <div className="flex text-[2.6rem]">
        {hand.cards.map((card, i) => (
          <CardFace key={card} card={card} className={i ? "-ml-[0.45em]" : undefined} />
        ))}
      </div>
      <b>
        {hand.text}, bet {hand.stake}
      </b>
    </div>
  );
}

function Pocket({ view, table, me, send, busy }: Props) {
  const [why, tellWhy] = useWhy();
  const mine = view.mine!;
  const { can } = mine;
  if (view.phase === "pay" && view.last)
    return (
      <PocketTable
        table={table}
        news={view.news}
        mine={false}
        sheet={
          <PocketScores
            table={table}
            me={me.id}
            title={plain(view.prompt, table)}
            columns={["Chips", "Lent"]}
            rows={table.seats.map((s) => ({ who: s.id, cells: [view.players[s.id].chips, view.players[s.id].lent || ""], change: view.players[s.id].change, total: view.players[s.id].net }))}
            foot={`The dealer had ${view.dealer.text}.`}
          />
        }
      />
    );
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
          {mine.bets && <NumberPicker testid="bet" columns={mine.bets.length} numbers={mine.bets.map((b) => b.amount)} picked={mine.bet} onPick={(amount) => !busy && void send({ type: "bet", amount })} />}
          {mine.hands.length > 0 && (
            <Secret covered={<CardBack className="text-[2.6rem]" />}>
              <div className="flex justify-center gap-4">
                {mine.hands.map((hand, i) => (
                  <MyHand key={i} hand={hand} active={mine.active === null || mine.active === i} />
                ))}
              </div>
              {mine.note && <p className="pt-1 text-center text-[0.95rem] font-semibold">{mine.note}</p>}
            </Secret>
          )}
        </>
      }
      actions={
        can && (
          <div className="grid grid-cols-4 gap-2">
            {(["hit", "stand", "double", "split"] as const).map((type) => (
              <button
                key={type}
                type="button"
                className={`btn ${type === "stand" ? "btn-ghost" : "btn-gold"}`}
                data-testid={type}
                aria-disabled={!can[type].can}
                disabled={busy}
                style={can[type].can ? undefined : { opacity: 0.4 }}
                onClick={() => (can[type].can ? void send({ type, act: mine.act }) : tellWhy(can[type].why))}
              >
                {WORDS[type]}
              </button>
            ))}
          </div>
        )
      }
    >
      {view.dealer.cards.length > 0 ? (
        <Dealer view={view} />
      ) : (
        <PocketFacts
          items={[
            { label: "Round", value: `${view.round} of ${view.rounds}` },
            { label: "Your chips", value: view.players[me.id].chips, tone: "gold" },
            { label: "Lent", value: view.players[me.id].lent },
          ]}
        />
      )}
    </PocketTable>
  );
}

export default defineClient<View, Move>({ Pocket });
