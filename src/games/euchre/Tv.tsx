"use client";

/**
 * The table, on the TV. Everything the room is allowed to see lies here: the
 * turned card, the trick, who called what, and the score in fives.
 *
 * Laid out on the 76 x 40 rem the hub gives a game that seats its own players. Seat 0 sits at the bottom
 * and play goes round clockwise, so partners face each other.
 */

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import type { SeatView, TvProps } from "@/hub/contract";
import { Character, Confetti, cx, type Mood } from "@/hub/kit";
import { power, suitIn, type Card, type Suit } from "./cards";
import { leftOf, SEATS, teamOf, type Seat, type Team } from "./engine";
import { DealerButton, Fives, Lamp, Room, TableTop, TrumpPlaque } from "./Room";
import type { View } from "./rules";
import { play as sound } from "./sounds";
import { inTheBarn, spoken, story, suitName, suitTitle, tricksWord, verdict } from "./words";
import "./table.css";

/* ------------------------------------------------------------------ */
/* Where things are, in rem                                            */
/* ------------------------------------------------------------------ */

const MID = { x: 38, y: 19.4 };
interface Place {
  /** The player, feet or bust. */
  who: { x: number; y: number };
  /** Their cards, along the edge of the table. */
  hand: { x: number; y: number; turn: number };
  /** The card they play. */
  slot: { x: number; y: number; turn: number };
  /** Tricks they have taken. */
  pile: { x: number; y: number };
  /** The dealer's button. */
  button: { x: number; y: number };
}
const PLACES: Record<Seat, Place> = {
  0: { who: { x: 38, y: 34.2 }, hand: { x: 47.4, y: 32, turn: 0 }, slot: { x: 38, y: 24.6, turn: -2 }, pile: { x: 53, y: 28.6 }, button: { x: 54, y: 32.6 } },
  1: { who: { x: 9.4, y: 19.2 }, hand: { x: 17.6, y: 19.8, turn: 90 }, slot: { x: 31, y: 19.6, turn: 3 }, pile: { x: 21, y: 27.6 }, button: { x: 21.6, y: 21.4 } },
  2: { who: { x: 38, y: 4.6 }, hand: { x: 28.2, y: 8.7, turn: 180 }, slot: { x: 38, y: 14.6, turn: 2 }, pile: { x: 21, y: 11 }, button: { x: 49.4, y: 9 } },
  3: { who: { x: 66.6, y: 19.2 }, hand: { x: 58.4, y: 19.8, turn: 270 }, slot: { x: 45, y: 19.6, turn: -3 }, pile: { x: 52.6, y: 12.4 }, button: { x: 54.4, y: 21.4 } },
};
const CARD = 6.3;
const SMALL = 2.5;

function at(p: { x: number; y: number }, more?: CSSProperties): CSSProperties {
  return { left: `${p.x}rem`, top: `${p.y}rem`, ...more };
}
const vars = (v: Record<`--${string}`, string | number>): CSSProperties => v as CSSProperties;

/** How far a card has to travel, as CSS variables on the thing that moves. */
function from(start: { x: number; y: number }, end: { x: number; y: number }): CSSProperties {
  return vars({ "--dx": `${start.x - end.x}rem`, "--dy": `${start.y - end.y}rem` });
}

/* ------------------------------------------------------------------ */
/* Players                                                             */
/* ------------------------------------------------------------------ */

function moodOf(view: View, seat: Seat): Mood {
  const { result, trick, tricks } = view;
  if (view.phase === "over") return teamOf(seat) === view.winner ? "win" : "sad";
  if (view.phase === "result" && result) {
    if (teamOf(seat) === result.team) return result.points > 1 || view.winner !== null ? "win" : "happy";
    return result.kind === "euchre" && seat === result.maker ? "shock" : "sad";
  }
  if (view.out.includes(seat)) return "asleep";
  if (view.phase === "trick") {
    const last = tricks.at(-1)!;
    if (last.winner === seat) return "happy";
    return "deadpan";
  }
  if (view.alone && view.maker === seat && trick.length === 0) return "sly";
  if (view.turn === seat) return "think";
  return "idle";
}

