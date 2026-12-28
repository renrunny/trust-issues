/** Everybody round the poker table on the TV: a plate each, and in front of it their cards, their bet and what they last did. */

import type { CSSProperties, ReactNode } from "react";
import type { Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Count } from "@/games/_shared/Tv";
import type { SeatView, TableView } from "@/hub/contract";
import { Avatar, cx, fmt, type Mood } from "@/hub/kit";
import { Chips } from "./chips";
import type { Deed, PlayerView, ShownHand, View } from "./rules";
import { coreOf, short } from "./words";

/* ------------------------------------------------------------------ */
/* Who sits where                                                      */
/* ------------------------------------------------------------------ */

/** The table on the TV and a plate, in rem. */
const TABLE = { w: 76, h: 35.8 };
const PLATE = { w: 18, h: 5 };
/** How far down the table the pot lies. */
const POT = 22;

export interface Spot {
  /** On which long side of the table. */
  side: "top" | "bottom";
  /** Left edge of the plate, and its distance from the top or the bottom of the table. */
  x: number;
  y: number;
  /** There is room to the left and right of the plate, so their cards lie there and leave the middle to the table's. */
  beside: boolean;
}

/** How far the plates of a row of `k` hang in from their side: the ones at the ends follow the curve of the table. */
const CURVE: Record<number, readonly number[]> = { 1: [0.5], 2: [1.2, 1.2], 3: [3, 0.5, 3], 4: [4.4, 0.5, 0.5, 4.4] };

/**
 * Nobody sits at the short ends, so that the five cards in the middle can be
 * as big as possible. Like at every table here, the first player sits at the
 * bottom and the others follow clockwise.
 */
export function spotsFor(n: number): Spot[] {
  const top = Math.floor(n / 2);
  const bottom = n - top;
  const row = (side: Spot["side"], k: number): Spot[] =>
    Array.from({ length: k }, (_, i) => ({
      side,
      x: ((TABLE.w - PLATE.w) * (k === 1 ? 1 : i)) / (k === 1 ? 2 : k - 1),
      y: CURVE[k][i],
      beside: k % 2 === 1 && i === (k - 1) / 2,
    }));
  const ring = [...row("bottom", bottom).reverse(), ...row("top", top)];
  const first = Math.floor((bottom - 1) / 2);
  return [...ring.slice(first), ...ring.slice(0, first)];
}

/** From in front of a player to the pot, just below the five cards, for chips and cards that travel. */
function toPot({ side, x, y }: Spot): CSSProperties {
  const front = y + PLATE.h + 2.5;
  const down = side === "top" ? POT - front : POT - (TABLE.h - front);
  return { "--tx": `${TABLE.w / 2 - x - PLATE.w / 2}rem`, "--ty": `${down}rem` } as CSSProperties;
}

/* ------------------------------------------------------------------ */
/* What lies in front of them                                          */
/* ------------------------------------------------------------------ */

/** Turns over in place. Without animations it simply lies there, face up. */
export function Turned({ card, i = 0, className, ring, slow }: { card: Card; i?: number; className?: string; ring?: boolean; slow?: boolean }) {
  return (
    <span className={cx("he-turned", className)} data-slow={slow ? "" : undefined} data-ring={ring ? "" : undefined} style={{ "--i": i } as CSSProperties}>
      <CardFace card={card} />
      <CardBack className="he-back" />
    </span>
  );
}

const DEEDS: Record<Deed["what"], string> = { small: "Small blind", big: "Big blind", fold: "Fold", check: "Check", call: "Call", bet: "Bet!", raise: "Raise!", allin: "All in!" };

/** Two cards face down. They slide in when they are dealt, and out again when their owner folds. */
function Held({ folded, i }: { folded: boolean; i: number }) {
  return (
    <span className="he-held" data-folded={folded ? "" : undefined} style={{ "--i": i } as CSSProperties}>
      <CardBack />
      <CardBack />
    </span>
  );
}

