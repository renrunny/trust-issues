"use client";

/** Gin on phones alone. Plain for now: every move is possible, and nothing is drawn yet. */

import { cardName } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { defineClient, type PocketProps, type SeatView } from "@/hub/contract";
import { Line, plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { PocketFacts, PocketHand, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, ShownHand, View } from "./rules";

type Props = PocketProps<View, Move>;

const about =
  (view: View) =>
  (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    return { sub: `${p.score}`, badge: p.dealer ? "D" : undefined, badgeName: "Dealer", cards: p.cards, active: view.turn === seat.id };
  };

function Shown({ hand, table }: { hand: ShownHand } & Pick<Props, "table">) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      {[...hand.melds.map((m) => m.cards), hand.loose].map((cards, i) => (
        <span key={i} className="flex" style={{ opacity: i < hand.melds.length ? 1 : 0.6 }}>
          {cards.map((c) => (
            <CardFace key={c} card={c} className="-ml-2 text-[1.9rem]" />
          ))}
        </span>
      ))}
      <b>
        {table.who(hand.id).name}: {hand.deadwood}
      </b>
    </div>
  );
}

function Hands({ view, table }: Pick<Props, "view" | "table">) {
  const { shown, other, offs } = view.ending!;
  return (
    <div className="flex flex-col gap-2">
      <Shown hand={shown} table={table} />
      {other && <Shown hand={other} table={table} />}
      {offs.length > 0 && <p className="text-center text-[0.9rem]">Laid off: {offs.map((x) => cardName(x.card)).join(", ")}</p>}
    </div>
  );
}

function Playing({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [picked, tap, drop] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const pick = mine.throws.find((x) => x.card === picked[0]);
  const go = (move: Move) => {
    drop();
    void send(move);
  };
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} />}
      ask={plain(view.prompt, table)}
      why={why}
      hand={<PocketHand cards={mine.hand} picked={picked} playable={mine.throws.length ? mine.throws.map((x) => x.card) : null} onTap={tap} onBlocked={() => tellWhy(mine.whyStuck ?? "Not that one.")} perRow={6} />}
      actions={
        mine.canTake ? (
          <>
            <button type="button" className="btn btn-gold" data-testid="take" disabled={busy} onClick={() => go({ type: "draw", from: "pile" })}>
              Take the {cardName(view.top!)}
            </button>
            <button type="button" className="btn btn-ghost" data-testid={mine.canPass ? "pass" : "stock"} disabled={busy} onClick={() => go(mine.canPass ? { type: "pass" } : { type: "draw", from: "stock" })}>
              {mine.canPass ? "No, thanks" : "From the stock"}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-gold" data-testid="throw" style={mine.throws.length ? undefined : { visibility: "hidden" }} disabled={busy || !pick} onClick={() => go({ type: "throw", card: pick!.card })}>
              {pick ? `Throw the ${cardName(pick.card)}` : "Pick a card"}
            </button>
            {pick?.knock && (
              <button type="button" className="btn btn-coral" data-testid="knock" disabled={busy} onClick={() => go({ type: "throw", card: pick.card, knock: true })}>
                {pick.label}
              </button>
            )}
          </>
        )
      }
    >
      {view.ending ? (
        <Hands view={view} table={table} />
      ) : (
        <div className="flex flex-col items-center gap-2">
          {view.top && <CardFace card={view.top} className="text-[3rem]" />}
          <PocketFacts items={[{ label: "Stock", value: view.stock }, { label: "Loose", value: mine.deadwood, tone: "gold" }, { label: "To", value: view.target }]} />
        </div>
      )}
    </PocketTable>
  );
}

function Pocket(props: Props) {
  const { view, table, me } = props;
  if (!view.summary) return <Playing {...props} />;
  const { rows, nextDealer } = view.summary;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={false}
      sheet={
        <PocketScores
          table={table}
          me={me.id}
          title={<Line text={view.ending!.result!.line} table={table} />}
          columns={["Loose"]}
          rows={rows.map((r) => ({ who: r.id, cells: [r.deadwood], change: r.points, total: r.total }))}
          foot={nextDealer ? `${table.who(nextDealer).name} deals next.` : "That was the last hand."}
        >
          <Hands view={view} table={table} />
        </PocketScores>
      }
    />
  );
}

export default defineClient<View, Move>({ Pocket });
