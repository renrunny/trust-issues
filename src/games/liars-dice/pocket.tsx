"use client";

/**
 * Liar's Dice without a TV. Everybody's cup stands in front of them in the rail, what is being claimed is in the middle, and your
 * own dice lie under it. When somebody calls, all the dice come out under the faces of their owners, and are counted one by one.
 */

import { useState, type CSSProperties, type ReactNode } from "react";
import { Die } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { Stepper, useWhy } from "@/games/_shared/Phone";
import { PocketFacts, PocketMoment, PocketTable, Rail, Secret, useCover, type RailSeat } from "@/games/_shared/Pocket";
import type { PocketProps, SeatView, TableView } from "@/hub/contract";
import { Character, Confetti, cx, memberOf, sentences, type Mood } from "@/hub/kit";
import { BidFace, Cup, DiceLeft, Returning } from "./art";
import { countBeats } from "./pace";
import { sceneOf, type Scene, type Telling } from "./row";
import type { Bid, Cup as Dice, Mine, Move, Raise, View } from "./rules";
import { useBeats } from "./table";
import { backWords, bidWords, diceWords, faceName, sayBid } from "./words";

type Props = PocketProps<View, Move>;

const STILL: Telling = { found: 0, told: 0, lines: 0 };

/* ------------------------------------------------------------------ */
/* Everybody                                                           */
/* ------------------------------------------------------------------ */

/** Somebody without dice who may still come back. */
function Spook() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className="ldp-spook">
      <path d="M8 19a12 12 0 0 1 24 0v15q-3 3-6 0t-6 0-6 0-6 0Z" />
      <circle cx="16" cy="19" r="2.4" />
      <circle cx="24" cy="19" r="2.4" />
    </svg>
  );
}

/** How many dice somebody has left. With five each and a full table there is only room for a number. */
function Left({ scene, view, n }: { scene: Scene; view: View; n: number }) {
  if (view.diceEach > 3 && n > 5) {
    return (
      <span className="ldp-number" role="img" aria-label={`${scene.dice} of ${view.diceEach} dice left`}>
        {scene.dice}
        <Die decorative value={null} />
      </span>
    );
  }
  return <DiceLeft left={scene.dice} of={view.diceEach} change={scene.change} />;
}

/** The dice from under one cup, one above the other. They light up one after another, all along the bar. */
function Opened({ cup, first, telling }: { cup: Dice; /** How many were counted before this cup. */ first: number; telling: Telling }) {
  let no = first;
  return (
    <span className="ldp-open">
      {cup.dice.map(({ face, counts }, i) => {
        const lit = counts && ++no <= telling.found;
        return (
          <span key={i} data-lit={lit ? "" : undefined} data-dull={!counts && telling.found + telling.told > 0 ? "" : undefined} style={{ "--i": i } as CSSProperties}>
            <Die value={face} ring={lit ? "var(--color-gold)" : undefined} />
          </span>
        );
      })}
    </span>
  );
}

function rail(view: View, table: TableView, telling: Telling = STILL) {
  const n = view.seats.length;
  const cups = view.lift?.cups ?? [];
  const front = (seat: SeatView, scene: Scene): ReactNode => {
    const at = cups.findIndex((c) => c.id === seat.id);
    if (at >= 0) return <Opened cup={cups[at]} first={cups.slice(0, at).reduce((sum, c) => sum + c.count, 0)} telling={telling} />;
    if (scene.says) {
      return (
        <span className="ldp-says" data-tone={scene.tone}>
          {scene.says}
        </span>
      );
    }
    if (scene.state === "ghost") return <Spook />;
    if (scene.state === "out") return undefined;
    const { lastBid } = view.seats[seat.index];
    if (!lastBid) return <Cup band={memberOf(seat.avatar).color} className="ldp-cup" />;
    return (
      <span key={`${lastBid.count}-${lastBid.face}`} className="ldp-bid" data-top={view.bid?.who === seat.id ? "" : undefined}>
        {lastBid.count}
        <Die value={lastBid.face} />
      </span>
    );
  };
  return (seat: SeatView): RailSeat => {
    const scene = sceneOf(view, table, view.seats[seat.index], telling);
    return {
      sub: scene.state === "in" ? <Left scene={scene} view={view} n={n} /> : scene.state === "ghost" ? `${scene.right} of ${view.guessesNeeded}` : "out",
      mood: scene.mood,
      dim: scene.state !== "in" || seat.gone,
      active: view.turn === seat.id,
      tone: scene.tone && `var(--color-${scene.tone})`,
      front: front(seat, scene),
    };
  };
}

