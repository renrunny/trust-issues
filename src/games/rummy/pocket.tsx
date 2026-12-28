"use client";

/** Rummy without a TV: everybody, the two piles, all that has been laid down and my own cards on one phone. */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { cardName, rankLabel, rankOf, SUIT_NAMES, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace, SUIT_COLOURS, SuitSign } from "@/components/cards/CardFace";
import { plain } from "@/games/_shared/news";
import { useWhy } from "@/games/_shared/Phone";
import { cap, some } from "@/games/_shared/play";
import { PocketHand, PocketMoment, PocketScores, PocketTable, Rail, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, listNames } from "@/hub/kit";
import { arrange } from "./layout";
import { mainAction, pickedGroup, useSteady, whyNotTogether } from "./phone";
import type { MeldInfo, Mine, Move, Summary, View } from "./rules";
import { Fan, freshOn } from "./table";

type Props = PocketProps<View, Move>;

const isRed = (card: Card): boolean => "HD".includes(suitOf(card));

/** "7" and a heart, for a line that has no room for "the seven of hearts". */
const Short = ({ card }: { card: Card }) => (
  <span className="rummyk-short">
    {rankLabel(rankOf(card))}
    <SuitSign suit={suitOf(card)} />
  </span>
);

/** "tens" for a set, "clubs" for a run. */
const thingsOf = (m: MeldInfo): string => (m.kind === "set" ? m.name.split(" ").at(-1)! : SUIT_NAMES[suitOf(m.cards[0])]);

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

function about(view: View) {
  return (seat: SeatView): RailSeat => {
    const s = view.seats.find((x) => x.id === seat.id)!;
    return {
      cards: s.cards,
      active: view.turn === s.id,
      mood: view.phase === "stop" ? (s.cards ? "shock" : "win") : s.cards === 1 && view.turn !== s.id ? "sly" : undefined,
      sub: view.target ? `${s.score} ${s.score === 1 ? "pt" : "pts"}` : undefined,
    };
  };
}

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

