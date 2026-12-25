"use client";

/** The phone: bidding, playing, and what is left to read between the two. */

import { useState } from "react";
import { cardName, type Card } from "@/cards/cards";
import { Hand } from "@/games/_shared/Hand";
import { Line, plain } from "@/games/_shared/news";
import { by } from "@/games/_shared/play";
import { MiniTrick, NumberPicker, PhoneScreen, Turn, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps, TableView } from "@/hub/contract";
import { cx, signed } from "@/hub/kit";
import type { Mine, Move, SeatLine, View } from "./rules";
import { BagShelf, Road, Sum, verdict } from "./ScorePad";
import { inSide, stillOpen, Tally, twoParts } from "./sides";

type Props = PhoneProps<View, Move> & { mine: Mine };

/** The first sentence is the headline, the rest goes below it. */
function Prompt({ mine, table, turn }: { mine: Mine; table: TableView; turn: boolean }) {
  const [first, rest] = twoParts(mine.say);
  return <Turn mine={turn} title={plain(first.replace(/\.$/, ""), table)} sub={mine.ahead ?? (plain(rest, table) || undefined)} />;
}

/** What the other three have bid, your partner first and in your colour. */
function OtherBids({ view, table, me }: { view: View; table: TableView; me: string }) {
  const at = view.seats.findIndex((s) => s.id === me);
  const [left, partner, right] = [1, 2, 3].map((k) => view.seats[(at + k) % 4]);
  const cell = (s: SeatLine, mate = false) => (
    <li key={s.id} style={inSide(s.side)} data-mate={mate ? "" : undefined}>
      <span>{table.who(s.id).name}</span>
      <b className={cx(s.bid === null && "text-mute")}>{s.bid === null ? "\u2026" : s.bid || "Nil"}</b>
    </li>
  );
  return (
    <ul className="sp-bids" aria-label="Bids so far">
      {cell(left)}
      {cell(partner, true)}
      {cell(right)}
    </ul>
  );
}

const NUMBERS = Array.from({ length: 14 }, (_, n) => n);

/** What comes with the number that is picked, if it takes some courage. */
function warning(n: number | null, partner: number): string | null {
  if (n === 0) return "Not one trick: 100 points. Win any: 100 off.";
  return n !== null && n + partner > 13 ? `${n + partner} between you, but there are only 13.` : null;
}

/** Before the first card. The number only counts once the button is pressed, because a nil by accident is a hundred points. */
export function Bidding({ view, table, me, mine, send, busy }: Props) {
  const [n, setN] = useState<number | null>(null);
  const turn = mine.bids.length > 0;
  const partner = view.seats.find((s) => s.id === mine.partner)!;
  const together = n && partner.bid ? `, that makes ${n + partner.bid}` : "";
  return (
    <PhoneScreen
      className="sp-tight"
      actions={
        turn ? (
          <button type="button" className="btn btn-gold btn-lg" data-testid="bid" disabled={busy || n === null} onClick={() => void send({ type: "bid", tricks: n! })}>
            {n === null ? "Pick a number" : `Bid ${n || "nil"}${together}`}
          </button>
        ) : undefined
      }
    >
      <Prompt mine={mine} table={table} turn={turn} />
      <OtherBids view={view} table={table} me={me.id} />
      {turn && (
        <div className="sp-numbers">
          <NumberPicker testid="bid" columns={7} numbers={NUMBERS} picked={n} name={(x) => x || "Nil"} onPick={setN} />
        </div>
      )}
      <Why why={turn ? warning(n, partner.bid ?? 0) : null}>
        {mine.guess === null ? (
          mine.goal && plain(mine.goal, table)
        ) : (
          <>
            Your hand looks good for about {mine.guess}
            {!turn && <span className="block">You have {mine.strength}</span>}
          </>
        )}
      </Why>
      <Hand cards={mine.hand} className="mt-auto" />
    </PhoneScreen>
  );
}

/** What the other side is up to, for whoever would like to spoil it. */
function rivalsOf(view: View, mine: Mine): string | null {
  const them = view.sides[mine.side === 0 ? 1 : 0];
  if (!stillOpen(view)) return null;
  const nils = view.seats.filter((s) => s.side !== mine.side && s.nil === "alive").map((s) => by(s.id));
  const nil = nils.length ? `${nils.join(" and ")} must win none.` : "";
  if (them.state === "open") return `They need ${them.need}${them.won ? " more" : ""}. ${nil}`;
  // Their bid is settled, so a nil is all there is left to spoil.
  if (nil) return nil;
  if (them.state === "made") return `They have their ${them.bid}.`;
  return them.state === "lost" ? `They can't make their ${them.bid} now.` : null;
}