function Player({ view, seat, person }: { view: View; seat: Seat; person: SeatView }) {
  const place = PLACES[seat];
  const mood = moodOf(view, seat);
  const turn = view.turn === seat;
  return (
    <div className="eu-player" data-seat={seat} data-turn={turn} style={at(place.who)}>
      <Character key={mood} index={person.avatar} mood={person.connected || person.bot ? mood : "asleep"} flip={seat === 3} style={{ fontSize: "7.4rem" }} />
      <p className="eu-name" data-team={teamOf(seat)}>
        <span className="truncate">{person.name}</span>
        {person.bot && <small>CPU</small>}
        {!person.bot && person.gone && <small>left</small>}
      </p>
    </div>
  );
}

/** What each player last said, while the bidding is on. */
function Bubbles({ view }: { view: View }) {
  const talking = view.phase === "order" || view.phase === "name" || view.phase === "discard" || view.phase === "defend" || view.phase === "thrown" || view.announcing;
  if (!talking) return null;
  return SEATS.map((seat) => {
    const call = view.calls.filter((c) => c.seat === seat).at(-1);
    if (!call) {
      return view.farmer !== seat ? null : (
        <p key={`${view.hand}:${seat}:farmer`} className="eu-bubble" data-seat={seat}>
          Farmer&apos;s hand!
        </p>
      );
    }
    // In round two, a pass from round one is old news until they speak again.
    if (view.upState === "down" && call.round === 1) return null;
    return (
      <p key={`${view.hand}:${seat}:${call.round}:${call.say}`} className="eu-bubble" data-seat={seat} data-quiet={call.say === "pass"}>
        {spoken(call, view.dealer)}
      </p>
    );
  });
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** The order cards leave the dealer's hand: threes and twos, then twos and threes. */
function dealOrder(dealer: Seat): { seat: Seat; index: number; step: number }[] {
  const out: { seat: Seat; index: number; step: number }[] = [];
  let step = 0;
  for (const round of [0, 1]) {
    let seat = leftOf(dealer);
    for (let k = 0; k < 4; k++) {
      const first = k % 2 === 0 ? 3 : 2;
      const [lo, hi] = round === 0 ? [0, first] : [first, 5];
      for (let index = lo; index < hi; index++) out.push({ seat, index, step });
      step++;
      seat = leftOf(seat);
    }
  }
  return out;
}

/** Everybody's cards, face down along the edge of the table. */
function Fans({ view }: { view: View }) {
  const dealing = view.phase === "deal";
  const order = dealing ? dealOrder(view.dealer) : [];
  return SEATS.map((seat) => {
    const { hand } = PLACES[seat];
    const n = view.counts[seat];
    const out = view.out.includes(seat);
    if (view.phase === "cut" || view.phase === "over") return null;
    return (
      <div key={seat} className="eu-hand" data-out={out} style={at(hand, { rotate: `${hand.turn}deg` })}>
        {Array.from({ length: n }, (_, i) => {
          const spread = (i - (n - 1) / 2) * 1.35;
          const style: CSSProperties = { translate: `${spread}rem ${Math.abs(spread) * 0.12}rem`, rotate: `${spread * 4}deg` };
          const step = order.find((o) => o.seat === seat && o.index === i)?.step;
          return (
            <span key={i} className="eu-handcard" style={style}>
              <span
                className={cx("block", dealing && "eu-dealt")}
                style={dealing ? { ...travel(PLACES[view.dealer].hand, hand), animationDelay: `${(step ?? 0) * 0.17 + i * 0.03}s` } : undefined}
              >
                <CardBack style={{ fontSize: `${SMALL}rem` }} />
              </span>
            </span>
          );
        })}
      </div>
    );
  });
}

/** Like `from`, but inside something that has been turned. */
function travel(start: { x: number; y: number }, end: { x: number; y: number; turn: number }): CSSProperties {
  const a = (-end.turn * Math.PI) / 180;
  const [dx, dy] = [start.x - end.x, start.y - end.y];
  return vars({ "--dx": `${dx * Math.cos(a) - dy * Math.sin(a)}rem`, "--dy": `${dx * Math.sin(a) + dy * Math.cos(a)}rem` });
}

/** The four spare cards: three nobody was dealt, and the turned one on top. */
function Kitty({ view }: { view: View }) {
  if (!["deal", "order", "name", "discard", "defend", "thrown"].includes(view.phase) || !view.up) return null;
  const picked = view.upState === "taken";
  return (
    <div className="eu-spot" style={at(MID)}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={cx("eu-stack", view.phase === "deal" && "eu-stack-in")} style={{ translate: `${i * 0.18 - 0.4}rem ${i * -0.14 + 0.3}rem`, rotate: `${i * 3 - 5}deg` }}>
          <CardBack style={{ fontSize: `${CARD + 0.6}rem` }} />
        </span>
      ))}
      <span
        key={view.upState}
        className={cx("eu-turned", view.phase === "deal" && "eu-flip", view.upState === "down" && "eu-turndown", picked && "eu-picked")}
        style={picked ? from(PLACES[view.dealer].hand, MID) : undefined}
      >
        {view.upState === "down" ? (
          <CardBack style={{ fontSize: `${CARD + 0.6}rem` }} />
        ) : (
          <CardFace card={view.up} ring={view.phase === "order" ? "var(--color-gold)" : undefined} style={{ fontSize: `${CARD + 0.6}rem` }} />
        )}
      </span>
    </div>
  );
}

