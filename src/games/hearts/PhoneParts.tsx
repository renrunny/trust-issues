"use client";

/** The pieces of the phone: three cards to give or to get, a hand of cards to play from, and the points in between. */

import { useState } from "react";
import { cardName, type Card } from "@/cards/cards";
import { CardFace } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { plain } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { Facts, MiniTrick, PhoneScreen, Turn, usePicked, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps, PlayerId, TableView } from "@/hub/contract";
import { Avatar, Character, cq, cx, listNames } from "@/hub/kit";
import { MoonSign, Pips } from "./art";
import type { Mine, Move, View } from "./rules";
import { cost, opening, points, QUEEN, queenDown, stillToCome } from "./words";

type Props = PhoneProps<View, Move>;

const THREE = [0, 1, 2];

/** Up to this many cards lie in one row, which leaves room for a bigger trick. */
const ONE_ROW = 8;

/** Two rows are a little smaller, and with three players, who hold seventeen cards, smaller still. They grow with the phone. */
const sizeOf = (hand: readonly Card[]) => (hand.length > 13 ? cq("clamp(4.5rem, 21cqw, 5.6rem)") : hand.length > ONE_ROW ? cq("clamp(4.8rem, 22.4cqw, 6rem)") : undefined);

/** Three places for cards, and who they go to or came from. */
function Tray({ cards, who, table, given, onBack }: { cards: readonly Card[]; who: PlayerId; table: TableView; /** They came from this player, and don't go to them. */ given?: boolean; onBack?: (card: Card) => void }) {
  const seat = table.who(who);
  const person = (
    <span className="hrt-tray-who">
      <Avatar index={seat.avatar} mood={given ? "sly" : cards.length === 3 ? "shock" : "idle"} className="text-[2.1rem]" />
      <b>{seat.name}</b>
    </span>
  );
  const arrow = (
    <svg viewBox="0 0 30 24" aria-hidden className="hrt-tray-arrow">
      <path d="M3 12H24M15 3l10 9-10 9" />
    </svg>
  );
  return (
    <div className="hrt-tray">
      {given && person}
      {given && arrow}
      <span className="hrt-tray-cards">
        {THREE.map((i) => {
          const card = cards[i];
          if (!card) return <span key={i} className="hrt-tray-place" />;
          if (!onBack) return <CardFace key={card} card={card} className="tt-land" />;
          return (
            <button key={card} type="button" data-testid={`back-${card}`} aria-label={`Put back the ${cardName(card)}`} onClick={() => onBack(card)}>
              <CardFace card={card} decorative className="tt-land" />
            </button>
          );
        })}
      </span>
      {!given && arrow}
      {!given && person}
    </div>
  );
}

/** Picking three cards. What was sent stays good until everybody is ready, also while its owner thinks again. */
export function PassPhone({ view, table, send, busy }: Props) {
  const mine = view.mine!;
  const [draft, setDraft] = useState<Card[] | null>(null);
  const done = mine.ready && draft === null;
  const picked = (draft ?? mine.gave).filter((c) => mine.hand.includes(c));
  const to = table.who(mine.passTo!).name;
  const tap = (card: Card) => setDraft(picked.includes(card) ? picked.filter((c) => c !== card) : [...picked, card].slice(-3));
  const pass = async () => {
    if ((await send({ type: "pass", cards: picked })).ok) setDraft(null);
  };
  const missing = 3 - picked.length;
  return (
    <PhoneScreen
      actions={
        done ? (
          <button type="button" className="btn btn-ghost btn-lg" data-testid="again" onClick={() => setDraft(mine.gave)}>
            Pick others instead
          </button>
        ) : (
          <button type="button" className="btn btn-gold btn-lg" data-testid="pass" disabled={busy || missing > 0} onClick={() => void pass()}>
            {missing ? `Pick ${missing === 3 ? "three cards" : `${missing === 1 ? "one" : "two"} more`}` : `Pass to ${to}`}
          </button>
        )
      }
    >
      <Turn
        mine={!done}
        title={done ? `Three for ${to}` : mine.ready ? "Change your three" : `Pick three cards for ${to}`}
        sub={done ? "They go as soon as everybody is ready." : mine.ready ? "The old ones count until you pass again." : undefined}
      />
      <div className="hrt-fill">
        <Tray cards={picked} who={mine.passTo!} table={table} onBack={done ? undefined : tap} />
      </div>
      <Hand cards={mine.hand} picked={picked} playable={done ? undefined : mine.hand} onTap={tap} size={sizeOf(mine.hand)} className="hrt-hand" />
    </PhoneScreen>
  );
}

/** A few seconds to look at the cards before the first trick. */
export function LookPhone({ view, table }: Props) {
  const mine = view.mine!;
  return (
    <PhoneScreen actions={mine.hand.length <= 13 && <div className="hrt-last" />}>
      <Turn mine={false} title={plain(mine.ask, table)} sub={`${cap(opening(view))} starts.`} />
      <div className="hrt-fill">{mine.passFrom && <Tray cards={mine.got} who={mine.passFrom} table={table} given />}</div>
      <Hand cards={mine.hand} picked={mine.got} fresh={mine.got} size={sizeOf(mine.hand)} className="hrt-hand" />
    </PhoneScreen>
  );
}