/** From the first trick to the last. */
export function Playing({ view, table, me, mine, send, busy }: Props) {
  // Both belong to one trick: a card that was up when the table played for its owner must not be up again in the next.
  const [pick, setPick] = useState<{ card: Card; trick: number } | null>(null);
  const [blockedIn, setBlockedIn] = useState(0);
  const [why, tellWhy] = useWhy();
  const turn = view.phase === "play" && view.turn === me.id;
  // With one card to choose from, it is already up.
  const up = pick?.trick === view.trickNo && mine.legal.includes(pick.card) ? pick.card : mine.only;
  const card = turn ? up : null;
  const onNil = view.seats.find((s) => s.id === me.id)!.nil === "alive";
  // Two rows of cards leave no room for the row of tricks as well as the longer story of a nil.
  const tight = mine.hand.length > 8;
  const tally = !onNil && !(tight && view.seats.some((s) => s.side === mine.side && s.nil));
  const last = view.lastTrick;
  const taker = last && (last.winner === me.id ? "You" : table.who(last.winner).name);
  const rivals = rivalsOf(view, mine);
  return (
    <PhoneScreen
      className={cx(tight && "sp-tight")}
      actions={
        turn ? (
          <button
            type="button"
            className="btn btn-gold btn-lg"
            data-testid="play"
            disabled={busy || !card}
            onClick={() => {
              setPick(null);
              void send({ type: "play", card: card! });
            }}
          >
            {card ? `Play the ${cardName(card)}` : "Pick a card"}
          </button>
        ) : undefined
      }
    >
      <Prompt mine={mine} table={table} turn={turn} />
      <MiniTrick
        plays={view.trick}
        table={table}
        me={me.id}
        winner={view.winning?.seat}
        empty={last ? `${taker} took the last trick with the ${cardName(last.plays.find((p) => p.seat === last.winner)!.card)}` : "The first trick"}
      />
      {/* How your side stands. A card that can't be played says why in the same place. */}
      <div className="sp-goal" style={inSide(mine.side)}>
        {/* On a nil of your own there is nothing to count. */}
        {tally && <Tally side={view.sides[mine.side]} open={stillOpen(view)} />}
        <Why why={turn && blockedIn === view.trickNo ? why : null}>
          {mine.goal && <Line text={mine.goal} table={table} />}
          {rivals && (
            <span className="sp-rivals">
              <Line text={rivals} table={table} />
            </span>
          )}
        </Why>
      </div>
      <Hand
        cards={mine.hand}
        picked={card ? [card] : []}
        playable={turn ? mine.legal : null}
        onTap={(c) => setPick(c === card ? null : { card: c, trick: view.trickNo })}
        onBlocked={(c) => {
          setBlockedIn(view.trickNo);
          tellWhy(mine.why[c] ?? "Not that one.");
        }}
        className="mt-auto"
      />
    </PhoneScreen>
  );
}

/** The hand is over: your side's half of the pad. */
export function Added({ view, table, mine }: Pick<Props, "view" | "table" | "mine">) {
  const sum = view.summary!.sides[mine.side];
  const word = verdict(sum);
  return (
    <div className="sp-added" style={inSide(mine.side)}>
      <p className="font-display text-[1.3rem] font-extrabold">{word.yours}</p>
      <h1 className={cx("font-display text-[3.6rem] leading-none font-extrabold", sum.total < 0 ? "text-coral" : "text-mint")}>{signed(sum.total)}</h1>
      <Sum sum={sum} table={table} started={view.hand > 1} />
      {view.target !== null && <Road sum={sum} target={view.target} />}
      <p className="sp-total">
        <span>You and {table.who(mine.partner).name}</span>
        <b className="text-gold">{`${sum.after}`.replace("-", "\u2212")}</b>
      </p>
      {!view.summary!.last && <BagShelf sum={sum} />}
      <p className="text-mute mt-2 text-[1.1rem] font-semibold text-balance">{plain(view.summary!.outcome, table)}</p>
    </div>
  );
}
