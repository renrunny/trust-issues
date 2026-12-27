"use client";

/** Oh Heck on the TV and on the phones. */

import { useState } from "react";
import { cardName, SUIT_NAMES } from "@/cards/cards";
import { CardFace, SuitSign } from "@/components/cards/CardFace";
import { defineClient, type PhoneProps, type SeatView, type TableView } from "@/hub/contract";
import { Avatar, cx, listNames, signed } from "@/hub/kit";
import { Hand } from "@/games/_shared/Hand";
import { Line, plain } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { Facts, MiniTrick, NumberPicker, PhoneScreen, Rest, Turn, usePicked, useWhy, waitingFor, Why } from "@/games/_shared/Phone";
import { TrickPile } from "@/games/_shared/Table";
import { Fact, RoundTable, ScoreSheet, Stage } from "@/games/_shared/Tv";
import { Pocket } from "./pocket";
import type { Move, PlayerView, View } from "./rules";
import "./oh-heck.css";

const EDGES = { open: undefined, exact: "var(--color-mint)", missed: "var(--color-coral)" } as const;

/** "wants 3" or "wants none", then "1 of 3". */
function progress(p: PlayerView): string {
  if (p.bid === null) return `${p.score} points`;
  return p.taken === 0 ? `wants ${p.bid || "none"}` : `${p.taken} of ${p.bid}`;
}

/** Under the trump card: how many tricks there are, and how many people want. */
function wantedLine(view: View): string {
  const all = view.size === 1 ? "one trick to win" : `${view.size} tricks to win`;
  if (view.wanted === null) return cap(all);
  if (view.surplus === null) return `${view.wanted} wanted so far, ${all}`;
  if (view.surplus === 0) return `${view.wanted} wanted, ${all}. Everybody could be right.`;
  return view.surplus > 0 ? `${view.wanted} wanted, only ${all}` : `Only ${view.wanted} wanted, ${all}`;
}

/** The face somebody bet against, and what came of it. */
function Bet({ on, points, table }: { on: string; points: number; table: TableView }) {
  return (
    <span className="inline-flex items-center justify-center gap-2 align-middle">
      <Avatar index={table.who(on).avatar} mood={points > 0 ? "sad" : "win"} className="text-[1.5rem]" />
      <span className={points > 0 ? "text-mint" : "text-coral"}>{signed(points)}</span>
    </span>
  );
}

function Scores({ view, table }: { view: View; table: TableView }) {
  const s = view.summary!;
  const bets = s.rows.some((r) => r.grudge);
  return (
    <ScoreSheet
      table={table}
      title={table.results?.headline ?? <Line text={s.line} table={table} />}
      sub={table.over ? undefined : `Next: ${s.next === 1 ? "one card" : `${s.next} cards`} each`}
      columns={bets ? ["Said", "Took", "Bet against"] : ["Said", "Took"]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [r.bid, r.taken, ...(bets ? [r.grudge ? <Bet key="bet" on={r.grudge.on} points={r.grudge.points} table={table} /> : ""] : [])],
        change: r.points,
        total: r.total,
        mark: r.right ? "good" : r.points > 0 ? undefined : "bad",
      }))}
    />
  );
}

/** Whose plate is lit: also while a last card plays itself, when the table waits for nobody. */
const isUp = (view: View, seat: SeatView): boolean => seat.waiting || view.turn === seat.id;

/** What somebody says out loud. While the numbers are secret, only that they have one. */
function saying(view: View, id: string) {
  const { bid } = view.players[id];
  const talking = view.phase === "bid" || view.phase === "reveal" || view.phase === "ready" || view.phase === "grudge";
  if (!talking) return undefined;
  if (bid !== null) return bid === 0 ? "None!" : bid;
  return view.answered.includes(id) ? "?" : undefined;
}