function queenNow(view: View, table: TableView, me: PlayerId): string {
  if (view.queenWith) return view.queenWith === me ? "You have her" : table.who(view.queenWith).name;
  if (queenDown(view)) return "On the table";
  return view.mine!.hand.includes(QUEEN) ? "In your hand" : "Still hiding";
}

/** The trick before this one, for whoever looked away. It keeps the place of the button, so that the hand never jumps. */
function LastTrick({ last, table, me }: { last: NonNullable<View["last"]> | null; table: TableView; me: PlayerId }) {
  if (!last) return <div className="hrt-last" />;
  return (
    <div className="hrt-last">
      <span className="hrt-last-cards">
        {last.plays.map((p) => (
          <CardFace key={p.card} card={p.card} ring={p.seat === last.winner ? "var(--color-gold)" : undefined} />
        ))}
      </span>
      <span>
        Last trick
        <b>
          {last.winner === me ? "You" : table.who(last.winner).name}
          {last.points !== 0 && ` ${cost(last.points)}`}
        </b>
      </span>
    </div>
  );
}

/** Nothing on the table yet: a good moment to count what is left. */
const Untouched = ({ view }: { view: View }) => (
  <span className="px-2 text-balance">
    <Pips left={view.heartsLeft} />
    {stillToCome(view)}
  </span>
);

/** What the rules say about the first card is a mouthful for a phone. */
function askLine(view: View, table: TableView, me: PlayerId): string {
  if (view.phase === "forced" && view.trickNo === 1 && view.turn) return `${view.turn === me ? "You start" : `${table.who(view.turn).name} starts`} with ${opening(view)}`;
  return plain(view.mine!.ask, table);
}

const worthLine = (n: number): string => (n < 0 ? `${points(-n)} off for whoever takes this` : `${points(n)} for whoever takes this`);

export function PlayPhone({ view, table, me, send, busy }: Props) {
  const mine: Mine = view.mine!;
  const [picked, tap] = usePicked(mine.hand);
  const [why, tellWhy] = useWhy();
  const myTurn = view.phase === "play" && view.turn === me.id;
  // With one card that fits there is nothing to choose, so it is picked up already.
  const card = myTurn ? (picked[0] ?? mine.only) : null;
  const caught = view.seats.find((s) => s.id === me.id)!.points;
  return (
    <PhoneScreen
      className={cx("hrt-play", mine.hand.length <= ONE_ROW && "hrt-roomy")}
      actions={
        myTurn ? (
          <button
            type="button"
            className="btn btn-gold btn-lg hrt-go"
            data-testid="play"
            disabled={busy || !card}
            // The card stays up until it has left the hand, so that a slow line doesn't look like a no.
            onClick={() => card && void send({ type: "play", card })}
          >
            {card ? `Play the ${cardName(card)}` : "Pick a card"}
          </button>
        ) : (
          <LastTrick last={view.last} table={table} me={me.id} />
        )
      }
    >
      <Turn mine={myTurn} title={askLine(view, table, me.id)} />
      <Facts
        items={[
          { label: "This hand", value: caught ? points(caught) : "No points", tone: caught > 0 ? "coral" : "mint" },
          { label: "Hearts", value: view.broken ? "Open" : "Locked", tone: view.broken ? "coral" : undefined },
          { label: "The queen", value: queenNow(view, table, me.id) },
        ]}
      />
      <MiniTrick plays={view.trick} table={table} me={me.id} winner={view.winning} empty={<Untouched view={view} />} />
      <Why why={myTurn ? why : null}>{view.phase === "play" && view.worth !== 0 && worthLine(view.worth)}</Why>
      <Hand
        cards={mine.hand}
        picked={card ? [card] : []}
        playable={myTurn ? mine.playable : undefined}
        onTap={(c) => {
          tellWhy(null);
          tap(c);
        }}
        onBlocked={(c) => tellWhy(mine.blocked[c] ?? "Not that one.")}
        size={sizeOf(mine.hand)}
        perRow={mine.hand.length > 13 ? 9 : ONE_ROW}
        className="hrt-hand mt-auto"
      />
    </PhoneScreen>
  );
}

/** After a hand: what it cost me, and where that leaves me. */
export function ScorePhone({ view, table, me }: Props) {
  const s = view.summary!;
  const row = s.rows.find((r) => r.id === me.id)!;
  const best = s.rows.filter((r) => r.place === 1);
  const first = row.place === 1;
  const won = best.length === 1 ? "You win!" : "You share the win!";
  const ahead = first ? "Nobody has fewer." : `${listNames(best.map((r) => table.who(r.id).name))} ${best.length === 1 ? "is" : "are"} ahead with ${points(best[0].total)}.`;
  const good = table.over ? first : row.points <= 0;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-2 text-center">
      <Character index={me.avatar} mood={good ? "win" : row.points >= 13 ? "sad" : "idle"} className="text-[8.5rem]" />
      <h1 className="font-display text-[2rem] leading-[1.08] font-extrabold text-balance">
        {s.moon === me.id && !table.over && <MoonSign className="mr-2 align-[-0.1em]" />}
        {table.over && first ? won : plain(view.mine!.ask, table)}
      </h1>
      <p className="text-mute text-[1.15rem] leading-snug font-semibold text-balance">
        {table.over ? `You have ${points(row.total)}.` : `${s.hand > 1 ? `That makes ${points(row.total)}. ` : ""}${ahead}`}
      </p>
    </div>
  );
}