/* ------------------------------------------------------------------ */
/* The middle                                                          */
/* ------------------------------------------------------------------ */

/** The bid on the table, said by whoever the tail points at. */
function Claim({ view, table }: Pick<Props, "view" | "table">) {
  const bid = view.bid!;
  return (
    <div key={view.bids.length} className="ldp-claim" style={{ "--i": table.who(bid.who).index, "--n": view.seats.length } as CSSProperties}>
      <i aria-hidden />
      <BidFace count={bid.count} face={bid.face} />
    </div>
  );
}

/** What there is to bid on. */
function Pool({ view }: { view: View }) {
  if (view.bid) {
    return (
      <PocketFacts
        items={[
          { label: "Under all the cups", value: diceWords(view.inPlay) },
          ...(view.wild ? [{ label: "Wild", value: <Die value={1} className="align-[-0.1em]" /> }] : []),
        ]}
      />
    );
  }
  return (
    <p className="ldp-pool">
      <b className="ldp-all">{view.inPlay}</b>
      dice under all the cups
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Your own dice                                                       */
/* ------------------------------------------------------------------ */

/** "You hold / 2 fours / ones included", beside the dice. */
function Holding({ view, mine, face }: { view: View; mine: Mine; face: number }) {
  const count = mine.holds[face];
  const ones = view.wild ? mine.dice.filter((die) => die === 1).length : 0;
  return (
    <p className="ldp-hold">
      You hold
      <b>{count ? bidWords({ count, face }) : `no ${faceName(face, 2)}`}</b>
      {ones > 0 && (ones === count ? (ones === 1 ? "with your one" : "with your ones") : ones === 1 ? "one included" : "ones included")}
    </p>
  );
}

function MyDice({ view, mine, picking }: { view: View; mine: Mine; picking?: number }) {
  const face = picking ?? view.bid?.face;
  const counts = (die: number) => face !== undefined && (die === face || (view.wild && die === 1));
  const many = view.diceEach > 3 ? "" : undefined;
  return (
    <Secret
      className="ldp-mine"
      covered={
        <span className="ldp-row" data-many={many}>
          <span className="ldp-tray" data-shut="">
            <Cup className="ldp-lid" />
          </span>
        </span>
      }
    >
      <div className="ldp-row" data-many={many} key={view.round}>
        <div className="ldp-tray" data-testid="my-dice">
          {mine.dice.map((die, i) => (
            <Die key={i} value={die} rolling={!view.bid} style={{ "--i": i } as CSSProperties} ring={counts(die) ? "var(--color-gold)" : undefined} />
          ))}
        </div>
        {face !== undefined && <Holding view={view} mine={mine} face={face} />}
      </div>
    </Secret>
  );
}

/* ------------------------------------------------------------------ */
/* Bidding                                                             */
/* ------------------------------------------------------------------ */

/** The lowest bid there is. Shown instead of a suggestion that would give the dice away while they are covered. */
function lowest(raise: Raise): Bid | Raise["suggest"] {
  const open = raise.faces.filter((f) => f.from !== null);
  const count = Math.min(...open.map((f) => f.from!));
  return { count, face: open.find((f) => f.from === count)!.face };
}

function Raising({ view, table, me, mine, raise, send, busy }: Props & { mine: Mine; raise: Raise }) {
  const [down] = useCover();
  /** What this player has chosen with their own fingers. */
  const [chosen, setChosen] = useState<Raise["suggest"] | null>(null);
  const [picked, setPicked] = useState(false);
  const [why, tellWhy] = useWhy();
  const wanted = chosen ?? (down ? lowest(raise) : raise.suggest);
  const from = raise.faces.find((f) => f.face === wanted.face)!.from!;
  const bid = { face: wanted.face, count: Math.min(raise.max, Math.max(from, wanted.count)) };
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting}
      rail={<Rail table={table} me={me.id} about={rail(view, table)} front="talk" />}
      hand={
        <>
          <MyDice view={view} mine={mine} picking={picked || !view.bid ? bid.face : undefined} />
          <div className="ldp-pick">
            <Stepper label="how many" testid="count" value={bid.count} min={from} max={raise.max} onChange={(count) => setChosen({ ...bid, count })}>
              <BidFace count={bid.count} face={bid.face} />
            </Stepper>
            <div className="ldp-faces" role="group" aria-label="Which number">
              {raise.faces.map((f) => (
                <button
                  key={f.face}
                  type="button"
                  data-testid={`face-${f.face}`}
                  aria-label={faceName(f.face, 2)}
                  aria-pressed={f.face === bid.face}
                  aria-disabled={f.why ? true : undefined}
                  onClick={() => {
                    tellWhy(f.why);
                    if (f.why) return;
                    setChosen({ ...wanted, face: f.face });
                    setPicked(true);
                  }}
                >
                  <Die decorative value={f.face} />
                </button>
              ))}
            </div>
          </div>
        </>
      }
      actions={
        <>
          <button type="button" className="btn btn-gold btn-lg ldp-say" data-testid="bid" disabled={busy} onClick={() => void send({ type: "bid", ...bid })}>
            Bid {sayBid(bid)}
          </button>
          <Calls mine={mine} send={send} busy={busy} />
        </>
      }
    >
      <div className="ldp-beat">
        {view.bid ? <Claim view={view} table={table} /> : <b className="ldp-all">{view.inPlay}</b>}
        <h1 className="pk-ask" data-why={why ? "" : undefined} role={why ? "alert" : "status"}>
          {why ?? (view.bid ? "Bid higher, or call it a lie." : "dice in all. How many of one number?")}
        </h1>
      </div>
    </PocketTable>
  );
}

