"use client";

/** The phone: draw one, lay down what you can, throw one away. One thing at a time. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cardName, lowValue, rankLabel, rankName, rankOf, SUIT_NAMES, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace } from "@/components/cards/CardFace";
import { Hand } from "@/games/_shared/Hand";
import { plain } from "@/games/_shared/news";
import { cap, some } from "@/games/_shared/play";
import { PhoneScreen, Rest, Turn, useWhy, Why } from "@/games/_shared/Phone";
import type { PhoneProps, TableView } from "@/hub/contract";
import { Character, listNames, type Mood } from "@/hub/kit";
import { arrange, fanWidth } from "./layout";
import type { MeldInfo, Mine, Move, View } from "./rules";
import { Fan } from "./table";

type Props = PhoneProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** "5 6 7 of hearts", "5 to 9 of hearts", "three sevens" */
export function called(group: { kind: "set" | "run"; cards: readonly Card[]; name: string }): string {
  if (group.kind === "set") return group.name;
  const ranks = group.cards.map((c) => rankLabel(rankOf(c)));
  // Held together, so that a line never breaks in the middle of a run.
  return `${(ranks.length > 4 ? [ranks[0], "to", ranks.at(-1)] : ranks).join("\u00a0")} of ${SUIT_NAMES[suitOf(group.cards[0])]}`;
}

