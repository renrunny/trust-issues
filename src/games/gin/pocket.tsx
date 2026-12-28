"use client";

/** Gin on phones alone: two people across from each other, the two piles between them, and my cards sorted out below. */

import type { CSSProperties, ReactNode } from "react";
import { cardName, rankLabel, rankOf, suitOf, type Card } from "@/cards/cards";
import { CardBack, CardFace, SuitSign } from "@/components/cards/CardFace";
import { plain } from "@/games/_shared/news";
import { usePicked, useWhy } from "@/games/_shared/Phone";
import { cap, some } from "@/games/_shared/play";
import { PocketMoment, PocketTable, useCover } from "@/games/_shared/Pocket";
import type { PlayerId, PocketProps, TableView } from "@/hub/contract";
import { Avatar } from "@/hub/kit";
import { Glass } from "./Glass";
import { GinHand } from "./hand";
import type { Move, ThrowView, View } from "./rules";
import { Showdown, useGot } from "./Showdown";
import "./gin.css";

type Props = PocketProps<View, Move>;

/** "7" and a heart, for where "the seven of hearts" doesn't fit. */
const Short = ({ card }: { card: Card }) => (
  <span className="gin-short" role="img" aria-label={`the ${cardName(card)}`}>
    {rankLabel(rankOf(card))}
    <SuitSign suit={suitOf(card)} fill={"HD".includes(suitOf(card)) ? undefined : "currentColor"} />
  </span>
);

/* ------------------------------------------------------------------ */
/* The two of us                                                       */
/* ------------------------------------------------------------------ */

/** The cards of the other one: backs, and face up what everybody saw them take. */
function Fan({ cards, holds, name }: { cards: number; holds: readonly Card[]; name: string }) {
  const all = [...Array.from({ length: Math.max(0, cards - holds.length) }, () => null), ...holds];
  return (
    <span className="gin-fan" role="img" aria-label={`${name} holds ${some(cards, "card")}${holds.length ? `, with the ${holds.map(cardName).join(", the ")} from the discards` : ""}`}>
      {all.map((card, i) => {
        const lean = i - (all.length - 1) / 2;
        return (
          <span key={card ?? i} data-seen={card ? "" : undefined} style={{ transform: `translateY(${(lean * lean * 0.018).toFixed(2)}em) rotate(${(lean * 2.2).toFixed(1)}deg)` }}>
            {card ? <CardFace decorative card={card} /> : <CardBack />}
          </span>
        );
      })}
    </span>
  );
}

