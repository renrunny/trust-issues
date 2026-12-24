"use client";

/** Oh Heck on the TV and on the phones. */

import { cardName, SUIT_NAMES } from "@/cards/cards";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import { defineClient, type TableView } from "@/hub/contract";
import { Hand } from "@/games/_shared/Hand";
import { Line, plain } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { Facts, MiniTrick, NumberPicker, PhoneScreen, Rest, Turn, usePicked, useWhy, Why } from "@/games/_shared/Phone";
import { TrickPile } from "@/games/_shared/Table";
import { Fact, RoundTable, ScoreSheet, Stage } from "@/games/_shared/Tv";
import type { Move, PlayerView, View } from "./rules";

const EDGES = { open: undefined, exact: "var(--color-mint)", missed: "var(--color-coral)" } as const;

/** "wants 3" or "wants none", then "1 of 3". */
function progress(p: PlayerView): string {
  if (p.bid === null) return `${p.score} points`;
  return p.taken === 0 ? `wants ${p.bid || "none"}` : `${p.taken} of ${p.bid}`;
}

function wantedLine(view: View): string {
  if (view.surplus === null) return `${view.wanted} wanted so far, ${view.size} to win`;
  return view.surplus > 0 ? `${view.wanted} wanted, only ${view.size} to win` : `${view.wanted} wanted, ${view.size} to win`;
}

function Scores({ view, table }: { view: View; table: TableView }) {
  const s = view.summary!;
  return (
    <ScoreSheet
      table={table}
      title={table.results?.headline ?? <Line text={s.line} table={table} />}
      sub={table.over ? undefined : `Next: ${s.next === 1 ? "one card" : `${s.next} cards`} each`}
      columns={["Said", "Took"]}
      rows={s.rows.map((r) => ({ who: r.id, cells: [r.bid, r.taken], change: r.points, total: r.total, mark: r.right ? "good" : "bad" }))}
    />
  );
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const adding = view.phase === "score" || view.phase === "over";
    return (
      <Stage
        table={table}
        news={view.news}
        sheet={adding && <Scores view={view} table={table} />}
        left={
          <>
            <Fact label="Hand">
              {view.handNo} of {view.sizes.length}
            </Fact>
            <Fact label="Tricks">{view.size}</Fact>
          </>
        }
        right={
          <Fact label="Trumps">
            <span className="inline-flex items-center gap-2">
              <SuitSign suit={view.trumps} className="text-[1.7rem]" /> {cap(SUIT_NAMES[view.trumps])}
            </span>
          </Fact>
        }
      >
        <RoundTable
          table={table}
          about={(seat) => {
            const p = view.players[seat.id];
            return {
              sub: progress(p),
              cards: p.cards,
              tone: p.mark ? EDGES[p.mark] : undefined,
              badge: view.dealer === seat.id ? "Dealer" : undefined,
              mood: p.mark === "missed" ? "sad" : undefined,
              says: view.phase === "bid" && p.bid !== null ? (p.bid === 0 ? "None!" : p.bid) : undefined,
            };
          }}
        >
          {view.trick.length ? (
            <TrickPile
              plays={view.trick}
              order={table.seats.map((s) => s.id)}
              winner={view.phase === "trick" ? view.winner : null}
              sweep={view.phase === "trick"}
            />
          ) : (
            <div className="flex items-center gap-8">
              <CardFace card={view.upcard} className="tt-land text-[7.5rem]" />
              <div className="max-w-[20rem] text-left">
                <p className="font-display text-[2.4rem] leading-none font-extrabold">{cap(SUIT_NAMES[view.trumps])} are trumps</p>
                <p className="text-mute mt-3 text-[1.6rem] leading-snug font-bold text-balance">{wantedLine(view)}</p>
              </div>
            </div>
          )}
        </RoundTable>
      </Stage>
    );
  },

  Phone({ view, table, me, send, busy }) {
    const mine = view.mine!;
    const [picked, tap, drop] = usePicked(mine.hand);
    const [why, tellWhy] = useWhy();
    const card = picked[0];

    if (view.summary) {
      const row = view.summary.rows.find((r) => r.id === me.id)!;
      return (
        <Rest
          title={table.results ? table.results.headline : row.right ? `Spot on! +${row.points}` : "Oh heck"}
          sub={
            row.right
              ? `You said ${row.bid} and took ${row.taken}. ${row.total} points in all.`
              : `You said ${row.bid} and took ${row.taken}, so no points. You have ${row.total}.`
          }
        />
      );
    }

    const p = view.players[me.id];
    const myTurn = view.turn === me.id && !view.forced;
    const bidding = mine.bids !== null && !view.forced;
    const canPlay = !!card && !!mine.legal?.includes(card);
    return (
      <PhoneScreen
        actions={
          myTurn && !bidding ? (
            <button
              type="button"
              className="btn btn-gold btn-lg"
              data-testid="play"
              disabled={busy || !canPlay}
              onClick={() => {
                drop();
                void send({ type: "play", card });
              }}
            >
              {canPlay ? `Play the ${cardName(card)}` : "Pick a card"}
            </button>
          ) : undefined
        }
      >
        <Turn mine={myTurn} title={<PlainTurn view={view} table={table} />} />
        {view.phase === "bid" || view.phase === "deal" ? (
          <>
            <div className="flex items-center justify-center gap-3">
              <CardFace card={view.upcard} className="text-[3rem]" />
              <p className="text-mute leading-snug font-semibold">
                <b className="text-paper block text-[1.15rem]">{cap(SUIT_NAMES[view.trumps])} are trumps</b>
                {wantedLine(view)}
              </p>
            </div>
            {bidding && (
              <NumberPicker
                testid="bid"
                columns={view.size > 4 ? 4 : view.size + 1}
                numbers={Array.from({ length: view.size + 1 }, (_, n) => n)}
                blocked={view.forbidden ? [view.forbidden.bid] : []}
                onBlocked={() => tellWhy(view.forbidden!.why)}
                onPick={(n) => !busy && void send({ type: "bid", n })}
              />
            )}
          </>
        ) : (
          <>
            <Facts
              items={[
                { label: "You said", value: p.bid },
                { label: "You have", value: p.taken, tone: p.mark === "exact" ? "mint" : p.mark === "missed" ? "coral" : undefined },
                { label: "Trumps", value: <SuitSign suit={view.trumps} className="inline-block text-[1.4rem]" /> },
              ]}
            />
            <MiniTrick plays={view.trick} table={table} me={me.id} winner={view.winner} empty={myTurn ? "You lead" : "A new trick"} />
          </>
        )}
        <Why why={why} />
        <Hand cards={mine.hand} picked={picked} playable={mine.legal} onTap={tap} onBlocked={() => tellWhy(mine.why ?? "Not that one.")} className="mt-auto" />
      </PhoneScreen>
    );
  },
});

/** The rules write the prompt to whoever is looking. */
function PlainTurn({ view, table }: { view: View; table: TableView }) {
  return <>{plain(view.prompt, table)}</>;
}
