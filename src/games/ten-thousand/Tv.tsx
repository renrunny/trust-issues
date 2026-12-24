"use client";

/** Ten Thousand on the TV: the player on turn and their dice on the left, the race on the right. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Fact, Moment, ScoreSheet, Stage } from "@/games/_shared/Tv";
import { Character, fmt, type Mood } from "@/hub/kit";
import type { TableView, TvProps } from "@/hub/contract";
import { Cup, Flame } from "./art";
import { lie, looseOf, Shelf, Tray, Tumbler } from "./DiceTray";
import { Race } from "./Race";
import type { View } from "./view";
import { oneIn, RARE, rollNo } from "./words";

export function Tv({ view, table }: TvProps<View>) {
  const round = view.players[view.turn].pad.length + (view.outcome ? 0 : 1);
  return (
    <Stage
      table={table}
      news={view.news}
      sheet={view.summary && <TheEnd view={view} table={table} />}
      left={<Fact label="Round">{round}</Fact>}
      right={view.next && <Fact label="Next">{table.who(view.next).name}</Fact>}
    >
      <div className="tenk-stage">
        <div className="tenk-play">
          <TurnHead view={view} table={table} />
          <Tray shelf={<Shelf view={view} />} className="tenk-tray-tv">
            <Dice view={view} />
            {view.phase === "bust" && <Bust table={table} />}
          </Tray>
        </div>
        <Race view={view} table={table} />
      </div>
      {view.phase === "banked" && view.lastRound?.by === view.turn && view.lastRound.toGo.length > 0 && <LastRound view={view} table={table} />}
    </Stage>
  );
}

/* ------------------------------------------------------------------ */
/* Whose turn, and what is at stake                                    */
/* ------------------------------------------------------------------ */

const MOODS: Record<View["phase"], Mood> = { ready: "happy", rolling: "shock", pick: "think", decide: "think", bust: "sad", banked: "win", over: "win" };

function TurnHead({ view, table }: { view: View; table: TableView }) {
  const who = table.who(view.turn);
  const { offer } = view;
  const onOffer = view.phase === "ready" && offer !== null;
  const points = onOffer ? offer.points : view.stake;
  return (
    <header className="tenk-head">
      <Character key={who.id} index={who.avatar} mood={MOODS[view.phase]} className="tenk-hero" />
      <div className="tenk-stake" data-none={points ? undefined : ""} data-offer={onOffer ? "" : undefined} data-safe={view.phase === "banked" ? "" : undefined} data-gone={view.phase === "bust" && points ? "" : undefined}>
        <p className="tenk-name">{who.name}</p>
        <p className="tenk-number">
          {view.laps > 0 && <Flame className="tenk-flame" />}
          <Climb to={points} calm={table.calm} />
        </p>
        <p className="tenk-label">{labelOf(view, table)}</p>
      </div>
      <Signs view={view} />
    </header>
  );
}

function labelOf(view: View, table: TableView): string {
  if (view.phase === "banked") return "safe in the bank";
  if (view.phase === "bust") return view.stake ? "all gone" : "not one die scores";
  if (view.phase === "ready" && view.offer) return `left on the table by ${table.who(view.offer.from).name}`;
  const needs = view.chase && `needs ${fmt(view.chase.needs)}`;
  if (!view.stake) return needs || "nothing at stake yet";
  if (needs) return `at stake, ${needs}`;
  return view.took ? `at stake, ${fmt(view.took.points)} of it from ${table.who(view.took.from).name}` : "at stake";
}

/** Beside the number: what this roll can add, or how dangerous the next one is. In the last round only winning counts. */
function Signs({ view }: { view: View }) {
  const more = view.scoring.reduce((sum, g) => sum + g.points, 0);
  const risk = view.phase === "ready" && view.offer ? view.offer : view.phase === "ready" ? null : view.roll;
  let sign: ReactNode = null;
  if (view.chase) sign = <Sign key="chance" tone="gold" big={oneIn(view.chase.chance)} small="to go in front" />;
  else if (view.phase === "pick") sign = <Sign key="more" tone="gold" big={`+${fmt(more)}`} small="on the table" />;
  else if (risk && risk.bust > RARE && !view.outcome) sign = <Sign key="risk" tone="coral" big={oneIn(risk.bust)} small="is a bust" />;
  return (
    <div className="tenk-signs">
      {view.laps > 0 && (
        <p key={view.laps} className="tenk-hot">
          Hot dice!
        </p>
      )}
      {sign}
    </div>
  );
}

function Sign({ tone, big, small }: { tone: "gold" | "coral"; big: string; small: string }) {
  return (
    <p className="tenk-sign" data-tone={tone}>
      <b>{big}</b> {small}
    </p>
  );
}

/** A number that runs to its new value, in steps that a score can really have. */
function Climb({ to, calm }: { to: number; calm: boolean }) {
  const [shown, setShown] = useState(to);
  const now = useRef(to);
  useEffect(() => {
    const from = calm ? to : now.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function run(t) {
      const f = from === to ? 1 : Math.min(1, Math.max(0, t - start) / 600);
      now.current = f === 1 ? to : Math.round((from + (to - from) * (1 - (1 - f) ** 3)) / 50) * 50;
      setShown(now.current);
      if (f < 1) frame = requestAnimationFrame(run);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, calm]);
  return <>{fmt(calm ? to : shown)}</>;
}

/* ------------------------------------------------------------------ */
/* In the tray                                                         */
/* ------------------------------------------------------------------ */

function Dice({ view }: { view: View }) {
  const loose = looseOf(view.dice);
  const roll = rollNo(view);
  if (view.dice[0].value === null) return <Cup className="tenk-cup" />;
  return loose.map(({ i, die }) => (
    <span key={`${roll}.${i}`} className="tenk-spot" data-lit={die.scores ? "" : undefined} data-place={i} style={lie(roll, i)}>
      <Tumbler value={die.value} ring={die.scores ? "var(--color-gold)" : undefined} dim={(view.phase === "pick" && !die.scores) || view.phase === "bust"} />
    </span>
  ));
}

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

/** Slams down on the dice that did it. What it cost stands right above, crossed out. */
function Bust({ table }: { table: TableView }) {
  return (
    <div className="tenk-late tenk-bust">
      <Moment table={table} tone="coral" title="Bust!" />
    </div>
  );
}

function LastRound({ view, table }: { view: View; table: TableView }) {
  const { by, lead } = view.lastRound!;
  return (
    <div className="tenk-late tenk-last-round">
      <Moment table={table} who={by} confetti title="Last round!" sub={`${fmt(lead)} to beat`} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The end                                                             */
/* ------------------------------------------------------------------ */

function TheEnd({ view, table }: { view: View; table: TableView }) {
  const { bestTurn, mostLost } = view.summary!;
  const players = Object.values(view.players);
  const winners = players.filter((p) => p.place === 1).map((p) => <Character key={p.id} index={table.who(p.id).avatar} mood="win" crowned />);
  return (
    <div className="tenk-end">
      {winners[0]}
      <ScoreSheet
        table={table}
        title={table.results?.headline}
        sub={
          <>
            {bestTurn && `The best turn was ${table.who(bestTurn.who).name}'s, with ${fmt(bestTurn.points)}. `}
            {mostLost && `${table.who(mostLost.who).name} lost ${fmt(mostLost.points)} to busts.`}
          </>
        }
        columns={["Turns", "Busts", "Best turn"]}
        rows={players.map((p) => ({ who: p.id, cells: [p.pad.length, p.busts, fmt(p.best)], total: p.score, mark: p.place === 1 ? "good" : undefined }))}
      />
      {winners[1]}
    </div>
  );
}
