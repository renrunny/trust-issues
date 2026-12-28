"use client";

/** Ten Thousand on a phone: the dice under your thumb, or the race while somebody else has them. */

import { useState, type CSSProperties, type ReactNode } from "react";
import { Avatar, cx, fmt, memberOf } from "@/hub/kit";
import type { PhoneProps, TableView } from "@/hub/contract";
import { Die } from "@/games/_shared/Die";
import { plain } from "@/games/_shared/news";
import { cap } from "@/games/_shared/play";
import { Moment } from "@/games/_shared/Tv";
import { PhoneScreen, Rest, Turn, useWhy, Why } from "@/games/_shared/Phone";
import { Cup, Flame } from "./art";
import { lie, looseOf, Shelf, Tray, Tumbler } from "./DiceTray";
import type { Move } from "./rules";
import { choiceFor, CRIB, tapped } from "./screens";
import type { Choice, View } from "./view";
import { bankLine, diceCount, oneIn, riskLine, rollNo, standing, twoLines, watching } from "./words";

export function Phone({ view, table, me, send, busy }: PhoneProps<View, Move>) {
  const mine = view.mine!;
  const [crib, setCrib] = useState(false);
  const [why, tellWhy] = useWhy();
  const [picked, tap] = usePicked(view, table, tellWhy);
  const nameOf = (id: string) => table.who(id).name;

  if (view.summary) {
    const p = view.players[me.id];
    return <Rest title={table.results?.headline ?? plain(view.summary.line, table)} sub={`You finish with ${fmt(p.score)}. Your best turn brought ${fmt(p.best)}.`} />;
  }

  const [title, sub] = view.turn !== me.id ? watching(view, me.id, nameOf) : mine.canPlayOn ? ["Play on, or start fresh?", needsLine(view)] : twoLines(plain(mine.note, table));
  const header = <Turn mine={mine.myTurn} title={title} sub={sub} />;

  if (crib) return <Crib header={header} close={() => setCrib(false)} />;
  if (view.turn !== me.id) {
    return (
      <PhoneScreen
        className={cx("tenk-watch", sub && "tenk-watch-more")}
        actions={
          <button type="button" className="btn btn-ghost" data-testid="crib" onClick={() => setCrib(true)}>
            What are the dice worth?
          </button>
        }
      >
        {header}
        <Table view={view} />
        <Standings view={view} table={table} me={me.id} />
      </PhoneScreen>
    );
  }

  const choice = choiceFor(view, picked);
  return (
    <PhoneScreen
      className={cx("tenk-phone", view.phase === "bust" && "tenk-oops")}
      actions={<Buttons view={view} picked={picked} nameOf={nameOf} busy={busy} send={send} tellWhy={tellWhy} />}
    >
      {header}
      <div className="tenk-sum">
        <Sum view={view} me={me.id} nameOf={nameOf} picked={choice} />
        <button type="button" className="tenk-help" data-testid="crib" aria-label="What are the dice worth?" onClick={() => setCrib(true)}>
          ?
        </button>
      </div>
      <Tray shelf={<Shelf view={view} />} className="tenk-tray-phone">
        <Felt view={view} table={table} picked={picked} tap={tap} roll={() => !busy && void send({ type: "roll" })} />
      </Tray>
      <Why why={why}>{view.phase === "pick" && hintFor(view, picked)}</Why>
    </PhoneScreen>
  );
}

/** The dice that are picked, and what a tap on one of them does. */
export function usePicked(view: View, table: TableView, tellWhy: (why: string | null) => void): [readonly number[], (i: number) => void] {
  // What is picked only counts for the roll it was picked in.
  const [pick, setPick] = useState<{ step: string; dice: number[] }>({ step: "", dice: [] });
  const picked = pick.step === table.step ? pick.dice : [];
  const tap = (i: number) => {
    const { why } = view.dice[i];
    tellWhy(why);
    if (!why) setPick({ step: table.step, dice: tapped(view.dice, picked, i) });
  };
  return [picked, tap];
}

/** What to do with the bright dice, and that there are more of them: easy to miss, and those points would be lost. */
export function hintFor(view: View, picked: readonly number[]): string | null {
  if (!picked.length) return "Tap the bright dice to keep them.";
  const more = view.dice.filter((die, i) => die.scores && !picked.includes(i)).length;
  return more ? `The other bright ${more === 1 ? "die scores" : "dice score"} too.` : null;
}

const needsLine = (view: View): string | undefined => (view.chase ? `You need ${fmt(view.chase.needs)} to go in front.` : undefined);

/* ------------------------------------------------------------------ */
/* My turn                                                             */
/* ------------------------------------------------------------------ */

