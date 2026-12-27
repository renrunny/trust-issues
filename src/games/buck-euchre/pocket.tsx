"use client";

/** Buck Euchre without a TV: plain but complete. Every move can be made here. */

import { cardName, SUIT_NAMES, type Card } from "@/cards/cards";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Line, plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { cap } from "@/games/_shared/play";
import { LastTrick, PocketFacts, PocketHand, PocketScores, PocketTable, Rail, type RailSeat } from "@/games/_shared/Pocket";
import type { Move, View } from "./rules";

type Props = PocketProps<View, Move>;

const MARKS = { empty: undefined, safe: "good", bucked: "bad" } as const;

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const deciding = view.phase === "choose" || view.phase === "reveal" || view.phase === "alone";
    return {
      sub: p.in === false ? "out" : p.mark ? `${p.taken} won` : `${p.score} left`,
      mark: p.mark ? MARKS[p.mark] : undefined,
      badge: view.dealer === seat.id ? "D" : undefined,
      badgeName: "Dealer",
      dim: p.in === false,
      active: view.turn === seat.id,
      says: !deciding ? undefined : p.in !== null ? (p.in ? "In" : "Out") : view.answered.includes(seat.id) ? "\u2713" : undefined,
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
      best="low"
      columns={["Tricks"]}
      rows={s.rows.map((r) => ({ who: r.id, cells: [r.in ? r.taken : "out"], change: r.change, total: r.total, mark: r.bucked ? "bad" : r.change < 0 ? "good" : undefined }))}
      foot={s.last ? "That was the last hand." : "Lowest is best. First to nothing wins."}
    />
  );
}

function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [picked, tap, drop] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const card: Card | undefined = picked[0];
  const tricks = view.phase === "play" || view.phase === "trick";
  const last = view.tricks.at(-1);
  const go = (move: Move) => {
    drop();
    void send(move);
  };
  const choice = (stay: boolean, label: string) => (
    <button type="button" className={`btn btn-lg ${mine.choice === stay ? "btn-gold" : "btn-ghost"}`} data-testid={stay ? "in" : "out"} aria-pressed={mine.choice === stay} disabled={busy || mine.choice === stay} onClick={() => go({ type: "stay", in: stay })}>
      {label}
    </button>
  );
  const canPlay = !!card && !!mine.legal?.includes(card) && !view.forced;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      missed={last && <LastTrick plays={last.plays} winner={last.winner} table={table} me={me.id} />}
      rail={<Rail table={table} me={me.id} about={about(view)} front={tricks ? "card" : "talk"} plays={view.trick} winner={view.winner} done={view.phase === "trick"} />}
      ask={plain(view.prompt, table)}
      why={why}
      hand={<PocketHand cards={mine.hand} picked={picked} playable={view.players[me.id].in === false ? [] : (mine.swap ?? mine.legal)} onTap={mine.swap || mine.legal ? tap : undefined} onBlocked={() => tellWhy(mine.why ?? "Not now.")} />}
      actions={
        mine.canChoose ? (
          <>
            {choice(false, "Out")}
            {choice(true, "In")}
          </>
        ) : mine.swap ? (
          <>
            <button type="button" className="btn btn-ghost btn-lg" data-testid="leave" disabled={busy} onClick={() => go({ type: "swap", card: null })}>
              Leave it
            </button>
            <button type="button" className="btn btn-gold btn-lg" data-testid="swap" disabled={busy || !card} onClick={() => go({ type: "swap", card })}>
              {card ? "Swap this one" : "Pick a card"}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-gold btn-lg" data-testid="play" style={mine.legal && !view.forced ? undefined : { visibility: "hidden" }} disabled={busy || !canPlay} onClick={() => go({ type: "play", card })}>
            {canPlay ? `Play the ${cardName(card)}` : "Pick a card"}
          </button>
        )
      }
    >
      <div className="flex items-center justify-center gap-5">
        <span className="shrink-0 text-[2.6rem]" style={{ opacity: view.picked ? 0.35 : 1 }}>
          <CardFace card={view.upcard} />
        </span>
        <div className="flex flex-col gap-1.5">
          <p className="text-[1.05rem] leading-tight font-extrabold">
            {cap(SUIT_NAMES[view.trumps])} are trumps <SuitSign suit={view.trumps} />
          </p>
          <PocketFacts
            items={[
              { label: "Hand", value: `${view.handNo}/${view.most}` },
              { label: "Points left", value: view.players[me.id].score },
              { label: "To win", value: view.left },
            ]}
          />
        </div>
      </div>
    </PocketTable>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  return <Playing key={view.handNo} {...props} />;
}