/** Whoever is ahead in a trick that is still being played. */
function ahead(view: View): Seat | null {
  if (!view.trick.length) return null;
  const led = suitIn(view.trick[0].card, view.trump);
  return view.trick.reduce((best, p) => (power(p.card, view.trump, led) > power(best.card, view.trump, led) ? p : best)).seat;
}

/** `rake`: when the winner pulls the trick in, in seconds after the last card. */
function TrickCards({ view, rake }: { view: View; rake: number }) {
  if (view.phase !== "play" && view.phase !== "trick") return null;
  const done = view.phase === "trick";
  const best = ahead(view);
  // They land where the next card of the winner's pile is about to lie.
  const had = done ? view.tricks.slice(0, -1).filter((t) => t.winner === best).length : 0;
  return view.trick.map(({ seat, card }) => {
    const { slot, hand } = PLACES[seat];
    const pile = best !== null ? pileSpot(best, had) : null;
    const left = leftBower(card, view.trump);
    const wins = seat === best;
    return (
      <div key={card} className="eu-spot" style={at(slot, { zIndex: wins && done ? 3 : 2 })}>
        <div className={cx(done && "eu-rake")} style={done && pile ? { ...from(pile, slot), animationDelay: `${rake}s` } : undefined}>
          <div className="eu-throw" style={{ ...from(hand, slot), ...vars({ "--turn": `${slot.turn}deg` }) }}>
            <CardFace card={card} ring={wins ? (done ? "var(--color-gold)" : "#ffcc3d88") : undefined} style={{ fontSize: `${CARD}rem` }} />
            {left && <span className="eu-bower">{left}</span>}
          </div>
        </div>
      </div>
    );
  });
}

const SIGNS: Record<Suit, string> = { C: "♣", D: "♦", S: "♠", H: "♥" };
/** The one card that isn't what it says: the left bower gets a label. */
export function leftBower(card: Card, trump: Suit | null): string | undefined {
  return trump && suitIn(card, trump) !== card[1] ? `counts as ${SIGNS[trump]}` : undefined;
}

/** Where somebody's trick number `n` lies, counting from zero. */
function pileSpot(seat: Seat, n: number): { x: number; y: number } {
  const { pile } = PLACES[seat];
  return { x: pile.x + n * 1.3, y: pile.y + n * 0.12 };
}

