"use client";

/** Thirty-One without a TV: everybody's candles along the top, the two piles to take from in the middle, my three cards below. */

import { useState, type CSSProperties, type ReactNode } from "react";
import { cardName, isRed, rankOf, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace, SUIT_COLOURS, SuitSign } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { Line, plain } from "@/games/_shared/news";
import { useWhy } from "@/games/_shared/Phone";
import { cap } from "@/games/_shared/play";
import { PocketMoment, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import { Stack } from "@/games/_shared/Table";
import type { PocketProps, SeatView } from "@/hub/contract";
import { Avatar, Character, Confetti, listNames } from "@/hub/kit";
import { Fist, Lives } from "./art";
import type { Move, SummaryRow, View, Worth } from "./rules";
import { CHEER, useBeats } from "./timing";

type Props = PocketProps<View, Move>;

/** Seconds between one hand going up and the next, from the best down to the one that pays. */
const NEXT = 0.45;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** A card with nothing but its corner, for places where a whole one would be too small to read. */
function Corner({ card }: { card: Card }) {
  const rank = rankOf(card);
  const ink = SUIT_COLOURS[isRed(card) ? "red" : "black"];
  return (
    <span className="t31-pk-corner" role="img" aria-label={cardName(card)} style={{ color: ink }}>
      {rank === "T" ? "10" : rank}
      <SuitSign suit={suitOf(card)} fill="currentColor" />
    </span>
  );
}

/** Lives under the name, and in front of everybody what the others have seen them pick up. */
function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const p = view.players[seat.id];
    const knocking = view.phase === "knock" && p.knocked;
    return {
      sub: p.out ? "out" : <Lives left={p.lives} of={view.maxLives} className="t31-pk-lives" />,
      badge: p.knocked ? <Fist className="t31-pk-badge" /> : undefined,
      badgeName: "Knocked",
      active: view.turn === seat.id || knocking,
      mood: knocking ? "sly" : view.turn === seat.id ? "think" : undefined,
      dim: seat.gone || p.out,
      front: p.holds.length ? (
        <span className="t31-pk-holds">
          {p.holds.map((card) => (
            <Corner key={card} card={card} />
          ))}
        </span>
      ) : undefined,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** What the open card would make of my hand, in one line: "Makes 24 in hearts", "Three sixes: 30½". */
const promise = ({ helps, worth, text }: NonNullable<NonNullable<View["mine"]>["pile"]>): string =>
  helps && !worth.suit ? `${cap(worth.text.split(" with ")[1])}: ${worth.short}` : text.replace(/\.$/, "");

/** The stock and the discards. On my turn they are the buttons to take from. Otherwise cards come and go to whoever moves them. */
function Piles({ view, table, send, busy }: Omit<Props, "me" | "tv">) {
  const [covered] = useCover();
  const { last, top } = view;
  const pile = view.mine?.pile ?? null;
  const seat = table.seats.findIndex((s) => s.id === last.who);
  const n = table.seats.length;
  const from = { "--dx": seat < 0 ? 0 : seat - (n - 1) / 2, "--n": n } as CSSProperties;
  const take = (which: "stock" | "pile") => void send({ type: "draw", from: which });
  return (
    <div className="t31-pk-piles" data-can={pile ? "" : undefined} data-tense={view.knock ? "" : undefined} style={from}>
      <button type="button" data-testid="draw" aria-label="Take a hidden card" disabled={!pile || busy} onClick={() => take("stock")}>
        <span className="t31-pk-pile">
          <Stack back count={view.stock} size="1em" />
          {last.kind === "draw" && (
            <span key={last.n} className="t31-pk-goes" aria-hidden>
              <CardBack />
            </span>
          )}
        </span>
        <small>{pile ? "Take a hidden card" : "\u00a0"}</small>
      </button>
      <button type="button" data-testid="take" aria-label={top ? `Take the ${cardName(top)}` : undefined} disabled={!pile || busy} onClick={() => take("pile")}>
        <span className="t31-pk-pile">
          {top ? (
            <span key={top} className={last.kind === "throw" && last.card === top ? "t31-pk-comes" : undefined}>
              <CardFace card={top} />
            </span>
          ) : (
            <span className="tt-stack-empty" />
          )}
          {last.kind === "take" && last.card && (
            <span key={last.n} className="t31-pk-goes" aria-hidden>
              <CardFace decorative card={last.card} />
            </span>
          )}
        </span>
        {/* What it does for me is mine to know. */}
        <small data-good={pile?.helps && !covered ? "" : undefined}>{!pile ? "\u00a0" : covered ? "Take this one" : promise(pile)}</small>
      </button>
    </div>
  );
}

/** Knocking can cost two lives, so it takes a second tap. This is what you agree to. */
function Sure({ lives }: { lives: number }) {
  const price = lives > 2 ? "it costs you two lives" : lives === 2 ? "it costs you both your lives" : "that was your last life";
  return (
    <div className="t31-pk-sure">
      <Fist />
      <p>Everybody else gets one last turn. If your hand is still the lowest then, {price}.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My own part                                                         */
/* ------------------------------------------------------------------ */

/** What my cards count, as large as it matters. */
function Count({ worth, note }: { worth: Worth; note: string }) {
  return (
    <p className="t31-pk-count" aria-label={worth.text}>
      <small>{note}</small>
      <b data-long={worth.suit ? undefined : ""}>{worth.short}</b>
      {worth.suit ? <SuitSign suit={worth.suit} /> : <small>three alike</small>}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* All hands up                                                        */
/* ------------------------------------------------------------------ */

function Row({ row, view, table, me, up, told, cheer }: Pick<Props, "view" | "table"> & { row: SummaryRow; me: string; up: boolean; told: boolean; cheer: boolean }) {
  const { counts, winners } = view.summary!;
  const won = winners.includes(row.id);
  const pays = told && row.lost > 0;
  return (
    <li data-me={row.id === me ? "" : undefined} data-pays={pays && !cheer ? "" : undefined} data-won={won ? "" : undefined} data-down={up ? undefined : ""}>
      <span>
        <Avatar index={table.who(row.id).avatar} mood={!told ? "idle" : won ? "win" : row.out ? "sad" : pays ? "shock" : "happy"} />
        {row.knocked && (
          <em role="img" aria-label="Knocked">
            <Fist className="t31-pk-badge" />
          </em>
        )}
      </span>
      <span className="t31-pk-who">
        <b>{row.id === me ? "You" : table.who(row.id).name}</b>
        <span className="t31-pk-worth" aria-label={up ? row.worth.text : undefined}>
          {up && (
            <>
              {row.worth.short}
              {row.worth.suit && <SuitSign suit={row.worth.suit} />}
            </>
          )}
        </span>
      </span>
      <span className="t31-pk-cards">
        {row.cards.map((card) => (up ? <CardFace key={card} card={card} dim={!row.worth.cards.includes(card)} /> : <CardBack key={card} />))}
      </span>
      <Lives key={told ? "after" : "before"} left={told ? row.lives : row.lives + row.lost} of={view.maxLives} lost={told && counts ? row.lost : 0} />
    </li>
  );
}

/** 31: the whole phone belongs to whoever has it, for a moment. */
function Cheer({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { winners, dealt, rows } = view.summary!;
  const alone = winners.length === 1;
  const names = listNames(winners.map((id) => (id === me.id ? "you" : table.who(id).name)));
  return (
    <div className="t31-pk-cheer" role="status">
      {!table.calm && <Confetti />}
      <div className="flex">
        {winners.slice(0, 3).map((id) => (
          <Character key={id} index={table.who(id).avatar} mood="win" className={alone ? "text-[8rem]" : "text-[5.5rem]"} />
        ))}
      </div>
      <h1>31!</h1>
      <p>
        for {names}
        {dealt && ", straight from the deal"}
      </p>
      {alone && (
        <span>
          {rows
            .find((r) => r.id === winners[0])!
            .cards.map((card) => (
              <CardFace key={card} card={card} />
            ))}
        </span>
      )}
    </div>
  );
}

/** Who has the stage above the hands: the one who knocked, until it is clear who pays for it. With many people the hands need the room. */
function OnStage({ view, table, told }: Pick<Props, "view" | "table"> & { told: boolean }) {
  const { rows, winners, knocker } = view.summary!;
  if (rows.length > 4) return null;
  const pay = rows.filter((r) => r.lost > 0);
  const who = !told || !(winners.length || pay.length) ? (knocker ? [{ id: knocker, mood: "sly" as const }] : []) : winners.length ? winners.map((id) => ({ id, mood: "win" as const })) : pay.map((r) => ({ id: r.id, mood: r.out ? ("sad" as const) : ("shock" as const) }));
  return (
    <div className="t31-pk-stage" aria-hidden>
      {who.map(({ id, mood }) => (
        <Character key={`${id}${told}`} index={table.who(id).avatar} mood={mood} />
      ))}
    </div>
  );
}

/** What the hand did to the match. About me it is said to me. */
function noteFor(view: View, me: string): string | null {
  const { rows, note, nextDealer } = view.summary!;
  const mine = rows.find((r) => r.id === me);
  if (!note || !mine?.lost || !nextDealer || rows.some((r) => r.id !== me && r.out)) return note;
  if (mine.out) return "From here on you can enjoy the show.";
  return mine.lives === 1 ? "You are down to your last candle." : note;
}

/** Everybody's hand, best first. They go up one by one, so the one that pays comes last. */
function Hands({ view, table, me }: Props) {
  const summary = view.summary!;
  const { rows } = summary;
  const cheer = summary.reason === "31";
  const at = cheer ? [CHEER] : [...rows.map((_, i) => 0.6 + i * NEXT), 1 + rows.length * NEXT];
  const beat = useBeats(table.step, at);
  const told = beat >= at.length;
  if (cheer && !told) return <Cheer view={view} table={table} me={me} />;
  const mine = rows.find((r) => r.id === me.id);
  const title = !told ? "All hands up!" : mine?.lost || summary.winners.includes(me.id) ? view.prompt : summary.line;
  const note = told && noteFor(view, me.id);
  return (
    <div className="t31-pk-hands" data-n={rows.length} style={{ "--puff": "0.35s" } as CSSProperties}>
      <OnStage view={view} table={table} told={told} />
      <div role="status">
        <h1>
          <Line text={title} table={table} />
        </h1>
        {note && (
          <p>
            <Line text={note} table={table} />
          </p>
        )}
      </div>
      <ol>
        {rows.map((row, i) => (
          <Row key={row.id} row={row} view={view} table={table} me={me.id} up={cheer || beat > i} told={told} cheer={cheer} />
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The line above my cards                                             */
/* ------------------------------------------------------------------ */

/** One line, whoever it is about, or my cards would move. What they are doing is in the news and on the table. */
function askOf({ view, table, me }: Props): string {
  const { phase, turn, knock, next } = view;
  if (phase === "knock") return knock!.who === me.id ? "No way back now." : view.players[me.id].lastTurn ? "You get one last turn." : plain(view.prompt, table);
  if (!turn) return plain(view.prompt, table);
  if (turn === me.id) return knock && phase === "draw" ? "Last turn. Take a card." : plain(view.prompt, table);
  const name = `${table.who(turn).name}\u2019s`;
  return `${name} ${knock ? "last " : ""}turn.${next === me.id ? " You\u2019re next." : ""}`;
}

/* ------------------------------------------------------------------ */
/* The screen                                                          */
/* ------------------------------------------------------------------ */

export function Pocket(props: Props) {
  const { view, table, me, send, busy } = props;
  const { mine, knock } = view;
  // What has been tapped but not done yet belongs to this very moment: the next one starts afresh.
  const [tapped, setTapped] = useState<{ step: string; what: Card | "knock" } | null>(null);
  const [why, tellWhy] = useWhy();
  const [covered] = useCover();
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Hands {...props} />} />;

  const now = tapped?.step === table.step ? tapped.what : null;
  const tap = (what: Card | "knock") => setTapped(now === what ? null : { step: table.step, what });
  const throwing = !!mine?.legal;
  const card = mine?.legal?.find((c) => c === now);
  const sure = !!mine?.canKnock && now === "knock";

  let hand: ReactNode = <p className="t31-pk-out">You are out of candles. The others play on.</p>;
  if (mine) {
    const size = "var(--t31-card)";
    hand = (
      <Secret
        covered={
          <span className="t31-pk-mine">
            <span className="tb-hand" style={{ "--cw": size } as CSSProperties}>
              <span className="tb-row">
                {mine.hand.map((c) => (
                  <span key={c} className="tb-slot">
                    <CardBack />
                  </span>
                ))}
              </span>
            </span>
          </span>
        }
      >
        <div className="t31-pk-mine">
          <Hand
            key={view.handNo}
            size={size}
            cards={mine.hand}
            picked={card ? [card] : []}
            playable={mine.legal}
            fresh={mine.drawn ? [mine.drawn] : view.phase === "deal" ? mine.hand : []}
            onTap={tap}
            onBlocked={() => tellWhy(mine.why ?? "Not that one.")}
          />
          <Count worth={card ? mine.after![card] : mine.worth} note={!throwing ? "You have" : card ? "Leaves you" : "Up to"} />
        </div>
      </Secret>
    );
  }

  const actions = throwing ? (
    <button type="button" className="btn btn-gold btn-lg t31-pk-throw" data-testid="throw" disabled={busy || !card} onClick={() => void send({ type: "discard", card: card! })}>
      {!card ? "Tap a card" : covered ? "Throw it away" : `Throw away the ${cardName(card)}`}
    </button>
  ) : sure ? (
    <>
      <button type="button" className="btn btn-lg" data-testid="knock-no" disabled={busy} onClick={() => setTapped(null)}>
        Not yet
      </button>
      <button type="button" className="btn btn-gold btn-lg" data-testid="knock-yes" disabled={busy} onClick={() => void send({ type: "knock" })}>
        Knock!
      </button>
    </>
  ) : (
    <button type="button" className="btn btn-lg t31-pk-knock" data-testid="knock" style={mine?.canKnock ? undefined : { visibility: "hidden" }} disabled={busy || !mine?.canKnock} onClick={() => tap("knock")}>
      <Fist />
      Knock
    </button>
  );

  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={
        <div className="t31-pk-rail">
          <Rail table={table} me={me.id} front="talk" about={about(view)} />
        </div>
      }
      ask={sure ? "Are you sure?" : askOf(props)}
      why={why}
      hand={hand}
      actions={actions}
      moment={
        view.phase === "knock" && (
          <PocketMoment
            table={table}
            tone="coral"
            who={knock!.who}
            mood="sly"
            title={<span className="t31-pk-knocks">{knock!.forced ? "Has to knock!" : "Knock, knock!"}</span>}
          />
        )
      }
    >
      {sure ? <Sure lives={view.players[me.id].lives} /> : <Piles view={view} table={table} send={send} busy={busy} />}
    </PocketTable>
  );
}
