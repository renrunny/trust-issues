"use client";

/** President on the phone: playing, swapping, watching, and what came of it. */

import { useState, type ReactNode } from "react";
import { rankOf, type Card } from "@/cards/cards";
import { cap, some } from "@/games/_shared/play";
import { plain } from "@/games/_shared/news";
import { PhoneScreen, Rest, Turn, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps, TableView } from "@/hub/contract";
import { Avatar, Character, listNames } from "@/hub/kit";
import { Enthroned, Sweeping, TitleTag } from "./art";
import { CardSet } from "./Pile";
import { RankHand } from "./RankHand";
import type { Move, MySwap, Title, View } from "./rules";
import { countName, countWord } from "./sets";

type Props = PhoneProps<View, Move>;

export function PresidentPhone(props: Props) {
  const { view, me } = props;
  if (view.summary) return <ScorePhone {...props} />;
  if (view.mine!.swap) return <SwapPhone {...props} />;
  if (view.players[me.id].out) return <OutPhone {...props} />;
  return <PlayPhone {...props} />;
}

/** Cards pulled up for this one moment. The next moment starts with none. */
export function usePicks(step: string): [Card[], (cards: Card[]) => void] {
  const [picks, setPicks] = useState<{ step: string; cards: Card[] }>({ step, cards: [] });
  return [picks.step === step ? picks.cards : [], (cards) => setPicks({ step, cards })];
}

/**
 * What the rules tell me: the first sentence large, the rest underneath. It is
 * cut before the names are filled in, because a name may have a full stop too.
 * A long one is set smaller, so that the hand below stays where it is.
 */
