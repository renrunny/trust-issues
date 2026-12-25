"use client";

/** The phone: three cards, what they are worth, and the three things you can do. */

import { useState, type ReactNode } from "react";
import { cardName, type Card } from "@/cards/cards";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { plain } from "@/games/_shared/news";
import { PhoneScreen, Rest, Turn, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps } from "@/hub/contract";
import { Avatar, Character, cx, listNames } from "@/hub/kit";
import { Fist, Lives } from "./art";
import type { Move, MyView, SummaryRow, View, Worth } from "./rules";
import { allUp, useBeats } from "./timing";

type Props = PhoneProps<View, Move>;

/** "24 in spades", with the number as large as it matters. */
function Count({ worth, note, children }: { worth: Worth; note?: string; children?: ReactNode }) {
  return (
    <div className="t31-count">
      <div>
        {note && <small>{note}</small>}
        <p data-long={worth.suit ? undefined : ""}>
          <b className="font-display">{worth.short}</b>
          <span>
            {worth.suit && <SuitSign suit={worth.suit} className="text-[1.6rem]" />}
            {worth.text.slice(worth.short.length + 1)}
          </span>
        </p>
      </div>
      {children}
    </div>
  );
}

/** The two places a card can come from, in the order in which they lie on the TV. */
function Sources({ mine, pile, busy, send }: { mine: MyView; pile: NonNullable<MyView["pile"]>; busy: boolean; send: Props["send"] }) {
  return (
    <div className="t31-sources" data-roomy={mine.canKnock ? undefined : ""}>
      <button type="button" data-testid="draw" disabled={busy} onClick={() => void send({ type: "draw", from: "stock" })}>
        <CardBack />
        <span>
          Take a hidden card
          <small>Could be anything.</small>
        </span>
      </button>
      <button type="button" data-testid="take" disabled={busy} onClick={() => void send({ type: "draw", from: "pile" })}>
        <CardFace decorative card={pile.card} />
        <span>
          Take the {cardName(pile.card)}
          <small data-good={pile.helps ? "" : undefined}>{pile.text}</small>
        </span>
      </button>
    </div>
  );
}

/** The same two, while it is somebody else's turn: a corner of the table, red after a knock as on the TV. */
function Table({ view }: { view: View }) {
  return (
    <div className="t31-felt" data-tense={view.knock ? "" : undefined}>
      <CardBack />
      {view.top ? <CardFace key={view.top} card={view.top} className="tt-land" /> : <span className="tt-stack-empty" />}
    </div>
  );
}

/** Knocking can cost two lives, so it takes a second tap. This is what you agree to. */
function Sure({ worth, lives }: { worth: Worth; lives: number }) {
  const price = lives > 2 ? "it costs you two lives" : lives === 2 ? "it costs you both your lives" : "that was your last life";
  return (
    <div className="t31-sure">
      <Fist className="text-[5.6rem]" />
      <p>
        <b className="font-display">Knock with {worth.short}?</b>
        Everybody else gets one last turn. If your hand is still the lowest then, {price}.
      </p>
    </div>
  );
}

/** While hands go up on the TV, no phone says how it ends. */
function suspense({ view, table }: Pick<Props, "view" | "table">): string {
  const { winners } = view.summary!;
  return winners.length ? `${listNames(winners.map((id) => table.who(id).name))} ${winners.length > 1 ? "have" : "has"} 31!` : "All hands up! Look at the TV.";
}

/** The candles that are about to go out still burn for as long as that. */
const burning = (view: View, id: string): number => view.summary?.rows.find((r) => r.id === id)?.lost ?? 0;

/** How the hand ended for you. What it cost is in the line below and in the candles. */
function Verdict({ view, table, me, row }: Pick<Props, "view" | "table" | "me"> & { row: SummaryRow }) {
  const won = view.summary!.winners.includes(row.id);
  const title = won ? "31!" : !row.lost ? "Phew!" : row.out ? "Lights out!" : row.lost === 2 ? "Double ouch!" : "Ouch!";
  return (
    <Rest title={<span className={cx(won ? "text-gold text-[4rem]" : row.lost ? "text-coral" : "text-mint")}>{title}</span>} sub={plain(view.prompt, table)}>
      <Lives left={row.lives} of={view.maxLives} lost={row.lost} className="mt-6 text-[4rem]" />
      <Character index={me.avatar} mood={won ? "win" : row.lost ? "shock" : "happy"} className="mt-3 text-[9rem]" />
    </Rest>
  );
}