/** Two cards for everybody to see. Once the hands are compared the best one stands out, and whoever won nothing steps back. */
function Open({ hand, compare, won, i }: { hand: ShownHand; compare: boolean; won: boolean; i: number }) {
  const core = compare && hand.best ? coreOf(hand.five) : [];
  return (
    <span className="he-open">
      {hand.cards.map((card, k) => {
        const counts = compare && hand.best && hand.five.includes(card);
        return <Turned key={card} card={card} i={i + k} className={counts ? "he-lift" : compare && (hand.best || !won) ? "he-dull" : undefined} ring={core.includes(card)} />;
      })}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* One seat                                                            */
/* ------------------------------------------------------------------ */

/** What somebody has won in this hand, out of all pots together. */
export const wonBy = (view: View, id: string): number => view.result?.pots.reduce((sum, pot) => sum + (pot.won[id] ?? 0), 0) ?? 0;

function moodOf(view: View, id: string, p: PlayerView, won: number): Mood | undefined {
  if (won) return "win";
  if (view.result && id in view.shown) return "sad";
  if (view.turn === id) return "think";
  if (p.status === "allin") return "shock";
  return p.status === "folded" ? "deadpan" : undefined;
}

/** Chips left, and what the Loan Shark still wants back. While a pot is on its way the number climbs. */
function Money({ view, p, won, calm }: { view: View; p: PlayerView; won: number; calm: boolean }) {
  if (p.status === "out") return <>Out of chips</>;
  if (p.status === "allin") return <b className="he-allin">All in</b>;
  return (
    <>
      <b className="he-stack">{won ? <Count from={p.chips - won} to={p.chips} calm={calm} delay={view.phase === "won" ? 900 : 2600} /> : fmt(p.chips)}</b>
      {p.debt > 0 && <span>owes {fmt(p.debt)}</span>}
    </>
  );
}

/** For attributes that are there or not. */
const on = (yes: boolean): "" | undefined => (yes ? "" : undefined);

/** Who is in the lead, or was before this hand was decided. Nobody if it is shared. */
function leaderOf(view: View, before: boolean): string | null {
  const scores = Object.entries(view.players).map(([id, p]) => ({ id, score: p.score - ((before && view.result?.change[id]) || 0) }));
  const best = Math.max(...scores.map((x) => x.score));
  const first = scores.filter((x) => x.score === best);
  return first.length === 1 ? first[0].id : null;
}

/** On whoever is in the lead. When a hand puts somebody else there, it changes heads together with the chips. */
function Crown({ view, id }: { view: View; id: string }) {
  const now = leaderOf(view, false) === id;
  const before = leaderOf(view, true) === id;
  if (!now && !before) return null;
  return (
    <svg viewBox="-46 -54 92 64" aria-label="In the lead" role="img" className="he-crown" data-moves={now && before ? undefined : now ? "in" : "out"}>
      <path d="M-34 0L-40-38-20-22 0-46 20-22 40-38 34 0Q0 9-34 0Z" fill="#ffcc3d" stroke="#22143f" strokeWidth="7" strokeLinejoin="round" />
    </svg>
  );
}

export function PokerSeat({ seat, spot, view, table, i }: { seat: SeatView; spot: Spot; view: View; table: TableView; /** Place in the row for things that happen one after another. */ i: number }) {
  const p = view.players[seat.id];
  const hand = view.shown[seat.id];
  const won = wonBy(view, seat.id);
  const folded = p.status === "folded";
  const away = seat.gone || p.status === "out";
  const justNow = view.news.at(-1)?.who === seat.id;
  // Who has folded says so once, and then nothing more.
  const did = p.did && !view.result && (!folded || justNow) ? p.did : null;
  // Whoever has to speak now hasn't done so yet: what they said last time round is taken away, and only its place is kept.
  const stale = view.turn === seat.id && did?.what !== "small" && did?.what !== "big";
  let front: ReactNode = null;
  if (won) front = <Chips plus amount={won} className="he-won" />;
  else if (hand?.chance != null)
    front = (
      <b key={hand.chance} className="he-chance" data-best={on(hand.chance === Math.max(...Object.values(view.shown).map((x) => x.chance ?? 0)))}>
        {hand.chance}% <small>to win</small>
      </b>
    );
  else if (p.bet > 0) front = <Chips amount={p.bet} />;
  const right = !spot.beside && spot.x + PLATE.w / 2 > TABLE.w / 2;
  const flags = { "data-side": spot.side, "data-beside": on(spot.beside), "data-right": on(right), "data-inner": on(!spot.beside && !right && spot.x > 0), "data-low": on(spot.side === "top" && spot.y > 2), "data-late": on(view.phase !== "won") };
  return (
    <div className="he-seat" {...flags} style={{ left: `${spot.x}rem`, [spot.side]: `${spot.y}rem`, "--y": `${spot.y}rem`, ...toPot(spot) } as CSSProperties}>
      <div className="tt-plate he-plate" data-active={view.turn === seat.id || won ? "" : undefined} data-won={on(won > 0)} data-dim={folded || away ? "" : undefined} data-allin={p.status === "allin" ? "" : undefined}>
        <span className="he-face">
          <Avatar index={seat.avatar} mood={moodOf(view, seat.id, p, won)} dim={away} />
          {hand && view.result && <Avatar index={seat.avatar} mood="think" className="he-face-before" />}
        </span>
        <Crown view={view} id={seat.id} />
        <div className="min-w-0">
          <p className="he-name">{seat.name}</p>
          <p className="he-money">
            <Money view={view} p={p} won={won} calm={table.calm} />
          </p>
        </div>
        {view.dealer === seat.id && <span className="he-dealer">Dealer</span>}
      </div>
      <div className="he-front">
        {hand ? <Open hand={hand} compare={!!view.result} won={won > 0} i={i} /> : (p.cards > 0 || folded) && <Held key={view.handNo} folded={folded} i={i} />}
        <div className="he-word" data-sweep={view.phase === "close" && p.bet > 0 ? "" : undefined}>
          {did && (
            <span key={did.what + did.text} className="he-did" data-what={did.what} data-stale={on(stale)}>
              {DEEDS[did.what]}
            </span>
          )}
          {hand && !won && (
            <span key={hand.name} className="he-hand">
              {short(hand.name)}
            </span>
          )}
          {front}
        </div>
      </div>
    </div>
  );
}