function Prompt({ view, table, mine }: Pick<Props, "view" | "table"> & { mine: boolean }) {
  const cut = view.prompt.indexOf(". ") + 1;
  const title = plain(cut ? view.prompt.slice(0, cut) : view.prompt, table);
  const sub = cut ? <span className="block text-balance">{plain(view.prompt.slice(cut + 1), table)}</span> : undefined;
  return <Turn mine={mine} title={title.length > 34 ? <span className="block text-[1.22rem] leading-[1.15]">{title}</span> : title} sub={sub} />;
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

/** What has to be beaten, so that nobody has to look up for it. */
function OnTable({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const { top } = view;
  if (!top) {
    const line = view.swaps.length ? "Nobody wants anything from you this time." : "Threes are low, aces are high, and twos beat everything.";
    return <p className="prs-table prs-table-empty">{line}</p>;
  }
  const owner = table.who(top.seat);
  return (
    <div className="prs-table">
      <CardSet key={top.cards.join()} cards={top.cards} className="prs-table-cards" />
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-[1.1rem] font-extrabold">
          <Avatar index={owner.avatar} className="text-[1.05rem]" />
          <span className="truncate">{owner.id === me.id ? "You" : owner.name}</span>
        </p>
        <p className="text-mute mt-1 text-[1rem] leading-snug font-semibold text-balance">{!top.needs ? "Nothing beats twos" : view.sweeping ? "Nobody beats that" : `Beat it with ${top.needs}`}</p>
      </div>
    </div>
  );
}

/** "Maya has one card left", while there is still time to do something about it. */
function lastCards(view: View, table: TableView, me: string): string | undefined {
  if (view.phase === "deal" || view.swaps.length) return undefined;
  const names = table.seats.filter((s) => s.id !== me && view.players[s.id].cards === 1).map((s) => s.name);
  if (!names.length) return undefined;
  return names.length > 2 ? `${names.length} people have one card left` : `${listNames(names)} ${names.length === 1 ? "has" : "have"} one card left`;
}

/** In place of the buttons while others play. */
function Meanwhile({ children }: { children: ReactNode }) {
  return <div className="prs-meanwhile">{children}</div>;
}

function PlayPhone({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const [picked, pick] = usePicks(table.step);
  const [why, tellWhy] = useWhy();
  const myTurn = mine.legal !== null && !mine.auto;
  const choice = mine.choices.find((c) => picked.length > 0 && c.cards.includes(picked[0]));
  const play = choice?.plays.find((p) => p.count === picked.length);
  const { title } = view.players[me.id];
  // As soon as the first one is out, last hand's title is history and there is only the broom left to run from.
  const racing = Object.values(view.players).some((p) => p.out);

  /** One tap brings the equals along: as many as the pile takes or, for a lead, all of them. After that each can be taken back. */
  const tap = (card: Card) => {
    tellWhy(null);
    const { cards, plays } = mine.choices.find((c) => c.cards.includes(card))!;
    if (choice?.cards !== cards) pick([card, ...cards.filter((c) => c !== card)].slice(0, plays.at(-1)!.count));
    else if (picked.includes(card)) pick(view.top ? [] : picked.filter((c) => c !== card));
    else pick(view.top ? [card, ...picked].slice(0, view.top.cards.length) : [...picked, card]);
  };

  return (
    <PhoneScreen
      actions={
        myTurn ? (
          <div className="prs-buttons" data-pass={mine.mayPass ? "" : undefined}>
            {mine.mayPass && (
              <button type="button" className="btn btn-lg" data-testid="pass" disabled={busy} onClick={() => void send({ type: "pass" })}>
                Pass
              </button>
            )}
            <button type="button" className="btn btn-gold btn-lg" data-testid="play" disabled={busy || !play} onClick={() => void send({ type: "play", cards: picked })}>
              {play?.label ?? "Pick a card"}
            </button>
          </div>
        ) : (
          <Meanwhile>{racing ? "The last one gets the broom" : title ? <TitleTag title={title} /> : "First out is President"}</Meanwhile>
        )
      }
    >
      <Prompt view={view} table={table} mine={myTurn} />
      <OnTable view={view} table={table} me={me} />
      <Why why={why}>{myTurn && !view.top && picked.length > 1 ? "Tap one again to keep it back" : lastCards(view, table, me.id)}</Why>
      <RankHand cards={mine.hand} legal={myTurn ? mine.legal : null} picked={picked} fresh={view.phase === "deal"} onTap={tap} onBlocked={(card) => tellWhy(mine.blocked[card] ?? "Not that one.")} />
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Swapping                                                            */
/* ------------------------------------------------------------------ */

/** One half of the trade: cards, or the places where they will be. */
function Half({ label, cards, count, tone }: { label: string; cards: readonly Card[]; count: number; tone?: "mint" }) {
  return (
    <div className="prs-half" data-tone={tone}>
      <p>{label}</p>
      {cards.length ? <CardSet cards={cards} /> : <span className="prs-holes">{Array.from({ length: count }, (_, i) => <i key={i} />)}</span>}
    </div>
  );
}

export function Traded({ swap, picked, table }: { swap: MySwap; picked: readonly Card[]; table: TableView }) {
  const { count, choosing, gave, got } = swap;
  const other = table.who(swap.with);
  const up = choosing ? picked : gave;
  return (
    <div className="prs-traded">
      <Half label={gave.length ? "You gave" : "You give"} cards={up} count={count} />
      <div className="prs-between">
        <Avatar index={other.avatar} mood={gave.length ? "happy" : "think"} className="text-[1.9rem]" />
        <span>{other.name}</span>
      </div>
      <Half label={got.length ? "You got" : "You get"} cards={got} count={count} tone="mint" />
    </div>
  );
}

/** "Give a three and a four", "Give two fours" */
export function giveLabel(cards: readonly Card[]): string {
  const [a, b] = cards.map(rankOf);
  if (!b) return `Give ${countName(a, 1)}`;
  return a === b ? `Give ${countName(a, 2)}` : `Give ${countName(a, 1)} and ${countName(b, 1)}`;
}

function SwapPhone({ view, table, me, send, busy }: Props) {
  const mine = view.mine!;
  const swap = mine.swap!;
  const [picked, pick] = usePicks(String(view.handNo));
  const missing = swap.count - picked.length;
  // All the cards change hands at the same time, but what you gave should be gone as soon as you gave it.
  const hand = view.phase === "swap" ? mine.hand.filter((c) => !swap.gave.includes(c)) : mine.hand;
  const tap = (card: Card) => pick(picked.includes(card) ? picked.filter((c) => c !== card) : [...picked, card].slice(-swap.count));
  return (
    <PhoneScreen
      actions={
        swap.choosing ? (
          <button type="button" className="btn btn-gold btn-lg" data-testid="give" disabled={busy || missing > 0} onClick={() => void send({ type: "give", cards: picked })}>
            {missing ? `Pick ${countWord(missing)} ${picked.length ? "more" : missing === 1 ? "card" : "cards"}` : giveLabel(picked)}
          </button>
        ) : (
          <Meanwhile>
            <TitleTag title={view.players[me.id].title!} />
          </Meanwhile>
        )
      }
    >
      <Prompt view={view} table={table} mine={swap.choosing} />
      <Traded swap={swap} picked={picked} table={table} />
      <Why why={null}>{swap.choosing ? "Most people give their lowest" : undefined}</Why>
      <RankHand cards={hand} legal={mine.legal} picked={swap.choosing ? picked : []} marked={swap.got} onTap={tap} />
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Out, and between hands                                              */
/* ------------------------------------------------------------------ */

export function Figure({ title, avatar }: { title: Title; avatar: number }) {
  if (title === "President") return <Enthroned index={avatar} className="text-[9.5rem]" />;
  if (title === "Sweeper") return <Sweeping index={avatar} mood="sad" className="text-[8rem]" />;
  return <Character index={avatar} mood={title === "Vice President" ? "win" : "happy"} className="text-[8.5rem]" />;
}

/** Nothing left to do but enjoy it. */
function OutPhone({ view, table, me }: Props) {
  const { title } = view.players[me.id];
  const still = table.seats.filter((s) => view.players[s.id].cards > 0);
  return (
    <Rest title={`You are ${title}`} sub="No cards left. Enjoy the show!">
      <Figure title={title!} avatar={me.avatar} />
      <ul className="prs-still" aria-label="Still playing">
        {still.map((s) => (
          <li key={s.id} data-turn={view.turn === s.id ? "" : undefined}>
            <Avatar index={s.avatar} className="text-[1.3rem]" />
            <b>{view.players[s.id].cards}</b>
          </li>
        ))}
      </ul>
    </Rest>
  );
}

function ScorePhone({ view, table, me }: Props) {
  const { rows, next } = view.summary!;
  const row = rows.find((r) => r.id === me.id)!;
  const pay = next?.find((x) => x.from === me.id);
  const gain = next?.find((x) => x.to === me.id);
  const best = (n: number) => (n === 1 ? "best card" : `${countWord(n)} best cards`);
  return (
    <Rest title={table.results?.headline ?? `You are ${row.title}`} sub={row.points ? `${cap(some(row.points, "point"))} this time. You have ${row.total}.` : `No points this time. You have ${row.total}.`}>
      <Figure title={row.title} avatar={me.avatar} />
      {pay && <p className="prs-next">{`Next hand you owe ${table.who(pay.to).name} your ${best(pay.count)}.`}</p>}
      {gain && <p className="prs-next">{`Next hand ${table.who(gain.from).name} owes you their ${best(gain.count)}.`}</p>}
    </Rest>
  );
}