/** How large `ref` is, in rem. Guesses until it has been measured. */
function useSize(ref: RefObject<HTMLElement | null>): { w: number; h: number } {
  const [size, setSize] = useState({ w: 22, h: 11 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const w = el.clientWidth / rem;
      const h = el.clientHeight / rem;
      setSize((old) => (Math.abs(old.w - w) < 0.05 && Math.abs(old.h - h) < 0.05 ? old : { w, h }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return size;
}

/** In rem. Any smaller and nobody can read the corners, or hit one with a thumb: from there on the table scrolls. */
const SMALLEST = 2;
const LARGEST = 4.4;

/** Which way a card goes from a pile: up to somebody in the row, or down into my own hand. */
function goes(view: View, who: PlayerId, me: PlayerId): CSSProperties {
  if (who === me) return { "--fx": "2rem", "--fy": "11rem" } as CSSProperties;
  const i = view.seats.findIndex((s) => s.id === who) - (view.seats.length - 1) / 2;
  return { "--fx": `${(i * 3.6 + 6).toFixed(1)}rem`, "--fy": "-7rem" } as CSSProperties;
}

interface PileProps {
  view: View;
  me: PlayerId;
  /** Not my turn to draw if there is none. */
  onDraw?: (from: "stock" | "pile") => void;
  /** The top discard is worth taking, and nobody else can see me being told. */
  good: boolean;
}

function Piles({ view, me, onDraw, good }: PileProps) {
  const { last, stock, pile } = view;
  const drawn = last.type === "draw" ? last : null;
  const thrown = last.type === "discard" && last.card === pile.top;
  return (
    <div className="rummyk-piles">
      <button type="button" className="rummyk-pile" data-testid="draw-stock" data-deep={Math.min(3, stock)} disabled={!onDraw || !stock} aria-label={`The stock, ${some(stock, "card")} left`} onClick={() => onDraw?.("stock")}>
        {stock > 0 ? <CardBack /> : <span className="rummyk-none" />}
        <b className="rummyk-left" data-low={view.lastStock && stock <= 5 ? "" : undefined}>
          {stock}
        </b>
        {drawn?.from === "stock" && (
          <span key={`${drawn.who}${stock}`} className="rummyk-goes" style={goes(view, drawn.who, me)}>
            <CardBack />
          </span>
        )}
      </button>
      <button type="button" className="rummyk-pile" data-testid="draw-pile" data-good={good ? "" : undefined} data-deep={Math.min(3, pile.count)} disabled={!onDraw || !pile.top} aria-label={pile.top ? `The top discard, the ${cardName(pile.top)}` : "No discards"} onClick={() => onDraw?.("pile")}>
        {pile.top ? (
          <span key={pile.top} className="rummyk-top" data-thrown={thrown ? "" : undefined} style={thrown ? goes(view, last.who, me) : undefined}>
            <CardFace decorative card={pile.top} />
          </span>
        ) : (
          <span className="rummyk-none" />
        )}
        {drawn?.card && (
          <span key={drawn.card} className="rummyk-goes" style={goes(view, drawn.who, me)}>
            <CardFace decorative card={drawn.card} />
          </span>
        )}
      </button>
    </div>
  );
}

/**
 * Every set and run, as large as they fit. If they don't, this part scrolls on
 * its own. `fits`: where the card that is up can go, and those can be tapped.
 */
function Melds({ view, table, w, h, fits, onAdd }: { view: View; table: TableView; w: number; h: number; fits: readonly string[]; onAdd: (meld: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { last } = view;
  const { size } = arrange(view.melds.map((m) => m.cards.length), { x: 0, y: 0, w: w - 0.4, h: h - 0.5 });
  const crowded = size < SMALLEST;
  // Something is hidden below: only then does the lower edge fade away.
  const [more, setMore] = useState(false);
  const look = () => {
    const el = box.current;
    if (el) setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 6);
  };
  useLayoutEffect(look, [w, h, view.melds]);
  const now = fits[0] ?? (last.type === "meld" || last.type === "add" ? last.meld : null);
  // Whatever it is about now has to be in sight.
  useEffect(() => {
    const el = box.current;
    const target = now && el?.querySelector<HTMLElement>(`[data-meld="${now}"]`);
    if (!el || !target || !crowded) return;
    el.scrollTo({ top: target.offsetTop - (el.clientHeight - target.offsetHeight) / 2, behavior: "smooth" });
  }, [now, crowded, view.melds.length]);
  return (
    <div ref={box} className="rummyk-melds" role="group" aria-label="On the table" data-crowded={crowded ? "" : undefined} data-more={crowded && more ? "" : undefined} onScroll={look} style={{ fontSize: `${Math.max(SMALLEST, Math.min(LARGEST, size * 0.99)).toFixed(3)}rem` }}>
      <div>
        {view.melds.map((m) => {
          const can = fits.includes(m.id);
          return (
            <button key={m.id} type="button" className="rummyk-meld" data-meld={m.id} data-testid={can ? "add" : undefined} data-can={can ? "" : undefined} data-off={fits.length && !can ? "" : undefined} disabled={!can} aria-label={`${m.name}, laid down by ${table.who(m.owner).name}`} onClick={() => onAdd(m.id)}>
              <Fan cards={m.cards} fresh={freshOn(m.id, last)} owner={table.who(m.owner).avatar} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Felt({ view, table, me, onDraw, good, fits, onAdd }: PileProps & { table: TableView; fits: readonly string[]; onAdd: (meld: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(ref);
  const laid = view.melds.length > 0;
  // One above the other as soon as something else needs the room.
  const pile = laid ? Math.max(2.5, Math.min(4.2, (h - 0.7) / 2.8)) : Math.max(3.4, Math.min(6.4, (h - 0.8) / 1.4));
  return (
    <div ref={ref} className="rummyk-felt" data-laid={laid ? "" : undefined} style={{ "--p": `${pile.toFixed(2)}rem` } as CSSProperties}>
      <div>
        <Piles view={view} me={me} onDraw={onDraw} good={good} />
        {laid && <Melds view={view} table={table} w={w - pile - 0.9} h={h} fits={fits} onAdd={onAdd} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* My cards                                                            */
/* ------------------------------------------------------------------ */

/**
 * The cards that are up. Until I touch one these are the ones to lay down, or
 * else one that goes with something on the table, so that the button only has
 * to be pressed. Cards that are up always belong together: one that can't go
 * with the others puts those back.
 */
function usePick(mine: Mine, step: string, tellWhy: (why: string | null) => void): [Card[], (card: Card) => void] {
  const [mark, setMark] = useState<{ step: string; cards: Card[] } | null>(null);
  const own = mark?.step === step ? mark.cards : null;
  const add = mine.adds.find((a) => a.button);
  const idea = mine.doing !== "lay" ? undefined : (mine.melds.find((g) => g.button)?.cards ?? (add && [add.card]));
  const picked = mine.doing === "lay" && mine.hand.length === 1 ? mine.hand : (own ?? idea ?? []).filter((c) => mine.hand.includes(c));
  const tap = (card: Card) => {
    tellWhy(null);
    // The first tap is about that card alone, also if it was up already.
    if (!own) return setMark({ step, cards: [card] });
    if (picked.includes(card)) return setMark({ step, cards: picked.filter((c) => c !== card) });
    const all = [...picked, card];
    if (!picked.length || mine.melds.some((g) => all.every((c) => g.cards.includes(c)))) return setMark({ step, cards: all });
    setMark({ step, cards: [card] });
    tellWhy(whyNotTogether(picked.at(-1)!, card));
  };
  return [picked, tap];
}

/** What the top discard is good for, in a few words: "makes three sevens". */
function worth(helps: string, table: TableView): string {
  const what = plain(helps.replace(/^The .*? (gives|fits) /, "$1 "), table);
  return what.includes(" from ") ? "makes a run" : what.replace(/\.$/, "").replace("gives you", "makes");
}

/** What is wanted now, or who we are waiting for. */
function ask({ view, table, me }: Props, down: boolean, picked: readonly Card[], fits: readonly string[]): ReactNode {
  const mine = view.mine!;
  if (mine.doing === "wait") {
    // Short enough for one line with any name, so that the hand stays where it is.
    if (view.turn) return `${table.who(view.turn).name}\u2019s turn.${view.next === me.id ? " You are next." : ""}`;
    if (view.phase !== "stop") return plain(mine.prompt, table);
    if (!mine.hand.length) return undefined;
    return down ? "Count your cards." : `${cap(some(mine.points, "point"))} left in your hand.`;
  }
  if (mine.doing === "draw") {
    if (down || !mine.pileHelps) return "Your turn. Draw a card.";
    return (
      <>
        <Short card={view.pile.top!} /> {worth(mine.pileHelps, table)}.
      </>
    );
  }
  if (down) return "Your turn.";
  const group = pickedGroup(mine, picked);
  if (group) {
    if (mine.canGoOut) return mine.double ? "Go out now, for double!" : "You can go out!";
    return group.kind === "set" ? `${group.cards.length === 4 ? "Four" : "Three"} of a kind: a set!` : `${cap(some(group.cards.length, "card"))} in a row: a run!`;
  }
  if (picked.length > 1) return rankOf(picked[0]) === rankOf(picked[1]) ? "One more makes a set." : "One more makes a run.";
  if (fits.length > 1) return "Two places! Tap one.";
  if (fits.length) {
    return (
      <>
        <Short card={picked[0]} /> fits on the {thingsOf(view.melds.find((m) => m.id === fits[0])!)}.
      </>
    );
  }
  return mine.hand.length === 1 ? "Your last card!" : "Throw one card away.";
}

/** Changes the order I hold them in: by suit for runs, by number for sets. */
function Sort({ ranked, onChange }: { ranked: boolean; onChange: (ranked: boolean) => void }) {
  return (
    <button type="button" className="rummyk-sort" data-testid="sort" aria-label={`Sort by ${ranked ? "suit" : "number"}`} onClick={() => onChange(!ranked)}>
      <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7.500 4.500v15M3.500 8l4-3.800 4 3.800M16.500 19.500v-15M12.500 16l4 3.800 4-3.800" />
      </svg>
    </button>
  );
}

/** So that a long hand leaves room for the table. */
const size = (n: number): "m" | undefined => (n > 8 ? "m" : undefined);

/** A beat after the last card has landed. */
function Out({ view, table, me }: Props) {
  const [landed, land] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => land(true), 500);
    return () => clearTimeout(timer);
  }, []);
  if (!landed) return null;
  const out = view.seats.find((s) => !s.cards);
  if (!out) return <PocketMoment table={table} tone="coral" title="No more cards!" sub="So the lowest hand wins." />;
  const { name } = table.who(out.id);
  const mine = out.id === me.id;
  const double = !out.down;
  return (
    <PocketMoment
      table={table}
      who={out.id}
      confetti={mine || double}
      title={double ? "All in one go!" : "Out!"}
      sub={double ? `${mine ? "You are" : `${name} is`} out, and that is double.` : mine ? "Not a card left." : `${name} has no cards left.`}
    />
  );
}

function Playing({ send: sendNow, ...rest }: Props) {
  const { view, table, me, busy } = rest;
  const mine = view.mine!;
  const steady = useSteady(table.step);
  const send = (move: Move) => {
    // What a tap brings up often lies where the finger still is.
    if (steady() && !busy) void sendNow(move);
  };
  const props: Props = { ...rest, send: sendNow };
  const [down, setDown] = useCover();
  const [ranked, sort] = useState(false);
  const [why, tellWhy] = useWhy();
  const [picked, tap] = usePick(mine, table.step, tellWhy);

  const laying = mine.doing === "lay";
  const drawing = mine.doing === "draw";
  const one = laying && !down && picked.length === 1 ? picked[0] : null;
  // The last card only has to go. Where to makes no difference, unless it may not be thrown.
  const fits = one && (mine.hand.length > 1 || one === mine.locked) ? mine.adds.filter((a) => a.card === one).map((a) => a.meld) : [];
  const main = mainAction(mine, picked);
  const { top } = view.pile;
  const good = drawing && !down && !!mine.pileHelps;

  const actions = () => {
    if (drawing) {
      return (
        <>
          <button type="button" className={`btn btn-lg ${good ? "" : "btn-gold"}`} data-testid="stock" disabled={busy} onClick={() => send({ type: "draw", from: "stock" })}>
            Draw a new card
          </button>
          {top && (
            <button type="button" className={`btn btn-lg ${good ? "btn-gold" : ""}`} data-testid="take" disabled={busy} onClick={() => send({ type: "draw", from: "pile" })}>
              Take the {cardName(top)}
            </button>
          )}
        </>
      );
    }
    if (!laying) return <span className="btn btn-lg invisible" aria-hidden />;
    // Words on a button would tell the neighbours what the cards may not.
    if (down) {
      return (
        <button type="button" className="btn btn-lg btn-gold" data-testid="look" onClick={() => setDown(false)}>
          Look at your cards
        </button>
      );
    }
    if (one && fits.length) {
      // On the table it helps, on the discards it helps somebody else. So that is the button that shines.
      return (
        <>
          {one !== mine.locked && (
            <button type="button" className="btn btn-lg" data-testid="play" disabled={busy} onClick={() => send(main.move!)}>
              Throw it away
            </button>
          )}
          <button type="button" className="btn btn-lg btn-gold" data-testid="add-it" disabled={busy} onClick={() => send({ type: "add", card: one, meld: fits[0] })}>
            Add it to the {thingsOf(view.melds.find((m) => m.id === fits[0])!)}
          </button>
        </>
      );
    }
    return (
      <button type="button" className="btn btn-lg btn-gold" data-testid="play" disabled={busy || (!main.move && !main.why)} aria-disabled={!main.move} onClick={() => (main.move ? send(main.move) : tellWhy(main.why!))}>
        {picked.length ? main.text : "Pick a card"}
      </button>
    );
  };

  // Only what goes on the table as it lies now, and isn't wanted for something of my own.
  const labels: Partial<Record<Card, string>> = {};
  if (laying) for (const a of mine.adds) if (a.button && !picked.includes(a.card)) labels[a.card] = "Fits";
  if (mine.drawn && !picked.includes(mine.drawn)) labels[mine.drawn] ??= "New";

  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={about(view)} />}
      missed={<Missed {...props} />}
      ask={ask(props, down, picked, fits)}
      why={why}
      moment={view.phase === "stop" && <Out {...props} />}
      hand={
        mine.hand.length > 0 && (
          <div className="rummyk-hand" data-size={size(mine.hand.length)}>
            {mine.hand.length > 2 && !down && <Sort ranked={ranked} onChange={sort} />}
            <PocketHand cards={ranked ? mine.byRank : mine.hand} picked={picked} playable={laying ? mine.hand : null} fresh={mine.drawn ? [mine.drawn] : undefined} labels={labels} onTap={tap} />
          </div>
        )
      }
      actions={mine.hand.length ? actions() : undefined}
    >
      <Felt view={view} table={table} me={me.id} onDraw={drawing && !busy ? (from) => send({ type: "draw", from }) : undefined} good={good} fits={fits} onAdd={(meld) => one && send({ type: "add", card: one, meld })} />
    </PocketTable>
  );
}

/** For whoever was busy talking. What my hand is worth is as secret as the cards. */
function Missed({ view }: Props) {
  const { points, hand } = view.mine!;
  const [down] = useCover();
  return (
    <p className="rummyk-missed">
      {hand.length > 0 && view.phase !== "stop" && !down && `If somebody goes out now, you pay ${some(points, "point")}. `}
      {view.target && `The first to ${view.target} wins.`}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Between hands                                                       */
/* ------------------------------------------------------------------ */

function title(s: Summary, table: TableView, me: PlayerId): string {
  const { won } = s.rows.find((r) => r.id === s.winners[0])!;
  const mine = s.winners.includes(me);
  if (s.winners.length === 1) return `${mine ? "You take" : `${table.who(s.winners[0]).name} takes`} ${some(won, "point")}`;
  const names = listNames(s.winners.map((id) => table.who(id).name));
  return won ? `${names} take ${some(won, "point")} each` : `${names} are level`;
}

function reason(s: Summary): string | undefined {
  if (s.double) return "Out in one go, so it all counts double.";
  if (s.how === "out") return undefined;
  if (s.winners.length === 1) return "The lowest hand takes the difference.";
  return s.rows.some((r) => r.gives) ? "The lowest hands share the difference." : "Equal hands, so nobody scores.";
}

/** The cards somebody was left with, as small as can be read. */
function Left({ cards }: { cards: readonly Card[] }) {
  if (!cards.length) return <b className="text-mint">Out!</b>;
  const row = cards.length > 5 ? Math.ceil(cards.length / 2) : cards.length;
  const tens = Math.min(row, cards.filter((c) => rankOf(c) === "T").length);
  return (
    <span className="rummyk-rest" role="img" aria-label={listNames(cards.map(cardName))} style={{ width: `${(row * 0.95 + tens * 0.2 + 0.3).toFixed(2)}rem` }}>
      {cards.map((c) => (
        <i key={c} data-ten={rankOf(c) === "T" ? "" : undefined} style={{ color: SUIT_COLOURS[isRed(c) ? "red" : "black"] }}>
          {rankLabel(rankOf(c))}
        </i>
      ))}
    </span>
  );
}

function Scores({ view, table, me }: Props) {
  const s = view.summary!;
  // Next to the winner stands whoever pays the most.
  const payer = s.rows.filter((r) => r.gives > 0).sort((a, b) => b.gives - a.gives)[0];
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={title(s, table, me.id)}
      sub={reason(s)}
      columns={["Left", "Pays"]}
      rows={s.rows.map((r) => ({
        who: r.id,
        cells: [<Left key="cards" cards={r.cards} />, r.gives || "\u2013"],
        total: r.score,
        mark: s.winners.includes(r.id) ? ("good" as const) : undefined,
      }))}
      foot={!s.last ? `Next hand. The first to ${view.target} points wins.` : view.target ? `${view.target} points reached. That was the last hand.` : "That was the whole game."}
    >
      <div className="rummyk-pair" data-many={s.rows.length > 4 ? "" : undefined} aria-hidden>
        {s.winners.slice(0, 2).map((id) => (
          <Character key={id} index={table.who(id).avatar} mood="win" />
        ))}
        {payer && <Character index={table.who(payer.id).avatar} mood="shock" />}
      </div>
    </PocketScores>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  if (view.summary) return <PocketTable table={table} news={view.news} mine={false} sheet={<Scores {...props} />} />;
  return <Playing {...props} />;
}
