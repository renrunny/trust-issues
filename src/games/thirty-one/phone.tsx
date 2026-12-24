"use client";

/** The phone: three cards, what they are worth, and the three things you can do. */

import type { ReactNode } from "react";
import { cardName } from "@/cards/cards";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { plain } from "@/games/_shared/news";
import { PhoneScreen, Rest, Turn, usePicked, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps } from "@/hub/contract";
import { Fist, Lives } from "./art";
import type { Move, MyView, SummaryRow, View, Worth } from "./rules";

type Props = PhoneProps<View, Move>;

/** "24 in spades", with the number as large as it matters, and your lives next to it. */
function Count({ worth, note, children }: { worth: Worth; note?: string; children?: ReactNode }) {
  return (
    <div className="t31-count">
      <p>
        <b className="font-display">{worth.short}</b>
        <span>
          {note && <small>{note}</small>}
          {worth.text.slice(worth.short.length + 1)} {worth.suit && <SuitSign suit={worth.suit} />}
        </span>
      </p>
      {children}
    </div>
  );
}

/** The two places a card can come from, as they lie on the table. */
function Sources({ view, mine, busy, send }: { view: View; mine: MyView; busy: boolean; send: Props["send"] }) {
  const { pile } = mine;
  if (!pile) {
    return (
      <div className="t31-sources">
        <span>
          <CardBack />
        </span>
        <span>{view.top ? <CardFace card={view.top} /> : <span className="tt-stack-empty" />}</span>
      </div>
    );
  }
  return (
    <div className="t31-sources">
      <button type="button" data-testid="take" disabled={busy} onClick={() => void send({ type: "draw", from: "pile" })}>
        <CardFace decorative card={pile.card} />
        <span>
          Take the {cardName(pile.card)}
          <small data-good={pile.helps ? "" : undefined}>{pile.text}</small>
        </span>
      </button>
      <button type="button" data-testid="draw" disabled={busy} onClick={() => void send({ type: "draw", from: "stock" })}>
        <CardBack />
        <span>
          Take a hidden card
          <small>Could be anything.</small>
        </span>
      </button>
    </div>
  );
}

/** How the hand ended for you. */
function Verdict({ view, table, row }: Pick<Props, "view" | "table"> & { row: SummaryRow }) {
  const title = view.summary!.winners.includes(row.id) ? "31!" : !row.lost ? "Safe!" : row.out ? "That was your last life" : row.lost === 2 ? "Two lives gone" : "One life gone";
  return (
    <Rest title={title} sub={plain(view.prompt, table)}>
      <Lives left={row.lives} of={view.maxLives} lost={row.lost} className="mt-1 text-[4.6rem]" />
      <span className="mt-3 flex gap-2 text-[4.8rem]">
        {row.cards.map((card) => (
          <CardFace key={card} card={card} dim={!row.worth.cards.includes(card)} />
        ))}
      </span>
    </Rest>
  );
}

export function ThirtyOnePhone({ view, table, me, send, busy }: Props) {
  const { mine, summary } = view;
  const [picked, tap, drop] = usePicked(mine?.hand ?? []);
  const [why, tellWhy] = useWhy();
  const row = summary?.rows.find((r) => r.id === me.id);

  if (row) return <Verdict view={view} table={table} row={row} />;
  if (!mine) return <Rest title="You are out" sub={plain(view.prompt, table)} />;

  const throwing = mine.legal !== null;
  const card = throwing ? picked[0] : undefined;
  const lives = <Lives left={view.players[me.id].lives} of={view.maxLives} className="text-[2.6rem]" />;
  return (
    <PhoneScreen
      className="t31-phone"
      actions={
        throwing ? (
          <button
            type="button"
            className="btn btn-gold btn-lg"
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
            <Fist className="text-[2.4rem]" /> Knock with {mine.worth.short}
          </button>
        ) : undefined
      }
    >
      <Turn mine={view.turn === me.id} title={plain(view.prompt, table)} />
      <Hand
        key={view.handNo}
        size="6.6rem"
        cards={mine.hand}
        picked={card ? [card] : []}
        playable={mine.legal}
        fresh={mine.drawn ? [mine.drawn] : view.phase === "deal" ? mine.hand : []}
        onTap={tap}
        onBlocked={() => tellWhy(mine.why ?? "Not that one.")}
      />
      <Count worth={card ? mine.after![card] : mine.worth} note={throwing ? (card ? "leaves you" : "up to") : undefined}>
        {lives}
      </Count>
      {throwing ? <Why why={why} /> : <Sources view={view} mine={mine} busy={busy} send={send} />}
    </PhoneScreen>
  );
}