/** Tricks taken, as crossed pairs of cards beside whoever took them. */
function Piles({ view }: { view: View }) {
  if (view.phase === "result" || view.phase === "over") return null;
  // The trick on the table is still being raked in.
  const done = view.phase === "trick" ? view.tricks.slice(0, -1) : view.tricks;
  return SEATS.map((seat) => {
    const n = done.filter((t) => t.winner === seat).length;
    return Array.from({ length: n }, (_, i) => (
      <div key={`${seat}:${i}`} className="eu-pile" style={at(pileSpot(seat, i))}>
        <CardBack style={{ fontSize: `${SMALL * 0.86}rem`, rotate: i % 2 ? "12deg" : "-10deg" }} />
      </div>
    ));
  });
}

/** The cut for deal: cards go round until a black jack turns up. */
function Cut({ view, names }: { view: View; names: string[] }) {
  if (view.phase !== "cut") return null;
  const last = view.cut.length - 1;
  return (
    <>
      {view.cut.map(({ seat, card }, i) => {
        const { slot } = PLACES[seat];
        const depth = view.cut.slice(0, i).filter((p) => p.seat === seat).length;
        const spot = { x: slot.x + (slot.x - MID.x) * 0.45 + depth * 0.8, y: slot.y + depth * 0.25 };
        return (
          <div key={card} className="eu-spot" style={at(spot)}>
            <div className="eu-throw" style={{ ...from(MID, spot), ...vars({ "--turn": `${depth * 5 - 6}deg` }), animationDelay: `${i * 0.32}s` }}>
              <CardFace card={card as Card} ring={i === last ? "var(--color-gold)" : undefined} style={{ fontSize: `${CARD - 0.5}rem` }} />
            </div>
          </div>
        );
      })}
      {/* Over cards that no longer matter, and never over the jack. */}
      <div className="eu-cutline" style={{ top: view.dealer === 2 ? "24.4rem" : "13.4rem" }}>
        <p className="eu-line animate-pop" style={{ animationDelay: `${view.cut.length * 0.32 + 0.2}s` }}>
          First black jack. <strong>{names[view.dealer]}</strong> deals.
        </p>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Around the table                                                    */
/* ------------------------------------------------------------------ */

function Score({ view, team, names }: { view: View; team: Team; names: string[] }) {
  const points = view.score[team];
  return (
    <section className="eu-score" data-team={team} aria-label={`${names[team]} and ${names[team + 2]}: ${points}`}>
      <div className="eu-score-fives">
        <Fives points={points} target={view.rules.target} tone={team === 0 ? "a" : "b"} />
      </div>
      <div className="min-w-0">
        <p key={points} className="eu-score-number animate-pop">
          {points}
          <small>of {view.rules.target}</small>
        </p>
        <p className="eu-score-names">
          {names[team]}
          <br />
          {names[team + 2]}
        </p>
        {inTheBarn(view, team) && <p className="eu-note text-gold">In the barn</p>}
      </div>
    </section>
  );
}

function TrumpPanel({ view, names }: { view: View; names: string[] }) {
  if (view.trump === null || view.maker === null || view.phase === "over") return null;
  return (
    <section className="eu-trump animate-pop" key={`${view.hand}:${view.trump}`} aria-label={`${suitTitle(view.trump)} are trump`}>
      <span className="eu-trump-sign">
        <TrumpPlaque suit={view.trump} />
      </span>
      <div className="min-w-0">
        <p className="eu-trump-name">{suitTitle(view.trump)}</p>
        <p className="eu-note truncate">
          {names[view.maker]} {view.alone ? "is alone" : "called it"}
        </p>
        {view.loneDefender !== null && <p className="eu-note text-coral truncate">against {names[view.loneDefender]}</p>}
      </div>
    </section>
  );
}

/** Five tricks, in the colours of whoever has them. */
function Tally({ view }: { view: View }) {
  if (view.maker === null || view.phase === "over") return null;
  const makers = teamOf(view.maker);
  const need = 3 - view.tookBy[makers];
  const lost = view.tookBy[1 - makers] >= 3;
  const played = view.tricks.length === 5;
  const note = lost
    ? "Euchred"
    : need > 0
      ? `Callers need ${need === 1 ? "one more" : tricksWord(need)}`
      : played
        ? view.tookBy[makers] === 5
          ? "All five"
          : "Callers made it"
        : view.tookBy[1 - makers] === 0
          ? "Going for all five"
          : "Callers have made it";
  return (
    <section className="eu-tally" aria-label={`Tricks: ${view.tookBy[0]} to ${view.tookBy[1]}`}>
      <div className="flex gap-[0.5rem]">
        {Array.from({ length: 5 }, (_, i) => {
          const t = view.tricks[i];
          return <span key={i} className={cx("eu-tick", t && "animate-pop")} data-team={t ? teamOf(t.winner) : undefined} />;
        })}
      </div>
      <p className="eu-note">{note}</p>
    </section>
  );
}

/** The big moment after a call. */
function Announce({ view, names }: { view: View; names: string[] }) {
  if (!view.announcing || view.trump === null || view.maker === null) return null;
  return (
    <div className="eu-banner animate-pop">
      <span className="eu-banner-sign">
        <SuitSign suit={view.trump} fill={view.trump === "H" || view.trump === "D" ? "#d9203f" : "#1b1330"} />
      </span>
      <div>
        <p className="font-display text-[3.6rem] font-extrabold">{!view.alone ? suitTitle(view.trump) : view.loneDefender === null ? "Going alone" : "One against one"}</p>
        <p className="text-[1.6rem] font-bold">
          {!view.alone
            ? `${names[view.maker]} called it. ${names[(view.maker + 2) % 4]} is on the hook too.`
            : view.loneDefender === null
              ? `${names[view.maker]} plays ${suitName(view.trump)} against both of them.`
              : `${names[view.maker]} plays ${suitName(view.trump)}. Only ${names[view.loneDefender]} stands in the way.`}
        </p>
      </div>
    </div>
  );
}

function Verdict({ view, names }: { view: View; names: string[] }) {
  const { result, shown } = view;
  if (view.phase !== "result" || !result) return null;
  const v = verdict(result);
  const winners = `${names[result.team]} and ${names[result.team + 2]}`;
  return (
    <div className="eu-verdict animate-rise">
      <p className={cx("stamp animate-stamp text-[4rem]", v.tone === "coral" ? "text-coral" : v.tone === "gold" ? "text-gold" : "text-mint")} style={vars({ "--stamp-tilt": "-3deg" })}>
        {v.stamp}
      </p>
      <p className="mt-[0.9rem] text-[1.6rem] font-bold">{story(result, names)}</p>
      <p className="font-display mt-[0.5rem] text-[2.3rem] font-extrabold">
        <span className="text-gold">+{result.points}</span> for {winners}
        {view.winner !== null && ", and that's the game"}
      </p>
      {shown && (
        <div className="mt-[0.8rem] flex flex-wrap items-center justify-center gap-x-[1.6rem] gap-y-[0.5rem]">
          <Leftover label={view.farmer === null ? "Never dealt" : `${names[view.farmer]} swapped`} cards={shown.kitty} />
          {shown.buried && <Leftover label={`${names[view.dealer]} buried`} cards={[shown.buried]} />}
          {shown.satOut.map((s) => (
            <Leftover key={s.seat} label={`${names[s.seat]} had`} cards={s.cards} />
          ))}
        </div>
      )}
    </div>
  );
}

function Leftover({ label, cards }: { label: string; cards: readonly Card[] }) {
  return (
    <div className="flex items-center gap-[0.6rem]">
      <span className="text-mute text-[1.4rem] font-bold whitespace-nowrap">{label}</span>
      <span className="flex gap-[0.25rem]">
        {cards.map((c) => (
          <CardFace key={c} card={c} style={{ fontSize: "2.5rem" }} />
        ))}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

/** The whole game in one row: what was trump each time, and who got what for it. */
function Hands({ hands }: { hands: View["history"] }) {
  return (
    <ol className="eu-history" aria-label="Hand by hand">
      {hands.map((h, i) => (
        <li key={i} data-team={h.team} style={{ animationDelay: `${0.6 + i * 0.07}s` }}>
          <SuitSign suit={h.trump} fill="currentColor" />
          {h.points}
        </li>
      ))}
    </ol>
  );
}

/** Little honours, only when they have been earned. */
function honours(view: View, names: string[]): { title: string; line: string }[] {
  const out: { title: string; line: string }[] = [];
  const best = (value: (s: (typeof view.stats)[number]) => number) => {
    const top = Math.max(...view.stats.map(value));
    return { top, who: SEATS.filter((s) => value(view.stats[s]) === top).map((s) => names[s]) };
  };
  const tricks = best((s) => s.tricks);
  if (tricks.top > 0 && tricks.who.length === 1) out.push({ title: "Most tricks", line: `${tricks.who[0]}, ${tricks.top}` });
  const sweeps = best((s) => s.sweeps);
  if (sweeps.top > 0 && sweeps.who.length <= 2) out.push({ title: "Alone and unbeaten", line: `${sweeps.who.join(" and ")}, ${sweeps.top === 1 ? "once" : `${sweeps.top} times`}` });
  const sure = view.stats.map((s, i) => ({ ...s, seat: i })).filter((s) => s.calls >= 3 && s.set === 0);
  if (sure.length && sure.length <= 2) out.push({ title: "Never euchred", line: sure.map((s) => names[s.seat]).join(" and ") });
  const brave = best((s) => s.set);
  if (brave.top >= 2 && brave.who.length === 1) out.push({ title: "Eternal optimist", line: `${brave.who[0]}, euchred ${brave.top} times` });
  return out.slice(0, 3);
}

function Champion({ seat, person, won = false }: { seat: Seat; person: SeatView; won?: boolean }) {
  return (
    <div className={cx("flex flex-col items-center", !won && "opacity-85")}>
      <Character index={person.avatar} mood={won ? "win" : "sad"} crowned={won} style={{ fontSize: won ? "13rem" : "7rem" }} />
      <p className="eu-name" data-team={teamOf(seat)} style={{ margin: "0.2rem 0 0", ...(won ? {} : { fontSize: "1.4rem" }) }}>
        <span className="truncate">{person.name}</span>
      </p>
    </div>
  );
}

function Ending({ view, table, names }: TvProps<View> & { names: string[] }) {
  const won = view.winner ?? 0;
  const pair = [won, won + 2] as Seat[];
  const others = [1 - won, 3 - won] as Seat[];
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[1.1rem] text-center">
      {!table.calm && <Confetti />}
      {/* The bar underneath says in words who won, so up here it is faces, names and the score. */}
      <div className="flex items-end justify-center gap-[3.4rem]">
        {pair.map((s) => (
          <Champion key={s} seat={s} person={table.seats[s]} won />
        ))}
        {others.map((s) => (
          <Champion key={s} seat={s} person={table.seats[s]} />
        ))}
      </div>
      <h2 className="font-display text-[4.8rem] leading-none font-extrabold">
        {view.score[won]} to {view.score[1 - won]}
        {view.score[1 - won] === 0 && <span className="text-gold">, a skunk</span>}
      </h2>
      <Hands hands={view.history} />
      <ul className="flex max-w-[74rem] items-stretch justify-center gap-[1.2rem]">
        {honours(view, names).map((h) => (
          <li key={h.title} className="card max-w-[24rem] px-[1.4rem] py-[0.6rem]">
            <p className="text-mute text-[1.4rem] font-bold">{h.title}</p>
            <p className="text-[1.6rem] font-bold">{h.line}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sound                                                               */
/* ------------------------------------------------------------------ */

/** Plays what just happened. Compares with the last view, so a refreshed TV starts silent. */
function useTableSounds(view: View, rake: number): void {
  const before = useRef<View | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = view;
    // The only thing worth hearing on a screen that has just opened: a new game starts with it.
    if (view.phase === "cut" && was?.phase !== "cut") for (let i = 0; i < view.cut.length; i++) sound("snap", i * 0.32);
    if (!was) return;
    if (view.phase === "deal" && was.phase !== "deal") {
      sound("riffle");
      for (let i = 0; i < 8; i++) sound("slide", 0.75 + i * 0.17);
      return;
    }
    if (view.calls.length > was.calls.length) {
      const call = view.calls.at(-1)!;
      sound(call.say === "pass" ? "knock" : call.alone ? "alone" : "call");
    }
    if (view.trick.length > was.trick.length || (view.phase === "trick" && was.phase === "play")) {
      const trumped = view.trick.length > 1 && view.led !== view.trump && suitIn(view.trick.at(-1)!.card, view.trump) === view.trump;
      sound(trumped ? "slap" : "snap");
    }
    if (view.phase === "trick" && was.phase !== "trick") sound("rake", rake);
    if (view.phase === "result" && was.phase !== "result") sound(view.result?.kind === "euchre" ? "euchre" : view.result?.kind === "made" ? "point" : "sweep");
    if (view.phase === "over" && was.phase !== "over") sound("win");
  }, [view, rake]);
}

/* ------------------------------------------------------------------ */

function Line({ children }: { children: ReactNode }) {
  return (
    <div className="eu-cutline" style={{ top: "25.2rem" }}>
      <p className="eu-line animate-rise">{children}</p>
    </div>
  );
}

/** One line of help for whoever is watching, under the cards in the middle. */
function Status({ view, names }: { view: View; names: string[] }) {
  const who = view.turn === null ? "" : names[view.turn];
  switch (view.phase) {
    case "order":
      return (
        <Line key="order">
          <strong>{who}</strong>: {view.turn === view.dealer ? "pick it up, or turn it down?" : `should ${names[view.dealer]} pick it up?`}
        </Line>
      );
    case "discard":
      return (
        <Line key="discard">
          <strong>{who}</strong> picks it up and buries a card.
        </Line>
      );
    case "name":
      return (
        <Line key="name">
          <strong>{who}</strong>: {view.stuck ? "stuck with it. Name a suit!" : "name a suit, or pass?"}
        </Line>
      );
    case "defend":
      return (
        <Line key="defend">
          <strong>{who}</strong>: stop them alone, for four?
        </Line>
      );
    case "thrown":
      return <Line key="thrown">Nobody wants it. Next deal.</Line>;
    case "play":
      // Said out loud for the first lead only. After that the lead goes to whoever took the last trick.
      return view.tricks.length || view.trick.length || view.announcing ? null : (
        <Line key="lead">
          <strong>{who}</strong> leads.
        </Line>
      );
    default:
      return null;
  }
}

/** The basement, behind the whole screen. */
export function Backdrop({ table }: TvProps<View>) {
  return <Room calm={table.calm} />;
}

export function Tv({ view, table }: TvProps<View>) {
  // The cards lie still for as long as the moment allows. At a relaxed pace that is longer.
  const rake = Math.max(1.2, (table.clock?.total ?? 2300) / 1000 - 0.65);
  useTableSounds(view, rake);
  const names = table.seats.map((s) => s.name);
  if (view.phase === "over") return <Ending view={view} table={table} names={names} />;
  return (
    <div className="eu-table" data-testid="euchre-table" data-phase={view.phase} data-calm={table.calm}>
      <div className="eu-lamp" aria-hidden>
        <Lamp />
      </div>
      <Player view={view} seat={2} person={table.seats[2]} />
      <div className="eu-top">
        <TableTop />
      </div>
      <Fans view={view} />
      <Piles view={view} />
      {view.phase !== "cut" && (
        <span key={view.dealer} className="eu-button animate-pop" style={at(PLACES[view.dealer].button)} title="Dealer">
          <DealerButton />
        </span>
      )}
      <Kitty view={view} />
      <Cut view={view} names={names} />
      <TrickCards view={view} rake={rake} />
      {([1, 3, 0] as Seat[]).map((s) => (
        <Player key={s} view={view} seat={s} person={table.seats[s]} />
      ))}
      <Bubbles view={view} />
      <Status view={view} names={names} />
      <Announce view={view} names={names} />
      <Verdict view={view} names={names} />
      <Score view={view} team={0} names={names} />
      <Score view={view} team={1} names={names} />
      <TrumpPanel view={view} names={names} />
      <Tally view={view} />
    </div>
  );
}