function Calls({ mine, send, busy }: { mine: Mine } & Pick<Props, "send" | "busy">) {
  if (!mine.canCall) return null;
  return (
    <>
      <button type="button" className="btn btn-coral btn-lg ldp-call" data-testid="liar" disabled={busy} onClick={() => void send({ type: "liar" })}>
        Liar!
      </button>
      {mine.canSpot && (
        <button type="button" className="btn btn-mint btn-lg ldp-call" data-testid="spot" disabled={busy} onClick={() => void send({ type: "spot" })}>
          Spot on!
        </button>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* While others bid                                                    */
/* ------------------------------------------------------------------ */

/** Breaks between two sentences if it has to. They are split before the names are filled in: "Sam B. is thinking" is one sentence. */
const lines = (note: string, table: TableView): ReactNode =>
  sentences(note, ".?!").map((x) => (
    <span key={x} className="inline-block">
      {plain(x, table)}&nbsp;
    </span>
  ));

function Haunt({ me, mine }: { me: SeatView; mine: Mine }) {
  const { right, needed } = mine.ghost!;
  const left = needed - right;
  return (
    <div className="ldp-haunt">
      <span className="ld-pale">
        <Character index={me.avatar} mood={mine.ghost!.says ? "sly" : "idle"} />
      </span>
      <p>
        <Returning right={right} needed={needed} />
        <b>{left === 1 ? "One more right guess" : `${left} right guesses`}</b> and you are back with one die.
      </p>
    </div>
  );
}

function Guess({ view, mine, send }: { view: View; mine: Mine } & Pick<Props, "send">) {
  const { says, canGuess } = mine.ghost!;
  return (["true", "lie"] as const).map((x) => (
    <button
      key={x}
      type="button"
      className={cx("btn btn-lg ldp-guess", x === "true" ? "btn-mint" : "btn-coral")}
      data-testid={`guess-${x}`}
      style={canGuess ? undefined : { visibility: "hidden" }}
      aria-pressed={says === x}
      data-other={says && says !== x ? "" : undefined}
      onClick={() => view.bid && void send({ type: "guess", says: x })}
    >
      {x === "true" ? "True" : "A lie"}
    </button>
  ));
}

function Waiting(props: Props & { mine: Mine }) {
  const { view, table, me, mine, send, busy } = props;
  const { ghost } = mine;
  const asked = !!ghost?.canGuess && !ghost.says;
  const ask = ghost
    ? !view.bid
      ? "You are a ghost. Wait for a bid."
      : ghost.says
        ? `You say it is ${ghost.says === "true" ? "true" : "a lie"}.`
        : "True, or a lie?"
    : mine.myTurn
      ? "Nobody can bid higher. Call it!"
      : lines(mine.note, table);
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={me.waiting || asked}
      rail={<Rail table={table} me={me.id} about={rail(view, table)} front="talk" />}
      ask={ask}
      hand={ghost ? <Haunt me={me} mine={mine} /> : mine.dice.length ? <MyDice view={view} mine={mine} /> : undefined}
      actions={ghost ? <Guess view={view} mine={mine} send={send} /> : mine.canCall ? <Calls mine={mine} send={send} busy={busy} /> : undefined}
    >
      {view.bid && <Claim view={view} table={table} />}
      {/* A ghost has no dice to weigh it against, and needs the room. */}
      {!(ghost && view.bid) && <Pool view={view} />}
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */
/* The cups go up                                                      */
/* ------------------------------------------------------------------ */

/** Somebody has called. The cups are still down. */
function Called({ view, table, me, mine }: Props & { mine: Mine }) {
  const { call, bid } = view;
  return (
    <PocketTable
      table={table}
      news={view.news}
      mine={false}
      rail={<Rail table={table} me={me.id} about={rail(view, table)} front="talk" />}
      hand={mine.dice.length ? <MyDice view={view} mine={mine} /> : mine.ghost ? <Haunt me={me} mine={mine} /> : undefined}
      moment={
        <PocketMoment table={table} title={call!.kind === "liar" ? "Liar!" : "Spot on!"} tone={call!.kind === "liar" ? "coral" : "gold"} who={call!.who} mood="point">
          <div className="ldp-accused">
            <BidFace count={bid!.count} face={bid!.face} />
            <Character index={table.who(bid!.who).avatar} mood="shock" />
          </div>
        </PocketMoment>
      }
    />
  );
}

/** "5 of 7 fours", with the five counting up as the dice light up under the faces. */
function Tally({ view, found }: { view: View; found: number }) {
  const bid = view.bid!;
  return (
    <div className="ldp-tally" data-enough={found >= bid.count ? "" : undefined}>
      <b key={found}>{found}</b>
      <span>of</span>
      <BidFace count={bid.count} face={bid.face} />
    </div>
  );
}

const VERDICTS = { liar: ["A lie!", "True!"], spot: ["Not quite", "Spot on!"] } as const;

/** What it costs, or brings: a die that tumbles away, or drops in. */
function Toll({ kind }: { kind: "loses" | "gains" }) {
  return (
    <p className="ldp-toll" data-kind={kind} aria-hidden>
      {kind === "loses" ? "\u2212" : "+"}1<Die value={null} decorative />
    </p>
  );
}

/**
 * Between the dice and "Carry on" there is only a strip, so whoever it is about stands on the left and the words beside them.
 */
function Told({ table, title, sub, tone = "gold", who, mood, confetti, children }: { table: TableView; title: string; sub?: string; tone?: "gold" | "mint" | "coral"; who: string | string[]; mood: Mood; confetti?: boolean; children?: ReactNode }) {
  return (
    <div className="pk-moment ldp-told" data-tone={tone} data-long={title.length > 14 || undefined} data-pair={(Array.isArray(who) && who.length > 1) || undefined} role="status">
      {confetti && !table.calm && <Confetti />}
      {[who].flat().slice(0, 2).map((id) => (
        <Character key={id} index={table.who(id).avatar} mood={mood} />
      ))}
      <div>
        <p className="pk-moment-title">{title}</p>
        {children}
        {sub && <p className="pk-moment-sub">{sub}</p>}
      </div>
    </div>
  );
}

function Lifted({ view, table, me, mine }: Props & { mine: Mine }) {
  const lift = view.lift!;
  const over = view.phase === "over";
  // Everything after the call gives the answer away, so it waits until the last die has been counted.
  const called = view.news.findLastIndex((line) => line.sound === "knock");
  const told = view.news.slice(called + 1);
  // The very last picture of the game: the hub's own ending comes straight after it.
  const beats = told.length + (view.winner ? 1 : 0);
  // Once the game is over all of that has been told, and only the winner is left.
  const beat = useBeats(view.round.toString(), countBeats(lift.count, beats - 1));
  const at = over ? beats : Math.max(0, beat - lift.count);
  const found = over ? lift.count : Math.min(beat, lift.count);
  const telling: Telling = { found, told: Math.min(told.length, at), lines: told.length };
  const settled = at > 0;

  const name = (id: string) => (id === me.id ? "You" : table.who(id).name);
  const is = (id: string) => (id === me.id ? "are" : "is");
  const good = view.call!.kind === "spot" ? lift.exact : lift.bidWasTrue;
  const verdict = (
    <Told key="verdict" table={table} title={VERDICTS[view.call!.kind][good ? 1 : 0]} tone={good ? "mint" : "coral"} who={lift.loses ?? view.call!.who} mood={lift.loses ? "sad" : "win"} sub={mine.note || undefined}>
      {(lift.loses || lift.gains) && <Toll kind={lift.loses ? "loses" : "gains"} />}
    </Told>
  );
  const moment = !settled ? undefined : view.winner && at >= beats ? (
    <Told key="winner" table={table} confetti title={`${name(view.winner)} ${view.winner === me.id ? "win" : "wins"}!`} who={view.winner} mood="win" sub="The last one with dice." />
  ) : lift.back.length && telling.told === told.length ? (
    lift.back.length > 1 ? (
      <Told key="back" table={table} tone="mint" title={backWords(lift.back.length)} who={lift.back} mood="win" sub={lift.back.includes(me.id) ? "You're one of them." : "With one die each."} />
    ) : (
      <Told key="back" table={table} tone="mint" title={`${name(lift.back[0])} ${is(lift.back[0])} back!`} who={lift.back[0]} mood="win" sub="With one die, and nothing to lose." />
    )
  ) : lift.knockedOut && at >= 2 ? (
    <Told key="out" table={table} tone="coral" title={`${name(lift.knockedOut)} ${is(lift.knockedOut)} out!`} who={lift.knockedOut} mood="shock" sub={view.seats.find((s) => s.id === lift.knockedOut)!.status === "ghost" ? `${view.guessesNeeded} right guesses, and ${lift.knockedOut === me.id ? "you're" : "they're"} back.` : undefined} />
  ) : (
    verdict
  );
  return (
    <PocketTable
      table={table}
      news={settled ? view.news.slice(0, called + 1 + telling.told) : view.news.slice(0, called + 1)}
      mine={false}
      rail={<Rail table={table} me={me.id} about={rail(view, table, telling)} />}
      moment={moment}
    >
      {!moment && <Tally view={view} found={found} />}
    </PocketTable>
  );
}

/* ------------------------------------------------------------------ */

/** Until the cups go up. One component for all of it, so that covered dice stay covered when it becomes your turn. */
function Hidden(props: Props & { mine: Mine }) {
  const { view, table, mine } = props;
  useCover();
  if (view.call) return <Called {...props} />;
  if (mine.raise) return <Raising key={table.step} {...props} raise={mine.raise} />;
  return <Waiting {...props} />;
}

export function Pocket(props: Props) {
  const { view } = props;
  const mine = view.mine!;
  return (
    <div className="ldp" data-each={view.diceEach} data-up={view.lift ? "" : undefined}>
      {view.lift ? <Lifted key={view.round} {...props} mine={mine} /> : <Hidden {...props} mine={mine} />}
    </div>
  );
}
