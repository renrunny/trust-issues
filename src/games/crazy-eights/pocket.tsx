"use client";

/** Crazy Eights without a TV: everybody, the two piles and my own cards on one phone. */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cardName, rankLabel, rankOf, SUIT_NAMES, SUITS, suitOf, type Card, type Suit } from "@/cards/cards";
import { CardFace, SUIT_COLOURS, SuitSign } from "@/components/cards/CardFace";
import { Line, plain } from "@/games/_shared/news";
import { usePicked, useWhy, waitingFor } from "@/games/_shared/Phone";
import { cap, type News } from "@/games/_shared/play";
import { PocketHand, PocketMoment, PocketScores, PocketTable, Rail, useCover, useFresh, type RailSeat } from "@/games/_shared/Pocket";
import { Stack } from "@/games/_shared/Table";
import type { PlayerId, PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, cx } from "@/hub/kit";
import { POSTER, RuleArt } from "./art";
import type { Move, View } from "./rules";
import { RankTile } from "./signs";
import { moodOf, untidy } from "./table";
import { atWork, cards, fitting, points, sticker, type Fitting, type Rule } from "./words";

type Props = PocketProps<View, Move>;

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** What has just happened to somebody, or what they have to say, in a bubble in front of them. */
function bubble(view: View, id: PlayerId): ReactNode {
  const p = view.players.find((x) => x.id === id)!;
  const { last, choice } = view;
  if (view.winner) return undefined;
  if (p.slip) return "\u2026";
  if (p.said) return <span className="ce8k-last">Last card!</span>;
  if (choice) return choice.ready.includes(id) ? "\u2713" : undefined;
  if (last.effect === "skip" && last.target === id) return <span className="ce8k-ouch">Skip!</span>;
  const got = (last.moved ?? []).filter((m) => m.to === id && m.from === "stock").reduce((n, m) => n + m.cards, 0);
  return got ? <span className={got > 1 || last.kind !== "draw" ? "ce8k-ouch" : undefined}>+{got}</span> : undefined;
}