/** The points of this turn, with the dice that are picked already counted. */
function Sum({ view, me, nameOf, picked }: { view: View; me: string; nameOf: (id: string) => string; picked: Choice | null }) {
  if (view.phase === "ready" && !view.offer) {
    const [place, gap] = standing(view, me, nameOf);
    return <Figure big={place} small={gap} quiet />;
  }
  if (view.phase === "ready") return <Figure big={fmt(view.offer!.points)} small={`left on the table by ${nameOf(view.offer!.from)}`} />;
  if (view.outcome) return <Figure big={fmt(view.stake)} small={view.outcome.kind === "bank" ? "safe in the bank" : "gone"} gone={view.outcome.kind === "bust"} />;
  const hot = view.laps > 0;
  if (picked) return <Figure big={fmt(picked.stake)} small={forWhat(view, picked)} hot={hot} />;
  return <Figure big={fmt(view.stake)} small={needsLine(view) ?? (view.took ? `${fmt(view.took.points)} of it from ${nameOf(view.took.from)}` : "at stake")} quiet={!view.stake} hot={hot} />;
}

/** "+350 for three threes and a five", or without the names when that gets too long for its line. */
export function forWhat(view: View, picked: Choice): string {
  const plus = view.stake ? `+${fmt(picked.points)} for ` : "for ";
  return plus.length + picked.label.length <= 35 ? plus + picked.label : `${plus}${picked.dice.length === 6 ? "all six dice" : `these ${diceCount(picked.dice.length)}`}`;
}

function Figure({ big, small, quiet, gone, hot }: { big: string; small: string; quiet?: boolean; gone?: boolean; /** All six dice have scored in this turn. */ hot?: boolean }) {
  return (
    <p className="tenk-figure" data-quiet={quiet ? "" : undefined} data-gone={gone ? "" : undefined}>
      <b>
        {big}
        {hot && <Flame />}
      </b>
      <span>{small}</span>
    </p>
  );
}

/** What lies on the cloth: the cup, the dice to pick from, or how the turn ended. */
function Felt({ view, table, picked, tap, roll }: { view: View; table: TableView; picked: readonly number[]; tap: (i: number) => void; roll: () => void }) {
  if (view.dice[0].value === null) {
    return (
      <button type="button" className="tenk-cup-button" data-testid="cup" aria-label="Roll the dice" onClick={roll}>
        <Cup className="tenk-cup" />
      </button>
    );
  }
  return (
    <>
      <LooseDice view={view} picked={picked} tap={tap} />
      {view.outcome && <Outcome view={view} table={table} />}
    </>
  );
}

/** The dice that were just rolled. Without `tap` they are only there to be looked at. */
export function LooseDice({ view, picked = [], tap }: { view: View; picked?: readonly number[]; tap?: (i: number) => void }) {
  const loose = looseOf(view.dice);
  const no = rollNo(view);
  const picking = !!tap && view.mine!.choices.length > 0;
  return (
    <div className="tenk-dice" data-n={loose.length} role="group" aria-label={tap ? "The dice you rolled" : "The dice"}>
      {loose.map(({ i, die }) => {
        const up = picked.includes(i);
        const key = `${no}.${i}`;
        const face = <Tumbler value={die.value} ring={up ? "var(--color-gold)" : undefined} dim={((tap ? picking : view.phase === "pick") && !die.scores) || view.phase === "bust"} />;
        if (!tap) {
          return (
            <span key={key} className="tenk-die" style={lie(no, i)}>
              {face}
            </span>
          );
        }
        return (
          <button
            key={key}
            type="button"
            className="tenk-die"
            data-testid={`die-${i}`}
            data-can={die.scores ? "" : undefined}
            data-up={up ? "" : undefined}
            aria-pressed={up}
            aria-disabled={!die.scores}
            style={lie(no, i)}
            onClick={() => picking && tap(i)}
          >
            {face}
          </button>
        );
      })}
    </div>
  );
}

function Outcome({ view, table }: { view: View; table: TableView }) {
  const bust = view.outcome!.kind === "bust";
  const opened = view.lastRound?.by === view.turn;
  return (
    <div className="tenk-late tenk-bust" data-long={opened ? "" : undefined}>
      <Moment table={table} tone={bust ? "coral" : opened ? "gold" : "mint"} title={bust ? "Bust!" : opened ? "Last round!" : "Safe!"} />
    </div>
  );
}

interface ButtonsProps {
  view: View;
  picked: readonly number[];
  nameOf: (id: string) => string;
  busy: boolean;
  send: (move: Move) => unknown;
  tellWhy: (why: string | null) => void;
}

