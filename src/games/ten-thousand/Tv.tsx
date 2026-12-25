"use client";

/** Ten Thousand on the TV: the player on turn and their dice on the left, the race on the right. */

import { useEffect, useRef, useState } from "react";
import { Line } from "@/games/_shared/news";
import { Fact, Moment, ScoreSheet, Stage } from "@/games/_shared/Tv";
import { Character, cx, fmt, listNames, type Mood } from "@/hub/kit";
import type { TableView, TvProps } from "@/hub/contract";
import { Cup, Flame } from "./art";
import { lie, looseOf, Shelf, Tray, Tumbler } from "./DiceTray";
import { Race } from "./Race";
import type { View } from "./view";
import { oneIn, RARE, rollNo } from "./words";

export function Tv({ view, table }: TvProps<View>) {
  const round = view.players[view.turn].pad.length + (view.outcome ? 0 : 1);
  const opens = view.phase === "banked" && view.lastRound?.by === view.turn && view.lastRound.toGo.length > 0;
  const now = nowLine(view);
  return (
    <div className="tenk-tv">
      <Stage
        table={table}
        news={view.news}
        headline={now && <Line text={now} table={table} />}
        sheet={view.summary && <TheEnd view={view} table={table} />}
        left={<Fact label="Round">{round}</Fact>}
        right={view.next && <Fact label="Next">{table.who(view.next).name}</Fact>}
      >
        <div className="tenk-stage" data-behind={opens ? "" : undefined}>
          <div className="tenk-play">
            <TurnHead view={view} table={table} />
            <Tray shelf={<Shelf view={view} />} className="tenk-tray-tv">
              <Dice view={view} />
              {view.phase === "bust" && <Bust table={table} />}
            </Tray>
          </div>
          <Race view={view} table={table} />
        </div>
        {opens && <LastRound view={view} table={table} />}
      </Stage>
    </div>
  );
}

/**
 * What the strip says where "{p1} rolls." would be old news: what these dice are
 * good for, or what the choice is. Null for the newest line.
 */
function nowLine(view: View): string | null {
  if (view.phase === "ready" && view.offer) return view.status;
  if (view.phase !== "pick" || view.stake || view.news.at(-1)?.sound === "big") return null;
  return `{${view.turn}} can keep ${listNames(view.scoring.map((g) => g.label))}.`;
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
      <Character key={who.id} index={who.avatar} mood={view.phase === "rolling" && !view.stake ? "happy" : MOODS[view.phase]} className="tenk-hero" />
      <div className="tenk-stake" data-none={points ? undefined : ""} data-offer={onOffer ? "" : undefined} data-safe={view.phase === "banked" ? "" : undefined} data-gone={view.phase === "bust" && points ? "" : undefined}>
        <p className="tenk-name">{who.name}</p>
        <div className="tenk-number">
          <p>
            <Climb key={who.id} to={points} calm={table.calm} />
          </p>
          {view.laps > 0 && view.phase !== "bust" && <Flame className="tenk-flame" />}
        </div>
        <p className="tenk-label">{labelOf(view, table)}</p>
      </div>
      <Sign view={view} />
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

/** What this roll can add, or how dangerous the next one is. In the last round only winning counts. */
function Sign({ view }: { view: View }) {
  if (view.outcome) return null;
  if (view.chase?.chance === 100) return <Pill key="enough" tone="gold" big="Enough" small="to go in front" />;
  if (view.chase) return <Pill key="chance" tone="gold" big={oneIn(view.chase.chance)} small="to get there" />;
  if (view.phase === "pick") return <Pill key="more" tone="gold" big={`+${fmt(view.scoring.reduce((sum, g) => sum + g.points, 0))}`} small="to take" />;
  const next = view.phase === "ready" ? view.offer : view.roll;
  return next && next.bust > RARE ? <Pill key="risk" tone="coral" big={oneIn(next.bust)} small="to go bust" /> : null;
}

function Pill({ tone, big, small }: { tone: "gold" | "coral"; big: string; small: string }) {
  return (
    <p className="tenk-sign" data-tone={tone} data-long={big.length > 8 ? "" : undefined}>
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
    <span key={`${roll}.${i}`} className="tenk-spot" data-place={i} style={lie(roll, i)}>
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
  const top = (points: number, most: { points: number } | null, tone: string) => <span className={cx(points === most?.points && tone)}>{fmt(points)}</span>;
  const players = Object.values(view.players);
  const winners = players.filter((p) => p.place === 1).map((p) => <Character key={p.id} index={table.who(p.id).avatar} mood="win" crowned />);
  return (
    <div className="tenk-end">
      {winners[0]}
      <ScoreSheet
        table={table}
        title={table.results?.headline}
        columns={["Best turn", "Busts", "Lost in busts"]}
        rows={players.map((p) => ({
          who: p.id,
          cells: [top(p.best, bestTurn, "text-gold"), p.busts, top(p.lost, mostLost, "text-coral")],
          total: p.score,
          mark: p.place === 1 ? "good" : undefined,
        }))}
      />
      {winners[1]}
    </div>
  );
}