function Seats({ view, table, me }: Pick<Props, "view" | "table" | "me">) {
  const other = Object.keys(view.players).find((id) => id !== me.id)!;
  const { last } = view;
  const seat = (id: PlayerId) => {
    const active = view.turn === id;
    return (
      <div className="gin-seat" data-active={active ? "" : undefined}>
        <Avatar index={table.who(id).avatar} mood={active ? "think" : "idle"} dim={table.who(id).gone} />
        <Glass score={view.players[id].score} target={view.target} name={id === me.id ? "You" : table.who(id).name} small />
        <span className="gin-name">{id === me.id ? "You" : table.who(id).name}</span>
        {last.type === "pass" && last.who === id && id !== me.id && <span className="pk-says">No, thanks</span>}
      </div>
    );
  };
  return (
    <div className="gin-seats">
      {seat(other)}
      <Fan cards={view.players[other].cards} holds={view.players[other].holds} name={table.who(other).name} />
      {seat(me.id)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stock and discards                                                  */
/* ------------------------------------------------------------------ */

/** With this few draws left it is worth saying. After the last one nobody wins the hand. */
const FEW = 6;

/** Which way a card goes: up to the other one, or down to me. */
const way = (who: PlayerId, me: PlayerId, side: 1 | -1): CSSProperties => (who === me ? { "--fx": `${side * 2}rem`, "--fy": "11rem" } : { "--fx": `${side * 4}rem`, "--fy": "-9rem" }) as CSSProperties;

function Piles({ view, me, good, onDraw }: { view: View; me: PlayerId; /** The top discard makes something, and only I am told. */ good: boolean; onDraw?: (from: "stock" | "pile") => void }) {
  const { last, stock, pile, top, drawsLeft } = view;
  const mine = view.mine!;
  const thrown = last.type === "throw" ? last : null;
  const drawn = last.type === "draw" && last.who !== me ? last : null;
  // The two below it look out, for whoever wants to know what has gone.
  const under = pile.slice(-3, -1);
  const stockFree = !!onDraw && mine.canDraw;
  const pileFree = !!onDraw && mine.canTake;
  return (
    <div className="gin-piles">
      <button type="button" className="gin-pile" data-testid="draw-stock" data-deep={Math.min(3, Math.ceil(stock / 8))} data-free={stockFree ? "" : undefined} disabled={!stockFree} aria-label={`The stock, ${some(stock, "card")}`} onClick={() => onDraw?.("stock")}>
        <CardBack />
        {drawsLeft < FEW && (
          <b key={drawsLeft} className="gin-few">
            {drawsLeft ? `${drawsLeft} left` : "The end"}
          </b>
        )}
        {drawn?.from === "stock" && (
          <span key={`${view.handNo}.${stock}`} className="gin-goes" style={way(drawn.who, me, 1)}>
            <CardBack />
          </span>
        )}
      </button>
      <button type="button" className="gin-pile" data-testid="draw-pile" data-free={pileFree ? "" : undefined} data-good={good ? "" : undefined} disabled={!pileFree} aria-label={top ? `The ${cardName(top)}, on top of ${some(pile.length - 1, "discard")}` : "No discards"} onClick={() => onDraw?.("pile")}>
        {!top && <span className="gin-none" />}
        {under.map((card, i) => (
          <span key={card} className="gin-under" style={{ transform: `translate(${(under.length - i) * 0.27}em, ${(under.length - i) * 0.03}em) rotate(${(under.length - i) * 4}deg)` }}>
            <CardFace decorative card={card} />
          </span>
        ))}
        {top && (
          <span key={top} className="gin-top" data-thrown={thrown ? "" : undefined} style={thrown ? way(thrown.who, me, -1) : undefined}>
            <CardFace decorative card={top} />
          </span>
        )}
        {drawn?.card && (
          <span key={drawn.card} className="gin-goes" style={way(drawn.who, me, -1)}>
            <CardFace decorative card={drawn.card} />
          </span>
        )}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* A turn                                                              */
/* ------------------------------------------------------------------ */

/** What is wanted now, or what we are waiting for. */
function askOf({ view, table, me }: Props, down: boolean, picked: ThrowView | null): ReactNode {
  const mine = view.mine!;
  if (view.turn && view.turn !== me.id && !view.forced) {
    const { name } = table.who(view.turn);
    if (view.phase === "offer") {
      return (
        <>
          {name} may take <Short card={view.top!} />.
        </>
      );
    }
    return view.phase === "draw" ? `${name} takes a card.` : `${name} throws one away.`;
  }
  if (mine.top) {
    const { meld, card } = mine.top;
    if (!down && meld) {
      return (
        <>
          <Short card={card} /> makes {meld.includes(" from ") ? "a run" : meld}.
        </>
      );
    }
    if (view.phase !== "offer") return "Your turn. Take a card.";
    return (
      <>
        Do you want <Short card={card} />?
      </>
    );
  }
  if (mine.throws.length) {
    if (!down && mine.throws.some((x) => x.left === 0)) return "You have gin!";
    if (!down && picked?.knock) return "A knock ends the hand.";
    if (!down && mine.canKnock && !picked) return "You can knock now.";
    return "Throw one away.";
  }
  return plain(view.prompt, table);
}

function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [picks, tap, drop] = usePicked(mine.hand);
  const [down, setDown] = useCover();
  const [why, tellWhy] = useWhy();
  const pick = mine.throws.find((x) => x.card === picks[0]) ?? null;
  const good = !down && !!mine.top?.meld;
  const go = (move: Move) => {
    tellWhy(null);
    // The card stays up until it has gone.
    if (!busy) void send(move).then(drop);
  };

  const actions = () => {
    if (mine.canTake) {
      return (
        <>
          <button type="button" className={`btn btn-lg ${good ? "" : "btn-gold"}`} data-testid={mine.canPass ? "pass" : "stock"} disabled={busy} onClick={() => go(mine.canPass ? { type: "pass" } : { type: "draw", from: "stock" })}>
            {mine.canPass ? "No, thanks" : "New card"}
          </button>
          <button type="button" className={`btn btn-lg ${good ? "btn-gold" : ""}`} data-testid="take" disabled={busy} aria-label={`Take the ${cardName(view.top!)}`} onClick={() => go({ type: "draw", from: "pile" })}>
            <span>
              Take <Short card={view.top!} />
            </span>
          </button>
        </>
      );
    }
    if (!mine.throws.length) return <span className="btn btn-lg invisible" aria-hidden />;
    // Words on a button would tell the neighbours what the cards may not.
    if (down) {
      return (
        <button type="button" className="btn btn-lg btn-gold" data-testid="look" onClick={() => setDown(false)}>
          Look at your cards
        </button>
      );
    }
    if (!pick) {
      return (
        <button type="button" className="btn btn-lg btn-gold" data-testid="throw" disabled>
          Pick a card to throw
        </button>
      );
    }
    return (
      <>
        <button type="button" className={`btn btn-lg ${pick.knock ? "" : "btn-gold"}`} data-testid="throw" disabled={busy} aria-label={`Throw the ${cardName(pick.card)}`} onClick={() => go({ type: "throw", card: pick.card })}>
          {pick.knock ? (
            <span>
              Throw <Short card={pick.card} />
            </span>
          ) : (
            `Throw the ${cardName(pick.card)}`
          )}
        </button>
        {pick.knock && (
          <button type="button" className="btn btn-lg btn-gold gin-knocks" data-testid="knock" data-gin={pick.left === 0 ? "" : undefined} disabled={busy} onClick={() => go({ type: "throw", card: pick.card, knock: true })}>
            {pick.label}
          </button>
        )}
      </>
    );
  };

  return (
    <PocketTable
      className="gin"
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Seats view={view} table={table} me={me} />}
      missed={<Missed {...props} />}
      ask={askOf(props, down, pick)}
      why={why}
      moment={view.phase === "void" && <PocketMoment table={table} tone="coral" title="Nobody knocked!" sub="No points this time." />}
      hand={
        <GinHand
          mine={mine}
          knockAt={view.knockAt}
          picked={pick?.card ?? null}
          dealing={view.phase === "deal"}
          onTap={(card) => {
            tellWhy(null);
            tap(card);
          }}
          onStuck={() => tellWhy(mine.whyStuck)}
        />
      }
      actions={actions()}
    >
      <Piles view={view} me={me.id} good={good} onDraw={mine.canTake && !busy ? (from) => go({ type: "draw", from }) : undefined} />
    </PocketTable>
  );
}

/** For whoever was busy talking: how the hands before this one went. */
function Missed({ view, table, me }: { view: View; table: Pick<TableView, "who">; me: { id: PlayerId } }) {
  const how = { gin: "gin", knock: "a knock", undercut: "an undercut" } as const;
  return (
    <div className="gin-missed">
      {view.sheet.map((x, i) => (
        <p key={i}>
          <Avatar index={table.who(x.winner).avatar} />
          {cap(`${x.winner === me.id ? "you" : table.who(x.winner).name} got ${x.points} with ${how[x.how]}.`)}
        </p>
      ))}
      <p>The first to {view.target} wins.</p>
    </div>
  );
}

/** Somebody has knocked. What the other one is left with is said once their cards have gone over, and not before. */
function Ended(props: Props) {
  const { view, table, me } = props;
  const got = useGot(view, table);
  const early = view.phase === "answer" && !got.verdict;
  return (
    <PocketTable className="gin" table={table} news={early ? view.news.slice(0, -1) : view.news} mine={false} missed={<Missed {...props} />}>
      <Showdown view={view} table={table} me={me} got={got} />
    </PocketTable>
  );
}

export const Pocket = (props: Props) => (props.view.ending ? <Ended {...props} /> : <Playing {...props} />);
