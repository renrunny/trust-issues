"use client";

/** The phone: three cards, what they are worth, and the three things you can do. */

import type { ReactNode } from "react";
import { cardName } from "@/cards/cards";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { plain } from "@/games/_shared/news";
import { PhoneScreen, Rest, Turn, usePicked, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps } from "@/hub/contract";
import { Avatar, Character, cx } from "@/hub/kit";
import { Fist, Lives } from "./art";
import type { Move, MyView, SummaryRow, View, Worth } from "./rules";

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

/** The same two, while it is somebody else's turn: a corner of the table. */
function Table({ view }: { view: View }) {
  return (
    <div className="t31-felt">
      <CardBack />
      {view.top ? <CardFace key={view.top} card={view.top} className="tt-land" /> : <span className="tt-stack-empty" />}
    </div>
  );
}

/** How the hand ended for you. */
function Verdict({ view, table, me, row }: Pick<Props, "view" | "table" | "me"> & { row: SummaryRow }) {
  const won = view.summary!.winners.includes(row.id);
  const title = won ? "31!" : !row.lost ? "Phew!" : row.out ? "That was your last life" : row.lost === 2 ? "Two lives gone" : "One life gone";
  return (
    <Rest title={<span className={cx(won ? "text-gold text-[4rem]" : row.lost ? "text-coral" : "text-mint")}>{title}</span>} sub={plain(view.prompt, table)}>
      <Lives left={row.lives} of={view.maxLives} lost={row.lost} className="mt-1 text-[4rem]" />
      <Character index={me.avatar} mood={won ? "win" : row.lost ? "shock" : "happy"} className="mt-3 text-[9rem]" />
    </Rest>
  );
}

/** Out of lives, but the others play on. */
function Watching({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  return (
    <Rest title="You are out" sub={plain(view.prompt, table)}>
      <Character index={me.avatar} mood="sad" className="text-[5.4rem]" />
      <ul className="t31-left" aria-label="Still in">
        {table.seats
          .filter((s) => !view.players[s.id].out)
          .map((s) => (
            <li key={s.id}>
              <Avatar index={s.avatar} className="text-[1.3rem]" />
              {s.name}
              <Lives left={view.players[s.id].lives} of={view.maxLives} className="ml-auto text-[2.2rem]" />
            </li>
          ))}
      </ul>
    </Rest>
  );
}

export function ThirtyOnePhone({ view, table, me, send, busy }: Props) {
  const { mine, summary } = view;
  const [picked, tap, drop] = usePicked(mine?.hand ?? []);
  const [why, tellWhy] = useWhy();
  const row = summary?.rows.find((r) => r.id === me.id);

  if (row) return <Verdict view={view} table={table} me={me} row={row} />;
  if (!mine) return <Watching view={view} table={table} me={me} />;

  const throwing = mine.legal !== null;
  const card = throwing ? picked[0] : undefined;
  return (
    <PhoneScreen
      className={cx("t31-phone", throwing && "t31-throwing")}
      actions={
        throwing ? (
          <button
            type="button"
            className="btn btn-gold btn-lg t31-throw"
            data-testid="throw"
            disabled={busy || !card}
            onClick={() => {
              drop();
              void send({ type: "discard", card: card! });
            }}
          >
            {card ? `Throw away the ${cardName(card)}` : "Tap a card to throw away"}
          </button>
        ) : mine.canKnock ? (
          <button type="button" className="btn t31-knock" data-testid="knock" disabled={busy} onClick={() => void send({ type: "knock" })}>
            <Fist className="text-[2.6rem]" />
            <span>
              Knock with {mine.worth.short}
              <small>Everybody else gets one last turn.</small>
            </span>
          </button>
        ) : undefined
      }
    >
      <Turn mine={view.turn === me.id} title={plain(view.prompt, table)} />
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
        <Lives left={view.players[me.id].lives} of={view.maxLives} className="text-[3rem]" />
      </Count>
      {mine.pile ? <Sources mine={mine} pile={mine.pile} busy={busy} send={send} /> : !throwing && <Table view={view} />}
    </PhoneScreen>
  );
}