/** "Maya's sevens", "your own hearts" */
export function whose(meld: MeldInfo, table: TableView, me: string): string {
  const things = meld.kind === "set" ? meld.name.split(" ").at(-1) : SUIT_NAMES[suitOf(meld.cards[0])];
  return `${meld.owner === me ? "your own" : `${table.who(meld.owner).name}'s`} ${things}`;
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

/**
 * What a tap brings up often lies right where the finger still is, and the second tap of a double tap
 * would play it. So nothing can be sent in the first moments of a new step.
 */
export function useSteady(step: string): () => boolean {
  const since = useRef(0);
  useEffect(() => {
    since.current = performance.now();
  }, [step]);
  return () => performance.now() - since.current > 350;
}

/** The hand, with a line above it for whatever has to be said, and the button that sorts it. */
function Holding({ mine, ranked, sort, why, children, picked, playable, onTap, onBlocked }: {
  mine: Mine;
  ranked: boolean;
  sort: (ranked: boolean) => void;
  why?: string | null;
  children?: ReactNode;
  picked?: readonly Card[];
  playable?: readonly Card[];
  onTap?: (card: Card) => void;
  onBlocked?: (card: Card) => void;
}) {
  return (
    <div className="mt-auto">
      <div className="flex items-center gap-3">
        <div className="rummy-line">
          <Why why={why ?? null}>{children || `${cap(some(mine.points, "point"))} to get rid of`}</Why>
        </div>
        {mine.hand.length > 2 && (
          <button type="button" className="rummy-sort" data-testid="sort" onClick={() => sort(!ranked)}>
            Sort by {ranked ? "suit" : "number"}
          </button>
        )}
      </div>
      <Hand
        className="rummy-hand"
        cards={ranked ? mine.byRank : mine.hand}
        picked={picked}
        playable={playable}
        fresh={mine.drawn ? [mine.drawn] : undefined}
        onTap={onTap}
        onBlocked={onBlocked}
      />
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="text-mute text-center text-[1.05rem] leading-snug font-semibold text-balance">{children}</p>;

/** Any smaller than this, in rem, and nobody can read the corners. */
const SMALLEST = 1.7;

/** What lies on the table, small, with whose it is. `room` is how high it may get, in rem: if that isn't enough to read it, it is left to the TV. */
function OnTheTable({ view, table, room }: { view: View; table: TableView; room: number }) {
  if (!view.melds.length) return null;
  const { size } = arrange(view.melds.map((m) => m.cards.length), { x: 0, y: 0, w: 20.5, h: room });
  if (size < SMALLEST) return null;
  return (
    <div className="rummy-table" role="group" aria-label="On the table" style={{ fontSize: `${Math.min(3.2, size)}rem` }}>
      {view.melds.map((m) => (
        <Fan key={m.id} cards={m.cards} label={`${table.who(m.owner).name}: ${m.name}`} owner={table.who(m.owner).avatar} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* First half of a turn: two piles to choose from                       */
/* ------------------------------------------------------------------ */

function Draw({ view, table, mine, send, busy, hand }: Props & { mine: Mine; hand: ReactNode }) {
  const { top } = view.pile;
  const draw = (from: "stock" | "pile") => !busy && void send({ type: "draw", from });
  return (
    <PhoneScreen className="rummy-phone">
      <Turn mine title="Your turn: draw a card" />
      <div className="rummy-choices" data-roomy={mine.hand.length <= 8 ? "" : undefined}>
        <button type="button" className="rummy-choice" data-testid="draw-stock" onClick={() => draw("stock")}>
          <CardBack />
          <span>A new card from the stock</span>
        </button>
        {top ? (
          <button type="button" className="rummy-choice" data-testid="draw-pile" data-good={mine.pileHelps ? "" : undefined} onClick={() => draw("pile")}>
            <CardFace decorative card={top} />
            <span>Take the {cardName(top)}</span>
          </button>
        ) : (
          <p className="rummy-choice text-mute">Nothing thrown away yet</p>
        )}
      </div>
      {mine.pileHelps ? (
        <p className="text-mint text-center leading-snug font-bold text-balance">{plain(mine.pileHelps.replace(`The ${cardName(top!)}`, "It"), table)}</p>
      ) : (
        mine.hand.length <= 8 && (
          <div className="rummy-offers rummy-spare">
            <OnTheTable view={view} table={table} room={5.2} />
          </div>
        )
      )}
      {hand}
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Second half: lay down, add, throw one away                          */
/* ------------------------------------------------------------------ */

/** Something that can go on the table, with a picture of how it will look there. */
interface Offer {
  key: string;
  cards: readonly Card[];
  /** The one of them that is still in my hand, if the rest lies on the table already. */
  joins?: Card;
  text: string;
  move: Move;
}

const FEW = 5;

/** The few cards of a long run that are next to the one that joins it. */
function near(cards: readonly Card[], card: Card): readonly Card[] {
  const all = [...cards, card].sort((a, b) => lowValue(a) - lowValue(b));
  return all[0] === card ? all.slice(0, FEW) : all.slice(-FEW);
}

/** With nothing picked: the best ideas. With cards picked: everything that can be done with them. */
function offersFor({ view, table, me }: Props, mine: Mine, picked: readonly Card[]): Offer[] {
  const groups = mine.melds
    .filter((g) => g.button && picked.every((c) => g.cards.includes(c)))
    .map((g): Offer => ({ key: g.cards.join(), cards: g.cards, text: `Lay down ${called(g)}`, move: { type: "meld", cards: g.cards } }));
  const adds = mine.adds
    .filter((a) => (picked.length ? picked.length === 1 && picked[0] === a.card : a.button))
    .map((a): Offer => {
      const meld = view.melds.find((m) => m.id === a.meld)!;
      return { key: a.card + a.meld, cards: near(meld.cards, a.card), joins: a.card, text: `Add the ${rankName(rankOf(a.card))} to ${whose(meld, table, me.id)}`, move: { type: "add", card: a.card, meld: a.meld } };
    });
  return [...groups, ...adds];
}

/** Why these two cards can't be picked together, when somebody seems to be after a set or a run. */
export function whyNotTogether(a: Card, b: Card): string | null {
  if (rankOf(a) === rankOf(b)) return "A set needs three of a kind.";
  if (suitOf(a) === suitOf(b) && Math.abs(lowValue(a) - lowValue(b)) <= 2) return "A run needs three in a row.";
  return null;
}

/**
 * Cards that are pulled up always belong together: a tap on one that can't go
 * with the others puts those back, so nobody has to clear up a wrong pick.
 */
function usePick(mine: Mine, tellWhy: (why: string | null) => void): [Card[], (card: Card) => void] {
  const [cards, setCards] = useState<Card[]>([]);
  const picked = mine.hand.length === 1 ? mine.hand : cards.filter((c) => mine.hand.includes(c));
  const tap = (card: Card) => {
    tellWhy(null);
    if (picked.includes(card)) return setCards(picked.filter((c) => c !== card));
    const all = [...picked, card];
    if (!picked.length || mine.melds.some((g) => all.every((c) => g.cards.includes(c)))) return setCards(all);
    setCards([card]);
    tellWhy(whyNotTogether(picked.at(-1)!, card));
  };
  return [picked, tap];
}

/** The set or run that is picked, card for card. */
export const pickedGroup = (mine: Mine, picked: readonly Card[]) => mine.melds.find((g) => g.cards.length === picked.length && picked.every((c) => g.cards.includes(c)));

/** The big button at the bottom: what the picked cards are for. */
export function mainAction(mine: Mine, picked: readonly Card[]): { text: string; move?: Move; why?: string } {
  const group = pickedGroup(mine, picked);
  if (group) return { text: `Lay down ${called(group)}`, move: { type: "meld", cards: group.cards } };
  if (picked.length > 1) return { text: "Pick one more card" };
  const [card] = picked;
  if (!card) return { text: "Pick a card to throw away" };
  if (card === mine.locked) return { text: "You just took this one", why: mine.lockedWhy! };
  return { text: `Throw away the ${cardName(card)}${mine.hand.length === 1 ? " and go out" : ""}`, move: { type: "discard", card } };
}

/** In the place of offers: why there are none, and what lies on the table if there is room for both. The last card needs no note. */
function Instead({ view, table, picked, full, last }: { view: View; table: TableView; picked: readonly Card[]; full: boolean; last: boolean }) {
  const note = last ? null : picked.length ? `Nothing goes with the ${cardName(picked[0])} yet.` : view.melds.length ? null : "Nothing to lay down yet. Keep cards that go together.";
  return (
    <>
      {note && <Note>{note}</Note>}
      {!(note && full) && <OnTheTable view={view} table={table} room={7} />}
    </>
  );
}

/** The line at the top. */
function laying(mine: Mine, can: boolean): { title: string; sub?: string } {
  const last = mine.hand.length === 1 ? "This is your last card" : "Get rid of every card";
  if (mine.canGoOut) return { title: "You can go out!", sub: mine.double ? "All in one go counts double" : last };
  return can ? { title: "Lay down what you can", sub: "Then throw one card away" } : { title: "Throw one card away" };
}

function Lay(props: Props & { mine: Mine; ranked: boolean; sort: (ranked: boolean) => void }) {
  const { view, table, send, busy, mine } = props;
  const [why, tellWhy] = useWhy();
  const [picked, tap] = usePick(mine, tellWhy);
  const ideas = offersFor(props, mine, []);
  // What the button at the bottom says already isn't said again up here.
  const ready = pickedGroup(mine, picked)?.cards.join();
  // A card that goes with nothing leaves the ideas where they are, so that nobody throws it and forgets them.
  const found = ready ? [] : offersFor(props, mine, picked);
  const offers = (found.length ? found : ideas).filter((o) => o.key !== ready).slice(0, mine.hand.length > 8 ? 2 : 3);
  const main = mainAction(mine, picked);
  return (
    <PhoneScreen
      className="rummy-phone"
      actions={
        <button
          type="button"
          className="btn btn-gold btn-lg rummy-main"
          data-testid="play"
          disabled={busy || (!main.move && !main.why)}
          aria-disabled={!main.move}
          onClick={() => (main.move ? void send(main.move) : tellWhy(main.why!))}
        >
          {main.text}
        </button>
      }
    >
      <Turn mine {...laying(mine, ideas.length > 0)} />
      <div className="rummy-offers">
        {offers.map((o) => (
          <button key={o.key} type="button" className="rummy-offer" data-testid="offer" disabled={busy} onClick={() => void send(o.move)}>
            <span className="rummy-picture">
              <Fan cards={o.cards} fresh={o.joins ? [o.joins] : undefined} style={{ fontSize: `${Math.min(1, 2.8 / fanWidth(o.cards.length))}em` }} />
            </span>
            <span>{o.text}</span>
          </button>
        ))}
        {!offers.length && !ready && <Instead view={view} table={table} picked={picked} full={mine.hand.length > 8} last={mine.hand.length === 1} />}
      </div>
      <Holding {...props} why={why} picked={picked} playable={mine.hand} onTap={tap}>
        {mine.drawn && `You ${mine.locked ? "took" : "drew"} the ${cardName(mine.drawn)}`}
      </Holding>
    </PhoneScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Everybody else                                                      */
/* ------------------------------------------------------------------ */

function Wait({ view, table, title, hand }: Props & { title: string; hand: ReactNode }) {
  return (
    <PhoneScreen className="rummy-phone">
      <Turn mine={false} title={title} />
      <div className="rummy-offers">
        {view.melds.length ? <OnTheTable view={view} table={table} room={view.mine!.hand.length > 8 ? 11 : 16} /> : <Note>Collect three of a kind, or three in a row of one suit.</Note>}
      </div>
      {hand}
    </PhoneScreen>
  );
}

function Me({ me, mood }: Pick<Props, "me"> & { mood: Mood }) {
  return <Character index={me.avatar} mood={mood} className="order-first text-[9rem]" />;
}

/** What the hand came to, for me. */
function Counted(props: Props) {
  const { view, table, me } = props;
  const s = view.summary!;
  const row = s.rows.find((r) => r.id === me.id)!;
  const total = `You have ${some(row.score, "point")}.`;
  if (row.won) {
    return (
      <Rest title={`+${row.won} ${row.won === 1 ? "point" : "points"}`} sub={`${s.double ? "All in one go, so it counts double. " : ""}${total}`}>
        <Me {...props} mood="win" />
      </Rest>
    );
  }
  const winners = listNames(s.winners.map((id) => table.who(id).name));
  return (
    <Rest
      title={s.winners.includes(me.id) ? "Nobody scores" : `${winners} ${s.winners.length === 1 ? "takes" : "take"} this one`}
      sub={`Your cards came to ${some(row.points, "point")}. ${total}`}
    >
      <Me {...props} mood={row.points > 20 ? "shock" : "idle"} />
    </Rest>
  );
}

export function RummyPhone({ send: sendNow, ...rest }: Props) {
  const { view, table } = rest;
  const mine = view.mine!;
  const steady = useSteady(table.step);
  const props: Props = { ...rest, send: async (move) => (steady() ? sendNow(move) : { ok: false, message: "" }) };
  const [ranked, sort] = useState(false);
  const hand = (
    <Holding mine={mine} ranked={ranked} sort={sort}>
      {view.phase === "stop" && `${cap(some(mine.points, "point"))} left in your hand`}
    </Holding>
  );
  if (view.summary) return <Counted {...props} />;
  if (view.phase === "stop") {
    const out = view.seats.find((s) => !s.cards);
    if (out?.id === props.me.id) {
      return (
        <Rest title="You're out!" sub={mine.double ? "All in one go. That counts double." : "Not a card left."}>
          <Me {...props} mood="win" />
        </Rest>
      );
    }
    return <Wait {...props} title={out ? `${table.who(out.id).name} is out` : "The stock has run out"} hand={hand} />;
  }
  if (mine.doing === "lay") return <Lay {...props} mine={mine} ranked={ranked} sort={sort} />;
  if (mine.doing === "draw") return <Draw {...props} mine={mine} hand={hand} />;
  return <Wait {...props} title={plain(mine.prompt, table)} hand={hand} />;
}