export function Buttons({ view, picked, nameOf, busy, send, tellWhy }: ButtonsProps) {
  const { phase, offer, chase } = view;
  if (view.outcome) return <p className="tenk-after">{view.next ? `Next: ${nameOf(view.next)}` : "That was the last turn"}</p>;
  if (phase === "ready" && offer) {
    return (
      <>
        <Act id="leftovers" tone="btn-gold" big="Play on" small={`${cap(diceCount(offer.dice))}, ${chase?.either ? chanceLine(chase.either.leftovers) : riskLine(offer.bust)}`} disabled={busy} onClick={() => send({ type: "leftovers" })} />
        <Act id="roll" tone="tenk-white" big="Start fresh" small={`All six, ${chase?.either ? chanceLine(chase.either.fresh) : "from zero"}`} disabled={busy} onClick={() => send({ type: "roll" })} />
      </>
    );
  }
  if (phase === "ready") return <Act id="roll" tone="btn-gold" big="Roll the dice" disabled={busy} onClick={() => send({ type: "roll" })} />;

  const choice = choiceFor(view, picked);
  const done = phase === "decide" && view.ifBanked ? { left: view.roll!.dice, bust: view.roll!.bust, stake: view.stake, ...view.ifBanked } : null;
  const next = choice ?? done;
  const go = (then: "roll" | "bank") => {
    if (next) tellWhy(null);
    if (choice) void send({ type: "keep", dice: choice.dice, then });
    else if (done) void send({ type: then });
    else if (phase === "pick") tellWhy("Tap at least one die that scores.");
  };
  return (
    <>
      <Act id="roll" tone="tenk-white" big={next ? `Roll ${diceCount(next.left)}` : "Roll again"} small={next ? cap(riskLine(next.bust)) : "with the rest"} blocked={!next} disabled={busy} onClick={() => go("roll")} />
      <Act
        id="bank"
        tone={next?.means === "short" ? "" : "btn-gold"}
        big={next ? `Bank ${fmt(next.stake)}` : "Bank"}
        small={next ? bankLine(view, next, nameOf) : "and stop"}
        blocked={!next}
        disabled={busy}
        onClick={() => go("bank")}
      />
    </>
  );
}

const chanceLine = (percent: number): string => `${oneIn(percent)} to go in front`;

/** A button with what it does, and what that means under it. */
function Act({ id, tone, big, small, blocked, disabled, onClick }: { id: string; tone: string; big: string; small?: ReactNode; blocked?: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className={cx("btn tenk-act", tone)} data-testid={id} aria-disabled={blocked || undefined} disabled={disabled} onClick={onClick}>
      <span>{big}</span>
      {small && <small>{small}</small>}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Somebody else's turn                                                */
/* ------------------------------------------------------------------ */

/** All six dice in a row, the ones on the shelf in gold, and what is at stake. */
function Table({ view }: { view: View }) {
  const no = rollNo(view);
  const points = view.phase === "ready" && view.offer ? view.offer.points : view.stake;
  return (
    <div className="tenk-mini">
      <div className="tenk-mini-dice">
        {view.dice[0].value === null ? (
          <Cup className="text-[2.9rem]" />
        ) : (
          view.dice.map((die, i) => (
            <span key={die.aside ? i : `${no}.${i}`} style={lie(no, i)}>
              {die.aside ? <Die value={die.value} ring="var(--color-gold)" /> : <Tumbler value={die.value!} dim={view.phase === "bust" || (view.phase === "pick" && !die.scores)} />}
            </span>
          ))
        )}
      </div>
      <Figure big={fmt(points)} small={view.phase === "banked" ? "banked" : view.phase === "bust" ? "gone" : "at stake"} quiet={!points} gone={view.phase === "bust" && points > 0} />
    </div>
  );
}

/** Everybody, best first. The bar behind each name is how far they have come. */
function Standings({ view, table, me }: { view: View; table: TableView; me: string }) {
  const rows = table.seats.map((seat) => ({ seat, p: view.players[seat.id] })).sort((a, b) => a.p.place - b.p.place);
  const end = Math.max(view.target, ...rows.map((r) => r.p.score));
  return (
    <ol className="tenk-standings" aria-label="Scores" style={{ "--n": Math.max(rows.length, 4) } as CSSProperties}>
      {rows.map(({ seat, p }) => (
        <li key={seat.id} data-me={seat.id === me ? "" : undefined} data-turn={seat.id === view.turn ? "" : undefined} style={{ "--runner": memberOf(seat.avatar).color, "--far": `${(100 * p.score) / end}%` } as CSSProperties}>
          <Avatar index={seat.avatar} dim={seat.gone} className="tenk-standing-face" />
          <span className="min-w-0 flex-1 truncate">{seat.id === me ? "You" : seat.name}</span>
          {p.last === "waiting" && <small>{seat.id === view.turn ? "last turn" : "still to play"}</small>}
          <b className={cx(p.place === 1 && p.score > 0 && "text-gold")}>{fmt(p.score)}</b>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* What dice are worth                                                 */
/* ------------------------------------------------------------------ */

function Crib({ header, close }: { header: ReactNode; close: () => void }) {
  return (
    <PhoneScreen
      actions={
        <button type="button" className="btn btn-gold" data-testid="crib-close" onClick={close}>
          Back to the dice
        </button>
      }
    >
      {header}
      <CribList />
    </PhoneScreen>
  );
}

/** What everything is worth, by example. */
export function CribList() {
  return (
    <ul className="tenk-crib">
      {CRIB.map((x) => (
        <li key={x.label}>
          <span className="tenk-crib-label">{x.label}</span>
          <span className="tenk-crib-dice">
            {x.dice.map((value, i) => (
              <Die key={i} value={value} />
            ))}
          </span>
          <b>{fmt(x.points)}</b>
        </li>
      ))}
    </ul>
  );
}