function Everybody({ view, table, me, pick }: Pick<Props, "view" | "table" | "me"> & { pick?: { on: PlayerId | null; set: (id: PlayerId) => void } }) {
  const about = (seat: SeatView): RailSeat => {
    const p = view.players.find((x) => x.id === seat.id)!;
    // During a pause for a slip the table waits for nobody, but it is still somebody's turn.
    const up = seat.waiting || (view.phase === "turn" && view.turn === seat.id);
    return { cards: p.cards, mood: moodOf(p, view, up), active: up && !(view.choice && view.choice.waiting.length > 1), says: bubble(view, seat.id) };
  };
  return (
    <div className="ce8k-rail">
      <Rail table={table} me={me.id} about={about} front="talk" {...(pick ? { onPick: pick.set, picked: pick.on, pickable: view.mine!.choose } : {})} />
      {view.players.length > 2 && (
        <div className="ce8k-belt" data-back={view.direction === -1 ? "" : undefined} role="img" aria-label={`The turn goes to the ${view.direction === 1 ? "right" : "left"}`}>
          <i />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The two piles                                                       */
/* ------------------------------------------------------------------ */

const css = (vars: Record<string, string | number>) => vars as CSSProperties;

/** False at first, true `ms` after `moment` began. */
function useBeat(moment: string, ms: number): boolean {
  const [past, setPast] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setPast(moment), ms);
    return () => clearTimeout(timer);
  }, [moment, ms]);
  return past === moment;
}

/** The last few discards, as untidy as on a real table. The newest one comes from whoever played it. */
function Discards({ view }: { view: View }) {
  const from = view.players.findIndex((p) => p.id === view.last.who) - (view.players.length - 1) / 2;
  return (
    <div className="ce8k-heap">
      {view.recent.map((card, i) => {
        const n = untidy(card);
        const top = i === view.recent.length - 1;
        return (
          <span
            key={card}
            data-top={top && view.last.kind === "play" ? "" : undefined}
            style={css({ "--tilt": `${((n * 47) % 9) - 4}deg`, "--dx": `${((n * 31) % 7) * 0.03 - 0.09}em`, "--dy": `${((n * 17) % 5) * 0.02 - 0.04}em`, "--fx": `${(from * 0.9).toFixed(2)}em` })}
          >
            <CardFace card={card} decorative={!top} />
          </span>
        );
      })}
      {view.named && view.phase !== "out" && (
        <b key={view.discards} className="ce8k-named" role="img" aria-label={`${cap(SUIT_NAMES[view.suit])} now`} style={{ color: SUIT_COLOURS[view.suit === "H" || view.suit === "D" ? "red" : "black"] }}>
          <SuitSign suit={view.suit} fill="currentColor" />
        </b>
      )}
    </div>
  );
}

/** "Maya is skipped!", "You are skipped!" Whoever has to choose something reads that in the line above their hand. */
function stuck(view: View, table: TableView, me: PlayerId): ReturnType<typeof sticker> {
  if (view.choice) {
    const { rule, by, waiting } = view.choice;
    if (rule.id === "tens" || waiting.includes(me)) return null;
    if (rule.id === "sevens") return { text: `${table.who(by).name} may swap hands!`, tone: "coral" };
    if (rule.id === "sixes") {
      const i = view.players.findIndex((p) => p.id === by);
      const to = view.players[(i + 1) % view.players.length].id;
      return { text: `A present for ${to === me ? "you" : table.who(to).name}!` };
    }
  }
  const label = sticker(view, (id) => (id === me ? "You" : table.who(id).name));
  return label && { ...label, text: label.text.replace(/^You is /, "You are ").replace(/^You draws /, "You draw ").replace(/^You goes /, "You go ").replace(/^You tidies /, "You tidy ").replace(/ for You\b/, " for you") };
}

function Piles({ view, table, me, up, small, onStock }: { view: View; table: TableView; me: PlayerId; up: boolean; small: boolean; onStock?: () => void }) {
  const label = stuck(view, table, me);
  return (
    <div className="ce8k-piles" data-small={small ? "" : undefined}>
      <button type="button" className="ce8k-stock" data-testid="stock" disabled={!onStock} aria-pressed={up} aria-label={`The stock, ${cards(view.stock)} left`} onClick={onStock}>
        <Stack back count={view.stock} size="1em" />
        {view.pending > 0 && (
          <b key={view.pending} className="ce8k-pending">
            +{view.pending}
          </b>
        )}
      </button>
      <Discards view={view} />
      {label && (
        <p key={view.last.n} className="ce8k-sticker" data-tone={label.tone} role="status">
          {label.text}
        </p>
      )}
    </div>
  );
}

/** Which suit comes next, over the piles, because it is the only thing to think about. */
function Suits({ picked, onPick }: { picked: Suit | null; onPick: (suit: Suit) => void }) {
  return (
    <div className="ce8k-suits" role="group" aria-label="Choose a suit">
      {SUITS.map((s) => (
        <button key={s} type="button" data-testid={`suit-${s}`} aria-label={SUIT_NAMES[s]} aria-pressed={picked === s} style={{ color: SUIT_COLOURS[s === "H" || s === "D" ? "red" : "black"] }} onClick={() => onPick(s)}>
          <SuitSign suit={s} fill="currentColor" />
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The house rules                                                     */
/* ------------------------------------------------------------------ */

/** Two words beside the rank are enough for whoever was there when it was made. A tap tells the rest. */
const SHORT: Record<Rule["id"], string> = {
  twos: "take two",
  threes: "all draw",
  fours: "go again",
  fives: "who draws?",
  sixes: "gift",
  sevens: "swap",
  nines: "strict",
  tens: "pass on",
  jacks: "same colour",
  queens: "skip",
  kings: "tidy up",
  aces: "turn round",
};
type Shown = Rule["id"] | "eights";
const WILD = { id: "eights" as const, rank: "8" as const, text: "An eight goes on anything, and you choose the next suit." };

/** What a rule says. "Left" would be the wrong way on the phone, where everybody sits in a row from left to right. */
const says = (rule: { id: Shown; text: string }): string => (rule.id === "sixes" ? "Whoever plays a six gives a card from their hand to the next person on the right." : rule.text);

/** The rules in force, as a row of tiles. When one of them matters to me, or was tapped, its sentence takes their place. */
function Rules({ view, about, onAsk }: { view: View; about: Shown | null; onAsk: (id: Shown | null) => void }) {
  const lit = atWork(view);
  const told = about === "eights" ? WILD : view.rules.find((r) => r.id === about);
  if (told) {
    return (
      <button type="button" className="ce8k-told" data-testid="told" style={{ background: told.id === "eights" ? "#ffe08a" : POSTER[told.id] }} onClick={() => onAsk(null)}>
        <RankTile rank={told.rank} />
        <span>{says(told)}</span>
      </button>
    );
  }
  return (
    <div className="ce8k-rules" role="group" aria-label="House rules">
      <button type="button" data-testid="about-eights" style={{ background: "#ffe08a" }} onClick={() => onAsk("eights")}>
        <RankTile rank="8" />
        <span>any suit</span>
      </button>
      {view.rules.map((r) => (
        <button key={r.id} type="button" data-testid={`about-${r.id}`} data-lit={lit === r.id ? "" : undefined} style={{ background: POSTER[r.id] }} onClick={() => onAsk(r.id)}>
          <RankTile rank={r.rank} />
          <span>{r.id === "aces" && view.players.length === 2 ? "skip" : SHORT[r.id]}</span>
        </button>
      ))}
      {view.grows && view.round < view.rounds && view.rules.length < 2 && <p>Win this hand and add a rule</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Last card                                                           */
/* ------------------------------------------------------------------ */

/** Somebody forgot. It may be me. In either case it has to be hit in a hurry. */
function Slip({ view, table, send, busy }: Pick<Props, "view" | "table" | "send" | "busy">) {
  const mine = view.mine!;
  const late = mine.shout === "late";
  const { id, name } = late ? { id: null, name: "" } : table.who(mine.catch!);
  return (
    <button type="button" className="ce8k-slip" data-testid={late ? "late" : "catch"} disabled={busy} onClick={() => void send(late ? { type: "shout" } : { type: "catch", target: id! })}>
      {late ? "Shout \u201cLast card!\u201d" : `Catch ${name}!`}
      <small>{late ? "Quick, before somebody notices" : "One card left and not a word"}</small>
    </button>
  );
}

function Aloud({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="ce8k-aloud" data-testid="last-card" onClick={onChange}>
      <i aria-hidden>{on ? "\u2713" : ""}</i>
      <span>{on ? "Saying \u201cLast\u00a0card!\u201d" : "Say \u201cLast\u00a0card!\u201d"}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* A hand being played                                                 */
/* ------------------------------------------------------------------ */

const Fits = ({ what }: { what: Fitting }) => ("suit" in what ? <SuitSign suit={what.suit} className="ce8k-sign" /> : <span className={cx(what.colour && "whitespace-nowrap")}>{what.colour ? `${what.colour} ` : ""}{what.rank}</span>);

/** "Your turn: a heart, a 9 or an 8", with the heart drawn. */
function MyLine({ view }: { view: View }) {
  const fits = fitting(view);
  return (
    <>
      Your turn:{" "}
      {fits.map((what, i) => (
        <span key={i}>
          {i > 0 && (i === fits.length - 1 ? " or " : ", ")}
          <Fits what={what} />
        </span>
      ))}
    </>
  );
}

/** What has come into my hand, with "the five of hearts" drawn as a 5 and a heart, so that it stays on one line. */
function Got({ text, fresh, table }: { text: string; fresh: readonly Card[]; table: TableView }) {
  const card = fresh.find((c) => text.includes(`the ${cardName(c)}`));
  if (!card) return <Line text={text} table={table} />;
  const [before, after] = plain(text, table).replace(" and couldn't play it.", ". It doesn't fit.").split(`the ${cardName(card)}`);
  return (
    <>
      {before}
      <span className="whitespace-nowrap">
        {rankLabel(rankOf(card))}
        <SuitSign suit={suitOf(card)} className="ce8k-sign" />
      </span>
      {after}
    </>
  );
}

/** While somebody else has to choose. What they are choosing is on the piles, so this is about me. */
function meanwhile({ view, table, me }: Props): string {
  const { rule, by, waiting } = view.choice!;
  const name = (id: PlayerId) => table.who(id).name;
  switch (rule.id) {
    case "fives":
      return "Look innocent.";
    case "sixes":
      return `${name(by)} is wrapping it up.`;
    case "sevens": {
      // Nobody swaps for a longer hand than their own.
      const fewest = Math.min(...view.players.map((p) => p.cards));
      return view.mine!.hand.length === fewest ? "You have the fewest. Uh-oh." : "Hold on to your cards.";
    }
    case "kings":
      return `Lucky ${name(waiting[0] ?? by)}.`;
    case "tens":
      return waitingFor(table, me.id);
  }
}

/** What is wanted now, or who we are waiting for. */
function ask(props: Props, down: boolean, wild: boolean, news: string | null): ReactNode {
  const { view, table, me } = props;
  const mine = view.mine!;
  const name = (id: PlayerId) => table.who(id).name;
  if (view.phase === "out") return `${view.winner === me.id ? "You win" : `${name(view.winner!)} wins`} this hand.`;
  if (mine.choose.length) return view.choice!.rule.id === "sevens" ? "Swap hands? Tap a face." : "Who draws a card?";
  if (mine.give.length) {
    if (mine.chosen) return waitingFor(table, me.id);
    if (!mine.to) return "Most cards! Drop one.";
    return view.choice!.rule.id === "tens" ? `Pass ${name(mine.to)} a card.` : `Give ${name(mine.to)} a card.`;
  }
  if (view.phase === "turn" && view.turn === me.id) {
    if (wild) return "Which suit comes next?";
    // Face down, the line says what is wanted and not whether I have it.
    if (down) return mine.drawn ? "You drew a card." : view.pending ? `A two, or take ${mine.draw}.` : <MyLine view={view} />;
    if (mine.drawn) return "It fits! Play it, or keep it.";
    if (view.pending) return mine.play.length ? `Play a two, or take ${mine.draw}.` : `No two? Then take ${mine.draw}.`;
    if (mine.pass) return "Nothing fits, and nothing left to draw.";
    return mine.play.length ? <MyLine view={view} /> : "Nothing fits. Draw a card.";
  }
  if (news) return <Got text={news} fresh={mine.fresh} table={table} />;
  if (view.phase === "choice") return meanwhile(props);
  if (view.pending) return `${name(view.turn!)}: a two, or take ${view.pending}!`;
  return `${name(view.turn!)}\u2019s turn.${view.next === me.id ? " You are next." : ""}`;
}

/** What a card did to somebody is a sticker on the piles, a number on the stock, or a question above the hand. Then the news only has to say who played it. */
const SHOWN: readonly (string | undefined)[] = ["twos", "skip", "turn", "again", "draw", "ask"];
/** More letters than this make a third line, and push the table down. */
const TWO_LINES = 84;

function newsFor(view: View, table: TableView): News[] {
  const last = view.news.at(-1);
  if (!last) return view.news;
  const seen = view.last.kind === "play" && SHOWN.includes(view.last.effect) && (view.pending > 0 || sticker(view, () => "") !== null);
  if (!seen && plain(last.text, table).length <= TWO_LINES) return view.news;
  // Of a deal the hand it is can go, of everything else what comes after the first sentence.
  const text = view.last.kind === "deal" ? last.text.replace(/^Hand \d+ of \d+\. /, "") : (last.text.match(/^.*?(?:\.|!")(?= )/)?.[0] ?? last.text);
  return [...view.news.slice(0, -1), { ...last, text }];
}

/** Caught, or hands changed over, or somebody is out: worth stopping for. The game goes on underneath, so it is soon over. */
function Big({ view, table, me }: Props) {
  const { last, winner } = view;
  const past = useBeat(`${view.phase}${last.n}`, winner ? 500 : 2300);
  const name = (id: PlayerId) => table.who(id).name;
  if (winner) {
    if (!past) return null;
    const mine = winner === me.id;
    const other = view.players.length === 2 && view.players.find((p) => p.id !== me.id);
    if (last.kind === "cap") return <PocketMoment table={table} who={winner} title="That will do!" sub={`40 times round the table. ${mine ? "You have" : `${name(winner)} has`} the lowest hand.`} />;
    return <PocketMoment table={table} who={winner} title="Out of cards!" sub={mine ? `${other ? `${table.who(other.id).name} pays` : "Everybody else pays"} you for what they still hold.` : "Now count what you are still holding."} confetti={mine} />;
  }
  if (past) return null;
  if (last.kind === "catch") {
    const n = last.moved?.[0].cards ?? 0;
    const mine = last.target === me.id;
    return <PocketMoment key={last.n} table={table} tone="coral" who={last.target} mood="shock" title="Caught!" sub={n ? `${mine ? "You pick" : `${name(last.target!)} picks`} up ${cards(n)}.` : "No cards left to draw. Lucky."} />;
  }
  // Only for the two of them: the others can tell from the cards in the row.
  if (last.effect === "swap" && (last.who === me.id || last.target === me.id)) {
    const other = last.who === me.id ? last.target! : last.who;
    return <PocketMoment key={last.n} table={table} who={other} mood={last.who === me.id ? "shock" : "sly"} title="Swapped!" sub={last.who === me.id ? `${name(other)}\u2019s cards are yours now.` : `${name(other)} took your cards. These are theirs.`} tone={last.who === me.id ? "gold" : "coral"} />;
  }
  return null;
}

/** So that the longest hand leaves room for the piles. */
const size = (n: number): "s" | "m" | undefined => (n > 16 ? "s" : n > 8 ? "m" : undefined);

function Playing(props: Props) {
  const { view, table, me, send, busy } = props;
  const mine = view.mine!;
  const [down, setDown] = useCover();
  const [why, tellWhy] = useWhy();
  const [picked, tap, drop] = usePicked(mine.hand);
  const [suit, setSuit] = useState<Suit | null>(null);
  const [who, setWho] = useState<PlayerId | null>(null);
  const [told, setTold] = useState<Shown | null>(null);
  // Both are for this one move only.
  const [stockAt, setStockAt] = useState<string | null>(null);
  const [aloudAt, setAloudAt] = useState<string | null>(null);
  const aloud = aloudAt === table.step;
  const gotNow = useFresh(`${mine.got}${mine.fresh.join()}`, 4500);

  const myTurn = view.phase === "turn" && view.turn === me.id;
  const choosing = mine.choose.length > 0;
  const giving = mine.give.length > 0;
  const asked = myTurn || choosing || giving;

  // A card that has just been drawn is the only one that may be played, so it is up already. With nothing to play, the stock is.
  const stock = myTurn && mine.draw > 0 && (!mine.play.length || stockAt === table.step);
  const card = stock ? undefined : (mine.drawn ?? picked.find((c) => c !== mine.chosen));
  const ready = !!card && (giving || mine.play.includes(card));
  const wild = myTurn && ready && mine.wild.includes(card!);
  const slipping = mine.shout === "late" || mine.catch !== null;
  const one = (id: PlayerId | null) => view.players.find((p) => p.id === id)?.cards === 1;

  const finish = async (move: Move) => {
    // It stays up until it has really gone. Put down only then, or it would be up again whenever it comes back.
    const sent = await send(aloud ? { ...move, shout: true } as Move : move);
    if (!sent.ok) return;
    drop();
    setSuit(null);
    setWho(null);
  };
  const onTap = (c: Card) => {
    tellWhy(null);
    setTold(null);
    setSuit(null);
    setStockAt(null);
    tap(c);
  };

  const big = (label: ReactNode, on: boolean, act: () => void, testid: string, tone = "btn-gold") => (
    <button type="button" className={cx("btn btn-lg", tone)} data-testid={testid} disabled={busy || !on} onClick={act}>
      {label}
    </button>
  );
  const main = () => {
    if (choosing) {
      const swap = view.choice!.rule.id === "sevens";
      return big(!who ? "Pick somebody" : swap ? `Swap with ${table.who(who).name}` : `${table.who(who).name} draws a card`, !!who, () => void finish({ type: "choose", player: who }), "choose");
    }
    if (giving) {
      const name = card && cardName(card);
      const label = !card ? (mine.chosen ? "You can still change it" : "Pick a card") : mine.chosen ? `Send the ${name} instead` : mine.to ? `Give the ${name}` : `Get rid of the ${name}`;
      return big(label, !!card, () => void finish({ type: "give", card: card! }), "give");
    }
    if (!myTurn) return <span className="btn btn-lg invisible" aria-hidden />;
    if (stock) return big(view.pending ? `Take ${cards(mine.draw)}` : "Draw a card", true, () => void finish({ type: "draw" }), "draw", view.pending ? "btn-coral" : "btn-gold");
    if (!mine.play.length) return big("Pass", true, () => void finish({ type: "pass" }), "pass");
    const label = !ready ? "Pick a card" : !wild ? `Play the ${cardName(card!)}` : suit ? `Eight, and ${SUIT_NAMES[suit]} next` : "Pick a suit";
    return big(label, ready && (!wild || !!suit), () => void finish({ type: "play", card: card!, ...(wild ? { suit: suit! } : {}) }), "play");
  };
  const actions = () => {
    if (slipping && !asked) return <Slip {...props} />;
    // Words on a button would tell the neighbours what the cards may not.
    if (down && asked && !choosing) return big("Look at your cards", true, () => setDown(false), "look");
    return (
      <>
        {choosing && mine.keep && big("Keep mine", true, () => void finish({ type: "choose", player: null }), "keep", "ce8k-other")}
        {myTurn && mine.drawn && big("Keep it", true, () => void finish({ type: "pass" }), "pass", "ce8k-other ce8p-wait")}
        {mine.shout === "now" && (!choosing || one(who)) && !stock && <Aloud on={aloud} onChange={() => setAloudAt(aloud ? null : table.step)} />}
        {main()}
      </>
    );
  };

  const about: Shown | null = told ?? (card && !down ? (rankOf(card) === "8" ? "eights" : (view.rules.find((r) => r.rank === rankOf(card))?.id ?? null)) : null);
  const up = down ? [] : card && (ready || !myTurn) ? [card] : mine.chosen ? [mine.chosen] : [];
  // A card that is up speaks for itself.
  const labels = Object.fromEntries(mine.fresh.filter((c) => !up.includes(c)).map((c) => [c, "New"]));
  return (
    <PocketTable
      table={table}
      news={newsFor(view, table)}
      mine={me.waiting}
      rail={<Everybody {...props} pick={choosing ? { on: who, set: (id) => setWho(who === id ? null : id) } : undefined} />}
      missed={<Missed {...props} />}
      ask={ask(props, down, wild && !down, gotNow && !down ? mine.got : null)}
      why={why}
      moment={<Big {...props} />}
      hand={
        <div className="ce8k-hand" data-size={size(mine.hand.length)} data-none={mine.hand.length ? undefined : ""}>
          <PocketHand
            cards={mine.hand}
            picked={up}
            playable={myTurn ? mine.play : mine.hand}
            fresh={mine.fresh}
            labels={labels}
            perRow={mine.hand.length > 16 ? 12 : 8}
            onTap={onTap}
            onBlocked={() => tellWhy(mine.why)}
            className="ce8p-hand"
          />
        </div>
      }
      actions={actions()}
    >
      {wild && !down ? (
        <Suits picked={suit} onPick={(s) => setSuit(suit === s ? null : s)} />
      ) : (
        <Piles view={view} table={table} me={me.id} up={stock && !down} small={mine.hand.length > 8} onStock={myTurn && mine.draw > 0 && !busy && !down ? () => setStockAt(stock ? null : table.step) : undefined} />
      )}
      <div className="ce8k-strip">{slipping && asked ? <Slip {...props} /> : <Rules view={view} about={about} onAsk={setTold} />}</div>
    </PocketTable>
  );
}

/** For whoever was busy talking: the rules in full. */
function Missed({ view }: Props) {
  if (!view.rules.length) return null;
  return (
    <ul className="ce8k-missed">
      {view.rules.map((r) => (
        <li key={r.id}>
          <RankTile rank={r.rank} />
          {says(r)}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Between hands                                                       */
/* ------------------------------------------------------------------ */

function Scores({ view, table, me }: Props) {
  const { winner, points: won, hands, stopped, final } = view.summary!;
  const mine = winner === me.id;
  const name = table.who(winner).name;
  const left = hands.find((h) => h.id === me.id);
  // Next to the winner stands whoever was left with the most.
  const payer = hands.filter((h) => h.id !== winner && h.points > 0).sort((a, b) => b.points - a.points)[0];
  const eights = left?.cards.filter((c) => rankOf(c) === "8").length ?? 0;
  const cost = eights === 1 ? "an eight is 50" : `${eights} eights are ${eights * 50}`;
  // With two people all of it is mine, and the title has said how much.
  const alone = view.players.length === 2;
  const sub = mine || !left ? undefined : eights ? (alone ? `${cap(cost)} of it.` : `${left.points} from you, and ${cost} of it.`) : alone ? undefined : `${points(left.points)} from you.`;
  return (
    <PocketScores
      table={table}
      me={me.id}
      title={stopped ? `${mine ? "You have" : `${name} has`} the lowest hand: ${points(won)}` : `${mine ? "You are" : `${name} is`} out and ${mine ? "get" : "gets"} ${points(won)}`}
      sub={sub}
      columns={["Cards", "Worth"]}
      rows={view.players.map((p) => {
        const h = hands.find((x) => x.id === p.id);
        return { who: p.id, cells: h?.cards.length ? [h.cards.length, h.points] : [<b key="out" className="text-mint">Out!</b>, "\u2013"], total: p.score, mark: p.id === winner ? ("good" as const) : undefined };
      })}
      foot={final ? (view.rounds > 1 ? "That was the last hand." : undefined) : view.grows ? `${mine ? "And now you" : `And now ${name}`} may add a rule.` : `Next: hand ${view.round + 1} of ${view.rounds}.`}
    >
      <div className="ce8k-pair" data-many={view.players.length > 5 ? "" : undefined} aria-hidden>
        <Character index={table.who(winner).avatar} mood="win" />
        {payer && <Character index={table.who(payer.id).avatar} mood="shock" />}
      </div>
    </PocketScores>
  );
}

/** Three posters, one winner, and a whole bar full of advice. */
function PickRule({ view, table, me, send, busy }: Props) {
  const [picked, pick] = useState<Rule["id"] | null>(null);
  const { by, rules } = view.offer!;
  const mine = view.mine!.pick;
  const chosen = rules.find((r) => r.id === picked);
  const who = table.who(by);
  return (
    <div className="ce8k-pick">
      <header>
        <Character index={who.avatar} mood={mine ? "win" : "think"} className="shrink-0 text-[4rem]" />
        <div>
          <h1>{by === me.id ? "You won! Add a rule" : `${who.name} adds a rule`}</h1>
          <p>{by === me.id ? "It stays for the whole game." : "Shout your advice!"}</p>
        </div>
      </header>
      <div className="ce8k-posters" role="group" aria-label="Rules to choose from">
        {rules.map((rule) => {
          const body = (
            <>
              <RuleArt id={rule.id} />
              <span>
                <b>{rule.name}</b>
                <span>{says(rule)}</span>
              </span>
            </>
          );
          return mine ? (
            <button key={rule.id} type="button" className="ce8k-poster" data-testid={`rule-${rule.id}`} aria-pressed={picked === rule.id} onClick={() => pick(rule.id)}>
              {body}
            </button>
          ) : (
            <div key={rule.id} className="ce8k-poster">
              {body}
            </div>
          );
        })}
      </div>
      {mine && (
        <button type="button" className="btn btn-gold btn-lg btn-block" data-testid="add-rule" disabled={busy || !chosen} onClick={() => chosen && void send({ type: "rule", rule: chosen.id })}>
          {chosen ? `Add \u201c${chosen.name}\u201d` : "Pick a rule"}
        </button>
      )}
    </div>
  );
}

function NewRule({ view, table, me }: Props) {
  const { by, rule } = view.added!;
  return (
    <div className="ce8k-added">
      <article className="ce8p-poster">
        <RuleArt id={rule.id} className="w-full" />
        <div>
          <h2>{rule.name}</h2>
          <p>{says(rule)}</p>
        </div>
      </article>
      <span className="ce8k-stamp">New rule!</span>
      <p>{by === me.id ? "That was your idea." : `That was ${table.who(by).name}\u2019s idea.`}</p>
    </div>
  );
}

export function Pocket(props: Props) {
  const { view, table } = props;
  const sheet = (body: ReactNode) => <PocketTable table={table} news={view.news} mine={props.me.waiting} sheet={body} />;
  switch (view.phase) {
    case "show":
    case "over":
      return sheet(<Scores {...props} />);
    case "pick":
      return sheet(<PickRule {...props} />);
    case "added":
      return sheet(<NewRule {...props} />);
    default:
      return <Playing {...props} />;
  }
}