/** All numbers have just been turned over: do they add up? */
function Sum({ view }: { view: View }) {
  const off = view.surplus !== 0;
  return (
    <div className="oh-sum" data-off={off ? "" : undefined}>
      <p>
        <b>{view.wanted}</b> wanted
      </p>
      <p>
        <b>{view.size}</b> to win
      </p>
      <p className="oh-verdict">{off ? "Somebody is going to be wrong." : "It adds up."}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* On the phone                                                        */
/* ------------------------------------------------------------------ */

/** Everybody else, to bet against. Tapping the same face again takes the bet back. */
function Rivals({ ids, on, onPick, table, said }: { ids: readonly string[]; on: string | null; onPick: (id: string | null) => void; table: TableView; said?: (id: string) => string }) {
  return (
    <div className="oh-rivals" role="group" aria-label="Bet against somebody">
      {ids.map((id) => {
        const p = table.who(id);
        return (
          <button key={id} type="button" data-testid={`grudge-${id}`} aria-pressed={on === id} onClick={() => onPick(on === id ? null : id)}>
            <Avatar index={p.avatar} mood={on === id ? "shock" : "idle"} className="text-[1.55rem]" />
            <span>{p.name}</span>
            {said && <b>{said(id)}</b>}
          </button>
        );
      })}
    </div>
  );
}

type Props = PhoneProps<View, Move>;

/** Everybody says a number at the same time, and may hold a grudge along with it. */
function SayAtOnce({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [n, setN] = useState(mine.bid);
  const [on, setOn] = useState(mine.grudge);
  const said = view.answered.includes(me.id);
  const same = said && n === mine.bid && on === mine.grudge;
  const bet = on ? `, ${table.who(on).name} will miss` : "";
  return (
    <PhoneScreen
      actions={
        <button
          type="button"
          className="btn btn-gold btn-lg"
          data-testid="say"
          disabled={busy || n === null || same}
          onClick={() => void send({ type: "bid", n: n!, grudge: on })}
        >
          {n === null ? "Pick a number" : same ? waitingFor(table, me.id) : `${said ? "Change to" : "Say"} ${n || "none"}${bet}`}
        </button>
      }
    >
      <Turn mine={!said} title={said ? `You say ${mine.bid || "none"}` : "How many will you win?"} />
      <p className="oh-trumps">
        <SuitSign suit={view.trumps} className="text-[1.35rem]" /> {cap(SUIT_NAMES[view.trumps])} are trumps. {cap(view.size === 1 ? "one trick" : `${view.size} tricks`)}.
      </p>
      <NumberPicker testid="bid" columns={view.size > 4 ? 4 : view.size + 1} numbers={mine.bids!} picked={n} onPick={setN} />
      {mine.rivals && (
        <>
          <p className="oh-ask">
            Who will miss? <span>5 points, or 5 off</span>
          </p>
          <Rivals ids={mine.rivals} on={on} onPick={setOn} table={table} />
        </>
      )}
      <Hand cards={mine.hand} picked={[]} playable={mine.hand} className="mt-auto" />
    </PhoneScreen>
  );
}

/** With bids in turn, the bets come after them. */
function HoldGrudge({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [on, setOn] = useState(mine.grudge);
  const said = view.answered.includes(me.id);
  const same = said && on === mine.grudge;
  return (
    <PhoneScreen
      actions={
        <button type="button" className="btn btn-gold btn-lg" data-testid="say" disabled={busy || same} onClick={() => void send({ type: "grudge", on })}>
          {same ? waitingFor(table, me.id) : on ? `Bet that ${table.who(on).name} will miss` : "Bet on nobody"}
        </button>
      }
    >
      <Turn mine={!said} title={!said ? "Who won\u2019t get it right?" : mine.grudge ? `You bet against ${table.who(mine.grudge).name}` : "You bet on nobody"} />
      <Trumps view={view} />
      <p className="oh-ask">
        <span>5 points if they miss, 5 off if they get it exactly right.</span>
      </p>
      <Rivals ids={mine.rivals!} on={on} onPick={setOn} table={table} said={(id) => `says ${view.players[id].bid || "none"}`} />
      <Hand cards={mine.hand} picked={[]} playable={mine.hand} className="mt-auto" />
    </PhoneScreen>
  );
}

function Trumps({ view }: { view: View }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <CardFace card={view.upcard} className="text-[2.7rem]" />
      <p className="text-mute leading-snug font-semibold">
        <b className="text-paper block text-[1.15rem]">{cap(SUIT_NAMES[view.trumps])} are trumps</b>
        {wantedLine(view)}
      </p>
    </div>
  );
}

/** How the hand went for me, and who thought it wouldn't. */
function MyScore({ view, table, me }: Props) {
  const rows = view.summary!.rows;
  const row = rows.find((r) => r.id === me.id)!;
  const against = rows.filter((r) => r.grudge?.on === me.id).map((r) => table.who(r.id).name);
  const bet = row.grudge;
  return (
    <Rest
      title={table.results ? table.results.headline : row.right ? `Spot on! ${signed(row.earned)}` : "Oh heck"}
      sub={`You said ${row.bid || "none"} and took ${row.taken || "none"}${row.right ? "" : ", so nothing for that"}. ${table.over ? "You finish with" : "You have"} ${row.total}.`}
    >
      {bet && (
        <p className={cx("oh-bet", bet.missed ? "text-mint" : "text-coral")}>
          <Avatar index={table.who(bet.on).avatar} mood={bet.missed ? "sad" : "win"} className="text-[1.9rem]" />
          {bet.missed ? `${table.who(bet.on).name} missed, as you said. ${signed(bet.points)}` : `${table.who(bet.on).name} got it exactly right. ${signed(bet.points)}`}
        </p>
      )}
      {against.length > 0 && <p className="text-mute text-[1.05rem] font-semibold text-balance">{`${listNames(against)} bet against you${row.right ? ", and paid for it" : ""}.`}</p>}
    </Rest>
  );
}

/** The rules write the prompt to whoever is looking. */
function PlainTurn({ view, table }: { view: View; table: TableView }) {
  return <>{plain(view.prompt, table)}</>;
}

export default defineClient<View, Move>({
  Tv({ view, table }) {
    const adding = view.phase === "score" || view.phase === "over";
    return (
      <div className="oh-tv">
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
              active: isUp(view, seat),
              says: saying(view, seat.id),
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
          ) : view.phase === "reveal" || view.phase === "ready" ? (
            <Sum view={view} />
          ) : (
            <div className={cx("flex items-center", table.seats.length > 5 ? "gap-5" : "gap-8")}>
              <CardFace card={view.upcard} className={cx("tt-land", table.seats.length > 5 ? "text-[5.6rem]" : "text-[7.5rem]")} />
              <div className={cx("text-left", table.seats.length > 5 ? "max-w-[15rem]" : "max-w-[16rem]")}>
                <p className="font-display text-[2.4rem] leading-none font-extrabold">{cap(SUIT_NAMES[view.trumps])} are trumps</p>
                <p className="text-mute mt-3 text-[1.6rem] leading-snug font-bold text-balance">
                  {view.phase === "bid" && view.turn === null ? "Everybody picks a number in secret." : view.phase === "grudge" ? "Who will get it wrong? Bet in secret." : wantedLine(view)}
                </p>
              </div>
            </div>
          )}
        </RoundTable>
      </Stage>
      </div>
    );
  },

  Phone(props) {
    const { view } = props;
    if (view.summary) return <MyScore {...props} />;
    if (view.phase === "bid" && view.mine!.bids && view.turn === null) return <SayAtOnce key={view.handNo} {...props} />;
    if (view.phase === "grudge") return <HoldGrudge key={view.handNo} {...props} />;
    return <Playing {...props} />;
  },

  Pocket,
});

/** Bidding in turn, and the tricks. */
function Playing({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [picked, tap, drop] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const card = picked[0];
  const p = view.players[me.id];
  const myTurn = view.turn === me.id && !view.forced;
  const bidding = mine.bids !== null && !view.forced;
  const canPlay = !!card && !!mine.legal?.includes(card);
  const tricks = view.phase === "play" || view.phase === "trick";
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
      {tricks ? (
        <>
          <Facts
            items={[
              { label: "You said", value: p.bid || "none" },
              { label: "You have", value: p.taken, tone: p.mark === "exact" ? "mint" : p.mark === "missed" ? "coral" : undefined },
              { label: "Trumps", value: <SuitSign suit={view.trumps} className="inline-block text-[1.4rem]" /> },
              ...(mine.grudge ? [{ label: "Will miss", value: <Avatar index={table.who(mine.grudge).avatar} className="inline-block text-[0.95rem]" /> }] : []),
            ]}
          />
          <MiniTrick plays={view.trick} table={table} me={me.id} winner={view.winner} empty={myTurn ? "You lead" : "A new trick"} />
        </>
      ) : (
        <>
          <Trumps view={view} />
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
      )}
      <Why why={why} />
      <Hand cards={mine.hand} picked={picked} playable={mine.legal} onTap={tap} onBlocked={() => tellWhy(mine.why ?? "Not that one.")} className="mt-auto" />
    </PhoneScreen>
  );
}