/** Out of lives, but the others play on. */
function Watching({ view, table, me, line, shown }: Pick<Props, "view" | "table" | "me"> & { line: string; shown: boolean }) {
  const lives = (id: string) => view.players[id].lives + (shown ? 0 : burning(view, id));
  return (
    <Rest title="You are out" sub={line}>
      <Character index={me.avatar} mood="sad" className="text-[5.4rem]" />
      <ul className="t31-left" aria-label="Still in">
        {table.seats
          .filter((s) => lives(s.id))
          .map((s) => (
            <li key={s.id}>
              <Avatar index={s.avatar} className="text-[1.3rem]" />
              {s.name}
              <Lives left={lives(s.id)} of={view.maxLives} className="ml-auto text-[2.2rem]" />
            </li>
          ))}
      </ul>
    </Rest>
  );
}

export function ThirtyOnePhone({ view, table, me, send, busy }: Props) {
  const { mine, summary } = view;
  const row = summary?.rows.find((r) => r.id === me.id);
  const shown = useBeats(table.step, view.phase === "show" ? [allUp(summary)] : []) > 0 || view.phase === "over" || !!summary?.winners.includes(me.id);
  // What has been tapped but not done yet belongs to this very moment: the next one starts afresh.
  const [tapped, setTapped] = useState<{ step: string; what: Card | "knock" } | null>(null);
  const [why, tellWhy] = useWhy();
  const line = summary && !shown ? suspense({ view, table }) : plain(view.prompt, table);

  if (row && shown) return <Verdict view={view} table={table} me={me} row={row} />;
  if (!mine) return <Watching view={view} table={table} me={me} line={line} shown={shown} />;

  const now = tapped?.step === table.step ? tapped.what : null;
  const tap = (what: Card | "knock") => setTapped(now === what ? null : { step: table.step, what });
  const throwing = mine.legal !== null;
  const card = mine.legal?.find((c) => c === now);
  const sure = mine.canKnock && now === "knock";
  const lives = view.players[me.id].lives + burning(view, me.id);
  return (
    <PhoneScreen
      className={cx("t31-phone", throwing && "t31-throwing")}
      actions={
        throwing ? (
          <button type="button" className="btn btn-gold btn-lg t31-throw" data-testid="throw" disabled={busy || !card} onClick={() => void send({ type: "discard", card: card! })}>
            {card ? `Throw away the ${cardName(card)}` : "Tap a card to throw away"}
          </button>
        ) : sure ? (
          <>
            <button type="button" className="btn btn-lg t31-throw" data-testid="knock-no" disabled={busy} onClick={() => setTapped(null)}>
              Not yet
            </button>
            <button type="button" className="btn btn-gold btn-lg t31-throw" data-testid="knock-yes" disabled={busy} onClick={() => void send({ type: "knock" })}>
              Knock!
            </button>
          </>
        ) : mine.canKnock ? (
          <button type="button" className="btn t31-knock" data-testid="knock" disabled={busy} onClick={() => tap("knock")}>
            <Fist className="text-[2.6rem]" />
            Knock with {mine.worth.short}
          </button>
        ) : undefined
      }
    >
      <Turn mine={view.turn === me.id} title={line} />
      <Hand
        key={view.handNo}
        size={throwing ? "7.4rem" : "6.7rem"}
        cards={mine.hand}
        picked={card ? [card] : []}
        playable={mine.legal}
        fresh={mine.drawn ? [mine.drawn] : view.phase === "deal" ? mine.hand : []}
        onTap={tap}
        onBlocked={() => tellWhy(mine.why ?? "Not that one.")}
      />
      {throwing && <Why why={why} />}
      <Count worth={card ? mine.after![card] : mine.worth} note={!throwing ? undefined : card ? "Leaves you with" : "Worth up to"}>
        <Lives left={lives} of={view.maxLives} className="text-[3rem]" />
      </Count>
      {sure ? <Sure worth={mine.worth} lives={lives} /> : mine.pile ? <Sources mine={mine} pile={mine.pile} busy={busy} send={send} /> : !throwing && <Table view={view} />}
    </PhoneScreen>
  );
}
