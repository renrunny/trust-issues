"use client";

/**
 * Your hand, on your phone.
 *
 * The table in the middle is drawn from your own chair: you at the bottom,
 * your partner across. One tap lifts a card and says what it is; a second tap
 * or the gold button plays it, so a slip of the thumb never costs a trick.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import type { PhoneProps, SeatView } from "@/hub/contract";
import { Avatar, buzz, cx } from "@/hub/kit";
import { cardName, isLeft, isRight, isTrump, printedSuit, SUITS, sortHand, suitIn, twin, type Card, type Suit } from "./cards";
import { leftOf, partnerOf, teamOf, type Call, type Seat } from "./engine";
import type { Move, View } from "./rules";
import { count, pointsWord, story, suitName, suitTitle, tricksWord, trumpOrder, verdict } from "./words";
import "./table.css";

type Props = PhoneProps<View, Move>;
/** The view of somebody who has a chair. */
export type Mine = View & { me: NonNullable<View["me"]> };

const the = (card: Card) => `the ${cardName(card)}`;
const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/* ------------------------------------------------------------------ */
/* The strip along the top                                             */
/* ------------------------------------------------------------------ */

function Strip({ view, onHelp }: { view: Mine; onHelp: () => void }) {
  const us = teamOf(view.me.seat);
  const side = (team: 0 | 1, label: string) => (
    <p className="eu-side" data-team={team}>
      <span>{label}</span>
      <strong key={view.score[team]} className="animate-pop">
        {view.score[team]}
      </strong>
    </p>
  );
  return (
    <header className="flex items-center gap-2">
      {side(us, "Us")}
      {side((1 - us) as 0 | 1, "Them")}
      <span className="flex-1" />
      {view.trump && view.phase !== "over" && (
        <p key={view.trump} className="eu-trumpchip animate-pop">
          <SuitSign suit={view.trump} fill={view.trump === "H" || view.trump === "D" ? "#d9203f" : "#1b1330"} />
          <span className="sr-only">{suitTitle(view.trump)} are </span>
          <span className="eu-trumpchip-word">trump</span>
        </p>
      )}
      <button type="button" className="eu-help" data-testid="euchre-help" aria-label="Card order and scoring" onClick={onHelp}>
        ?
      </button>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* The table from your own chair                                       */
/* ------------------------------------------------------------------ */

export const SIGN: Record<Suit, string> = { C: "♣", D: "♦", S: "♠", H: "♥" };

type Side = "me" | "left" | "top" | "right";
const sideOf = (seat: Seat, me: Seat): Side => (["me", "left", "top", "right"] as const)[(seat - me + 4) % 4];

function said(call: Call, dealer: Seat): string {
  if (call.say === "pass") return "Pass";
  const alone = call.alone ? " alone" : "";
  if (call.say === "order") return call.seat === dealer ? `Picks it up${alone}` : `Pick it up${alone}`;
  return `${suitTitle(call.suit!)}${alone}`;
}

function MiniTable({ view, seats }: { view: Mine; seats: SeatView[] }) {
  const me = view.me.seat;
  const bidding = ["order", "name", "discard", "defend", "thrown"].includes(view.phase) || view.announcing;
  const winner = view.phase === "trick" ? view.tricks.at(-1)!.winner : null;
  return (
    <div className="eu-mini" data-phase={view.phase}>
      {([0, 1, 2, 3] as Seat[]).map((seat) => {
        const side = sideOf(seat, me);
        const person = seats[seat];
        const call = view.calls.filter((c) => c.seat === seat).at(-1);
        const say = bidding && call && !(view.upState === "down" && call.round === 1) ? said(call, view.dealer) : null;
        const took = view.tricks.filter((t) => t.winner === seat).length;
        if (side === "me" && !say) return null;
        return (
          <div key={seat} className="eu-mini-who" data-side={side} data-turn={view.turn === seat} data-out={view.out.includes(seat)}>
            {side !== "me" && (
              <>
                <Avatar index={person.avatar} mood={winner === seat ? "happy" : "idle"} dim={view.out.includes(seat)} ring={view.turn === seat ? "var(--color-gold)" : undefined} className="text-[1.35rem]" />
                <span className="eu-mini-name" data-team={teamOf(seat)}>
                  {person.name}
                </span>
                <span className="eu-mini-note">
                  {seat === view.dealer && view.phase !== "cut" && <b>D</b>}
                  {took > 0 && view.trump && tricksWord(took)}
                </span>
              </>
            )}
            {say && <span className="eu-mini-say">{say}</span>}
          </div>
        );
      })}
      {bidding && view.up && (
        <span className="eu-mini-up" key={view.upState}>
          {view.upState === "up" ? (
            <CardFace card={view.up} className="animate-flip" />
          ) : view.upState === "down" ? (
            <CardBack className="animate-flip" />
          ) : (
            view.trump && <SuitSign suit={view.trump} className="animate-pop" />
          )}
        </span>
      )}
      {(view.phase === "play" || view.phase === "trick") &&
        !view.announcing &&
        view.trick.map(({ seat, card }) => (
          <span key={card} className="eu-mini-card" data-side={sideOf(seat, me)}>
            <CardFace card={card} dim={winner !== null && winner !== seat} ring={winner === seat ? "var(--color-gold)" : undefined} style={{ fontSize: "3.3rem" }} />
            {view.trump && isLeft(card, view.trump) && <span className="eu-mini-as">as {SIGN[view.trump]}</span>}
          </span>
        ))}
      {view.phase === "play" && !view.announcing && view.trick.length === 0 && view.turn !== me && <p className="eu-mini-wait">{seats[view.leader].name} leads</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Your cards                                                          */
/* ------------------------------------------------------------------ */

export function Fan({
  hand,
  trump,
  picked,
  legal,
  fresh,
  bowers,
  onTap,
}: {
  hand: readonly Card[];
  trump: Suit | null;
  picked: Card | null;
  /** Null when no card can be played now, which isn't a reason to grey them out. */
  legal: readonly Card[] | null;
  fresh?: Card | null;
  /** Names the right bower too, not only the jack that isn't what it says. */
  bowers?: boolean;
  onTap?: (card: Card) => void;
}) {
  const n = hand.length;
  return (
    <div role="group" aria-label="Your hand" className="eu-fan" data-testid="euchre-hand" style={{ "--n": n } as CSSProperties}>
      {hand.map((card, i) => {
        const can = !legal || legal.includes(card);
        const left = trump !== null && isLeft(card, trump);
        return (
          <button
            key={card}
            type="button"
            className="eu-fan-card"
            data-card={card}
            data-can={legal && can ? "" : undefined}
            data-up={picked === card ? "" : undefined}
            aria-pressed={picked === card}
            aria-label={left ? `${cardName(card)}, counts as ${suitName(trump)}` : cardName(card)}
            style={{ "--i": i, "--off": i - (n - 1) / 2 } as CSSProperties}
            onClick={() => onTap?.(card)}
          >
            <CardFace
              decorative
              card={card}
              dim={!can}
              ring={picked === card ? "var(--color-gold)" : fresh === card ? "var(--color-mint)" : undefined}
            />
            {left && <span className="eu-fan-tag">counts as {SIGN[trump]}</span>}
            {bowers && isRight(card, trump) && <span className="eu-fan-tag">right bower</span>}
          </button>
        );
      })}
    </div>
  );
}

/** What this hand would be worth, for somebody making up their mind. */
export function holding(hand: readonly Card[], suit: Suit, extra?: Card): string {
  const all = extra ? [...hand, extra] : hand;
  const mine = trumpOrder(suit).filter((c) => all.includes(c));
  const names = mine.map((c) => (c === `J${suit}` ? "right bower" : c === `J${twin(suit)}` ? "left bower" : cardName(c).split(" ")[0]));
  if (!mine.length) return "You'd have no trump at all.";
  return `You'd have ${count(mine.length)} ${mine.length === 1 ? "trump" : "trumps"}: ${list(names)}.`;
}

/* ------------------------------------------------------------------ */
/* Making a decision                                                   */
/* ------------------------------------------------------------------ */

export interface Hinted {
  move: Move;
  why: string;
}

/** Asks the same brain that plays the computer players. It sees this phone's view and nothing else. */
export async function askCoach(view: View): Promise<Hinted | null> {
  const { hintFor } = await import("./bot");
  return hintFor(view, Math.random) as Hinted | null;
}

function HintButton({ view, onHint }: { view: View; onHint: (h: Hinted) => void }) {
  const [thinking, setThinking] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      data-testid="euchre-hint"
      disabled={thinking}
      onClick={() => {
        setThinking(true);
        void askCoach(view)
          .then((h) => h && onHint(h))
          .catch(() => {})
          .finally(() => setThinking(false));
      }}
    >
      Hint
    </button>
  );
}

function Alone({ on, set, forced, partner }: { on: boolean; set: (v: boolean) => void; forced?: boolean; partner: string }) {
  return (
    <button type="button" role="switch" aria-checked={on || forced} className="eu-alone" data-testid="euchre-alone" disabled={forced} onClick={() => set(!on)}>
      <span className="eu-switch" aria-hidden />
      <span className="min-w-0 text-left">
        <b>Go alone</b>
        <small>{forced ? "Your partner deals, so you have to" : `${partner} sits out. All five pay 4.`}</small>
      </span>
    </button>
  );
}

function OrderPanel({ view, table, send, busy }: Props & { view: Mine }) {
  const { me, dealer, up } = view;
  const [alone, setAlone] = useState(false);
  const [hint, setHint] = useState<Hinted | null>(null);
  const can = me.can!;
  const suit = printedSuit(up!);
  const partner = table.seats[partnerOf(me.seat)].name;
  const dealerName = table.seats[dealer].name;
  const mine = dealer === me.seat;
  const friend = dealer === partnerOf(me.seat);
  const forced = can.order?.mustBeAlone;
  return (
    <Panel
      title={mine ? `Pick up ${the(up!)}?` : `Make ${suitName(suit)} trump?`}
      hint={hint?.why}
      note={
        mine
          ? holding(me.hand, suit, up!)
          : `${holding(me.hand, suit)} ${
              !friend ? `The card goes to ${dealerName}, on the other side.` : alone || forced ? `${dealerName} sits out, so nobody picks the card up.` : `The card goes to ${dealerName}, your partner.`
            }`
      }
      extra={<HintButton view={view} onHint={setHint} />}
    >
      {can.order && <Alone on={alone} set={setAlone} forced={forced} partner={partner} />}
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className={cx("btn", hint?.move.t === "pass" && "eu-hinted")} data-testid="euchre-pass" disabled={busy} onClick={() => void send({ t: "pass" })}>
          {mine ? "Turn it down" : "Pass"}
        </button>
        <button type="button" className={cx("btn btn-gold", hint?.move.t === "order" && "eu-hinted")} data-testid="euchre-order" disabled={busy || !can.order} onClick={() => void send({ t: "order", alone: alone || forced })}>
          {mine ? "Pick it up" : "Order it up"}
        </button>
      </div>
      {!can.order && <p className="text-mute text-center text-sm">House rule: you need a {suitName(suit).slice(0, -1)} to call it.</p>}
      {can.farmer && (
        <button type="button" className="btn btn-ghost btn-sm btn-block" data-testid="euchre-farmer" disabled={busy} onClick={() => void send({ t: "farmer" })}>
          Farmer&apos;s hand: swap {list(can.farmer.map((c) => cardName(c)))}
        </button>
      )}
    </Panel>
  );
}

function NamePanel({ view, table, send, busy, suit, setSuit }: Props & { view: Mine; suit: Suit | null; setSuit: (s: Suit | null) => void }) {
  const { me } = view;
  const can = me.can!;
  const [alone, setAlone] = useState(false);
  const [hint, setHint] = useState<Hinted | null>(null);
  const down = printedSuit(view.up!);
  const partner = table.seats[partnerOf(me.seat)].name;
  return (
    <Panel
      title={can.pass ? "Name a trump suit?" : "You're stuck. Name a suit!"}
      hint={hint?.why}
      note={
        suit
          ? holding(me.hand, suit)
          : `${suitTitle(down)} were turned down, so not those.${view.rules.mustHold && (can.name?.length ?? 0) < 3 ? " House rule: you need a card of the suit you call." : ""}`
      }
      extra={
        <HintButton
          view={view}
          onHint={(h) => {
            setHint(h);
            if (h.move.t === "name") setSuit(h.move.suit);
          }}
        />
      }
    >
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Suits">
        {SUITS.map((s) => (
          <button key={s} type="button" className="eu-suit" data-testid={`euchre-suit-${s}`} aria-label={suitTitle(s)} aria-pressed={suit === s} disabled={!can.name?.includes(s)} onClick={() => setSuit(s)}>
            <SuitSign suit={s} fill={s === "H" || s === "D" ? "#d9203f" : "#1b1330"} />
          </button>
        ))}
      </div>
      {suit && <Alone on={alone} set={setAlone} partner={partner} />}
      <div className={cx("grid gap-2.5", can.pass ? "grid-cols-2" : "grid-cols-1")}>
        {can.pass && (
          <button type="button" className={cx("btn", hint?.move.t === "pass" && "eu-hinted")} data-testid="euchre-pass" disabled={busy} onClick={() => void send({ t: "pass" })}>
            Pass
          </button>
        )}
        <button type="button" className={cx("btn btn-gold", hint?.move.t === "name" && "eu-hinted")} data-testid="euchre-name" disabled={busy || !suit} onClick={() => suit && void send({ t: "name", suit, alone })}>
          {suit ? `Call ${suitName(suit)}` : "Pick a suit"}
        </button>
      </div>
    </Panel>
  );
}

function DefendPanel({ view, table, send, busy }: Props & { view: Mine }) {
  const maker = table.seats[view.maker!].name;
  const partner = table.seats[partnerOf(view.me.seat)].name;
  return (
    <Panel title="Defend alone?" note={`${maker} is alone in ${suitName(view.trump!)}. Stop them without ${partner} and it pays 4 instead of 2.`}>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="btn" data-testid="euchre-together" disabled={busy} onClick={() => void send({ t: "defend", alone: false })}>
          Together
        </button>
        <button type="button" className="btn btn-gold" data-testid="euchre-defend" disabled={busy} onClick={() => void send({ t: "defend", alone: true })}>
          On my own
        </button>
      </div>
    </Panel>
  );
}

/** A question. A hint takes the place of the explanation, because there is no room for both. */
function Panel({ title, note, hint, extra, children }: { title: string; note?: ReactNode; hint?: string; extra?: ReactNode; children?: ReactNode }) {
  return (
    <section className="animate-rise flex flex-col gap-2.5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="font-display min-w-0 flex-1 text-xl leading-tight">{title}</h2>
          {extra}
        </div>
        {hint ? (
          <p className="eu-hintline animate-rise" role="status">
            {hint}
          </p>
        ) : (
          note && <p className="text-mute mt-0.5 text-[0.95rem] leading-snug">{note}</p>
        )}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Playing and burying                                                 */
/* ------------------------------------------------------------------ */

/** Why a card can't go down now. */
export function refusal(card: Card, view: Mine): string {
  if (!view.led) return "";
  const led = suitName(view.led);
  if (view.trump && isLeft(card, view.trump)) return `The ${cardName(card)} counts as ${article(view.trump)}, and ${led} were led.`;
  const legal = view.me.can?.play ?? [];
  if (view.trump && legal.length === 1 && isLeft(legal[0], view.trump)) return `Your ${cardName(legal[0])} counts as ${article(view.trump)}, so you have to play it.`;
  return `You have ${led}, so you have to follow.`;
}
const article = (suit: Suit) => `a ${suitName(suit).slice(0, -1)}`;

function Hand({ view, send, busy, idea }: Props & { view: Mine; idea: Suit | null }) {
  const { me, phase } = view;
  const [picked, setPicked] = useState<Card | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [hint, setHint] = useState<Hinted | null>(null);
  const [asked, setAsked] = useState(view);

  // Another moment, another question: what was said about the last one goes.
  const moment = `${view.hand}:${phase}:${view.tricks.length}:${view.turn}`;
  const last = `${asked.hand}:${asked.phase}:${asked.tricks.length}:${asked.turn}`;
  if (moment !== last) {
    setAsked(view);
    setSaid(null);
    setHint(null);
    // A card lifted early is a plan for the next trick. It must never carry over into burying one.
    if (picked && (!me.hand.includes(picked) || !["play", "trick"].includes(asked.phase))) setPicked(null);
  }

  // While trump is still open, hold the hand as if the suit in question were it, so that the bowers sit together.
  const considering = view.trump ?? (phase === "order" && view.up ? printedSuit(view.up) : idea);
  const hand = useMemo(() => sortHand(me.hand, considering), [me.hand, considering]);
  const burying = phase === "discard" && !!me.can?.discard;
  const legal = me.can?.play ?? null;
  const choosing = burying || legal !== null;
  const only = legal?.length === 1 ? legal[0] : null;
  // A card lifted early may turn out to be one that can't be played.
  const chosen = picked && me.hand.includes(picked) && (!legal || legal.includes(picked)) ? picked : only;
  const ok = chosen !== null && (burying || !!legal?.includes(chosen));

  const go = (card: Card) => void send(burying ? { t: "discard", card } : { t: "play", card }).then((r) => r.ok && setPicked(null));
  const tap = (card: Card) => {
    setHint(null);
    if (legal && !legal.includes(card)) {
      setSaid(refusal(card, view));
      buzz(20);
      return;
    }
    setSaid(null);
    if (choosing && card === chosen && !busy) return go(card);
    setPicked(card === picked ? null : card);
  };

  let title = "";
  let note: string | null = said;
  if (burying) {
    title = "Bury one card";
    note ??= `You picked up ${the(view.up!)}.`;
  } else if (legal) {
    title = view.led ? (legal.length < me.hand.length || legal.some((c) => suitIn(c, view.trump) === view.led) ? `Follow ${suitName(view.led)}` : "Play anything") : "Your lead";
    if (!view.led) note ??= view.tricks.length ? "You took the last trick." : "You play first.";
    else if (title === "Play anything") {
      const stray = me.hand.find((c) => view.trump && isLeft(c, view.trump) && printedSuit(c) === view.led);
      note ??= stray ? `Your ${cardName(stray)} counts as ${article(view.trump!)}, so you're free.` : `You have no ${suitName(view.led)}.`;
    }
    else note ??= only ? "It's the only one you can play." : "Tap a card.";
  }

  return (
    <>
      {choosing && (
        <section className="animate-rise flex items-start gap-2" key={moment}>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl leading-tight">{title}</h2>
            {hint ? (
              <p className="eu-hintline animate-rise" role="status">
                {hint.why}
              </p>
            ) : (
              <p className={cx("mt-0.5 text-[0.95rem] leading-snug", said ? "text-coral font-bold" : "text-mute")} role={said ? "alert" : undefined}>
                {note}
              </p>
            )}
          </div>
          <HintButton
            view={view}
            onHint={(h) => {
              setHint(h);
              setSaid(null);
              if (h.move.t === "play" || h.move.t === "discard") setPicked(h.move.card);
            }}
          />
        </section>
      )}
      <Fan hand={hand} trump={considering} picked={chosen} legal={legal} fresh={burying ? view.up : null} onTap={tap} />
      {(choosing || (!me.out && (phase === "play" || phase === "trick") && me.hand.length > 0)) && (
        // Here even while others play, so that nothing moves under a thumb when the turn arrives.
        <button type="button" className={cx("btn btn-block", burying ? "btn-coral" : "btn-gold")} data-testid={burying ? "euchre-bury" : "euchre-play"} disabled={!ok || busy} onClick={() => chosen && go(chosen)}>
          {!choosing ? "Not your turn yet" : chosen ? `${burying ? "Bury" : "Play"} ${the(chosen)}` : "Pick a card"}
        </button>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Waiting, and the moments in between                                 */
/* ------------------------------------------------------------------ */

function waitingLine(view: Mine, seats: SeatView[]): { title: string; note?: string } {
  const { phase, me, dealer, maker, trump } = view;
  const name = (s: Seat) => seats[s].name;
  const partner = name(partnerOf(me.seat));
  /** Why a partner's cards are down. */
  const verb = view.loneDefender === partnerOf(me.seat) ? "is defending alone" : "is going alone";
  const lone = view.loneDefender;
  if (view.announcing && trump && maker !== null) {
    const who = maker === me.seat ? "You called it" : `${name(maker)} called it`;
    if (me.out) return { title: `${partner} ${verb}`, note: "Your cards stay down. Cheer quietly." };
    if (view.alone) {
      const against = lone === null ? "" : lone === me.seat ? " You take them on alone." : ` ${name(lone)} takes you on alone.`;
      return { title: maker === me.seat ? "You're on your own" : `${name(maker)} is going alone`, note: `${suitTitle(trump)} are trump.${against}` };
    }
    return { title: `${suitTitle(trump)} are trump`, note: `${who}. ${teamOf(maker) === teamOf(me.seat) ? "You need three tricks." : "Three tricks and they're euchred."}` };
  }
  switch (phase) {
    case "cut":
      return { title: "Who deals?", note: "Cards go round until a black jack turns up." };
    case "deal":
      return { title: dealer === me.seat ? "Your deal" : `${name(dealer)} deals` };
    case "order":
    case "name": {
      const turn = view.turn!;
      return { title: `${name(turn)} is thinking`, note: view.farmer !== null && view.farmer !== me.seat ? `${name(view.farmer)} swapped a farmer's hand.` : turn === partnerOf(me.seat) ? "Your partner." : leftOf(turn) === me.seat ? "You're next." : undefined };
    }
    case "discard":
      return { title: `${name(dealer)} picks it up`, note: "And buries a card." };
    case "defend":
      return maker === me.seat
        ? { title: "You're going alone", note: `${name(view.turn!)} may take you on alone.` }
        : { title: `${name(maker!)} is going alone`, note: `${name(view.turn!)} is deciding how to stop them.` };
    case "thrown":
      return { title: "Nobody wants it", note: leftOf(dealer) === me.seat ? "You deal the next one." : `${name(leftOf(dealer))} deals the next one.` };
    case "trick": {
      const { winner } = view.tricks.at(-1)!;
      return { title: winner === me.seat ? "Your trick" : `${name(winner)} takes it`, note: teamOf(winner) === teamOf(me.seat) && winner !== me.seat ? "That's one for your side." : undefined };
    }
    case "play":
      if (me.out) return { title: `${partner} ${verb}`, note: "Your cards stay down this hand." };
      return { title: `Waiting for ${name(view.turn!)}`, note: leftOf(view.turn!) === me.seat && !view.trick.some((t) => t.seat === me.seat) ? "You're next. Pick your card if you like." : undefined };
    default:
      return { title: "" };
  }
}

function ResultPanel({ view, table, send, busy }: Props & { view: Mine }) {
  const { result, me } = view;
  if (!result) return null;
  const names = table.seats.map((s) => s.name);
  const ours = result.team === teamOf(me.seat);
  const v = verdict(result);
  const ready = view.ready.includes(me.seat);
  const waiting = table.seats.filter((s) => !s.bot && !s.gone && s.connected && !view.ready.includes(s.index as Seat)).map((s) => s.name);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="flex gap-3 text-5xl">
        {[result.team, result.team + 2].map((s) => (
          <Avatar key={s} index={table.seats[s].avatar} mood={result.points > 1 ? "win" : "happy"} className="animate-pop" />
        ))}
      </p>
      <p className={cx("stamp animate-stamp text-3xl", v.tone === "coral" ? "text-coral" : v.tone === "gold" ? "text-gold" : "text-mint")}>{v.stamp}</p>
      <p className="text-lg font-bold">{story(result, names)}</p>
      <p className="font-display text-3xl">
        {ours ? "You get " : "They get "}
        <span className="text-gold">{pointsWord(result.points)}</span>
      </p>
      <button type="button" className="btn btn-gold btn-lg btn-block" data-testid="euchre-next" disabled={ready || busy} onClick={() => void send({ t: "ready" })}>
        {ready ? "Ready" : view.winner !== null ? "See who won" : "Deal the next hand"}
      </button>
      {ready && waiting.length > 0 && <p className="text-mute">Waiting for {list(waiting)}</p>}
    </div>
  );
}

/** Card order and scoring, a tap away at any time. */
function HelpSheet({ view, idea, onClose }: { view: Mine; idea: Suit | null; onClose: () => void }) {
  const down = view.up && printedSuit(view.up);
  const suit = view.trump ?? idea ?? (view.phase === "name" ? SUITS.find((s) => s !== down)! : (down ?? "H"));
  return (
    <div className="eu-sheet animate-rise" role="dialog" aria-modal="true" aria-label="Card order and scoring" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl">{view.trump ? `${suitTitle(suit)} are trump` : `If ${suitName(suit)} were trump`}</h2>
        <button type="button" className="btn btn-sm" data-testid="euchre-help-close" autoFocus onClick={onClose}>
          Close
        </button>
      </div>
      {view.me.can && <p className="text-gold mt-2 font-bold">It&apos;s your turn.</p>}
      <CardOrder view={view} suit={suit} />
    </div>
  );
}

/** What beats what if `suit` is trump, and what a hand is worth. */
export function CardOrder({ view, suit }: { view: Pick<View, "rules">; suit: Suit }) {
  const other = SUITS.find((s) => s !== suit && s !== twin(suit))!;
  return (
    <>
      <p className="text-mute mt-2 text-base">Trumps from the top. The other jack of the same colour joins them as the left bower.</p>
      <Row cards={trumpOrder(suit)} />
      <p className="text-mute mt-3 text-base">Every other suit, from the top:</p>
      <Row cards={["A", "K", "Q", "J", "T", "9"].map((r) => `${r}${other}` as Card)} />
      <table className="eu-scores mt-3">
        <tbody>
          <tr>
            <td>Callers take three or four</td>
            <td>1</td>
          </tr>
          <tr>
            <td>Callers take all five</td>
            <td>2</td>
          </tr>
          <tr>
            <td>Alone, and all five</td>
            <td>4</td>
          </tr>
          <tr>
            <td>Callers take two or fewer: euchred, the others score</td>
            <td>2</td>
          </tr>
          {view.rules.defendAlone && (
            <tr>
              <td>The same, but one defender stopped a loner alone</td>
              <td>4</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="text-mute mt-2 text-base">First side to {view.rules.target} wins. You always have to follow the suit that was led.</p>
    </>
  );
}

function Row({ cards }: { cards: readonly Card[] }) {
  return (
    <p className="mt-1.5 flex gap-1">
      {cards.map((c) => (
        <CardFace key={c} card={c} style={{ fontSize: "min(2.5rem, 10.4vw)" }} />
      ))}
    </p>
  );
}

/* ------------------------------------------------------------------ */

/** Long enough to swallow the second half of a double tap, too short to notice. */
const SETTLE_MS = 350;

export function Phone(props: Props) {
  const [help, setHelp] = useState(false);
  /** The suit somebody is weighing up in round two. Forgotten as soon as the moment has passed. */
  const [idea, setIdea] = useState<{ step: string; suit: Suit | null }>({ step: "", suit: null });
  const { view, table, me: person } = props;
  const { paused, step } = table;
  const myTurn = !!view.me?.can && !paused;
  /** When this moment began. A tap in its first instant was meant for the one before. */
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [step]);
  useEffect(() => {
    if (myTurn) buzz([30, 40, 30]);
  }, [myTurn, view.hand]);
  if (!view.me) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <h1 className="font-display text-3xl">All four chairs are taken</h1>
        <p className="text-mute mt-2 text-lg">Watch the TV, {person.name}. You&apos;re in the next one.</p>
      </div>
    );
  }
  const mine = view as Mine;
  const send: Props["send"] = (move) => (performance.now() - since.current < SETTLE_MS ? Promise.resolve({ ok: false, message: "" }) : props.send(move));
  const p = { ...props, view: mine, send, busy: props.busy || paused };
  const { phase, me } = mine;
  const bid = me.can && (phase === "order" || phase === "name" || phase === "defend");
  const weighing = idea.step === table.step ? idea.suit : null;
  const wait = !me.can ? waitingLine(mine, table.seats) : null;

  return (
    <div className="eu-phone" data-testid="euchre-phone" data-phase={phase} data-turn={myTurn} data-bid={!!bid} data-help={help}>
      <Strip view={mine} onHelp={() => setHelp(true)} />
      <p className="sr-only" role="status">
        {myTurn ? "Your turn." : ""}
      </p>
      {mine.late === me.seat && !myTurn && <p className="text-gold text-center text-[0.95rem] font-bold">Time ran out, so the computer took that turn.</p>}
      {phase === "result" ? (
        <ResultPanel {...p} />
      ) : (
        <>
          <MiniTable view={mine} seats={table.seats} />
          {wait && (
            <section className="text-center" aria-live="polite">
              <h2 className="font-display text-xl leading-tight">{wait.title}</h2>
              {wait.note && <p className="text-mute mt-0.5 text-[0.95rem]">{wait.note}</p>}
            </section>
          )}
          {bid && phase === "order" && <OrderPanel key={table.step} {...p} />}
          {bid && phase === "name" && <NamePanel key={table.step} {...p} suit={weighing} setSuit={(suit) => setIdea({ step: table.step, suit })} />}
          {bid && phase === "defend" && <DefendPanel key={table.step} {...p} />}
          <div className={cx("eu-mine mt-auto flex flex-col gap-2.5", me.out && "opacity-45")}>{phase !== "cut" && <Hand {...p} idea={weighing} />}</div>
        </>
      )}
      {help && <HelpSheet view={mine} idea={weighing} onClose={() => setHelp(false)} />}
    </div>
  );
}

/** Trumps in a hand, for the tests of the wording above. */
export const trumpsIn = (hand: readonly Card[], suit: Suit): number => hand.filter((c) => isTrump(c, suit)).length;
